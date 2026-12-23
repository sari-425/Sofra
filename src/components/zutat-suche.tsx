"use client";

import { useId, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { findIngredients } from "@/domain/texterkennung";
import type { Ingredient } from "@/domain/types";

/** Textfeld mit Trefferliste aus dem Zutatenkatalog. */
export function ZutatSuche({ label, value, onChange, onPick, withFree = false }: { label: string; value: string; onChange: (text: string) => void; onPick: (ingredient: Ingredient) => void; /** auch Leitungswasser anbieten */ withFree?: boolean }) {
  const katalog = useKatalog();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const hits = open ? findIngredients(value, katalog, 6, withFree) : [];
  const pick = (ingredient: Ingredient) => {
    setOpen(false);
    setActive(-1);
    onPick(ingredient);
  };
  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      <input
        id={id} className="field" role="combobox" autoComplete="off" maxLength={80} value={value}
        aria-expanded={hits.length > 0} aria-controls={`${id}-liste`} aria-autocomplete="list" aria-activedescendant={hits[active] ? `${id}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (hits.length === 0) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((active + 1) % hits.length); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((active - 1 + hits.length) % hits.length); }
          if (e.key === "Enter" && hits[active]) { e.preventDefault(); pick(hits[active]); }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        }}
      />
      <ul id={`${id}-liste`} role="listbox" aria-label="Treffer" hidden={hits.length === 0} className="mt-1 overflow-hidden rounded-2xl border border-linie bg-white">
        {hits.map((i, n) => (
          <li key={i.id} id={`${id}-${n}`} role="option" aria-selected={n === active} className="flex min-h-11 cursor-pointer items-center px-4 py-2 hover:bg-kobalt-hell aria-selected:bg-kobalt-hell"
            // Der Fokus bleibt im Eingabefeld, sonst verschwände die Liste vor dem Klick.
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}>{i.name}</li>
        ))}
      </ul>
    </div>
  );
}
