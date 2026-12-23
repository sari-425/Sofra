"use client";

import { useState, type FormEvent } from "react";
import { useKatalog } from "@/data/katalog";
import { newId, today } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { del, put } from "@/data/store";
import { joinNames } from "@/domain/begruendung";
import { parseIngredients } from "@/domain/texterkennung";
import type { PantryItem } from "@/domain/types";

/** Schnelleingabe: mehrere Lebensmittel in einem Satz. */
export function ZutatenEingabe({ label = "Was hast du da?", className = "" }: { label?: string; className?: string }) {
  const katalog = useKatalog();
  const { commit, notify } = useApp();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseIngredients(text, katalog).filter((p) => p.text.length <= 80);
    if (parsed.length === 0) return setError("Schreib zum Beispiel: Kartoffeln, 500 g Hackfleisch, 3 Paprika");
    if (parsed.some((p) => p.amount !== null && (p.amount <= 0 || p.amount > 100_000))) return setError("Eine der Mengen passt nicht. Bitte prüfe die Zahlen.");
    const items: PantryItem[] = parsed.map((p) => ({
      id: newId(), ingredientId: p.ingredient?.id ?? null, name: p.ingredient?.plural ?? p.text, category: p.ingredient?.category ?? "sonstiges",
      amount: p.amount, unit: p.unit, bestBefore: null, addedAt: today(),
    }));
    setError(null);
    if (!(await commit(items.map((i) => put("pantry", i))))) return;
    setText("");
    const unknown = items.filter((i) => !i.ingredientId).map((i) => i.name);
    notify(
      unknown.length > 0
        ? `Gespeichert. ${joinNames(unknown)} ${unknown.length === 1 ? "kommt" : "kommen"} in keinem Rezept vor.`
        : `${items.length === 1 ? items[0]!.name : `${items.length} Lebensmittel`} im Vorrat.`,
      () => void commit(items.map((i) => del("pantry", i.id))),
    );
  }

  return (
    <form onSubmit={submit} className={className}>
      <label htmlFor="schnelleingabe" className="font-semibold">{label}</label>
      <div className="mt-2 flex gap-2">
        <input id="schnelleingabe" className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Kartoffeln, 500 g Hackfleisch, 3 Paprika" autoComplete="off" enterKeyHint="done" aria-describedby={error ? "schnelleingabe-fehler" : undefined} aria-invalid={error !== null} />
        <button className="btn-secondary shrink-0">Hinzufügen</button>
      </div>
      {error && <p id="schnelleingabe-fehler" role="alert" className="mt-2 text-sm font-medium text-koralle-dunkel">{error}</p>}
    </form>
  );
}
