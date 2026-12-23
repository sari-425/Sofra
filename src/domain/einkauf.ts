import type { Katalog } from "./katalog";
import { shopAmount } from "./mengen";
import type { AppData, ManualShoppingItem, PlanEntry, ShoppingCategory, ShoppingOverride, ShoppingSource, Unit } from "./types";
import { SHOPPING_CATEGORIES } from "./types";
import { needs, stock } from "./vorrat";

export interface ShoppingLine {
  key: string;
  kind: "rezept" | "manuell";
  ingredientId: string | null;
  name: string;
  category: ShoppingCategory;
  /** null = nach Bedarf */
  amount: number | null;
  unit: Unit;
  checked: boolean;
  /** Vom Nutzer geänderte Menge */
  edited: boolean;
  /** Fehlende Gramm (nur Rezeptzeilen) */
  grams: number;
  recipeSlugs: string[];
}

type ShoppingData = Pick<AppData, "pantry" | "plan" | "shoppingSources" | "shoppingItems" | "shoppingOverrides">;

/**
 * Berechnet die Einkaufsliste jedes Mal neu aus Rezepten, Vorrat und Änderungen des Nutzers.
 * Dadurch kann derselbe Vorrat nie doppelt abgezogen werden.
 */
export function shoppingLines(data: ShoppingData, katalog: Katalog, today: string): ShoppingLine[] {
  const demand = new Map<string, { grams: number; recipes: Set<string> }>();
  for (const source of resolveSources(data)) {
    const recipe = katalog.recipe(source.recipeSlug);
    if (!recipe) continue;
    for (const need of needs(recipe, source.servings, katalog)) {
      const entry = demand.get(need.ingredientId) ?? { grams: 0, recipes: new Set<string>() };
      entry.grams += need.grams ?? 0;
      entry.recipes.add(recipe.slug);
      demand.set(need.ingredientId, entry);
    }
  }

  const available = stock(data.pantry, katalog, today);
  const overrides = new Map(data.shoppingOverrides.map((o) => [o.id, o]));
  const lines: ShoppingLine[] = [];
  for (const [id, { grams, recipes }] of demand) {
    const have = available.get(id) ?? 0;
    const missing = grams - have;
    if (grams > 0 ? missing <= 0.01 : have > 0) continue;
    const ingredient = katalog.ingredient(id);
    const override = validOverride(overrides.get(id), missing);
    if (override?.removed) continue;
    const computed = grams > 0 ? shopAmount(ingredient, missing) : { amount: null, unit: ingredient.shopUnit };
    const amount = override?.amount ?? computed.amount;
    lines.push({
      key: id, kind: "rezept", ingredientId: id,
      name: computed.unit === "Stück" && amount === 1 ? ingredient.name : ingredient.plural,
      category: ingredient.category, amount, unit: computed.unit,
      checked: override?.checked ?? false, edited: override?.amount != null,
      grams: missing, recipeSlugs: [...recipes],
    });
  }
  for (const item of data.shoppingItems) lines.push(manualLine(item));
  return lines.sort(
    (a, b) => SHOPPING_CATEGORIES.indexOf(a.category) - SHOPPING_CATEGORIES.indexOf(b.category) || a.name.localeCompare(b.name, "de"),
  );
}

/** Steigt der Bedarf nach einer Änderung, gilt sie nicht mehr. Sonst würde zu wenig eingekauft. */
function validOverride(override: ShoppingOverride | undefined, missing: number): ShoppingOverride | undefined {
  return override && missing <= override.baseGrams + 0.01 ? override : undefined;
}

function manualLine(item: ManualShoppingItem): ShoppingLine {
  return {
    key: item.id, kind: "manuell", ingredientId: item.ingredientId, name: item.name, category: item.category,
    amount: item.amount, unit: item.unit, checked: item.checked, edited: false, grams: 0, recipeSlugs: [],
  };
}

/** Planeinträge folgen dem aktuellen Wochenplan: geänderte Portionen gelten sofort, Gelöschtes entfällt. */
export function resolveSources(data: Pick<AppData, "plan" | "shoppingSources">): ShoppingSource[] {
  return data.shoppingSources.flatMap((source) => {
    if (source.planEntryId === null) return [source];
    const entry = data.plan.find((e) => e.id === source.planEntryId);
    return entry ? [{ ...source, recipeSlug: entry.recipeSlug, servings: totalServings(entry, data.plan) }] : [];
  });
}

/** Quellen für einen Wochenplan. Reste werden beim Ursprungsgericht mitgerechnet. */
export function sourcesFromPlan(entries: PlanEntry[], allEntries: PlanEntry[], newId: () => string): ShoppingSource[] {
  return entries
    .filter((e) => e.leftoverOf === null)
    .map((e) => ({ id: newId(), recipeSlug: e.recipeSlug, servings: totalServings(e, allEntries), planEntryId: e.id }));
}

/** Portionen, die tatsächlich gekocht werden: eigene plus geplante Reste. */
export function totalServings(entry: PlanEntry, all: PlanEntry[]): number {
  return all.filter((e) => e.leftoverOf === entry.id).reduce((sum, e) => sum + e.servings, entry.servings);
}
