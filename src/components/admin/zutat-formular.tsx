"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { useApp } from "@/data/provider";
import { ALLERGENS, SHOPPING_CATEGORIES, UNITS, type Ingredient, type IngredientKind, type ShoppingCategory, type Unit } from "@/domain/types";
import { ALLERGEN_TEXT, SHOPPING_TEXT } from "@/lib/texte";
import { speichereZutat } from "@/server/aktionen";
import { parseAmount } from "../ansichten/vorrat";
import { PageTitle } from "../ui";
import { Auswahl, Fehlerliste, Feld, Haken, useVerlassenWarnung, zahlText } from "./felder";

const ART: Record<IngredientKind, string> = {
  pflanzlich: "Pflanzlich", fleisch: "Rotes Fleisch", gefluegel: "Geflügel", fisch: "Fisch", milch: "Milchprodukt", ei: "Ei", honig: "Honig",
};
/** g und kg stehen fest; TL, ml und l ergeben sich aus dem Esslöffel. */
const STUECKE = ["Stück", "Packung", "Dose", "Bund", "Scheibe", "Zehe", "Zweig", "Blatt"] as const satisfies readonly Unit[];

const LEER: Ingredient = {
  id: "neu", name: "", plural: "", aliases: [], category: "sonstiges", kind: "pflanzlich", allergens: [], allergensToCheck: [], grams: { g: 1, kg: 1000, Prise: 0.3 },
  shopUnit: "g", fdcId: null, free: false, basic: false, vegetable: false, mayContainRennet: false, haram: false,
};

export function ZutatSeite({ ingredient }: { ingredient: Ingredient | null }) {
  const router = useRouter();
  const { notify } = useApp();
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2"><Link href="/admin/zutaten" className="text-kobalt underline">Alle Zutaten</Link></p>
      <PageTitle>{ingredient ? ingredient.name : "Neue Zutat"}</PageTitle>
      {ingredient && <p className="mb-5 rounded-2xl bg-senf-hell px-4 py-3 text-senf">Änderungen gelten sofort für alle Gerichte mit dieser Zutat, auch bei Allergenen und Nährwerten.</p>}
      <div className="card p-5 sm:p-6"><ZutatFormular ingredient={ingredient} name="" onSaved={(i) => { notify(`${i.name} ist gespeichert.`); router.push("/admin/zutaten"); }} /></div>
    </div>
  );
}

export function ZutatFormular({ ingredient, name, onSaved }: { ingredient: Ingredient | null; name: string; onSaved: (ingredient: Ingredient) => void }) {
  const [z, setZ] = useState<Ingredient>(ingredient ?? { ...LEER, name });
  const [aliases, setAliases] = useState(z.aliases.join(", "));
  const [weights, setWeights] = useState<Partial<Record<Unit, string>>>(() => Object.fromEntries(["EL", ...STUECKE].map((u) => [u, zahlText(z.grams[u as Unit])])));
  const [allergensChecked, setAllergensChecked] = useState(ingredient !== null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);
  useVerlassenWarnung(dirty && !pending);
  const set = (patch: Partial<Ingredient>) => { setDirty(true); setZ({ ...z, ...patch }); };

  const spoon = parseAmount(weights.EL ?? "");
  const available = UNITS.filter((u) => u === "g" || u === "kg" || (["EL", "TL", "ml", "l"].includes(u) ? spoon : (STUECKE as readonly Unit[]).includes(u) && parseAmount(weights[u] ?? "")));

  function submit(event: FormEvent) {
    event.preventDefault();
    const numbers = Object.entries(weights).map(([unit, text]) => [unit as Unit, parseAmount(text ?? "")] as const);
    const wrong = numbers.filter(([, n]) => Number.isNaN(n)).map(([unit]) => `Gewicht für 1 ${unit}: Bitte gib eine Zahl größer als 0 ein.`);
    if (!z.name.trim()) wrong.unshift("Bitte gib einen Namen ein.");
    if (!allergensChecked) wrong.push("Bitte bestätige, dass du die Allergene geprüft hast.");
    if (wrong.length > 0) return setErrors(wrong);
    const grams: Ingredient["grams"] = { g: 1, kg: 1000, Prise: z.grams.Prise ?? 0.3 };
    for (const [unit, n] of numbers) if (n) grams[unit] = n;
    if (grams.EL) {
      // Unveränderte Werte nicht durch die Rundung im Eingabefeld verfälschen.
      if (ingredient?.grams.EL && zahlText(ingredient.grams.EL) === weights.EL) grams.EL = ingredient.grams.EL;
      Object.assign(grams, { TL: grams.EL / 3, ml: grams.EL / 15, l: (grams.EL / 15) * 1000 });
    }
    const input: Ingredient = { ...z, plural: z.plural.trim() || z.name, aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean), grams };
    setErrors([]);
    start(async () => {
      const result = await speichereZutat(ingredient?.id ?? null, input).catch(() => null);
      if (!result) return setErrors(["Keine Verbindung. Deine Eingaben sind noch da, bitte versuche es gleich noch einmal."]);
      if (!result.ok) return setErrors(result.errors);
      setDirty(false);
      onSaved(result.ingredient);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Feld label="Name"><input className="field" maxLength={80} value={z.name} onChange={(e) => set({ name: e.target.value })} /></Feld>
        <Feld label="Mehrzahl" hint="Leer lassen, wenn sie gleich ist."><input className="field" maxLength={80} value={z.plural} onChange={(e) => set({ plural: e.target.value })} /></Feld>
        <Feld label="Abteilung im Laden"><select className="field" value={z.category} onChange={(e) => set({ category: e.target.value as ShoppingCategory })}>{SHOPPING_CATEGORIES.map((c) => <option key={c} value={c}>{SHOPPING_TEXT[c]}</option>)}</select></Feld>
        <Feld label="Art" hint="Bestimmt, ob ein Gericht vegetarisch oder vegan ist."><select className="field" value={z.kind} onChange={(e) => set({ kind: e.target.value as IngredientKind })}>{(Object.keys(ART) as IngredientKind[]).map((k) => <option key={k} value={k}>{ART[k]}</option>)}</select></Feld>
      </div>
      <Feld label="Andere Namen" hint="Mit Komma trennen, auch türkisch. Danach kann man suchen."><input className="field" value={aliases} onChange={(e) => { setDirty(true); setAliases(e.target.value); }} /></Feld>

      <Auswahl label="Enthält diese Allergene" all={ALLERGENS} text={ALLERGEN_TEXT} value={z.allergens} onChange={(allergens) => set({ allergens })} />
      <Auswahl label="Je nach Produkt möglich" all={ALLERGENS} text={ALLERGEN_TEXT} value={z.allergensToCheck} onChange={(allergensToCheck) => set({ allergensToCheck })} />
      <Haken label="Ich habe die Allergene geprüft. SOFRA warnt Allergiker danach." checked={allergensChecked} onChange={setAllergensChecked} />

      <div role="group" aria-label="Gewichte">
        <p className="font-semibold">Wie viel Gramm wiegt …</p>
        <p className="mb-3 text-sm text-schiefer">Nur ausfüllen, was für diese Zutat sinnvoll ist. Damit rechnet SOFRA Mengen um. Aus dem Esslöffel (15 ml) ergeben sich Teelöffel, Milliliter und Liter.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(["EL", ...STUECKE] as Unit[]).map((u) => (
            <label key={u} className="block"><span className="mb-1 block text-sm font-semibold">1 {u}</span>
              <input className="field" inputMode="decimal" placeholder="–" value={weights[u] ?? ""} onChange={(e) => { setDirty(true); setWeights({ ...weights, [u]: e.target.value }); }} /></label>
          ))}
        </div>
      </div>
      <Feld label="So kauft man es ein"><select className="field" value={z.shopUnit} onChange={(e) => set({ shopUnit: e.target.value as Unit })}>{(available.includes(z.shopUnit) ? available : [z.shopUnit, ...available]).map((u) => <option key={u}>{u}</option>)}</select></Feld>

      <div>
        <Haken label="Zählt als Gemüse" checked={z.vegetable} onChange={(vegetable) => set({ vegetable })} />
        <Haken label="Hat man immer da (wie Salz)" checked={z.basic} onChange={(basic) => set({ basic })} />
        <Haken label="Kann tierisches Lab enthalten (Käse)" checked={z.mayContainRennet} onChange={(mayContainRennet) => set({ mayContainRennet })} />
        <Haken label="Enthält Schwein oder Alkohol (nicht halal)" checked={z.haram} onChange={(haram) => set({ haram })} />
      </div>
      {z.fdcId === null && <p className="text-sm text-schiefer">Für diese Zutat gibt es keine geprüften Nährwerte. Gerichte mit einer größeren Menge davon zeigen deshalb keine Nährwerte an.</p>}
      <Fehlerliste errors={errors} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Wird gespeichert …" : "Zutat speichern"}</button>
    </form>
  );
}
