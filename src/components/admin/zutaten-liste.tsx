"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { normalize } from "@/domain/texterkennung";
import type { Ingredient } from "@/domain/types";
import { ALLERGEN_TEXT, SHOPPING_TEXT } from "@/lib/texte";
import { Empty } from "../ui";

export function ZutatenListe({ rows }: { rows: Pick<Ingredient, "id" | "name" | "allergens" | "category">[] }) {
  const [text, setText] = useState("");
  const shown = rows.filter((r) => normalize(r.name).includes(normalize(text)));
  return (
    <>
      <input type="search" className="field" aria-label="Zutaten suchen" placeholder="Zutat suchen" value={text} onChange={(e) => setText(e.target.value)} />
      <p className="mt-5 mb-2 text-schiefer" aria-live="polite">{shown.length === 1 ? "1 Zutat" : `${shown.length} Zutaten`}</p>
      {shown.length === 0 ? <Empty title="Nichts gefunden" /> : (
        <ul className="card divide-y divide-linie overflow-hidden">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/zutaten/${r.id}`} className="flex min-h-14 items-center gap-4 px-4 py-2 hover:bg-kobalt-hell">
                <span className="flex-1"><span className="block font-semibold">{r.name}</span><span className="block text-sm text-schiefer">{SHOPPING_TEXT[r.category]}{r.allergens.length > 0 && `, enthält ${r.allergens.map((a) => ALLERGEN_TEXT[a]).join(", ")}`}</span></span>
                <ChevronRight size={20} className="shrink-0 text-schiefer" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
