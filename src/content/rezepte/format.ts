import type { Appliance, Recipe, RecipeIngredient, RecipeStep, Unit } from "@/domain/types";

interface LineOptions {
  optional?: boolean;
  frying?: boolean;
}

/** [Zutat, Menge, Einheit, Hinweis, Optionen] oder eine Zwischenüberschrift */
type Line = string | [id: string, amount: number | null, unit: Unit, note?: string, options?: LineOptions];
/** Text oder [Text, Timer in Minuten] */
type Step = string | [text: string, minutes: number];

type Defaults = "cuisine" | "region" | "restMinutes" | "applianceNotes" | "family" | "classic" | "goodAsLeftover" | "addedAt" | "review";

export type RecipeSource = Omit<Recipe, Defaults | "ingredients" | "steps" | "equipment"> &
  Partial<Pick<Recipe, Defaults>> & {
    ingredients: Line[];
    steps: Step[];
    equipment?: Appliance[][];
  };

const HERD: Appliance[][] = [["herd"]];

/** Übersetzt die kompakte Schreibweise der Rezeptdateien in das Datenmodell. */
export function rezept(source: RecipeSource): Recipe {
  let group: string | undefined;
  const ingredients: RecipeIngredient[] = [];
  for (const line of source.ingredients) {
    if (typeof line === "string") {
      group = line;
      continue;
    }
    const [ingredientId, amount, unit, note, options] = line;
    ingredients.push({
      ingredientId, amount, unit,
      optional: options?.optional ?? false,
      frying: options?.frying ?? false,
      ...(note ? { note } : {}),
      ...(group ? { group } : {}),
    });
  }
  const steps: RecipeStep[] = source.steps.map((s) =>
    typeof s === "string" ? { text: s } : { text: s[0], timerMinutes: s[1] },
  );
  return {
    cuisine: "tuerkisch",
    region: null,
    restMinutes: 0,
    applianceNotes: {},
    family: false,
    classic: false,
    goodAsLeftover: false,
    addedAt: "2026-12-23",
    review: "ungeprueft",
    ...source,
    equipment: source.equipment ?? HERD,
    ingredients,
    steps,
  };
}
