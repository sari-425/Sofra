import type { Katalog, Nutrients } from "@/domain/katalog";
import naehrwerte from "./naehrwerte.json";
import { REZEPTE, REZEPT_NACH_SLUG } from "./rezepte";
import { ZUTATEN, ZUTAT_NACH_ID } from "./zutaten";

const NAEHRWERTE: Record<string, Nutrients> = naehrwerte;

export const katalog: Katalog = {
  recipes: REZEPTE,
  recipe: (slug) => REZEPT_NACH_SLUG.get(slug),
  ingredients: ZUTATEN,
  ingredient(id) {
    const found = ZUTAT_NACH_ID.get(id);
    if (!found) throw new Error(`Unbekannte Zutat: ${id}`);
    return found;
  },
  hasIngredient: (id) => ZUTAT_NACH_ID.has(id),
  nutrients: (fdcId) => NAEHRWERTE[String(fdcId)],
};
