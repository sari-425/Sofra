import type { Ingredient, Recipe, RecipeIngredient, Unit } from "./types";

/** Rechnet in Gramm um; null, wenn die Einheit für diese Zutat nicht umrechenbar ist. */
export function toGrams(ingredient: Ingredient, amount: number, unit: Unit): number | null {
  const factor = ingredient.grams[unit];
  return factor === undefined ? null : amount * factor;
}

export function fromGrams(ingredient: Ingredient, grams: number, unit: Unit): number | null {
  const factor = ingredient.grams[unit];
  return factor === undefined ? null : grams / factor;
}

/** Einheiten, die für diese Zutat angeboten werden, Einkaufseinheit zuerst. */
export function unitsFor(ingredient: Ingredient): Unit[] {
  const all = (Object.keys(ingredient.grams) as Unit[]).filter((u) => u !== "Prise");
  return [ingredient.shopUnit, ...all.filter((u) => u !== ingredient.shopUnit)];
}

export function scale(amount: number, fromServings: number, toServings: number): number {
  return (amount * toServings) / fromServings;
}

/** Bedarf einer Zutatenzeile in Gramm bei gegebener Portionszahl; null = nach Bedarf. */
export function gramsNeeded(line: RecipeIngredient, ingredient: Ingredient, recipe: Recipe, servings: number): number | null {
  if (line.amount === null) return null;
  return toGrams(ingredient, scale(line.amount, recipe.servings, servings), line.unit);
}

const COUNTABLE = new Set<Unit>(["Stück", "Zehe", "Bund", "Dose", "Packung", "Scheibe", "Blatt", "Zweig"]);
export const isCountable = (unit: Unit) => COUNTABLE.has(unit);

/** Menge zum Einkaufen: Stückzahlen aufrunden, Gewichte auf handliche Schritte aufrunden. */
export function shopAmount(ingredient: Ingredient, grams: number): { amount: number; unit: Unit } {
  const unit = ingredient.shopUnit;
  const raw = grams / (ingredient.grams[unit] ?? 1);
  // Rundungsrauschen wie 5,0000001 soll nicht zu 6 Zwiebeln führen.
  const up = (value: number, step: number) => Math.ceil(value / step - 1e-6) * step;
  if (isCountable(unit)) return { amount: Math.max(1, up(raw, 1)), unit };
  const step = raw < 20 ? 1 : raw < 100 ? 5 : raw < 500 ? 10 : 50;
  return { amount: up(raw, step), unit };
}

const FRACTIONS: [number, string][] = [[0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"]];

/** Küchentaugliche Zahl: „1 ½“ bei Löffeln und Stücken, „1,3“ bei Litern, ganze Gramm. */
export function formatAmount(amount: number, unit: Unit): string {
  if (unit === "g" && amount >= 1000) return `${formatDecimal(amount / 1000, 2)} kg`;
  if (unit === "ml" && amount >= 1000) return `${formatDecimal(amount / 1000, 2)} l`;
  if (unit === "g" || unit === "ml") return `${formatDecimal(amount, amount < 10 ? 1 : 0)} ${unit}`;
  if (unit === "kg" || unit === "l") {
    if (amount < 1) return `${formatDecimal(amount * 1000, 0)} ${unit === "kg" ? "g" : "ml"}`;
    return `${formatDecimal(amount, 2)} ${unit}`;
  }
  const label = unit === "Packung" && amount > 1 ? "Packungen" : unit === "Blatt" && amount > 1 ? "Blätter" : unit === "Zehe" && amount > 1 ? "Zehen" : unit;
  return `${formatFraction(amount)} ${label}`;
}

function formatFraction(amount: number): string {
  const whole = Math.floor(amount + 0.04);
  const rest = amount - whole;
  if (rest < 0.08) return String(Math.max(whole, 0)) === "0" ? "1 kleine Menge" : String(whole);
  if (rest > 0.92) return String(whole + 1);
  const [, symbol] = FRACTIONS.reduce((best, f) => (Math.abs(f[0] - rest) < Math.abs(best[0] - rest) ? f : best));
  return whole > 0 ? `${whole} ${symbol}` : symbol;
}

export function formatDecimal(value: number, digits: number): string {
  return value.toLocaleString("de-DE", { maximumFractionDigits: digits });
}

/** Name passend zur Menge, z. B. „1 Zwiebel“, aber „3 Zwiebeln“. */
export function nameFor(ingredient: Ingredient, amount: number | null, unit: Unit): string {
  return unit === "Stück" && amount !== null && amount <= 1 ? ingredient.name : ingredient.plural;
}
