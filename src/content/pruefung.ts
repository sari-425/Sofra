import { z } from "zod";
import type { Katalog, Photo } from "@/domain/katalog";
import { toGrams } from "@/domain/mengen";
import {
  ALLERGENS, APPLIANCES, CUISINES, RECIPE_CATEGORIES, SHOPPING_CATEGORIES, TASTES, UNITS, type Ingredient, type Recipe,
} from "@/domain/types";
import { baueKatalog, KEINE_ERGAENZUNG, type Ergaenzung } from "./katalog";

/** Prüft alles, was über die Admin-Seite in den Katalog kommt, beim Speichern und noch einmal beim Lesen. */

const text = (max: number) => z.string().trim().max(max);
// Nur http(s): Ein „javascript:“-Link würde sonst in der App landen.
const link = z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(500)]);
const minutes = z.number().int().min(0).max(10_000);

export const kennung = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);

export const zutatSchema = z.object({
  id: kennung,
  name: text(80).min(1),
  plural: text(80).min(1),
  aliases: z.array(text(80).min(1)).max(30),
  category: z.enum(SHOPPING_CATEGORIES),
  kind: z.enum(["pflanzlich", "fleisch", "gefluegel", "fisch", "milch", "ei", "honig"]),
  allergens: z.array(z.enum(ALLERGENS)),
  allergensToCheck: z.array(z.enum(ALLERGENS)),
  grams: z.partialRecord(z.enum(UNITS), z.number().positive().max(1_000_000)),
  shopUnit: z.enum(UNITS),
  fdcId: z.number().int().nullable(),
  free: z.boolean(),
  basic: z.boolean(),
  vegetable: z.boolean(),
  mayContainRennet: z.boolean(),
  haram: z.boolean(),
}) satisfies z.ZodType<Ingredient>;

export const rezeptSchema = z.object({
  slug: kennung,
  name: text(120),
  originalName: text(120).min(1),
  description: text(600),
  category: z.enum(RECIPE_CATEGORIES),
  cuisine: z.enum(CUISINES),
  region: z.object({ name: text(80).min(1), sourceUrl: link }).nullable(),
  servings: z.number().int().min(1).max(50),
  prepMinutes: minutes,
  cookMinutes: minutes,
  restMinutes: minutes,
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  equipment: z.array(z.array(z.enum(APPLIANCES)).min(1)).max(12),
  applianceNotes: z.partialRecord(z.enum(APPLIANCES), text(1000)),
  ingredients: z.array(z.object({
    ingredientId: kennung,
    amount: z.number().positive().max(100_000).nullable(),
    unit: z.enum(UNITS),
    note: text(200).optional(),
    optional: z.boolean(),
    frying: z.boolean(),
    group: text(80).optional(),
  })).max(80),
  steps: z.array(z.object({ text: text(2000).min(1), timerMinutes: z.number().int().min(1).max(10_000).optional() })).max(50),
  tastes: z.array(z.enum(TASTES)),
  family: z.boolean(),
  classic: z.boolean(),
  goodAsLeftover: z.boolean(),
  tip: text(1000).optional(),
  addedAt: z.iso.date(),
  review: z.enum(["ungeprueft", "geprueft"]),
}) satisfies z.ZodType<Recipe>;

/** So steht ein Foto in der Datenbank. */
export const fotoSchema = z.object({
  file: kennung.max(120),
  own: z.boolean(),
  artist: text(200),
  license: text(100),
  licenseUrl: link,
  source: link,
});
export type Foto = z.infer<typeof fotoSchema>;

export const inhaltSchema = z.object({ recipe: rezeptSchema, photo: fotoSchema.nullable() });
export type Inhalt = z.infer<typeof inhaltSchema>;

export const alsPhoto = ({ file, ...rest }: Foto): Photo => ({ ...rest, src: `/fotos/${file}` });

const ALLERGEN_DER_ART = { milch: "milch", ei: "eier", fisch: "fisch" } as const;

export function fehlerInZutat(i: Ingredient): string[] {
  const errors: string[] = [];
  if (!i.grams[i.shopUnit]) errors.push(`Gib an, wie viel Gramm die Einkaufseinheit „${i.shopUnit}“ wiegt.`);
  if (i.kind === "milch" || i.kind === "ei" || i.kind === "fisch") {
    if (!i.allergens.includes(ALLERGEN_DER_ART[i.kind])) errors.push("Bei Milchprodukten, Eiern und Fisch muss das passende Allergen angekreuzt sein.");
  }
  return errors;
}

/** Verweise, die immer stimmen müssen: Zutaten gibt es, und ihre Einheiten lassen sich umrechnen. */
export function fehlerInVerweisen(recipe: Recipe, katalog: Katalog): string[] {
  return recipe.ingredients.flatMap((line) => {
    if (!katalog.hasIngredient(line.ingredientId)) return [`Die Zutat „${line.ingredientId}“ gibt es nicht.`];
    const ingredient = katalog.ingredient(line.ingredientId);
    return line.amount !== null && toGrams(ingredient, line.amount, line.unit) === null ? [`Für „${ingredient.name}“ ist nicht hinterlegt, wie viel 1 ${line.unit} wiegt.`] : [];
  });
}

/** Was vor dem Veröffentlichen noch fehlt. Entwürfe dürfen unvollständig sein. */
export function fehltZumVeroeffentlichen({ recipe, photo }: Inhalt, katalog: Katalog): string[] {
  const missing = fehlerInVerweisen(recipe, katalog);
  if (!recipe.name) missing.push("Es fehlt eine deutsche Bezeichnung.");
  if (!recipe.description) missing.push("Es fehlt eine kurze Beschreibung.");
  if (recipe.ingredients.length === 0) missing.push("Es fehlen Zutaten.");
  if (recipe.steps.length === 0) missing.push("Es fehlen Zubereitungsschritte.");
  if (recipe.prepMinutes + recipe.cookMinutes === 0) missing.push("Es fehlt die Zubereitungszeit.");
  if (recipe.region && !recipe.region.sourceUrl) missing.push("Zur Region fehlt der Link zur Quelle.");
  if (photo && !photo.own && !(photo.artist && photo.license && photo.source)) missing.push("Zum Foto fehlen Urheber, Lizenz oder Link zur Quelle.");
  return missing;
}

type Zeile = Record<string, unknown>;

/**
 * Macht aus Datenbankzeilen eine sichere Ergänzung. Eine kaputte Zeile fällt weg, statt die App lahmzulegen;
 * das mitgelieferte Gericht kommt dann aber nicht zurück, denn die Änderung könnte ein Allergen betreffen.
 */
export function leseErgaenzung(gerichte: Zeile[], zutaten: Zeile[], melde: (text: string) => void): Ergaenzung {
  const ingredients = zutaten.flatMap((row) => {
    const parsed = zutatSchema.safeParse(row.inhalt);
    if (parsed.success && parsed.data.id === row.id && fehlerInZutat(parsed.data).length === 0) return [parsed.data];
    melde(`Zutat ${String(row.id)} ist ungültig und wird übergangen.`);
    return [];
  });
  const katalog = baueKatalog({ ...KEINE_ERGAENZUNG, ingredients });
  const recipes = gerichte.map((row): Ergaenzung["recipes"][number] => {
    const slug = String(row.slug);
    if (row.inhalt === null) return { slug, recipe: null, photo: null };
    const parsed = inhaltSchema.safeParse(row.inhalt);
    if (!parsed.success || parsed.data.recipe.slug !== slug || fehlerInVerweisen(parsed.data.recipe, katalog).length > 0) {
      melde(`Gericht ${slug} ist ungültig und wird ausgeblendet.`);
      return { slug, recipe: null, photo: null };
    }
    const { recipe, photo } = parsed.data;
    return { slug, recipe, photo: photo && alsPhoto(photo) };
  });
  return { ingredients, recipes };
}

/** „Şakşuka mit Ei“ → „saksuka-mit-ei“, bei Bedarf mit Nummer, damit es die Kennung nur einmal gibt. */
export function neueKennung(name: string, vergeben: (id: string) => boolean): string {
  const base = name.toLocaleLowerCase("de-DE").replace(/ı/g, "i").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "eintrag";
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!vergeben(id)) return id;
  }
}
