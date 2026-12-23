import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { katalog } from "@/content/katalog";
import { seedSql } from "@/content/seed-sql";

const ANNA = "00000000-0000-0000-0000-00000000000a";
const BEN = "00000000-0000-0000-0000-00000000000b";
const CEM = "00000000-0000-0000-0000-00000000000c";
let db: PGlite;

/** Führt eine Abfrage mit den Rechten einer angemeldeten Person aus, wie es Supabase tut. */
async function as<T>(user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

const createHousehold = async (user: string) => (await as<{ id: string }>(user, "insert into households (name) values ('Zuhause') returning id"))[0]!.id;
const join = (household: string, user: string) => db.query("insert into household_members (household_id, user_id) values ($1, $2)", [household, user]);

beforeAll(async () => {
  db = new PGlite();
  // Nachbau dessen, was Supabase mitbringt, samt seiner großzügigen Standardrechte.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/20260101000000_grundschema.sql", "utf8"));
  await db.exec(seedSql());
  await db.query("insert into auth.users values ($1), ($2), ($3)", [ANNA, BEN, CEM]);
}, 60_000);

describe("Schema", () => {
  it("seed.sql entspricht dem Katalog im Code", async () => {
    await expect(seedSql()).toMatchFileSnapshot("../supabase/seed.sql");
    const { rows } = await db.query<{ n: number }>("select count(*)::int n from recipes");
    expect(rows[0]!.n).toBe(katalog.recipes.length);
  });

  it("schützt jede Tabelle mit Row Level Security", async () => {
    const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows).toEqual([]);
  });

  it("weist ungültige Werte ab", async () => {
    await expect(db.query("insert into recipe_ratings values ($1, 'cacik', 6)", [ANNA])).rejects.toThrow(/check/);
    await expect(db.query("update recipes set region = 'Adana' where id = 'cacik'")).rejects.toThrow(/check/);
    await expect(db.query("insert into cooking_history (user_id, recipe_id, servings) values ($1, 'gibt-es-nicht', 2)", [ANNA])).rejects.toThrow(/foreign key/);
  });
});

describe("Zugriff", () => {
  it("Katalog: alle lesen, niemand schreibt", async () => {
    expect(await as(null, "select id from recipes where id = 'cacik'")).toHaveLength(1);
    await expect(as(ANNA, "update recipes set name = 'x'")).rejects.toThrow(/permission denied/);
    await expect(as(null, "select * from user_profiles")).rejects.toThrow(/permission denied/);
  });

  it("Persönliches sieht nur die Person selbst", async () => {
    await as(ANNA, "insert into recipe_ratings (user_id, recipe_id, stars) values ($1, 'cacik', 5)", [ANNA]);
    expect(await as(ANNA, "select * from recipe_ratings")).toHaveLength(1);
    expect(await as(BEN, "select * from recipe_ratings")).toHaveLength(0);
    await expect(as(BEN, "insert into recipe_ratings (user_id, recipe_id, stars) values ($1, 'manti', 1)", [ANNA])).rejects.toThrow(/row-level security/);
  });

  it("Allergien und Halal nur mit Einwilligung; Widerruf löscht sie", async () => {
    await as(ANNA, "insert into user_profiles (user_id) values ($1)", [ANNA]);
    await expect(as(ANNA, "insert into user_allergens values ($1, 'milch')", [ANNA])).rejects.toThrow(/row-level security/);
    await expect(as(ANNA, "insert into preferences (user_id, halal) values ($1, true)", [ANNA])).rejects.toThrow(/row-level security/);
    await as(ANNA, "update user_profiles set sensitive_consent_at = now()");
    await as(ANNA, "insert into user_allergens values ($1, 'milch')", [ANNA]);
    await as(ANNA, "insert into preferences (user_id, halal) values ($1, true)", [ANNA]);
    await as(ANNA, "update user_profiles set sensitive_consent_at = null");
    expect(await as(ANNA, "select * from user_allergens")).toEqual([]);
    expect(await as(ANNA, "select halal from preferences")).toEqual([{ halal: false }]);
  });

  it("Haushalt: Mitglieder teilen Vorrat, Fremde sehen und ändern nichts", async () => {
    const id = await createHousehold(ANNA);
    await join(id, BEN);
    await as(ANNA, "insert into pantry_items (household_id, name, category, unit) values ($1, 'Reis', 'trocken', 'g')", [id]);
    expect(await as(BEN, "select name from pantry_items")).toEqual([{ name: "Reis" }]);
    expect(await as(CEM, "select * from pantry_items")).toEqual([]);
    expect(await as(CEM, "select * from households")).toEqual([]);
    await expect(as(CEM, "insert into pantry_items (household_id, name, category, unit) values ($1, 'X', 'trocken', 'g')", [id])).rejects.toThrow(/row-level security/);
    // Niemand kann sich selbst hineinschreiben oder zum Verwalter machen.
    await expect(as(CEM, "insert into household_members (household_id, user_id) values ($1, $2)", [id, CEM])).rejects.toThrow(/permission denied/);
    await expect(as(BEN, "update household_members set role = 'owner'")).rejects.toThrow(/permission denied/);
    await as(BEN, "delete from households");
    expect(await as(ANNA, "select id from households")).toHaveLength(1);
  });

  it("Verwalter geht: jemand rückt nach. Letztes Mitglied geht: Daten sind weg", async () => {
    const id = await createHousehold(CEM);
    await join(id, BEN);
    await as(CEM, "delete from household_members where household_id = $1 and user_id = $2", [id, CEM]);
    expect((await db.query("select user_id, role from household_members where household_id = $1", [id])).rows).toEqual([{ user_id: BEN, role: "owner" }]);
    await as(BEN, "delete from household_members where household_id = $1 and user_id = $2", [id, BEN]);
    expect((await db.query("select 1 from households where id = $1", [id])).rows).toEqual([]);
  });

  it("Wochenplan: Tausch möglich, doppelte Belegung und fremde Reste nicht", async () => {
    const id = await createHousehold(CEM);
    const other = await createHousehold(CEM);
    await as(CEM, "insert into meal_plans (household_id, week_start) values ($1, '2026-01-05'), ($2, '2026-01-05')", [id, other]);
    const add = (h: string, day: string, extra = "null") => as<{ id: string }>(CEM, `insert into meal_plan_entries (household_id, day, slot, recipe_id, servings, leftover_of) values ($1, $2, 'abend', 'manti', 2, ${extra}) returning id`, [h, day]);
    const a = (await add(id, "2026-01-05"))[0]!.id;
    await add(id, "2026-01-11");
    await expect(add(id, "2026-01-05")).rejects.toThrow(/one_meal_per_slot/);
    await expect(add(id, "2026-01-12")).rejects.toThrow(/foreign key/);
    await expect(add(other, "2026-01-06", `'${a}'`)).rejects.toThrow(/foreign key/);
    await as(CEM, "update meal_plan_entries set day = case day when '2026-01-05' then '2026-01-11'::date else '2026-01-05'::date end where household_id = $1", [id]);
    expect(await as(CEM, "select id from meal_plan_entries where household_id = $1 and day = '2026-01-11'", [id])).toEqual([{ id: a }]);
  });

  it("Konto löschen entfernt alle persönlichen Daten", async () => {
    await db.query("delete from auth.users where id = $1", [ANNA]);
    for (const table of ["user_profiles", "preferences", "recipe_ratings", "household_members"]) {
      expect((await db.query(`select 1 from ${table} where user_id = $1`, [ANNA])).rows, table).toEqual([]);
    }
  });
});
