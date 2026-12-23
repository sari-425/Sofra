import type { Katalog, Nutrients } from "./katalog";
import { gramsNeeded } from "./mengen";
import type { Goal, Recipe } from "./types";

/** Bis zu diesem Gewichtsanteil dürfen Zutaten ohne Nährwertdaten fehlen (Gewürze, Mark). */
const MAX_UNKNOWN_SHARE = 0.03;

/**
 * Richtwerte je Portion aus den rohen Zutaten.
 * null, sobald die Rechnung nicht belastbar ist: Frittieröl oder zu viele Zutaten ohne Daten.
 */
export function nutritionPerServing(recipe: Recipe, katalog: Katalog): Nutrients | null {
  const sum: Nutrients = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
  let total = 0;
  let unknown = 0;
  for (const line of recipe.ingredients) {
    if (line.frying) return null;
    if (line.optional) continue;
    const ingredient = katalog.ingredient(line.ingredientId);
    if (ingredient.free) continue;
    const grams = gramsNeeded(line, ingredient, recipe, 1);
    if (grams === null) continue;
    total += grams;
    const per100 = ingredient.fdcId === null ? undefined : katalog.nutrients(ingredient.fdcId);
    if (!per100) {
      unknown += grams;
      continue;
    }
    for (const key of Object.keys(sum) as (keyof Nutrients)[]) sum[key] += (per100[key] * grams) / 100;
  }
  return total > 0 && unknown / total <= MAX_UNKNOWN_SHARE ? sum : null;
}

export function vegetableGrams(recipe: Recipe, katalog: Katalog): number {
  return recipe.ingredients.reduce((sum, line) => {
    const ingredient = katalog.ingredient(line.ingredientId);
    return ingredient.vegetable && !line.optional ? sum + (gramsNeeded(line, ingredient, recipe, 1) ?? 0) : sum;
  }, 0);
}

/**
 * Feste, nachvollziehbare Schwellen je Portion:
 * - proteinreich: mindestens 20 % der Energie aus Eiweiß (Schwelle aus EU-Verordnung 1924/2006)
 * - kalorienbewusst: höchstens 500 kcal
 * - low-carb: höchstens 25 g Kohlenhydrate
 * - gemuesereich: mindestens 200 g Gemüse
 */
export function meetsGoal(recipe: Recipe, goal: Goal, katalog: Katalog): boolean {
  if (goal === "gemuesereich") return vegetableGrams(recipe, katalog) >= 200;
  const n = nutritionPerServing(recipe, katalog);
  if (!n) return false;
  if (goal === "proteinreich") return (n.protein * 4) / n.kcal >= 0.2;
  if (goal === "kalorienbewusst") return n.kcal <= 500;
  return n.carbs <= 25;
}
