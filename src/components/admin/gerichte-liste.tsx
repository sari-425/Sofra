"use client";

import { ChevronRight, ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { normalize } from "@/domain/texterkennung";
import type { RecipeCategory } from "@/domain/types";
import { CATEGORY_TEXT } from "@/lib/texte";
import { Empty, ToggleChip } from "../ui";

export interface GerichtZeile {
  slug: string;
  name: string;
  originalName: string;
  category: RecipeCategory;
  checked: boolean;
  photo: string | null;
  status: "live" | "geaendert" | "entwurf" | "ausgeblendet";
}

const STATUS = {
  live: ["Veröffentlicht", "bg-tuerkis-hell text-tuerkis"],
  geaendert: ["Änderung noch nicht veröffentlicht", "bg-senf-hell text-senf"],
  entwurf: ["Entwurf", "bg-senf-hell text-senf"],
  ausgeblendet: ["Ausgeblendet", "bg-linie text-tinte"],
} as const;

const FILTER = {
  offen: ["Entwürfe und Änderungen", (r: GerichtZeile) => r.status === "entwurf" || r.status === "geaendert"],
  foto: ["Ohne Foto", (r: GerichtZeile) => r.photo === null],
  ungeprueft: ["Ungeprüft", (r: GerichtZeile) => !r.checked],
  ausgeblendet: ["Ausgeblendet", (r: GerichtZeile) => r.status === "ausgeblendet"],
} as const;

export function GerichteListe({ rows }: { rows: GerichtZeile[] }) {
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<keyof typeof FILTER | null>(null);
  const words = normalize(text).split(" ").filter(Boolean);
  const shown = rows.filter((r) => (!filter || FILTER[filter][1](r)) && words.every((w) => normalize(`${r.originalName} ${r.name}`).includes(w)));
  return (
    <>
      <input type="search" className="field" aria-label="Gerichte suchen" placeholder="Gericht suchen" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(FILTER) as (keyof typeof FILTER)[]).map((key) => (
          <ToggleChip key={key} on={filter === key} onClick={() => setFilter(filter === key ? null : key)}>{FILTER[key][0]} ({rows.filter(FILTER[key][1]).length})</ToggleChip>
        ))}
      </div>
      <p className="mt-5 mb-2 text-schiefer" aria-live="polite">{shown.length === 1 ? "1 Gericht" : `${shown.length} Gerichte`}</p>
      {shown.length === 0 ? <Empty title="Nichts gefunden" /> : (
        <ul className="card divide-y divide-linie overflow-hidden">
          {shown.map((r) => (
            <li key={r.slug}>
              <Link href={`/admin/gerichte/${r.slug}`} className="flex items-center gap-4 px-4 py-3 hover:bg-kobalt-hell">
                <span className="relative flex aspect-4/3 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linie text-schiefer">
                  {r.photo ? <Image src={r.photo} alt="" fill sizes="80px" className="object-cover" /> : <><ImageOff size={20} aria-hidden /><span className="sr-only">Ohne Foto</span></>}
                </span>
                <span className="min-w-0 flex-1">
                  <span lang="tr" className="block font-display text-lg leading-tight font-bold">{r.originalName}</span>
                  <span className="block text-sm text-schiefer">{r.name && `${r.name}, `}{CATEGORY_TEXT[r.category]}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold">
                    <span className={`rounded-full px-2.5 py-1 ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                    {r.checked && <span className="rounded-full bg-kobalt-hell px-2.5 py-1 text-kobalt">Geprüft</span>}
                  </span>
                </span>
                <ChevronRight size={20} className="shrink-0 text-schiefer" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
