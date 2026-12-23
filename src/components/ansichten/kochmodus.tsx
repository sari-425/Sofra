"use client";

import { ArrowLeft, ArrowRight, ListChecks, Timer, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Recipe } from "@/domain/types";
import { Veraltet } from "../ui";
import { useKatalog } from "@/data/katalog";
import { GekochtDialog } from "../gekocht-dialog";
import { Sheet } from "../ui";
import { ZutatenListe } from "./rezept";

interface KochTimer {
  step: number;
  endsAt: number;
  rang: boolean;
}

export function Kochmodus({ slug }: { slug: string }) {
  const recipe = useKatalog().recipe(slug);
  return recipe ? <Ablauf recipe={recipe} /> : <div className="p-5"><Veraltet /></div>;
}

function Ablauf({ recipe }: { recipe: Recipe }) {
  const slug = recipe.slug;
  const router = useRouter();
  const wanted = Number(useSearchParams().get("portionen"));
  const servings = Number.isInteger(wanted) && wanted >= 1 && wanted <= 50 ? wanted : recipe.servings;
  const [step, setStep] = useState(0);
  const [timers, setTimers] = useState<KochTimer[]>([]);
  const [now, setNow] = useState(0);
  const [dialog, setDialog] = useState<"zutaten" | "fertig" | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const awake = useWakeLock();
  const last = recipe.steps.length - 1;
  const current = recipe.steps[step]!;

  // Der Endzeitpunkt zählt, nicht das Ticken: So stimmt die Zeit auch nach gesperrtem Bildschirm.
  useEffect(() => {
    if (timers.length === 0) return;
    const tick = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (timers.some((t) => !t.rang && t.endsAt <= time)) {
        ring(audio.current);
        navigator.vibrate?.([300, 150, 300]);
        setTimers((all) => all.map((t) => (t.endsAt <= time ? { ...t, rang: true } : t)));
      }
    }, 250);
    return () => clearInterval(tick);
  }, [timers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog || (e.target instanceof HTMLElement && e.target.closest("input, textarea"))) return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(last, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, dialog]);

  const startTimer = () => {
    // Browser erlauben Ton nur nach einem Tippen, deshalb hier vorbereiten.
    audio.current ??= new AudioContext();
    void audio.current.resume();
    const time = Date.now();
    setNow(time);
    setTimers((all) => [...all.filter((t) => t.step !== step), { step, endsAt: time + current.timerMinutes! * 60_000, rang: false }]);
  };
  const stopTimer = (s: number) => setTimers((all) => all.filter((t) => t.step !== s));

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8">
        <Link href={`/rezept/${slug}`} className="icon-btn" aria-label="Kochmodus beenden"><X aria-hidden /></Link>
        <h1 lang="tr" className="min-w-0 grow truncate text-lg font-bold">{recipe.originalName}</h1>
        <button type="button" className="btn-secondary" onClick={() => setDialog("zutaten")}><ListChecks size={20} aria-hidden /> Zutaten</button>
      </header>
      <div className="mt-3 flex gap-1.5 px-5 md:px-8" aria-hidden>
        {recipe.steps.map((_, i) => <span key={i} className={`h-1.5 grow rounded-full ${i <= step ? "bg-koralle" : "bg-linie"}`} />)}
      </div>

      {timers.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2 px-5 md:px-8" aria-label="Laufende Timer">
          {timers.map((t) => {
            const left = Math.max(0, Math.ceil((t.endsAt - now) / 1000));
            return (
              <li key={t.step} className={`flex items-center gap-2 rounded-full pl-4 font-semibold ${t.rang ? "bg-koralle text-white" : "bg-kobalt-hell"}`} role={t.rang ? "alert" : undefined}>
                <Timer size={18} aria-hidden />
                <button type="button" className="min-h-11 tabular-nums" onClick={() => setStep(t.step)}>Schritt {t.step + 1}: {t.rang ? "Zeit ist um!" : clock(left)}</button>
                <button type="button" className="icon-btn size-11 hover:bg-black/10" onClick={() => stopTimer(t.step)} aria-label={`Timer für Schritt ${t.step + 1} beenden`}><X size={18} aria-hidden /></button>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-live="polite" className="mx-auto flex w-full max-w-4xl grow flex-col justify-center px-6 py-8 md:px-8">
        <h2 className="text-lg font-semibold text-tuerkis">Schritt {step + 1} von {recipe.steps.length}</h2>
        <p className="mt-3 font-display text-[clamp(1.75rem,5.2vw,3.25rem)] leading-tight font-semibold text-pretty">{current.text}</p>
        {current.timerMinutes && !timers.some((t) => t.step === step) && (
          <button type="button" className="btn mt-8 min-h-14 self-start bg-kobalt px-6 text-lg text-white" onClick={startTimer}><Timer aria-hidden /> Timer starten: {current.timerMinutes} Min.</button>
        )}
      </section>

      {!awake && <p className="px-5 pb-3 text-center text-sm text-schiefer">Dein Browser kann den Bildschirm nicht wach halten. Stell die automatische Sperre bei Bedarf in den Geräteeinstellungen länger.</p>}
      <footer className="sticky bottom-0 grid grid-cols-2 gap-3 border-t border-linie bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8">
        <button type="button" className="btn-secondary min-h-16 text-lg" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden /> Zurück</button>
        {step < last
          ? <button type="button" className="btn-primary min-h-16 text-lg" onClick={() => setStep(step + 1)}>Weiter <ArrowRight aria-hidden /></button>
          : <button type="button" className="btn-primary min-h-16 text-lg" onClick={() => setDialog("fertig")}>Fertig gekocht</button>}
      </footer>

      <Sheet open={dialog === "zutaten"} onClose={() => setDialog(null)} title={`Zutaten für ${servings} ${servings === 1 ? "Portion" : "Portionen"}`}><ZutatenListe recipe={recipe} servings={servings} /></Sheet>
      <GekochtDialog recipe={recipe} servings={servings} open={dialog === "fertig"} onClose={() => setDialog(null)} onDone={() => router.push(`/rezept/${slug}`)} />
    </div>
  );
}

const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};

function ring(context: AudioContext | null) {
  if (!context) return;
  for (const [i, frequency] of [880, 1109, 880, 1109].entries()) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const start = context.currentTime + i * 0.35;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.3, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.3);
  }
}

/** Hält den Bildschirm wach. false, wenn der Browser das nicht kann. */
function useWakeLock(): boolean {
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let ended = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        if (!("wakeLock" in navigator)) throw new Error("nicht verfügbar");
        lock = await navigator.wakeLock.request("screen");
        if (ended) void lock.release();
        else setSupported(true);
      } catch {
        if (!ended) setSupported(false);
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
  return supported;
}
