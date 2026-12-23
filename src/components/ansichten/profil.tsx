"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent, type ComponentType } from "react";
import { backupSchema } from "@/data/schema";
import { today, useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { EMPTY_DATA } from "@/domain/profil";
import type { AppData } from "@/domain/types";
import { AusschlussFelder, ErnaehrungFelder, GeraeteFelder, GeschmackFelder, HaushaltFelder, type FeldProps } from "../profil-felder";
import { Loading, PageTitle, Sheet } from "../ui";

const SECTIONS: { title: string; Felder: ComponentType<FeldProps> }[] = [
  { title: "Haushalt", Felder: HaushaltFelder },
  { title: "Ernährung", Felder: ErnaehrungFelder },
  { title: "Allergien und Abneigungen", Felder: AusschlussFelder },
  { title: "Geschmack", Felder: GeschmackFelder },
  { title: "Küchengeräte", Felder: GeraeteFelder },
];

export function Profil() {
  const { ready, profile } = useApp();
  const { saveProfile } = useActions();
  return (
    <>
      <PageTitle>Dein Küchenprofil</PageTitle>
      {!ready ? <Loading /> : (
        <>
          <p className="-mt-3 mb-6 text-schiefer">Änderungen werden sofort gespeichert.</p>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {SECTIONS.map(({ title, Felder }) => (
              <section key={title} className="card p-5 md:p-6"><h2 className="mb-4 text-2xl font-bold">{title}</h2><Felder profile={profile} onChange={(patch) => void saveProfile({ ...patch, onboardingDone: true })} /></section>
            ))}
            <Daten />
          </div>
        </>
      )}
    </>
  );
}

function Daten() {
  const { data, replaceAll, notify } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<{ kind: "loeschen" } | { kind: "import"; data: AppData } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function exportData() {
    const blob = new Blob([JSON.stringify({ app: "sofra", version: 1, exportedAt: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: `sofra-sicherung-${today()}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    setError(null);
    try {
      if (chosen.size > 10_000_000) throw new Error("zu groß");
      setConfirm({ kind: "import", data: backupSchema.parse(JSON.parse(await chosen.text())).data });
    } catch {
      setError("Diese Datei ist keine gültige SOFRA-Sicherung. Es wurde nichts geändert.");
    }
  }

  async function run() {
    if (!confirm) return;
    const ok = await replaceAll(confirm.kind === "import" ? confirm.data : EMPTY_DATA);
    notify(!ok ? "Das hat nicht geklappt. Es wurde nichts geändert." : confirm.kind === "import" ? "Sicherung eingespielt." : "Alle Daten wurden von diesem Gerät gelöscht.");
    setConfirm(null);
  }

  return (
    <section className="card p-5 md:p-6">
      <h2 className="text-2xl font-bold">Deine Daten</h2>
      <p className="mt-2">Alles liegt nur in diesem Browser. SOFRA überträgt nichts und nutzt kein Tracking. Löschst du die Browserdaten, ist auch dein Vorrat weg. Sichere ihn deshalb ab und zu.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={exportData}>Sicherung herunterladen</button>
        <button type="button" className="btn-secondary" onClick={() => file.current?.click()}>Sicherung einspielen</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void readFile(e)} aria-label="Sicherungsdatei" />
        <button type="button" className="btn-quiet text-koralle-dunkel" onClick={() => setConfirm({ kind: "loeschen" })}>Alle Daten löschen</button>
      </div>
      {error && <p role="alert" className="mt-3 font-medium text-koralle-dunkel">{error}</p>}
      <h3 className="mt-6 text-lg font-bold">Noch nicht verfügbar</h3>
      <p className="mt-1 text-schiefer">Konto und gemeinsamer Haushalt auf mehreren Geräten, Zutaten per Foto erkennen, Sprachsteuerung.</p>
      <Link href="/quellen" className="btn-quiet mt-3 -ml-3">Quellen und Bildnachweise</Link>
      <Sheet open={confirm !== null} onClose={() => setConfirm(null)} title={confirm?.kind === "import" ? "Sicherung einspielen?" : "Alle Daten löschen?"}>
        <p>{confirm?.kind === "import" ? "Die Sicherung ersetzt Profil, Vorrat, Plan, Einkaufsliste und Bewertungen auf diesem Gerät." : "Profil, Vorrat, Plan, Einkaufsliste und Bewertungen werden endgültig von diesem Gerät gelöscht."}</p>
        <div className="mt-5 flex gap-2"><button type="button" className="btn-primary grow" onClick={() => void run()}>{confirm?.kind === "import" ? "Ersetzen" : "Endgültig löschen"}</button><button type="button" className="btn-secondary" onClick={() => setConfirm(null)}>Abbrechen</button></div>
      </Sheet>
    </section>
  );
}
