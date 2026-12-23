"use server";

import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { baueKatalog, katalog as mitgeliefert } from "@/content/katalog";
import { fehlerInVerweisen, fehlerInZutat, fehltZumVeroeffentlichen, inhaltSchema, kennung, neueKennung, zutatSchema, type Inhalt } from "@/content/pruefung";
import type { Ingredient } from "@/domain/types";
import { istAdmin, katalogAus, ladeBestand, nurAdmin, supabase, type Bestand } from "./admin";
import { KATALOG_TAG } from "./katalog";

export type Ergebnis<T = object> = ({ ok: true } & T) | { ok: false; errors: string[] };
const fehler = (...errors: string[]) => ({ ok: false as const, errors });

const NICHT_GESPEICHERT = "Supabase konnte das nicht speichern. Bitte versuche es noch einmal.";

function pruefe(error: { message: string } | null) {
  if (!error) return;
  console.error("[Admin]", error.message);
  throw new Error(NICHT_GESPEICHERT);
}

/** Datenbankfehler landen als Meldung im Formular, damit keine Eingaben verloren gehen. */
async function versuche<T>(work: () => Promise<Ergebnis<T>>): Promise<Ergebnis<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Error && error.message === NICHT_GESPEICHERT) return fehler(NICHT_GESPEICHERT);
    throw error;
  }
}

// ───────────── Anmeldung ─────────────

export async function anmelden(_: string | null, form: FormData): Promise<string | null> {
  const input = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!input.success) return "Bitte gib E-Mail-Adresse und Passwort ein.";
  const db = await supabase();
  const { error } = await db.auth.signInWithPassword(input.data);
  if (error) {
    if (error.status === 429) return "Zu viele Versuche. Bitte warte ein paar Minuten.";
    if (error.code !== "invalid_credentials") console.error("[Admin] Anmeldung:", error.message);
    return error.code === "invalid_credentials" ? "E-Mail-Adresse oder Passwort stimmt nicht." : "Die Anmeldung ist gerade nicht möglich. Bitte versuche es später noch einmal.";
  }
  if (!(await istAdmin(db))) {
    await db.auth.signOut();
    return "Dieses Konto ist nicht als Admin eingetragen. Siehe Anleitung, Schritt 3.";
  }
  redirect("/admin");
}

export async function abmelden(): Promise<void> {
  await (await supabase()).auth.signOut();
  redirect("/admin/anmelden");
}

// ───────────── Gerichte ─────────────

/** slug null = neues Gericht. Gibt die Kennung zurück, unter der gespeichert wurde. */
export async function speichereGericht(slug: string | null, input: Inhalt, publish: boolean): Promise<Ergebnis<{ slug: string }>> {
  const db = await nurAdmin();
  return versuche(async () => {
    const parsed = inhaltSchema.safeParse({ ...input, recipe: { ...input?.recipe, slug: slug ?? "neu" } });
    if (!parsed.success) return fehler(...lesbar(parsed.error));
    const bestand = await ladeBestand(db);
    const katalog = katalogAus(bestand);
    const inhalt = parsed.data;

    if (slug === null) {
      inhalt.recipe.slug = neueKennung(inhalt.recipe.originalName, (id) => mitgeliefert.recipe(id) !== undefined || bestand.zeilen.has(id) || bestand.entwuerfe.has(id));
    } else if (!bekannt(slug, bestand)) return fehler("Dieses Gericht gibt es nicht mehr.");

    const problems = publish ? fehltZumVeroeffentlichen(inhalt, katalog) : fehlerInVerweisen(inhalt.recipe, katalog);
    if (problems.length > 0) return fehler(...problems);

    const target = inhalt.recipe.slug;
    const row = { slug: target, inhalt, updated_at: new Date().toISOString() };
    if (publish) {
      pruefe((await db.from("katalog_gerichte").upsert(row)).error);
      updateTag(KATALOG_TAG);
      pruefe((await db.from("katalog_entwuerfe").delete().eq("slug", target)).error);
    } else pruefe((await db.from("katalog_entwuerfe").upsert(row)).error);
    await raeumeFotosAuf(db, target, bestand);
    return { ok: true, slug: target };
  });
}

/** Nimmt ein Gericht aus der App. Der Inhalt bleibt als Entwurf erhalten. */
export async function blendeAus(slug: string): Promise<Ergebnis> {
  const db = await nurAdmin();
  return versuche(async () => {
    kennung.parse(slug);
    const bestand = await ladeBestand(db);
    const inhalt = bestand.zeilen.get(slug);
    const updated_at = new Date().toISOString();
    if (inhalt && !bestand.entwuerfe.has(slug)) pruefe((await db.from("katalog_entwuerfe").upsert({ slug, inhalt, updated_at })).error);
    if (mitgeliefert.recipe(slug)) pruefe((await db.from("katalog_gerichte").upsert({ slug, inhalt: null, updated_at })).error);
    else pruefe((await db.from("katalog_gerichte").delete().eq("slug", slug)).error);
    updateTag(KATALOG_TAG);
    await raeumeFotosAuf(db, slug, bestand);
    return { ok: true };
  });
}

/** Löscht alle eigenen Fassungen. Ein mitgeliefertes Gericht erscheint dadurch wieder im Original. */
export async function verwerfe(slug: string, was: "entwurf" | "alles"): Promise<Ergebnis> {
  const db = await nurAdmin();
  return versuche(async () => {
    kennung.parse(slug);
    const bestand = await ladeBestand(db);
    if (was === "alles") {
      pruefe((await db.from("katalog_gerichte").delete().eq("slug", slug)).error);
      updateTag(KATALOG_TAG);
    }
    pruefe((await db.from("katalog_entwuerfe").delete().eq("slug", slug)).error);
    await raeumeFotosAuf(db, slug, bestand);
    return { ok: true };
  });
}

const bekannt = (slug: string, b: Bestand) => mitgeliefert.recipe(slug) !== undefined || b.zeilen.has(slug) || b.entwuerfe.has(slug);

// ───────────── Zutaten ─────────────

export async function speichereZutat(id: string | null, input: Ingredient): Promise<Ergebnis<{ ingredient: Ingredient }>> {
  const db = await nurAdmin();
  return versuche(async () => {
    const parsed = zutatSchema.safeParse({ ...input, id: id ?? "neu" });
    if (!parsed.success) return fehler(...lesbar(parsed.error));
    const ingredient = parsed.data;
    const bestand = await ladeBestand(db);
    const katalog = katalogAus(bestand);
    if (id === null) ingredient.id = neueKennung(ingredient.name, katalog.hasIngredient);
    else if (!katalog.hasIngredient(id)) return fehler("Diese Zutat gibt es nicht mehr.");

    const problems = fehlerInZutat(ingredient);
    // Rezepte, die eine weggefallene Einheit nutzen, würden sonst aus der App verschwinden.
    const danach = baueKatalog({ ...bestand.veroeffentlicht, ingredients: [...bestand.veroeffentlicht.ingredients.filter((i) => i.id !== ingredient.id), ingredient] });
    const betroffen = danach.recipes.filter((r) => fehlerInVerweisen(r, danach).length > 0).map((r) => r.originalName);
    if (betroffen.length > 0) problems.push(`Diese Gerichte brauchen eine Einheit, die du entfernt hast: ${betroffen.join(", ")}.`);
    if (problems.length > 0) return fehler(...problems);

    pruefe((await db.from("katalog_zutaten").upsert({ id: ingredient.id, inhalt: ingredient, updated_at: new Date().toISOString() })).error);
    updateTag(KATALOG_TAG);
    return { ok: true, ingredient };
  });
}

// ───────────── Fotos ─────────────

const MAX_BYTES = 3_000_000;

/** Nimmt das im Browser zugeschnittene Bild an und legt es neu kodiert ab, ohne Aufnahmeort und andere Metadaten. */
export async function ladeFotoHoch(form: FormData): Promise<Ergebnis<{ file: string }>> {
  const db = await nurAdmin();
  const upload = form.get("bild");
  if (!(upload instanceof File) || upload.size === 0) return fehler("Es ist kein Bild angekommen.");
  if (upload.size > MAX_BYTES) return fehler("Das Bild ist zu groß.");
  let sizes: { width: number; data: Buffer }[];
  try {
    const source = Buffer.from(await upload.arrayBuffer());
    sizes = await Promise.all([480, 1200].map(async (width) => ({
      width,
      data: await sharp(source, { limitInputPixels: 40_000_000 }).rotate().resize(width, (width * 3) / 4, { fit: "cover" }).webp({ quality: 78 }).toBuffer(),
    })));
  } catch {
    return fehler("Das Bild konnte nicht gelesen werden. Am sichersten sind JPG, PNG und WebP.");
  }
  const file = `foto-${randomBytes(8).toString("hex")}`;
  for (const { width, data } of sizes) {
    const { error } = await db.storage.from("fotos").upload(`${file}-${width}.webp`, data, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) {
      console.error("[Admin] Foto:", error.message);
      return fehler("Supabase konnte das Foto nicht speichern. Bitte versuche es noch einmal.");
    }
  }
  return { ok: true, file };
}

/** Entfernt Fotos, die nach der Änderung weder veröffentlicht noch im Entwurf vorkommen. */
async function raeumeFotosAuf(db: SupabaseClient, slug: string, vorher: Bestand) {
  const files = (b: Bestand) => [b.zeilen.get(slug)?.photo?.file, b.entwuerfe.get(slug)?.photo?.file].filter((f) => f !== undefined);
  const alt = files(vorher);
  if (alt.length === 0) return;
  const neu = new Set(files(await ladeBestand(db)));
  const weg = alt.filter((f) => !neu.has(f)).flatMap((f) => [`${f}-480.webp`, `${f}-1200.webp`]);
  if (weg.length === 0) return;
  const { error } = await db.storage.from("fotos").remove(weg);
  if (error) console.error("[Admin] Altes Foto bleibt liegen:", error.message);
}

// ───────────── Meldungen ─────────────

const FELDER: Record<string, string> = {
  name: "Bezeichnung", originalName: "Name des Gerichts", description: "Beschreibung", servings: "Portionen", prepMinutes: "Vorbereitung", cookMinutes: "Kochzeit", restMinutes: "Ruhezeit",
  ingredients: "Zutaten", steps: "Schritte", region: "Region", photo: "Foto", tip: "Tipp", plural: "Mehrzahl", grams: "Gewichte", aliases: "Andere Namen", equipment: "Geräte", applianceNotes: "Gerätehinweise",
};

function lesbar(error: z.ZodError): string[] {
  const texts = error.issues.map(({ path }) => {
    const parts = path.filter((p) => p !== "recipe");
    const field = FELDER[String(parts[0])] ?? "Eine Angabe";
    return typeof parts[1] === "number" ? `${field}, Eintrag ${parts[1] + 1}: Bitte prüfe die Angabe.` : `${field}: Bitte prüfe die Angabe.`;
  });
  return [...new Set(texts)];
}
