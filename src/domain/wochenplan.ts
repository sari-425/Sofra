import { addDays } from "./datum";
import { mainProtein } from "./eignung";
import { isMeal, scoreRecipes, type Context, type Scored } from "./empfehlung";
import type { MealSlot, PlanEntry } from "./types";

/** Höchstens so viele warme Mahlzeiten mit rotem Fleisch je Woche füllt die Automatik ein. */
export const MAX_MEAT_PER_WEEK = 4;

export interface PlanOptions {
  /** Mittags Reste vom Vorabend einplanen, wenn sich das Gericht dafür eignet */
  leftovers: boolean;
  newId: () => string;
  /** Verschiebt die Auswahl, damit „Neu mischen“ andere Gerichte bringt */
  round?: number;
}

/**
 * Füllt nur leere Plätze. Regeln: kein Gericht doppelt, kein Fleisch an zwei Tagen nacheinander,
 * höchstens MAX_MEAT_PER_WEEK Fleischgerichte, Ablaufendes möglichst früh.
 */
export function fillWeek(days: string[], existing: PlanEntry[], ctx: Context, options: PlanOptions): PlanEntry[] {
  const { profile, katalog } = ctx;
  const inWeek = existing.filter((e) => days.includes(e.date));
  const all = [...inWeek];
  const created: PlanEntry[] = [];
  const add = (entry: PlanEntry) => (all.push(entry), created.push(entry), entry);
  const at = (date: string, slot: MealSlot) => all.find((e) => e.date === date && e.slot === slot);
  const proteinOf = (e: PlanEntry) => {
    const recipe = katalog.recipe(e.recipeSlug);
    return recipe ? mainProtein(recipe, katalog) : "vegetarisch";
  };

  const meals = scoreRecipes(ctx, katalog.recipes.filter(isMeal));
  const breakfasts = scoreRecipes(ctx, katalog.recipes.filter((r) => r.category === "fruehstueck"));

  const pick = (pool: Scored[], date: string): string | undefined => {
    const used = new Set(all.map((e) => e.recipeSlug));
    const neighbours = [addDays(date, -1), date, addDays(date, 1)];
    const cooked = all.filter((e) => e.leftoverOf === null);
    const meatNearby = cooked.some((e) => neighbours.includes(e.date) && proteinOf(e) === "fleisch");
    const meatCount = cooked.filter((e) => proteinOf(e) === "fleisch").length;
    const categories = cooked.filter((e) => neighbours.includes(e.date)).map((e) => katalog.recipe(e.recipeSlug)?.category);
    const early = days.length - days.indexOf(date);
    const candidates = pool
      .filter((s) => !used.has(s.recipe.slug))
      .filter((s) => mainProtein(s.recipe, katalog) !== "fleisch" || (!meatNearby && meatCount < MAX_MEAT_PER_WEEK))
      .map((s) => ({
        slug: s.recipe.slug,
        score: s.score + s.expiring.length * early - (categories.includes(s.recipe.category) ? 12 : 0),
      }))
      .sort((a, b) => b.score - a.score);
    const round = options.round ?? 0;
    return candidates[round === 0 ? 0 : (round * 3 + days.indexOf(date)) % Math.min(8, Math.max(1, candidates.length))]?.slug;
  };

  for (const date of days) {
    if (profile.planBreakfast && !at(date, "fruehstueck") && breakfasts.length > 0) {
      // Beim Frühstück darf sich etwas wiederholen, nur nicht an zwei Tagen hintereinander.
      const i = (days.indexOf(date) + (options.round ?? 0)) % breakfasts.length;
      add({ id: options.newId(), date, slot: "fruehstueck", recipeSlug: breakfasts[i]!.recipe.slug, servings: profile.cookFor, leftoverOf: null });
    }
    if (!at(date, "mittag")) {
      const evening = all.find((e) => e.date === addDays(date, -1) && e.slot === "abend" && e.leftoverOf === null);
      const recipe = evening && katalog.recipe(evening.recipeSlug);
      // Nicht jeden Tag Reste: höchstens jeden zweiten Mittag.
      const yesterdayLeftover = all.some((e) => e.date === addDays(date, -1) && e.slot === "mittag" && e.leftoverOf);
      if (options.leftovers && evening && recipe?.goodAsLeftover && !yesterdayLeftover) {
        add({ id: options.newId(), date, slot: "mittag", recipeSlug: evening.recipeSlug, servings: profile.cookFor, leftoverOf: evening.id });
      } else {
        const slug = pick(meals, date);
        if (slug) add({ id: options.newId(), date, slot: "mittag", recipeSlug: slug, servings: profile.cookFor, leftoverOf: null });
      }
    }
    if (!at(date, "abend")) {
      const slug = pick(meals, date);
      if (slug) add({ id: options.newId(), date, slot: "abend", recipeSlug: slug, servings: profile.cookFor, leftoverOf: null });
    }
  }
  return created;
}

const SLOT_ORDER: MealSlot[] = ["fruehstueck", "mittag", "abend"];
const position = (e: Pick<PlanEntry, "date" | "slot">) => `${e.date}-${SLOT_ORDER.indexOf(e.slot)}`;

export type MoveResult = { ok: true; changed: PlanEntry[] } | { ok: false; reason: string };

/** Verschiebt einen Eintrag; ist das Ziel belegt, tauschen beide die Plätze. */
export function moveEntry(id: string, date: string, slot: MealSlot, plan: PlanEntry[]): MoveResult {
  const entry = plan.find((e) => e.id === id);
  if (!entry) return { ok: false, reason: "Dieser Eintrag ist nicht mehr vorhanden." };
  const target = plan.find((e) => e.date === date && e.slot === slot && e.id !== id);
  const changed: PlanEntry[] = [{ ...entry, date, slot }];
  if (target) changed.push({ ...target, date: entry.date, slot: entry.slot });

  const next = plan.map((e) => changed.find((c) => c.id === e.id) ?? e);
  const broken = next.some((e) => {
    const source = e.leftoverOf ? next.find((s) => s.id === e.leftoverOf) : undefined;
    return source !== undefined && position(e) <= position(source);
  });
  return broken ? { ok: false, reason: "Reste gibt es erst nach dem Kochen. Wähle einen späteren Platz." } : { ok: true, changed };
}

/** Beim Löschen eines Gerichts verschwinden auch die davon geplanten Reste. */
export function removeWithLeftovers(id: string, plan: PlanEntry[]): string[] {
  return [id, ...plan.filter((e) => e.leftoverOf === id).map((e) => e.id)];
}
