"use client";

import { useMemo } from "react";
import { useKatalog } from "./katalog";
import { isoDay } from "@/domain/datum";
import { resolveSources, type ShoppingLine } from "@/domain/einkauf";
import type { Deduction } from "@/domain/kochen";
import { emptyRecipeState } from "@/domain/profil";
import type { PantryItem, Profile, RecipeState } from "@/domain/types";
import { useApp } from "./provider";
import { del, put, type Change } from "./store";

export const newId = () => crypto.randomUUID();
export const today = () => isoDay(new Date());

/** Alle Nutzeraktionen, die mehr als einen Datensatz betreffen oder rückgängig gemacht werden können. */
export function useActions() {
  const katalog = useKatalog();
  const { data, profile, commit, notify } = useApp();
  return useMemo(() => {
    const stateOf = (slug: string) => data.recipeStates.find((s) => s.id === slug) ?? emptyRecipeState(slug);
    const updateState = (slug: string, patch: Partial<RecipeState>) => commit([put("recipeStates", { ...stateOf(slug), ...patch })]);

    return {
      stateOf,
      updateState,
      saveProfile: (patch: Partial<Profile>) => commit([{ type: "profile", profile: { ...profile, ...patch } }]),

      async addToShopping(slug: string, servings: number) {
        const recipe = katalog.recipe(slug);
        const existing = data.shoppingSources.find((s) => s.recipeSlug === slug && s.planEntryId === null);
        const source = existing ? { ...existing, servings: existing.servings + servings } : { id: newId(), recipeSlug: slug, servings, planEntryId: null };
        if (await commit([put("shoppingSources", source)])) {
          notify(`${recipe?.originalName} steht auf der Einkaufsliste.`, () => void commit([existing ? put("shoppingSources", existing) : del("shoppingSources", source.id)]));
        }
      },

      /** Bestätigter Kochvorgang: Verlauf, Vorratsabzug und Einkaufsliste in einem Schritt. */
      async confirmCooked(slug: string, servings: number, deductions: Deduction[]) {
        const event = { id: newId(), recipeSlug: slug, cookedAt: new Date().toISOString(), servings };
        const changes: Change[] = [put("history", event), put("recipeStates", { ...stateOf(slug), tried: true })];
        const undo: Change[] = [del("history", event.id), put("recipeStates", stateOf(slug))];
        for (const { item, left } of deductions) {
          if (left === null) continue;
          changes.push(left === 0 ? del("pantry", item.id) : put("pantry", { ...item, amount: left }));
          undo.push(put("pantry", item));
        }
        // Gekocht heißt eingekauft: Sonst stünden die verbrauchten Zutaten wieder auf der Liste.
        const resolved = resolveSources(data).find((s) => s.recipeSlug === slug);
        const source = data.shoppingSources.find((s) => s.id === resolved?.id);
        if (source) {
          changes.push(del("shoppingSources", source.id));
          undo.push(put("shoppingSources", source));
        }
        const ok = await commit(changes);
        if (ok) notify("Guten Appetit! Das Gericht steht jetzt in deinem Verlauf.", () => void commit(undo));
        return ok;
      },

      /** Übernimmt Abgehaktes in den Vorrat. */
      async storePurchases(lines: ShoppingLine[]) {
        const changes: Change[] = [];
        const undo: Change[] = [];
        for (const line of lines) {
          const item: PantryItem = {
            id: newId(), ingredientId: line.ingredientId, name: line.name, category: line.category,
            amount: line.amount, unit: line.unit, bestBefore: null, addedAt: today(),
          };
          changes.push(put("pantry", item));
          undo.push(del("pantry", item.id));
          const manual = data.shoppingItems.find((i) => i.id === line.key);
          const override = data.shoppingOverrides.find((o) => o.id === line.key);
          if (manual) {
            changes.push(del("shoppingItems", manual.id));
            undo.push(put("shoppingItems", manual));
          }
          if (override) {
            changes.push(del("shoppingOverrides", override.id));
            undo.push(put("shoppingOverrides", override));
          }
        }
        if (await commit(changes)) {
          notify(lines.length === 1 ? "1 Artikel liegt jetzt im Vorrat." : `${lines.length} Artikel liegen jetzt im Vorrat.`, () => void commit(undo));
        }
      },
    };
  }, [data, profile, commit, notify, katalog]);
}
