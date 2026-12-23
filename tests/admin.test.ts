import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { baueKatalog, katalog } from "@/content/katalog";
import { fehlerInZutat, fehltZumVeroeffentlichen, inhaltSchema, leseErgaenzung, neueKennung, zutatSchema, type Inhalt } from "@/content/pruefung";

const ADMIN = "00000000-0000-0000-0000-00000000000a";
const GAST = "00000000-0000-0000-0000-00000000000b";
const still = () => undefined;
const inhalt = (slug = "menemen"): Inhalt => ({ recipe: structuredClone(katalog.recipe("menemen")!), photo: null, ...(slug === "menemen" ? {} : { recipe: { ...structuredClone(katalog.recipe("menemen")!), slug } }) });

describe("Prüfung", () => {
  it("nimmt alle mitgelieferten Rezepte und Zutaten unverändert an", () => {
    for (const recipe of katalog.recipes) {
      expect(inhaltSchema.parse({ recipe, photo: null }).recipe).toEqual(recipe);
      expect(fehltZumVeroeffentlichen({ recipe, photo: null }, katalog), recipe.slug).toEqual([]);
    }
    for (const i of katalog.ingredients) {
      expect(zutatSchema.parse(i)).toEqual(i);
      expect(fehlerInZutat(i), i.id).toEqual([]);
    }
  });

  it("weist gefährliche Links ab", () => {
    const photo = { file: "foto-1", own: false, artist: "A", license: "B", licenseUrl: "", source: "javascript:alert(1)" };
    expect(inhaltSchema.safeParse({ ...inhalt(), photo }).success).toBe(false);
    expect(inhaltSchema.safeParse({ ...inhalt(), photo: { ...photo, source: "https://example.org/a" } }).success).toBe(true);
    expect(inhaltSchema.safeParse({ ...inhalt(), photo: { ...photo, source: "", file: "../geheim" } }).success).toBe(false);
  });

  it("verlangt bei fremden Fotos einen Nachweis", () => {
    const photo = { file: "foto-1", own: false, artist: "", license: "", licenseUrl: "", source: "" };
    expect(fehltZumVeroeffentlichen({ ...inhalt(), photo }, katalog)).toHaveLength(1);
    expect(fehltZumVeroeffentlichen({ ...inhalt(), photo: { ...photo, own: true } }, katalog)).toEqual([]);
  });

  it("verlangt bei Milch, Ei und Fisch das Allergen", () => {
    expect(fehlerInZutat({ ...katalog.ingredient("joghurt"), allergens: [] })).toHaveLength(1);
  });

  it("bildet eindeutige Kennungen", () => {
    expect(neueKennung("Şakşuka & Ei", () => false)).toBe("saksuka-ei");
    expect(neueKennung("Çılbır", (id) => id === "cilbir")).toBe("cilbir-2");
    expect(neueKennung("!!!", () => false)).toBe("eintrag");
  });
});

describe("Ergänzung", () => {
  const lese = (gerichte: { slug: string; inhalt: unknown }[], zutaten: { id: string; inhalt: unknown }[] = []) => baueKatalog(leseErgaenzung(gerichte, zutaten, still));

  it("ergänzt, ersetzt und blendet aus", () => {
    const own = inhalt("mein-gericht");
    const changed = inhalt();
    changed.recipe.description = "Neu";
    const k = lese([{ slug: "mein-gericht", inhalt: own }, { slug: "menemen", inhalt: changed }, { slug: "cacik", inhalt: null }]);
    expect(k.recipes).toHaveLength(katalog.recipes.length);
    expect(k.recipe("menemen")!.description).toBe("Neu");
    expect(k.photo("menemen")).toEqual(katalog.photo("menemen"));
    expect(k.recipe("cacik")).toBeUndefined();
  });

  it("zeigt kaputte Einträge nicht an, statt abzustürzen oder das alte Rezept zu zeigen", () => {
    const wrongIngredient = inhalt();
    wrongIngredient.recipe.ingredients[0]!.ingredientId = "gibt-es-nicht";
    const k = lese([{ slug: "menemen", inhalt: wrongIngredient }, { slug: "cacik", inhalt: { recipe: 1 } }]);
    expect(k.recipe("menemen")).toBeUndefined();
    expect(k.recipe("cacik")).toBeUndefined();
  });
});

describe("Zugriffsregeln in der Datenbank", () => {
  let db: PGlite;
  const as = <T>(user: string | null, sql: string) => db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql)).rows;
  });

  beforeAll(async () => {
    db = new PGlite();
    // Nachbau dessen, was Supabase mitbringt, samt seiner großzügigen Standardrechte.
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to anon, authenticated;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      create schema storage; grant usage on schema storage to anon, authenticated;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant all on storage.objects to anon, authenticated;
    `);
    // Beide Dateien müssen nebeneinander und in jeder Reihenfolge laufen.
    await db.exec(readFileSync("supabase/migrations/20260201000000_admin.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20260101000000_grundschema.sql", "utf8"));
    await db.exec(`insert into auth.users values ('${ADMIN}'), ('${GAST}'); insert into public.admins values ('${ADMIN}')`);
  }, 60_000);

  it("Admins schreiben überall", async () => {
    await as(ADMIN, "insert into katalog_gerichte (slug, inhalt) values ('a', '{}'), ('b', null)");
    await as(ADMIN, "insert into katalog_entwuerfe (slug, inhalt) values ('a', '{}')");
    await as(ADMIN, "insert into katalog_zutaten (id, inhalt) values ('a', '{}')");
    await as(ADMIN, "insert into storage.objects values ('fotos', 'a.webp')");
    expect(await as(ADMIN, "update katalog_gerichte set inhalt = '{\"x\":1}' where slug = 'a' returning slug")).toHaveLength(1);
    expect(await as(ADMIN, "select * from katalog_entwuerfe")).toHaveLength(1);
  });

  for (const [who, user] of [["Unangemeldete", null], ["Angemeldete ohne Admin-Eintrag", GAST]] as const) {
    it(`${who} lesen nur Veröffentlichtes und ändern nichts`, async () => {
      expect(await as(user, "select * from katalog_gerichte")).toHaveLength(2);
      expect(await as(user, "select * from katalog_zutaten")).toHaveLength(1);
      // Entweder fehlt das Recht ganz, oder es ist keine Zeile sichtbar.
      expect(await as(user, "select * from katalog_entwuerfe").catch(() => [])).toEqual([]);
      expect(await as(user, "select * from admins").catch(() => [])).toEqual([]);
      for (const table of ["katalog_gerichte (slug, inhalt) values ('x', '{}')", "katalog_entwuerfe (slug, inhalt) values ('x', '{}')", "katalog_zutaten (id, inhalt) values ('x', '{}')", `admins values ('${GAST}')`, "storage.objects values ('fotos', 'x.webp')"]) {
        await expect(as(user, `insert into ${table}`), table).rejects.toThrow(/permission denied|row-level security/);
      }
      for (const table of ["katalog_gerichte", "katalog_entwuerfe", "katalog_zutaten", "storage.objects"]) {
        expect(await as(user, `delete from ${table} returning *`).catch(() => []), table).toEqual([]);
      }
      expect(await as(user, "update katalog_gerichte set inhalt = null returning *").catch(() => [])).toEqual([]);
    });
  }

  it("Admins können keine weiteren Admins ernennen", async () => {
    await expect(as(ADMIN, `insert into admins values ('${GAST}')`)).rejects.toThrow(/permission denied/);
  });

  it("weist kaputte Kennungen ab", async () => {
    await expect(as(ADMIN, "insert into katalog_gerichte (slug, inhalt) values ('../x', '{}')")).rejects.toThrow(/check/);
  });
});
