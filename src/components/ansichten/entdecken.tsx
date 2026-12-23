"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { useApp } from "@/data/provider";
import { activeMinutes, canCookWith, isHaram, isSuitable, suitableDiets } from "@/domain/eignung";
import type { Katalog } from "@/domain/katalog";
import { meetsGoal } from "@/domain/naehrwerte";
import { normalize } from "@/domain/texterkennung";
import { DIETS, GOALS, RECIPE_CATEGORIES, type Diet, type Goal, type Recipe, type RecipeCategory } from "@/domain/types";
import { CATEGORY_TEXT, DIET_TEXT, DIFFICULTY_TEXT, GOAL_TEXT } from "@/lib/texte";
import { RezeptKarte } from "../rezeptkarte";
import { Empty, PageTitle, Sheet, ToggleChip } from "../ui";

const searchTexts = (katalog: Katalog) => new Map(
  katalog.recipes.map((r) => [
    r.slug,
    normalize([r.name, r.originalName, r.description, r.region?.name ?? "", ...r.ingredients.flatMap((l) => { const i = katalog.ingredient(l.ingredientId); return [i.name, i.plural, ...i.aliases]; })].join(" ")),
  ]),
);

const one = <T extends string>(value: string | null, allowed: readonly T[]): T | null => allowed.find((a) => a === value) ?? null;

export function Entdecken() {
  const katalog = useKatalog();
  const texts = useMemo(() => searchTexts(katalog), [katalog]);
  const { profile, ready } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);

  // Filter stehen in der Adresse: teilbar, und „Zurück“ stellt sie wieder her.
  const query = params.get("q") ?? "";
  const [text, setText] = useState(query);
  const category = one<RecipeCategory>(params.get("kategorie"), RECIPE_CATEGORIES);
  const diet = one<Diet>(params.get("ernaehrung"), DIETS);
  const goal = one<Goal>(params.get("ziel"), GOALS);
  const time = Number(params.get("zeit")) || null;
  const difficulty = Number(params.get("aufwand")) || null;
  const halal = params.get("halal") === "1";
  const showAll = params.get("alle") === "1";

  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key);
    router.replace(next.size > 0 ? `/entdecken?${next}` : "/entdecken", { scroll: false });
  };

  const { shown, hidden } = useMemo(() => {
    const words = normalize(text).split(" ").filter(Boolean);
    const matches = katalog.recipes.filter((r: Recipe) =>
      words.every((w) => texts.get(r.slug)!.includes(w)) &&
      (!category || r.category === category) &&
      (!diet || suitableDiets(r, katalog).includes(diet)) &&
      (!goal || meetsGoal(r, goal, katalog)) &&
      (!time || activeMinutes(r) <= time) &&
      (!difficulty || r.difficulty === difficulty) &&
      (!halal || !isHaram(r, katalog)),
    );
    const suitable = matches.filter((r) => isSuitable(r, profile, katalog));
    return { shown: showAll ? matches : suitable, hidden: matches.length - suitable.length };
  }, [text, category, diet, goal, time, difficulty, halal, profile, showAll, katalog, texts]);

  const filterCount = [diet, goal, time, difficulty, halal].filter(Boolean).length;
  const reset = () => { setText(""); router.replace("/entdecken", { scroll: false }); };

  return (
    <>
      <PageTitle>Gerichte entdecken</PageTitle>
      <div className="flex gap-2">
        <input type="search" className="field" aria-label="Gericht oder Zutat suchen" placeholder="Gericht oder Zutat" value={text} maxLength={80}
          onChange={(e) => { setText(e.target.value); set({ q: e.target.value }); }} />
        <button type="button" className="btn-secondary shrink-0" onClick={() => setFilterOpen(true)}>
          <SlidersHorizontal size={18} aria-hidden /> Filter{filterCount > 0 && ` (${filterCount})`}
        </button>
      </div>
      <div className="scroll-row -mx-5 mt-4 px-5 py-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Kategorie">
        <ToggleChip on={!category} onClick={() => set({ kategorie: null })}>Alle</ToggleChip>
        {RECIPE_CATEGORIES.map((c) => <span key={c} className="shrink-0"><ToggleChip on={category === c} onClick={() => set({ kategorie: category === c ? null : c })}>{CATEGORY_TEXT[c]}</ToggleChip></span>)}
      </div>

      {ready && (
        <p className="mt-5 flex flex-wrap items-center gap-x-3 text-schiefer" role="status">
          {shown.length === 1 ? "1 Gericht" : `${shown.length} Gerichte`}
          {hidden > 0 && (
            <button type="button" className="min-h-11 font-semibold text-kobalt underline" onClick={() => set({ alle: showAll ? null : "1" })}>
              {showAll ? "Nur Gerichte zeigen, die zu meinem Profil passen" : `${hidden} ausgeblendet, weil sie nicht zu deinem Profil passen. Zeigen`}
            </button>
          )}
        </p>
      )}
      {ready && shown.length === 0 ? (
        <div className="mt-4"><Empty title="Dazu haben wir nichts gefunden."><button type="button" className="btn-secondary mt-3" onClick={reset}>Suche und Filter zurücksetzen</button></Empty></div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((r) => <li key={r.slug}><RezeptKarte recipe={r} hint={showAll && !isSuitable(r, profile, katalog) ? (canCookWith(r, profile) ? "passt nicht zum Profil" : "Gerät fehlt") : undefined} /></li>)}
        </ul>
      )}

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter">
        <div className="space-y-6 py-2">
          <Gruppe title="Zeit für Vorbereiten und Kochen">
            {[30, 45, 60].map((t) => <ToggleChip key={t} on={time === t} onClick={() => set({ zeit: time === t ? null : String(t) })}>Bis {t} Min.</ToggleChip>)}
          </Gruppe>
          <Gruppe title="Ernährung">
            {DIETS.filter((d) => d !== "alles").map((d) => <ToggleChip key={d} on={diet === d} onClick={() => set({ ernaehrung: diet === d ? null : d })}>{DIET_TEXT[d]}</ToggleChip>)}
            <ToggleChip on={halal} onClick={() => set({ halal: halal ? null : "1" })}>Halal</ToggleChip>
          </Gruppe>
          {halal && <p className="-mt-3 text-sm text-schiefer">Zeigt Gerichte ohne Schweinefleisch und Alkohol. Ob Fleisch und Käse halal sind, entscheidet das Siegel auf der Packung.</p>}
          <Gruppe title="Ernährungsziel">
            {GOALS.map((g) => <ToggleChip key={g} on={goal === g} onClick={() => set({ ziel: goal === g ? null : g })}>{GOAL_TEXT[g]}</ToggleChip>)}
          </Gruppe>
          <Gruppe title="Aufwand">
            {([1, 2, 3] as const).map((d) => <ToggleChip key={d} on={difficulty === d} onClick={() => set({ aufwand: difficulty === d ? null : String(d) })}>{DIFFICULTY_TEXT[d]}</ToggleChip>)}
          </Gruppe>
          <div className="flex gap-2">
            <button type="button" className="btn-primary grow" onClick={() => setFilterOpen(false)}>{shown.length === 1 ? "1 Gericht zeigen" : `${shown.length} Gerichte zeigen`}</button>
            <button type="button" className="btn-quiet" onClick={reset}>Zurücksetzen</button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

function Gruppe({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset><legend className="mb-2 font-semibold">{title}</legend><div className="flex flex-wrap gap-2">{children}</div></fieldset>;
}
