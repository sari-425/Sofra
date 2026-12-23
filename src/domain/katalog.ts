import type { Ingredient, Recipe } from "./types";

/** Lesezugriff auf Rezepte und Zutaten, gleich ob sie aus dem Code oder aus der Datenbank stammen. */
export interface Katalog {
  recipes: Recipe[];
  recipe(slug: string): Recipe | undefined;
  photo(slug: string): Photo | undefined;
  ingredients: Ingredient[];
  ingredient(id: string): Ingredient;
  hasIngredient(id: string): boolean;
  nutrients(fdcId: number): Nutrients | undefined;
}

export interface Photo {
  /** Adresse ohne Breite und Endung, siehe bild-loader.ts */
  src: string;
  /** Selbst fotografiert: braucht keinen Bildnachweis. */
  own: boolean;
  artist: string;
  license: string;
  licenseUrl: string;
  source: string;
}

/** Werte je 100 g */
export interface Nutrients {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}
