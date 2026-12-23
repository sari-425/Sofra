"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import type { Profile } from "@/domain/types";
import { AusschlussFelder, ErnaehrungFelder, GeraeteFelder, GeschmackFelder, HaushaltFelder } from "../profil-felder";
import { ZutatenEingabe } from "../zutaten-eingabe";

const STEPS = [
  { title: "Für wen kochst du?", Felder: HaushaltFelder },
  { title: "Wie ernährst du dich?", Felder: ErnaehrungFelder },
  { title: "Was soll nicht auf den Teller?", Felder: AusschlussFelder },
  { title: "Was schmeckt dir?", Felder: GeschmackFelder },
  { title: "Womit kochst du?", Felder: GeraeteFelder },
  { title: "Was hast du gerade zu Hause?", Felder: null },
] as const;

export function Willkommen() {
  const { ready, data, profile } = useApp();
  const { saveProfile } = useActions();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);

  const finish = async () => {
    await saveProfile({ ...draft, onboardingDone: true });
    router.replace("/");
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] md:px-8">
      <div className="flex min-h-12 items-center justify-between">
        {step > 0 ? <button type="button" className="btn-quiet -ml-3" onClick={() => setStep(step - 1)}><ArrowLeft size={18} aria-hidden /> Zurück</button> : <span className="font-display text-2xl font-extrabold text-koralle">SOFRA</span>}
        <button type="button" className="btn-quiet -mr-3" disabled={!ready} onClick={() => void finish()}>Überspringen</button>
      </div>
      <div className="mt-3 flex gap-1.5" role="progressbar" aria-label="Fortschritt" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
        {STEPS.map((s, i) => <span key={s.title} className={`h-1.5 grow rounded-full ${i <= step ? "bg-koralle" : "bg-linie"}`} />)}
      </div>
      <div className="grow py-8">
        {step === 0 && <p className="mb-2 text-lg text-schiefer">Ein paar kurze Fragen, dann passen die Vorschläge zu dir. Alles bleibt auf deinem Gerät und lässt sich später ändern.</p>}
        <h1 ref={heading} tabIndex={-1} className="mb-7 text-4xl font-extrabold tracking-tight outline-none">{current.title}</h1>
        {current.Felder ? <current.Felder profile={{ ...profile, ...draft }} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} /> : (
          <div className="card p-5">
            <ZutatenEingabe label="Schreib es einfach auf, getrennt mit Komma" />
            {data.pantry.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{data.pantry.map((i) => <li key={i.id} className="rounded-full bg-tuerkis-hell px-4 py-2 text-sm font-medium">{i.name}</li>)}</ul>}
          </div>
        )}
      </div>
      <div className="sticky bottom-0 bg-porzellan pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button type="button" className="btn-primary min-h-14 w-full text-lg" disabled={!ready} onClick={() => (last ? void finish() : setStep(step + 1))}>{last ? "Gerichte zeigen" : "Weiter"}</button>
      </div>
    </div>
  );
}
