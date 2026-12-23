import { daysBetween } from "./datum";
import type { Katalog } from "./katalog";
import { gramsNeeded, toGrams } from "./mengen";
import type { PantryItem, Recipe } from "./types";

export type Freshness = "abgelaufen" | "bald" | "ok" | "unbekannt";
export const SOON_DAYS = 3;

export function freshness(item: PantryItem, today: string): Freshness {
  if (!item.bestBefore) return "unbekannt";
  const days = daysBetween(today, item.bestBefore);
  return days < 0 ? "abgelaufen" : days <= SOON_DAYS ? "bald" : "ok";
}

/** Verfügbare Gramm je Zutat. Infinity = vorhanden, Menge unbekannt. Abgelaufenes zählt nicht mit. */
export function stock(pantry: PantryItem[], katalog: Katalog, today: string): Map<string, number> {
  const result = new Map<string, number>();
  for (const item of pantry) {
    if (!item.ingredientId || !katalog.hasIngredient(item.ingredientId) || freshness(item, today) === "abgelaufen") continue;
    const grams = item.amount === null ? Infinity : toGrams(katalog.ingredient(item.ingredientId), item.amount, item.unit);
    if (grams !== null) result.set(item.ingredientId, (result.get(item.ingredientId) ?? 0) + grams);
  }
  return result;
}

export interface Need {
  ingredientId: string;
  /** null = nach Bedarf */
  grams: number | null;
}

/** Bedarf je Zutat, mehrere Zeilen derselben Zutat zusammengefasst. Ohne Wasser und Optionales. */
export function needs(recipe: Recipe, servings: number, katalog: Katalog): Need[] {
  const map = new Map<string, number | null>();
  for (const line of recipe.ingredients) {
    const ingredient = katalog.ingredient(line.ingredientId);
    if (line.optional || ingredient.free) continue;
    const grams = gramsNeeded(line, ingredient, recipe, servings);
    const before = map.get(line.ingredientId);
    map.set(line.ingredientId, before == null ? grams : before + (grams ?? 0));
  }
  return [...map].map(([ingredientId, grams]) => ({ ingredientId, grams }));
}

export interface Coverage {
  /** Zutaten, die ganz oder teilweise fehlen, ohne Salz und Pfeffer */
  missing: string[];
  /** Ausreichend vorhanden */
  available: string[];
  /** 0 bis 1 */
  ratio: number;
}

/** 5 % Toleranz: 480 g statt 500 g Mehl sollen kein Gericht verhindern. */
const TOLERANCE = 0.95;

export function coverage(recipe: Recipe, servings: number, available: Map<string, number>, katalog: Katalog): Coverage {
  const missing: string[] = [];
  const present: string[] = [];
  for (const need of needs(recipe, servings, katalog)) {
    if (katalog.ingredient(need.ingredientId).basic) continue;
    const have = available.get(need.ingredientId) ?? 0;
    const enough = need.grams === null ? have > 0 : have >= need.grams * TOLERANCE;
    (enough ? present : missing).push(need.ingredientId);
  }
  return { missing, available: present, ratio: present.length / Math.max(1, present.length + missing.length) };
}
