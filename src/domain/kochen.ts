import { freshness, needs } from "./vorrat";
import type { Katalog } from "./katalog";
import { fromGrams, toGrams } from "./mengen";
import type { PantryItem, Recipe } from "./types";

export interface Deduction {
  item: PantryItem;
  /** Verbrauch in der Einheit des Vorratseintrags; null = Menge unbekannt, bleibt unverändert */
  use: number | null;
  /** Rest nach Abzug; null = Menge unbekannt */
  left: number | null;
}

/**
 * Schlägt vor, was nach dem Kochen vom Vorrat abgeht. Verändert nichts:
 * Erst die Bestätigung des Nutzers führt den Abzug aus.
 * Was zuerst abläuft, wird zuerst verbraucht. Abgelaufenes bleibt außen vor.
 */
export function proposeDeductions(recipe: Recipe, servings: number, pantry: PantryItem[], katalog: Katalog, today: string): Deduction[] {
  const result: Deduction[] = [];
  for (const need of needs(recipe, servings, katalog)) {
    if (need.grams === null) continue;
    const ingredient = katalog.ingredient(need.ingredientId);
    let open = need.grams;
    const items = pantry
      .filter((i) => i.ingredientId === need.ingredientId && freshness(i, today) !== "abgelaufen")
      .sort((a, b) => (a.bestBefore ?? "9999").localeCompare(b.bestBefore ?? "9999"));
    for (const item of items) {
      if (open <= 0.001) break;
      if (item.amount === null) {
        result.push({ item, use: null, left: null });
        break;
      }
      const have = toGrams(ingredient, item.amount, item.unit);
      if (have === null) continue;
      const taken = Math.min(have, open);
      open -= taken;
      const use = fromGrams(ingredient, taken, item.unit) ?? 0;
      const left = item.amount - use;
      result.push({ item, use: round(use), left: left < 0.01 ? 0 : round(left) });
    }
  }
  return result;
}

const round = (n: number) => Math.round(n * 100) / 100;
