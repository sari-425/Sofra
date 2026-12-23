import type { Ingredient, Recipe } from "./types";

/** Lesezugriff auf Rezepte und Zutaten. Heute aus Dateien, später z. B. aus einer Datenbank. */
export interface Katalog {
  recipes: Recipe[];
  recipe(slug: string): Recipe | undefined;
  ingredients: Ingredient[];
  ingredient(id: string): Ingredient;
  hasIngredient(id: string): boolean;
  nutrients(fdcId: number): Nutrients | undefined;
}

/** Werte je 100 g */
export interface Nutrients {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}
