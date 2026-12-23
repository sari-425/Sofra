import { katalog } from "@/content/katalog";
import type { Context } from "@/domain/empfehlung";
import { DEFAULT_PROFILE, EMPTY_DATA } from "@/domain/profil";
import type { AppData, PantryItem, Profile, Unit } from "@/domain/types";

export const TODAY = "2026-12-23";

let counter = 0;
export const newId = () => `id-${++counter}`;

export function item(ingredientId: string, amount: number | null, unit: Unit, bestBefore: string | null = null): PantryItem {
  const z = katalog.ingredient(ingredientId);
  return { id: newId(), ingredientId, name: z.name, category: z.category, amount, unit, bestBefore, addedAt: TODAY };
}

export const profile = (p: Partial<Profile> = {}): Profile => ({ ...DEFAULT_PROFILE, cookFor: 4, ...p });
export const data = (d: Partial<AppData> = {}): AppData => ({ ...EMPTY_DATA, ...d });
export const ctx = (d: Partial<AppData> = {}, p: Partial<Profile> = {}): Context => ({ data: data(d), profile: profile(p), katalog, today: TODAY });

/** Vorrat, der genau für ein Rezept reicht, ohne die genannten Zutaten. */
export function pantryFor(slug: string, without: string[] = []): PantryItem[] {
  const recipe = katalog.recipe(slug)!;
  return recipe.ingredients
    .filter((l) => !without.includes(l.ingredientId) && l.amount !== null)
    .map((l) => item(l.ingredientId, (l.amount! * 4) / recipe.servings, l.unit));
}
