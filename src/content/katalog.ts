import type { Katalog, Nutrients, Photo } from "@/domain/katalog";
import type { Ingredient, Recipe } from "@/domain/types";
import bilder from "./bilder.json";
import naehrwerte from "./naehrwerte.json";
import { REZEPTE } from "./rezepte";
import { ZUTATEN } from "./zutaten";

const NAEHRWERTE: Record<string, Nutrients> = naehrwerte;

/** Was über die Admin-Seite dazukam oder geändert wurde. */
export interface Ergaenzung {
  ingredients: Ingredient[];
  /** recipe null = mitgeliefertes Gericht ausgeblendet; photo null = mitgeliefertes Foto, falls vorhanden */
  recipes: { slug: string; recipe: Recipe | null; photo: Photo | null }[];
}

export const KEINE_ERGAENZUNG: Ergaenzung = { ingredients: [], recipes: [] };

/** Mitgelieferte Inhalte plus Ergänzung. Einträge der Ergänzung haben Vorrang. */
export function baueKatalog(extra: Ergaenzung = KEINE_ERGAENZUNG): Katalog {
  const ingredients = new Map(ZUTATEN.map((z) => [z.id, z]));
  for (const i of extra.ingredients) ingredients.set(i.id, i);
  const recipes = new Map(REZEPTE.map((r) => [r.slug, r]));
  const photos = new Map<string, Photo>(Object.entries(bilder).map(([slug, b]) => [slug, { ...b, own: false, src: `/rezepte/${slug}` }]));
  for (const { slug, recipe, photo } of extra.recipes) {
    if (recipe) recipes.set(slug, recipe);
    else recipes.delete(slug);
    if (photo) photos.set(slug, photo);
  }
  return {
    recipes: [...recipes.values()],
    recipe: (slug) => recipes.get(slug),
    photo: (slug) => photos.get(slug),
    ingredients: [...ingredients.values()],
    ingredient(id) {
      const found = ingredients.get(id);
      if (!found) throw new Error(`Unbekannte Zutat: ${id}`);
      return found;
    },
    hasIngredient: (id) => ingredients.has(id),
    nutrients: (fdcId) => NAEHRWERTE[String(fdcId)],
  };
}

/** Nur die mitgelieferten Inhalte. Die App selbst nutzt useKatalog() oder ladeKatalog(). */
export const katalog = baueKatalog();
