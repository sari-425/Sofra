"use client";

import Link from "next/link";
import { useState } from "react";
import { useKatalog } from "@/data/katalog";
import { useApp } from "@/data/provider";
import { formatDay } from "@/domain/datum";
import type { RecipeState } from "@/domain/types";
import { RezeptKarte } from "../rezeptkarte";
import { Empty, Loading, PageTitle, ToggleChip } from "../ui";

const TABS = [
  { id: "favoriten", label: "Favoriten", empty: "Noch keine Favoriten.", hint: "Tippe bei einem Rezept auf das Herz." },
  { id: "gemerkt", label: "Gemerkt", empty: "Noch nichts gemerkt.", hint: "Mit dem Lesezeichen merkst du dir Gerichte für später." },
  { id: "gekocht", label: "Gekocht", empty: "Noch nichts gekocht.", hint: "Nach dem Kochen erscheinen deine Gerichte hier." },
  { id: "notizen", label: "Notizen", empty: "Noch keine Notizen.", hint: "Auf jeder Rezeptseite kannst du dir etwas notieren." },
] as const;

export function Gespeichert() {
  const katalog = useKatalog();
  const { ready, data } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("favoriten");
  const info = TABS.find((t) => t.id === tab)!;
  const byState = (test: (s: RecipeState) => boolean) => data.recipeStates.filter(test).map((s) => ({ slug: s.id, hint: s.note && tab === "notizen" ? s.note : undefined }));
  const last = new Map([...data.history].sort((a, b) => a.cookedAt.localeCompare(b.cookedAt)).map((h) => [h.recipeSlug, h.cookedAt.slice(0, 10)]));
  const list = {
    favoriten: () => byState((s) => s.favorite),
    gemerkt: () => byState((s) => s.saved),
    gekocht: () => [
      ...[...last].sort((a, b) => b[1].localeCompare(a[1])).map(([slug, d]) => ({ slug, hint: `zuletzt ${formatDay(d, { day: "numeric", month: "short" })}` })),
      ...data.recipeStates.filter((s) => s.tried && !last.has(s.id)).map((s) => ({ slug: s.id, hint: undefined })),
    ],
    notizen: () => byState((s) => s.note.trim() !== ""),
  }[tab]().flatMap(({ slug, hint }) => { const recipe = katalog.recipe(slug); return recipe ? [{ recipe, hint }] : []; });

  return (
    <>
      <PageTitle>Gespeicherte Rezepte</PageTitle>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Ansicht">{TABS.map((t) => <ToggleChip key={t.id} on={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</ToggleChip>)}</div>
      {!ready ? <Loading /> : list.length === 0 ? (
        <Empty title={info.empty}>{info.hint}<br /><Link href="/entdecken" className="btn-secondary mt-4">Gerichte entdecken</Link></Empty>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {list.map(({ recipe, hint }) => <li key={recipe.slug}><RezeptKarte recipe={recipe} hint={tab === "gekocht" ? hint : undefined} />{tab === "notizen" && <p className="mt-2 line-clamp-4 rounded-2xl bg-white px-4 py-3 text-sm whitespace-pre-line">{hint}</p>}</li>)}
        </ul>
      )}
    </>
  );
}
