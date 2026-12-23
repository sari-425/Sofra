"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useKatalog } from "@/data/katalog";
import { newId, today } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { del, put } from "@/data/store";
import { daysBetween, formatDay } from "@/domain/datum";
import { formatAmount, unitsFor } from "@/domain/mengen";
import { normalize } from "@/domain/texterkennung";
import { SHOPPING_CATEGORIES, UNITS, type PantryItem, type ShoppingCategory, type Unit } from "@/domain/types";
import { freshness } from "@/domain/vorrat";
import { SHOPPING_TEXT } from "@/lib/texte";
import { Empty, Loading, PageTitle, Sheet, ToggleChip } from "../ui";
import { ZutatSuche } from "../zutat-suche";
import { ZutatenEingabe } from "../zutaten-eingabe";

export function Vorrat() {
  const { ready, data, commit, notify } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ShoppingCategory | null>(null);
  const [editing, setEditing] = useState<PantryItem | "neu" | null>(null);
  const day = ready ? today() : "";

  if (!ready) return <><PageTitle>Vorrat</PageTitle><Loading /></>;

  const q = normalize(query);
  const visible = data.pantry
    .filter((i) => (!category || i.category === category) && normalize(i.name).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const urgent = data.pantry.filter((i) => ["abgelaufen", "bald"].includes(freshness(i, day))).sort((a, b) => a.bestBefore!.localeCompare(b.bestBefore!));
  const used = SHOPPING_CATEGORIES.filter((c) => data.pantry.some((i) => i.category === c));

  const remove = async (item: PantryItem) => {
    if (await commit([del("pantry", item.id)])) notify(`${item.name} entfernt.`, () => void commit([put("pantry", item)]));
  };

  return (
    <>
      <PageTitle>Vorrat</PageTitle>
      <div className="card p-5 md:p-6">
        <ZutatenEingabe />
        <button type="button" className="btn-quiet mt-1 -ml-3" onClick={() => setEditing("neu")}>Einzeln mit Haltbarkeit eintragen</button>
      </div>

      {urgent.length > 0 && (
        <section className="mt-6 rounded-3xl bg-senf-hell p-5 md:p-6">
          <h2 className="text-xl font-bold">Bald verbrauchen</h2>
          <ul className="mt-2 divide-y divide-senf/20">
            {urgent.map((i) => (
              <li key={i.id} className="flex min-h-12 items-center justify-between gap-4 py-1.5">
                <span className="font-semibold">{i.name}</span><Haltbarkeit item={i} day={day} />
              </li>
            ))}
          </ul>
          <Link href="/" className="btn mt-3 bg-tinte text-white">Passende Gerichte zeigen</Link>
        </section>
      )}

      {data.pantry.length === 0 ? (
        <div className="mt-6"><Empty title="Dein Vorrat ist noch leer.">Trag oben ein, was du zu Hause hast. Dann schlägt SOFRA Gerichte vor, für die du kaum einkaufen musst.</Empty></div>
      ) : (
        <>
          <div className="mt-8 flex flex-col gap-3">
            <input type="search" className="field max-w-md" aria-label="Vorrat durchsuchen" placeholder="Vorrat durchsuchen" value={query} onChange={(e) => setQuery(e.target.value)} />
            {used.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Kategorie">
                <ToggleChip on={!category} onClick={() => setCategory(null)}>Alle</ToggleChip>
                {used.map((c) => <ToggleChip key={c} on={category === c} onClick={() => setCategory(category === c ? null : c)}>{SHOPPING_TEXT[c]}</ToggleChip>)}
              </div>
            )}
          </div>
          {visible.length === 0 && <p className="mt-6 text-schiefer">Nichts gefunden.</p>}
          <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
            {SHOPPING_CATEGORIES.map((c) => {
              const items = visible.filter((i) => i.category === c);
              return items.length > 0 && (
                <section key={c} className="card p-5">
                  <h2 className="text-lg font-bold">{SHOPPING_TEXT[c]}</h2>
                  <ul className="mt-1 divide-y divide-linie">
                    {items.map((i) => (
                      <li key={i.id} className="flex items-center gap-1 py-1">
                        <div className="min-w-0 grow py-1">
                          <p className="font-semibold break-words">{i.name}</p>
                          <p className="flex flex-wrap gap-x-3 text-sm text-schiefer">
                            {i.amount === null ? "vorhanden" : formatAmount(i.amount, i.unit)} {i.bestBefore && <Haltbarkeit item={i} day={day} />}
                          </p>
                        </div>
                        <button type="button" className="icon-btn" onClick={() => setEditing(i)} aria-label={`${i.name} bearbeiten`}><Pencil size={18} aria-hidden /></button>
                        <button type="button" className="icon-btn" onClick={() => void remove(i)} aria-label={`${i.name} entfernen`}><Trash2 size={18} aria-hidden /></button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "neu" ? "Lebensmittel eintragen" : "Lebensmittel bearbeiten"}>
        {editing && <VorratFormular item={editing === "neu" ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  );
}

function Haltbarkeit({ item, day }: { item: PantryItem; day: string }) {
  const days = daysBetween(day, item.bestBefore!);
  const text = days < 0 ? `seit ${formatDay(item.bestBefore!, { day: "numeric", month: "short" })} abgelaufen` : days === 0 ? "läuft heute ab" : days === 1 ? "läuft morgen ab" : days <= 3 ? `läuft in ${days} Tagen ab` : `haltbar bis ${formatDay(item.bestBefore!, { day: "numeric", month: "short", year: "numeric" })}`;
  return <span className={`text-sm ${days < 0 ? "font-semibold text-koralle-dunkel" : days <= 3 ? "font-semibold text-senf" : ""}`}>{text}</span>;
}

/** Liest „1,5“ und „1.5“. null bei leer, NaN bei Unsinn. */
export function parseAmount(text: string): number | null {
  if (!text.trim()) return null;
  const value = Number(text.trim().replace(",", "."));
  return value > 0 && value <= 100_000 ? value : NaN;
}

function VorratFormular({ item, onDone }: { item: PantryItem | null; onDone: () => void }) {
  const katalog = useKatalog();
  const { commit } = useApp();
  const [name, setName] = useState(item?.name ?? "");
  const [ingredientId, setIngredientId] = useState(item?.ingredientId && katalog.hasIngredient(item.ingredientId) ? item.ingredientId : null);
  const [amount, setAmount] = useState(item?.amount?.toString().replace(".", ",") ?? "");
  const [unit, setUnit] = useState<Unit>(item?.unit ?? "Stück");
  const [bestBefore, setBestBefore] = useState(item?.bestBefore ?? "");
  const [category, setCategory] = useState<ShoppingCategory>(item?.category ?? "sonstiges");
  const [error, setError] = useState<string | null>(null);
  const units = ingredientId ? unitsFor(katalog.ingredient(ingredientId)) : UNITS;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim()) return setError("Bitte gib einen Namen ein.");
    if (Number.isNaN(value)) return setError("Die Menge muss eine Zahl größer als 0 sein.");
    const ok = await commit([put("pantry", { id: item?.id ?? newId(), ingredientId, name: name.trim(), category, amount: value, unit, bestBefore: bestBefore || null, addedAt: item?.addedAt ?? today() })]);
    if (ok) onDone();
    else setError("Das konnte nicht gespeichert werden. Bitte prüfe deine Angaben.");
  }

  return (
    <form onSubmit={submit} className="space-y-5 py-2">
      <ZutatSuche label="Name" value={name} onChange={(t) => { setName(t); setIngredientId(null); }}
        onPick={(i) => { setName(i.plural); setIngredientId(i.id); setCategory(i.category); if (i.grams[unit] === undefined || !item) setUnit(i.shopUnit); }} />
      {name.trim() && !ingredientId && <p className="-mt-3 text-sm text-schiefer">Wähle einen Treffer aus der Liste, damit Rezepte dieses Lebensmittel erkennen.</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="mb-1.5 block font-semibold">Menge</span>
          <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="unbekannt" /></label>
        <label className="block"><span className="mb-1.5 block font-semibold">Einheit</span>
          <select className="field" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>{units.map((u) => <option key={u}>{u}</option>)}</select></label>
      </div>
      <label className="block"><span className="mb-1.5 block font-semibold">Mindestens haltbar bis</span>
        <input type="date" className="field" value={bestBefore} onChange={(e) => setBestBefore(e.target.value)} /></label>
      {!ingredientId && (
        <label className="block"><span className="mb-1.5 block font-semibold">Kategorie</span>
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value as ShoppingCategory)}>{SHOPPING_CATEGORIES.map((c) => <option key={c} value={c}>{SHOPPING_TEXT[c]}</option>)}</select></label>
      )}
      {error && <p role="alert" className="font-medium text-koralle-dunkel">{error}</p>}
      <button className="btn-primary w-full">Speichern</button>
    </form>
  );
}
