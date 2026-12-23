"use client";

import { useMemo, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { today, useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { proposeDeductions } from "@/domain/kochen";
import { formatAmount } from "@/domain/mengen";
import type { Recipe } from "@/domain/types";
import { Sheet, Stepper } from "./ui";

/** Zeigt vor dem Speichern genau, was vom Vorrat abgeht. Einzelne Posten lassen sich abwählen. */
export function GekochtDialog({ recipe, servings, open, onClose, onDone }: { recipe: Recipe; servings: number; open: boolean; onClose: () => void; onDone?: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={`${recipe.originalName} gekocht?`}>
      <Inhalt recipe={recipe} initial={servings} onSaved={() => { onClose(); onDone?.(); }} />
    </Sheet>
  );
}

function Inhalt({ recipe, initial, onSaved }: { recipe: Recipe; initial: number; onSaved: () => void }) {
  const katalog = useKatalog();
  const { data } = useApp();
  const { confirmCooked } = useActions();
  const [servings, setServings] = useState(initial);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const deductions = useMemo(() => proposeDeductions(recipe, servings, data.pantry, katalog, today()), [recipe, servings, data.pantry, katalog]);
  const chosen = deductions.filter((d) => !skipped.has(d.item.id));

  const toggle = (id: string) => setSkipped((s) => { const next = new Set(s); if (!next.delete(id)) next.add(id); return next; });

  return (
    <div className="space-y-5 py-2">
      <div className="flex items-center justify-between gap-4"><span className="font-semibold">Gekochte Portionen</span><Stepper value={servings} onChange={setServings} label="Portionen" /></div>
      {deductions.length > 0 ? (
        <fieldset>
          <legend className="font-semibold">Vom Vorrat abziehen</legend>
          <ul className="mt-1 divide-y divide-linie">
            {deductions.map((d) => (
              <li key={d.item.id}>
                <label className="flex min-h-12 items-center gap-3 py-2">
                  <input type="checkbox" className="size-5 shrink-0 accent-kobalt" disabled={d.use === null} checked={d.use !== null && !skipped.has(d.item.id)} onChange={() => toggle(d.item.id)} />
                  <span className="grow font-medium">{d.item.name}</span>
                  <span className="text-right text-sm text-schiefer">
                    {d.use === null ? "Menge unbekannt, bleibt" : <>−{formatAmount(d.use, d.item.unit)}<br />{d.left === 0 ? "dann aufgebraucht" : `Rest ${formatAmount(d.left!, d.item.unit)}`}</>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : <p className="text-schiefer">Keine dieser Zutaten steht mit Menge in deinem Vorrat. Es wird nichts abgezogen.</p>}
      <button type="button" className="btn-primary w-full" disabled={saving} onClick={async () => { setSaving(true); if (await confirmCooked(recipe.slug, servings, chosen)) onSaved(); else setSaving(false); }}>
        {chosen.some((d) => d.use !== null) ? "Bestätigen und abziehen" : "Als gekocht speichern"}
      </button>
    </div>
  );
}
