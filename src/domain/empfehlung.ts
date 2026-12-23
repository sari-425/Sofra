import { daysBetween } from "./datum";
import { activeMinutes, isSuitable, mainProtein } from "./eignung";
import type { Katalog } from "./katalog";
import { meetsGoal } from "./naehrwerte";
import type { AppData, Goal, Profile, Recipe, RecipeCategory } from "./types";
import { coverage, freshness, needs, stock, type Coverage } from "./vorrat";

/** Was als „Was koche ich heute?“ taugt. Beilagen und Desserts sind keine Antwort darauf. */
const MEAL_CATEGORIES: RecipeCategory[] = ["suppen", "hauptgerichte", "teiggerichte", "vegetarisch"];
export const isMeal = (recipe: Recipe) => MEAL_CATEGORIES.includes(recipe.category);

export interface Scored {
  recipe: Recipe;
  score: number;
  coverage: Coverage;
  /** Zutaten aus dem Vorrat, die bald ablaufen und hier verbraucht werden */
  expiring: string[];
  signals: Signals;
}

interface Signals {
  tasteMatch: boolean;
  likeMatch: boolean;
  goals: Goal[];
  withinTime: boolean;
  /** Tage seit dem letzten Kochen; null = noch nie */
  daysSinceCooked: number | null;
  timesCooked: number;
  rating: number | null;
}

export interface Context {
  data: Pick<AppData, "pantry" | "recipeStates" | "history">;
  profile: Profile;
  katalog: Katalog;
  today: string;
  /** Zeitlimit nur für diese Anfrage; undefined = Profil */
  maxMinutes?: number | null;
}

/** Punkte je Signal. Eine Stelle, damit die Gewichtung nachvollziehbar bleibt. */
const WEIGHTS = {
  coverage: 40, expiring: 12, expiringMax: 24, taste: 8, like: 8, goal: 6, time: 10, tooSlow: -25,
  ratingPerStar: 6, affinity: 10, cookedRecently: -40, cookedThisMonth: -15, cookedOften: -3,
} as const;

export function scoreRecipes(ctx: Context, recipes: Recipe[] = ctx.katalog.recipes): Scored[] {
  const { data, profile, katalog, today } = ctx;
  const available = stock(data.pantry, katalog, today);
  const soon = new Set(
    data.pantry.filter((i) => i.ingredientId && freshness(i, today) === "bald").map((i) => i.ingredientId as string),
  );
  const states = new Map(data.recipeStates.map((s) => [s.id, s]));
  const affinity = proteinAffinity(ctx);
  const limit = ctx.maxMinutes === undefined ? profile.maxMinutes : ctx.maxMinutes;

  return recipes
    .filter((r) => isSuitable(r, profile, katalog))
    // Mit 1 oder 2 Sternen bewertet: nicht mehr vorschlagen.
    .filter((r) => (states.get(r.slug)?.rating ?? 5) > 2)
    .map((recipe) => {
      const cover = coverage(recipe, profile.cookFor, available, katalog);
      const expiring = needs(recipe, profile.cookFor, katalog).map((n) => n.ingredientId).filter((id) => soon.has(id));
      const cooked = data.history.filter((h) => h.recipeSlug === recipe.slug);
      const last = cooked.map((h) => h.cookedAt.slice(0, 10)).sort().at(-1);
      const protein = mainProtein(recipe, katalog);
      const signals: Signals = {
        tasteMatch: recipe.tastes.some((t) => profile.tastes.includes(t)),
        likeMatch: protein !== "vegetarisch" && profile.likes.includes(protein),
        goals: profile.goals.filter((g) => meetsGoal(recipe, g, katalog)),
        withinTime: limit === null || activeMinutes(recipe) <= limit,
        daysSinceCooked: last ? daysBetween(last, today) : null,
        timesCooked: cooked.length,
        rating: states.get(recipe.slug)?.rating ?? null,
      };
      let score = cover.ratio * WEIGHTS.coverage + Math.min(expiring.length * WEIGHTS.expiring, WEIGHTS.expiringMax);
      if (signals.tasteMatch) score += WEIGHTS.taste;
      if (signals.likeMatch) score += WEIGHTS.like;
      score += signals.goals.length * WEIGHTS.goal;
      if (limit !== null) score += signals.withinTime ? WEIGHTS.time : WEIGHTS.tooSlow;
      if (signals.rating !== null) score += (signals.rating - 3) * WEIGHTS.ratingPerStar;
      score += (affinity.get(protein) ?? 0) * WEIGHTS.affinity;
      if (signals.daysSinceCooked !== null) {
        if (signals.daysSinceCooked < 10) score += WEIGHTS.cookedRecently;
        else if (signals.daysSinceCooked < 30) score += WEIGHTS.cookedThisMonth;
        score += Math.min(signals.timesCooked, 5) * WEIGHTS.cookedOften;
      }
      return { recipe, score, coverage: cover, expiring, signals };
    })
    .sort((a, b) => b.score - a.score || a.recipe.slug.localeCompare(b.recipe.slug));
}

/** Lernt aus Bewertungen, ob jemand eher Fleisch, Hähnchen, Fisch oder Vegetarisches mag: -1 bis 1. */
function proteinAffinity({ data, katalog }: Context): Map<string, number> {
  const ratings = new Map<string, number[]>();
  for (const state of data.recipeStates) {
    const recipe = katalog.recipe(state.id);
    if (!recipe || (state.rating === null && !state.favorite)) continue;
    const key = mainProtein(recipe, katalog);
    ratings.set(key, [...(ratings.get(key) ?? []), state.rating ?? 4]);
  }
  // Ein einzelnes Urteil soll nur wenig bewegen, deshalb + 2 im Nenner.
  return new Map([...ratings].map(([key, r]) => [key, r.reduce((s, x) => s + (x - 3) / 2, 0) / (r.length + 2)]));
}

export type SuggestionKind = "vorrat" | "wenig-fehlt" | "passt" | "ueberraschung";
export interface Suggestion extends Scored {
  kind: SuggestionKind;
}

export const FEW_MISSING = 4;

/**
 * Drei verschiedene Vorschläge: bestes Gericht aus dem Vorrat, wenig fehlt, Überraschung.
 * `round` wechselt bei jedem Klick auf „Überrasch mich!“ und blättert durch die besten Kandidaten.
 */
export function suggest(ctx: Context, round = 0): Suggestion[] {
  const scored = scoreRecipes(ctx, ctx.katalog.recipes.filter(isMeal));
  const used = new Set<string>();
  const result: Suggestion[] = [];
  const take = (kind: SuggestionKind, candidates: Scored[], pool: number, offset = 0) => {
    const free = candidates.filter((c) => !used.has(c.recipe.slug)).slice(0, pool);
    const pick = free[(round + offset) % Math.max(1, free.length)];
    if (!pick) return;
    used.add(pick.recipe.slug);
    result.push({ ...pick, kind });
  };

  const byCoverage = [...scored].sort((a, b) => b.coverage.ratio - a.coverage.ratio || b.score - a.score);
  const fromPantry = byCoverage.filter((s) => s.coverage.ratio >= 0.5 && s.signals.withinTime);
  if (fromPantry.length > 0) {
    // Nur Kandidaten, die dem besten nahekommen: Der erste Vorschlag muss wirklich zum Vorrat passen.
    const best = fromPantry[0]!.coverage.ratio;
    take("vorrat", fromPantry.filter((s) => s.coverage.ratio >= best - 0.1).sort((a, b) => b.score - a.score), 4);
  } else {
    take("passt", scored, 6);
  }

  const few = scored.filter((s) => s.coverage.missing.length >= 1 && s.coverage.missing.length <= FEW_MISSING && s.signals.withinTime);
  if (few.some((s) => !used.has(s.recipe.slug))) take("wenig-fehlt", few, 5);
  else take("passt", scored, 6, 1);

  const known = new Set([
    ...ctx.data.history.map((h) => h.recipeSlug),
    ...ctx.data.recipeStates.filter((s) => s.tried).map((s) => s.id),
  ]);
  const unknown = scored.filter((s) => !known.has(s.recipe.slug));
  // Tageszahl als Startpunkt: morgen gibt es eine andere Überraschung, heute bleibt sie stabil.
  take("ueberraschung", unknown.filter((s) => s.signals.withinTime), 12, daysBetween("2026-01-01", ctx.today) * 5);
  return result;
}
