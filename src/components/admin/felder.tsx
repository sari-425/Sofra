"use client";

import { useEffect, type ReactNode } from "react";
import { ToggleChip } from "../ui";

export function Feld({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-schiefer">{hint}</span>}
    </label>
  );
}

export function Auswahl<T extends string>({ label, hint, all, text, value, onChange }: { label: string; hint?: string; all: readonly T[]; text: Record<T, string>; value: T[]; onChange: (value: T[]) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {all.map((v) => <ToggleChip key={v} on={value.includes(v)} onClick={() => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])}>{text[v]}</ToggleChip>)}
      </div>
      {hint && <p className="mt-1 text-sm text-schiefer">{hint}</p>}
    </div>
  );
}

export function Haken({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-kobalt" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

export function Abschnitt({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="card space-y-5 p-5 sm:p-6"><h2 className="text-2xl font-bold">{title}</h2>{children}</section>;
}

export function Fehlerliste({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <div role="alert" className="rounded-2xl bg-koralle-hell px-4 py-3 text-koralle-dunkel">
      <ul className="list-disc space-y-1 pl-5 font-medium">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
    </div>
  );
}

/** Fragt nach, bevor ungespeicherte Eingaben durch Schließen oder Neuladen verloren gehen. */
export function useVerlassenWarnung(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}

export const zahlText = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 1000) / 1000).replace(".", ","));
