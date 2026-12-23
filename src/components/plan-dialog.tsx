"use client";

import { useState } from "react";
import { useKatalog } from "@/data/katalog";
import { newId, today } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { del, put } from "@/data/store";
import { addDays, formatDay } from "@/domain/datum";
import { MEAL_SLOTS, type MealSlot, type PlanEntry, type Recipe } from "@/domain/types";
import { removeWithLeftovers } from "@/domain/wochenplan";
import { SLOT_TEXT } from "@/lib/texte";
import { Sheet, ToggleChip } from "./ui";

export function PlanDialog({ recipe, servings, open, onClose }: { recipe: Recipe; servings: number; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={`${recipe.originalName} einplanen`}><Inhalt recipe={recipe} servings={servings} onClose={onClose} /></Sheet>;
}

function Inhalt({ recipe, servings, onClose }: { recipe: Recipe; servings: number; onClose: () => void }) {
  const katalog = useKatalog();
  const { data, commit, notify } = useApp();
  const [start] = useState(today);
  const [date, setDate] = useState(start);
  const [slot, setSlot] = useState<MealSlot>(recipe.category === "fruehstueck" ? "fruehstueck" : "abend");
  const occupied = data.plan.find((e) => e.date === date && e.slot === slot);

  async function save() {
    const entry: PlanEntry = { id: newId(), date, slot, recipeSlug: recipe.slug, servings, leftoverOf: null };
    const removed = occupied ? removeWithLeftovers(occupied.id, data.plan) : [];
    const old = data.plan.filter((e) => removed.includes(e.id));
    if (await commit([...removed.map((id) => del("plan", id)), put("plan", entry)])) {
      notify(`${recipe.originalName} steht am ${formatDay(date, { weekday: "long" })} im Plan.`, () => void commit([del("plan", entry.id), ...old.map((e) => put("plan", e))]));
      onClose();
    }
  }

  return (
    <div className="space-y-5 py-2">
      <fieldset><legend className="mb-2 font-semibold">Tag</legend>
        <div className="flex flex-wrap gap-2">{Array.from({ length: 8 }, (_, i) => addDays(start, i)).map((d, i) => <ToggleChip key={d} on={date === d} onClick={() => setDate(d)}>{i === 0 ? "Heute" : formatDay(d, { weekday: "short", day: "numeric", month: "numeric" })}</ToggleChip>)}</div>
      </fieldset>
      <fieldset><legend className="mb-2 font-semibold">Mahlzeit</legend>
        <div className="flex flex-wrap gap-2">{MEAL_SLOTS.map((s) => <ToggleChip key={s} on={slot === s} onClick={() => setSlot(s)}>{SLOT_TEXT[s]}</ToggleChip>)}</div>
      </fieldset>
      {occupied && <p className="rounded-2xl bg-senf-hell px-4 py-3 text-senf">Hier steht schon {katalog.recipe(occupied.recipeSlug)?.originalName ?? "ein Gericht"}. Es wird ersetzt.</p>}
      <button type="button" className="btn-primary w-full" onClick={() => void save()}>{occupied ? "Ersetzen" : "Einplanen"}</button>
    </div>
  );
}
