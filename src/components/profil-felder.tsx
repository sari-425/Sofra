"use client";

import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useKatalog } from "@/data/katalog";
import { ALLERGENS, APPLIANCES, DIETS, GOALS, LIKES, TASTES, type Profile } from "@/domain/types";
import { ALLERGEN_TEXT, APPLIANCE_TEXT, DIET_TEXT, GOAL_TEXT, LIKE_TEXT, TASTE_TEXT } from "@/lib/texte";
import { Stepper, ToggleChip } from "./ui";
import { ZutatSuche } from "./zutat-suche";

export interface FeldProps {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
}

const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

function Gruppe({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="font-semibold">{title}</legend>
      {hint && <p className="mt-0.5 text-sm text-schiefer">{hint}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

export function HaushaltFelder({ profile, onChange }: FeldProps) {
  const row = (label: string, key: "adults" | "children" | "cookFor", min: number) => (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="font-semibold">{label}</span>
      <Stepper label={label} min={min} max={20} value={profile[key]} onChange={(n) => {
        // Die Portionen folgen dem Haushalt, solange sie nicht extra geändert wurden.
        const linked = key !== "cookFor" && profile.cookFor === Math.max(1, profile.adults + profile.children);
        onChange({ [key]: n, ...(linked ? { cookFor: Math.max(1, (key === "adults" ? n : profile.adults) + (key === "children" ? n : profile.children)) } : {}) });
      }} />
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="divide-y divide-linie">{row("Erwachsene", "adults", 0)}{row("Kinder", "children", 0)}{row("Portionen beim Kochen", "cookFor", 1)}</div>
      <Gruppe title="Zeit für Vorbereiten und Kochen" hint="Gilt als Vorauswahl, du kannst sie jeden Tag ändern.">
        {[30, 45, 60, null].map((m) => <ToggleChip key={m} on={profile.maxMinutes === m} onClick={() => onChange({ maxMinutes: m })}>{m === null ? "Egal" : `Bis ${m} Min.`}</ToggleChip>)}
      </Gruppe>
    </div>
  );
}

export function ErnaehrungFelder({ profile, onChange }: FeldProps) {
  const likes = LIKES.filter((l) => (l === "fleisch" ? profile.diet === "alles" : l === "haehnchen" ? ["alles", "gefluegel"].includes(profile.diet) : ["alles", "gefluegel", "pescetarisch"].includes(profile.diet)));
  return (
    <div className="space-y-6">
      <Gruppe title="Ernährungsform">{DIETS.map((d) => <ToggleChip key={d} on={profile.diet === d} onClick={() => onChange({ diet: d })}>{DIET_TEXT[d]}</ToggleChip>)}</Gruppe>
      {likes.length > 0 && <Gruppe title="Das esse ich besonders gern">{likes.map((l) => <ToggleChip key={l} on={profile.likes.includes(l)} onClick={() => onChange({ likes: toggle(profile.likes, l) })}>{LIKE_TEXT[l]}</ToggleChip>)}</Gruppe>}
      <Gruppe title="Darauf achte ich" hint="Solche Gerichte rücken nach oben. Das ist keine medizinische Beratung.">{GOALS.map((g) => <ToggleChip key={g} on={profile.goals.includes(g)} onClick={() => onChange({ goals: toggle(profile.goals, g) })}>{GOAL_TEXT[g]}</ToggleChip>)}</Gruppe>
      <Gruppe title="Halal" hint="Blendet Gerichte mit Schweinefleisch oder Alkohol aus. Bei Fleisch zählt das Siegel auf der Packung."><ToggleChip on={profile.halal} onClick={() => onChange({ halal: !profile.halal })}>Nur halal</ToggleChip></Gruppe>
    </div>
  );
}

export function AusschlussFelder({ profile, onChange }: FeldProps) {
  const katalog = useKatalog();
  const [text, setText] = useState("");
  return (
    <div className="space-y-6">
      <Gruppe title="Allergien und Unverträglichkeiten" hint="SOFRA schlägt nichts vor, was diese Stoffe enthält oder je nach Produkt enthalten kann. Spuren sind nicht erfasst: Lies immer die Packung.">
        {ALLERGENS.map((a) => <ToggleChip key={a} on={profile.allergens.includes(a)} onClick={() => onChange({ allergens: toggle(profile.allergens, a) })}>{ALLERGEN_TEXT[a]}</ToggleChip>)}
      </Gruppe>
      <div>
        <ZutatSuche label="Das mag ich nicht" value={text} onChange={setText} onPick={(i) => { setText(""); onChange({ excludedIngredients: [...new Set([...profile.excludedIngredients, i.id])] }); }} />
        {profile.excludedIngredients.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {profile.excludedIngredients.filter(katalog.hasIngredient).map((id) => (
              <li key={id}><button type="button" className="chip chip-on" onClick={() => onChange({ excludedIngredients: profile.excludedIngredients.filter((x) => x !== id) })} aria-label={`${katalog.ingredient(id).name} wieder erlauben`}>{katalog.ingredient(id).name}<X size={16} aria-hidden /></button></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function GeschmackFelder({ profile, onChange }: FeldProps) {
  return (
    <Gruppe title="Diese Küche mag ich" hint="Zum Start gibt es türkische Gerichte. Weitere Küchen folgen später.">
      {TASTES.map((t) => <ToggleChip key={t} on={profile.tastes.includes(t)} onClick={() => onChange({ tastes: toggle(profile.tastes, t) })}>{TASTE_TEXT[t]}</ToggleChip>)}
    </Gruppe>
  );
}

export function GeraeteFelder({ profile, onChange }: FeldProps) {
  return (
    <Gruppe title="Diese Geräte habe ich" hint="Du bekommst nur Gerichte vorgeschlagen, die damit gelingen. Ohne Auswahl zeigen wir alle.">
      {APPLIANCES.map((a) => <ToggleChip key={a} on={profile.appliances.includes(a)} onClick={() => onChange({ appliances: toggle(profile.appliances, a) })}>{APPLIANCE_TEXT[a]}</ToggleChip>)}
    </Gruppe>
  );
}
