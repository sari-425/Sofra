"use client";

import { Clock, Dices } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { today } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { explain } from "@/domain/begruendung";
import { activeMinutes, isSuitable, totalMinutes } from "@/domain/eignung";
import { isMeal, scoreRecipes, suggest, type Suggestion, type SuggestionKind } from "@/domain/empfehlung";
import type { Recipe } from "@/domain/types";
import { minutesText } from "@/lib/texte";
import { Bild } from "../bild";
import { Regal } from "../rezeptkarte";
import { ToggleChip } from "../ui";
import { ZutatenEingabe } from "../zutaten-eingabe";

const KIND_TEXT: Record<SuggestionKind, string> = {
  vorrat: "Aus deinem Vorrat",
  "wenig-fehlt": "Es fehlt nur wenig",
  passt: "Passt zu dir",
  ueberraschung: "Mal was Neues",
};

const TIMES = [{ label: "Egal", value: null }, { label: "Bis 30 Min.", value: 30 }, { label: "Bis 60 Min.", value: 60 }];

export function Startseite() {
  const katalog = useKatalog();
  const { ready, data, profile } = useApp();
  const router = useRouter();
  const [round, setRound] = useState(0);
  const [time, setTime] = useState<number | null | undefined>(undefined);
  const limit = time === undefined ? profile.maxMinutes : time;

  const firstVisit = ready && data.profile === null;
  useEffect(() => {
    if (firstVisit) router.replace("/willkommen");
  }, [firstVisit, router]);

  const suggestions = useMemo(
    () => (ready ? suggest({ data, profile, katalog, today: today(), maxMinutes: limit }, round) : []),
    [ready, data, profile, limit, round, katalog],
  );

  return (
    <>
      <h1 className="max-w-3xl text-[clamp(2.75rem,11vw,5rem)] leading-[0.95] font-extrabold tracking-tight">Was kochen wir heute?</h1>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        <button type="button" className="btn-primary min-h-14 px-7 text-lg" onClick={() => setRound(round + 1)} disabled={!ready}>
          <Dices aria-hidden /> Überrasch mich!
        </button>
        <div role="group" aria-label="Wie viel Zeit hast du?" className="flex flex-wrap gap-2">
          {TIMES.map((t) => <ToggleChip key={t.label} on={limit === t.value} onClick={() => setTime(t.value)}>{t.label}</ToggleChip>)}
        </div>
      </div>

      <section aria-label="Vorschläge für heute" className="mt-10" aria-live="polite" aria-busy={!ready}>
        {!ready || firstVisit ? (
          <div className="grid gap-x-8 gap-y-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="mx-auto aspect-square w-full max-w-72 animate-pulse rounded-full bg-linie" />)}</div>
        ) : suggestions.length === 0 ? (
          <div className="card p-6">
            <p className="font-display text-xl font-bold">Dazu passt gerade kein Gericht.</p>
            <p className="mt-1 text-schiefer">Wähle mehr Zeit oder prüfe Geräte, Ernährung und Ausschlüsse in deinem Profil.</p>
            <Link href="/profil" className="btn-secondary mt-4">Profil öffnen</Link>
          </div>
        ) : (
          <ul className="grid gap-x-8 gap-y-8 md:grid-cols-3">
            {suggestions.map((s) => <Teller key={`${s.recipe.slug}-${round}`} suggestion={s} reason={explain(s, profile, katalog)} />)}
          </ul>
        )}
      </section>

      {ready && <ZutatenEingabe className="card mt-12 p-5 md:p-6" label={data.pantry.length === 0 ? "Was hast du da? Dann passen die Vorschläge zu deinem Vorrat." : "Etwas Neues zu Hause?"} />}
      {ready && !firstVisit && <Regale />}
    </>
  );
}

/** Die drei Vorschläge stehen wie Teller auf dem Tisch. */
function Teller({ suggestion: { recipe, kind }, reason }: { suggestion: Suggestion; reason: string }) {
  return (
    <li>
      <Link href={`/rezept/${recipe.slug}`} className="group grid grid-cols-[8.5rem_1fr] items-center gap-5 md:block">
        <div className="relative aspect-square animate-teller overflow-hidden rounded-full border-[6px] border-white bg-linie shadow-[0_10px_30px_-12px_rgb(19_33_63/0.45)] md:mx-auto md:max-w-72 md:border-[10px]">
          <Bild recipe={recipe} sizes="(max-width: 768px) 136px, 300px" priority className="transition-transform duration-500 group-hover:scale-105" />
        </div>
        <div className="md:mt-5 md:text-center">
          <p className="text-sm font-semibold text-tuerkis">{KIND_TEXT[kind]}</p>
          <h2 lang="tr" className="mt-0.5 text-2xl leading-tight font-bold group-hover:text-kobalt">{recipe.originalName}</h2>
          <p className="mt-1 text-[0.95rem] leading-snug text-schiefer">{reason}</p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-schiefer"><Clock size={14} aria-hidden />{minutesText(totalMinutes(recipe))}</p>
        </div>
      </Link>
    </li>
  );
}

function Regale() {
  const katalog = useKatalog();
  const { data, profile } = useApp();
  const shelves = useMemo(() => {
    const suitable = katalog.recipes.filter((r) => isSuitable(r, profile, katalog));
    const ranked = scoreRecipes({ data, profile, katalog, today: today() });
    // Reihenfolge nach persönlicher Punktzahl: zwei Profile sehen verschiedene Regale.
    const order = new Map(ranked.map((s, i) => [s.recipe.slug, i]));
    const sorted = (list: Recipe[]) => [...list].sort((a, b) => (order.get(a.slug) ?? 999) - (order.get(b.slug) ?? 999)).slice(0, 10);
    const known = new Set([...data.history.map((h) => h.recipeSlug), ...data.recipeStates.filter((s) => s.tried).map((s) => s.id)]);
    const recent = [...new Set([...data.history].sort((a, b) => b.cookedAt.localeCompare(a.cookedAt)).map((h) => h.recipeSlug))];
    return {
      pantry: data.pantry.length === 0 ? [] : ranked.filter((s) => s.coverage.available.length >= 2 && s.coverage.ratio >= 0.4).sort((a, b) => b.coverage.ratio - a.coverage.ratio).slice(0, 10).map((s) => s.recipe),
      quick: sorted(suitable.filter((r) => activeMinutes(r) <= 35 && r.difficulty === 1 && r.restMinutes <= 30)),
      family: sorted(suitable.filter((r) => r.family && isMeal(r))),
      classics: sorted(suitable.filter((r) => r.classic && isMeal(r))),
      regional: sorted(suitable.filter((r) => r.region !== null)),
      recent: recent.flatMap((slug) => katalog.recipe(slug) ?? []).slice(0, 10),
      // Erst sinnvoll, wenn schon etwas gekocht wurde.
      untried: known.size === 0 ? [] : sorted(suitable.filter((r) => !known.has(r.slug))),
    };
  }, [data, profile, katalog]);
  return (
    <>
      <Regal title="Passend zu deinen Zutaten" recipes={shelves.pantry} />
      <Regal title="Schnell und einfach" recipes={shelves.quick} href="/entdecken?zeit=30" />
      <Regal title="Für die ganze Familie" recipes={shelves.family} />
      <Regal title="Klassiker der türkischen Küche" recipes={shelves.classics} />
      <Regal title="Spezialitäten aus den Regionen" recipes={shelves.regional} />
      <Regal title="Zuletzt gekocht" recipes={shelves.recent} />
      <Regal title="Noch nicht ausprobiert" recipes={shelves.untried} />
    </>
  );
}
