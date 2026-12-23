"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Modales Fenster: mobil von unten, am Desktop mittig. Fokus und Escape übernimmt der Browser. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-white p-0 text-tinte backdrop:bg-tinte/50 sm:m-auto sm:max-w-lg sm:rounded-3xl"
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-4 pt-4 pr-3 pl-6">
            <h2 id={titleId} className="text-xl font-bold">{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen"><X aria-hidden /></button>
          </div>
          <div className="overflow-y-auto px-6 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Stepper({ value, onChange, min = 1, max = 50, label, unit }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; unit?: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 rounded-full border border-linie bg-white">
      <button type="button" className="icon-btn" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} verringern`}><Minus size={18} aria-hidden /></button>
      <output className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">{value}{unit ? ` ${unit}` : ""}</output>
      <button type="button" className="icon-btn" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} erhöhen`}><Plus size={18} aria-hidden /></button>
    </div>
  );
}

export function ToggleChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={`chip ${on ? "chip-on" : ""}`}>{children}</button>;
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-4xl font-extrabold tracking-tight">{children}</h1>
      {action}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-schiefer">{children}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="card h-64 animate-pulse" role="status"><span className="sr-only">Wird geladen …</span></div>;
}

/** Offene Seite kennt ein Gericht noch nicht, das gerade erst veröffentlicht wurde. */
export function Veraltet() {
  return (
    <Empty title="Dieses Gericht ist neu">
      <p>Lade die Seite einmal neu, dann ist es da.</p>
      <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>Neu laden</button>
    </Empty>
  );
}
