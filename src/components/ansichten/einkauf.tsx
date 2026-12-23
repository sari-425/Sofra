"use client";

import { Pencil, RotateCcw, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useKatalog } from "@/data/katalog";
import { newId, today, useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { del, put, type Change } from "@/data/store";
import { resolveSources, shoppingLines, type ShoppingLine } from "@/domain/einkauf";
import { formatAmount } from "@/domain/mengen";
import { parseIngredients } from "@/domain/texterkennung";
import { SHOPPING_CATEGORIES, type ShoppingOverride } from "@/domain/types";
import { SHOPPING_TEXT } from "@/lib/texte";
import { Empty, Loading, PageTitle, Sheet, Stepper } from "../ui";
import { parseAmount } from "./vorrat";

const amountText = (l: Pick<ShoppingLine, "amount" | "unit">) => (l.amount === null ? "" : formatAmount(l.amount, l.unit));

export function Einkauf() {
  const katalog = useKatalog();
  const { ready, data, commit, notify } = useApp();
  const { storePurchases } = useActions();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<ShoppingLine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lines = useMemo(() => (ready ? shoppingLines(data, katalog, today()) : []), [ready, data, katalog]);
  const sources = resolveSources(data);
  const checked = lines.filter((l) => l.checked);

  if (!ready) return <><PageTitle>Einkaufsliste</PageTitle><Loading /></>;

  const change = (line: ShoppingLine, patch: Partial<Pick<ShoppingOverride, "checked" | "removed" | "amount">>): Change => {
    const item = data.shoppingItems.find((i) => i.id === line.key);
    if (item) return patch.removed ? del("shoppingItems", item.id) : put("shoppingItems", { ...item, ...(patch.checked === undefined ? {} : { checked: patch.checked }), ...(patch.amount === undefined ? {} : { amount: patch.amount }) });
    // Nur eine noch gültige Änderung fortschreiben.
    return put("shoppingOverrides", { id: line.key, baseGrams: line.grams, checked: line.checked, removed: false, amount: line.edited ? line.amount : null, ...patch });
  };
  const restore = (line: ShoppingLine): Change => {
    const item = data.shoppingItems.find((i) => i.id === line.key);
    if (item) return put("shoppingItems", item);
    const override = data.shoppingOverrides.find((o) => o.id === line.key);
    return override ? put("shoppingOverrides", override) : del("shoppingOverrides", line.key);
  };
  const remove = async (line: ShoppingLine) => {
    if (await commit([change(line, { removed: true })])) notify(`${line.name} entfernt.`, () => void commit([restore(line)]));
  };

  async function add(event: FormEvent) {
    event.preventDefault();
    const parsed = parseIngredients(text, katalog).filter((p) => p.text.length <= 80);
    if (parsed.length === 0 || parsed.some((p) => p.amount !== null && (p.amount <= 0 || p.amount > 100_000))) return setError("Schreib zum Beispiel: 2 Zitronen, Spülmittel");
    setError(null);
    const ok = await commit(parsed.map((p) => put("shoppingItems", {
      id: newId(), ingredientId: p.ingredient?.id ?? null, name: p.ingredient?.plural ?? p.text, category: p.ingredient?.category ?? "sonstiges", amount: p.amount, unit: p.unit, checked: false,
    })));
    if (ok) setText("");
  }

  async function share() {
    const open = lines.filter((l) => !l.checked);
    const body = SHOPPING_CATEGORIES.flatMap((c) => {
      const items = open.filter((l) => l.category === c);
      return items.length > 0 ? [`${SHOPPING_TEXT[c]}:`, ...items.map((l) => `- ${[l.name, amountText(l)].filter(Boolean).join(", ")}`), ""] : [];
    }).join("\n").trim();
    try {
      if (navigator.share) await navigator.share({ title: "Einkaufsliste", text: body });
      else {
        await navigator.clipboard.writeText(body);
        notify("Einkaufsliste kopiert. Du kannst sie jetzt einfügen.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) notify("Teilen hat nicht geklappt. Bitte versuche es noch einmal.");
    }
  }

  async function clear() {
    const { shoppingItems, shoppingOverrides, shoppingSources } = data;
    const all = { shoppingItems, shoppingOverrides, shoppingSources };
    const names = Object.keys(all) as (keyof typeof all)[];
    if (await commit(names.flatMap((n) => all[n].map((x) => del(n, x.id))))) {
      notify("Einkaufsliste geleert.", () => void commit(names.flatMap((n) => all[n].map((item) => ({ type: "put", collection: n, item }) as Change))));
    }
  }

  return (
    <>
      <PageTitle action={lines.length > 0 && <button type="button" className="btn-secondary" onClick={() => void share()} disabled={checked.length === lines.length}><Share2 size={18} aria-hidden /> Teilen</button>}>Einkaufsliste</PageTitle>
      <form onSubmit={add} className="card p-5">
        <label htmlFor="artikel" className="font-semibold">Artikel hinzufügen</label>
        <div className="mt-2 flex gap-2">
          <input id="artikel" className="field" value={text} maxLength={500} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="2 Zitronen, Spülmittel" aria-invalid={error !== null} />
          <button className="btn-secondary shrink-0">Hinzufügen</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-koralle-dunkel">{error}</p>}
      </form>

      {lines.length === 0 && sources.length === 0 ? (
        <div className="mt-6"><Empty title="Deine Liste ist leer.">Füge Rezepte oder deinen Wochenplan hinzu. SOFRA fasst gleiche Zutaten zusammen und zieht deinen Vorrat ab.<br /><Link href="/woche" className="btn-secondary mt-4">Zum Wochenplan</Link></Empty></div>
      ) : (
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-4">
            {lines.length === 0 && <Empty title="Alles da.">Für die gewählten Gerichte ist alles im Vorrat.</Empty>}
            {SHOPPING_CATEGORIES.map((c) => {
              const items = lines.filter((l) => l.category === c);
              return items.length > 0 && (
                <section key={c} className="card p-5">
                  <h2 className="text-lg font-bold">{SHOPPING_TEXT[c]}</h2>
                  <ul className="mt-1 divide-y divide-linie">
                    {items.map((l) => (
                      <li key={l.key} className="flex items-center gap-1">
                        <label className="flex min-h-13 min-w-0 grow items-center gap-3 py-2">
                          <input type="checkbox" className="size-6 shrink-0 accent-tuerkis" checked={l.checked} onChange={(e) => void commit([change(l, { checked: e.target.checked })])} />
                          <span className={`min-w-0 grow break-words ${l.checked ? "text-schiefer line-through" : ""}`}><span className="font-semibold">{l.name}</span>{l.amount !== null && <> – <span className="whitespace-nowrap tabular-nums">{amountText(l)}</span></>}</span>
                        </label>
                        <button type="button" className="icon-btn" onClick={() => setEditing(l)} aria-label={`Menge von ${l.name} ändern`}><Pencil size={17} aria-hidden /></button>
                        <button type="button" className="icon-btn" onClick={() => void remove(l)} aria-label={`${l.name} entfernen`}><Trash2 size={17} aria-hidden /></button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {checked.length > 0 && (
              <div className="sticky bottom-20 md:bottom-4">
                <button type="button" className="btn w-full bg-tuerkis text-white shadow-lg" onClick={() => void storePurchases(checked)}>{checked.length === 1 ? "1 gekauften Artikel in den Vorrat legen" : `${checked.length} gekaufte Artikel in den Vorrat legen`}</button>
              </div>
            )}
          </div>
          <aside className="card p-5">
            <h2 className="text-lg font-bold">Gerichte auf der Liste</h2>
            {sources.length === 0 ? <p className="mt-1 text-schiefer">Noch keine.</p> : (
              <ul className="mt-1 divide-y divide-linie">
                {sources.map((s) => {
                  const recipe = katalog.recipe(s.recipeSlug);
                  const original = data.shoppingSources.find((x) => x.id === s.id)!;
                  return recipe && (
                    <li key={s.id} className="flex flex-wrap items-center gap-x-2 py-2">
                      <Link href={`/rezept/${recipe.slug}`} lang="tr" className="min-w-32 grow py-2 font-semibold hover:underline">{recipe.originalName}</Link>
                      {s.planEntryId ? <span className="text-sm text-schiefer">{s.servings} Portionen, aus dem Plan</span>
                        : <Stepper value={s.servings} onChange={(n) => void commit([put("shoppingSources", { ...original, servings: n })])} label={`Portionen ${recipe.originalName}`} />}
                      <button type="button" className="icon-btn" aria-label={`${recipe.originalName} von der Liste nehmen`} onClick={async () => { if (await commit([del("shoppingSources", s.id)])) notify(`${recipe.originalName} entfernt.`, () => void commit([put("shoppingSources", original)])); }}><Trash2 size={17} aria-hidden /></button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-sm text-schiefer">Dein Vorrat ist schon abgezogen. Abgelaufenes zählt nicht mit.</p>
            <button type="button" className="btn-quiet mt-2 -ml-3" onClick={() => void clear()}>Liste leeren</button>
          </aside>
        </div>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.name ?? ""}>
        {editing && <MengeFormular line={editing} onSave={async (amount) => { if (await commit([change(editing, { amount })])) setEditing(null); }} />}
      </Sheet>
    </>
  );
}

function MengeFormular({ line, onSave }: { line: ShoppingLine; onSave: (amount: number | null) => Promise<void> }) {
  const katalog = useKatalog();
  const [value, setValue] = useState(line.amount?.toString().replace(".", ",") ?? "");
  const [error, setError] = useState(false);
  return (
    <form className="space-y-4 py-2" onSubmit={(e) => { e.preventDefault(); const n = parseAmount(value); if (n === null || Number.isNaN(n)) setError(true); else void onSave(n); }}>
      <label className="block"><span className="mb-1.5 block font-semibold">Menge in {line.unit}</span>
        <input className="field" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={error} /></label>
      {error && <p role="alert" className="font-medium text-koralle-dunkel">Die Menge muss eine Zahl größer als 0 sein.</p>}
      {line.recipeSlugs.length > 0 && <p className="text-sm text-schiefer">Für {line.recipeSlugs.map((s) => katalog.recipe(s)?.originalName).join(", ")}. Kommen Gerichte dazu, rechnet SOFRA wieder neu.</p>}
      <button className="btn-primary w-full">Speichern</button>
      {line.edited && <button type="button" className="btn-quiet w-full" onClick={() => void onSave(null)}><RotateCcw size={18} aria-hidden /> Berechnete Menge verwenden</button>}
    </form>
  );
}
