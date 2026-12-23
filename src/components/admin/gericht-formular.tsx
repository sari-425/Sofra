"use client";

import { ArrowDown, ArrowUp, Eye, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Inhalt } from "@/content/pruefung";
import { newId, today } from "@/data/aktionen";
import { useKatalog } from "@/data/katalog";
import { useApp } from "@/data/provider";
import type { Photo } from "@/domain/katalog";
import { unitsFor } from "@/domain/mengen";
import { normalize } from "@/domain/texterkennung";
import { APPLIANCES, CUISINES, RECIPE_CATEGORIES, TASTES, UNITS, type Appliance, type Cuisine, type Ingredient, type Recipe, type RecipeCategory, type Unit } from "@/domain/types";
import { APPLIANCE_TEXT, CATEGORY_TEXT, CUISINE_TEXT, DIFFICULTY_TEXT, TASTE_TEXT } from "@/lib/texte";
import { blendeAus, ladeFotoHoch, speichereGericht, verwerfe, type Ergebnis } from "@/server/aktionen";
import { parseAmount } from "../ansichten/vorrat";
import { PageTitle, Sheet } from "../ui";
import { ZutatSuche } from "../zutat-suche";
import { Abschnitt, Auswahl, Fehlerliste, Feld, Haken, useVerlassenWarnung, zahlText } from "./felder";
import { FotoFeld, type FotoWert } from "./foto-feld";
import { ZutatFormular } from "./zutat-formular";

export interface Start {
  slug: string;
  inhalt: Inhalt;
  live: boolean;
  draft: boolean;
  /** Gehört zu den mitgelieferten Gerichten */
  original: boolean;
  /** Weicht vom mitgelieferten Gericht ab oder ist ausgeblendet */
  changed: boolean;
  originalPhoto: Photo | null;
}

/** Zeilen in der Form, in der man sie tippt. key hält die Eingabefelder beim Umsortieren zusammen. */
interface ZutatZeile { key: string; text: string; ingredientId: string | null; amount: string; unit: Unit; note: string; group: string; optional: boolean; frying: boolean }
interface SchrittZeile { key: string; text: string; minutes: string }

const LEER: Recipe = {
  slug: "neu", name: "", originalName: "", description: "", category: "hauptgerichte", cuisine: "tuerkisch", region: null, servings: 4,
  prepMinutes: 0, cookMinutes: 0, restMinutes: 0, difficulty: 1, equipment: [["herd"]], applianceNotes: {}, ingredients: [], steps: [], tastes: [],
  family: false, classic: false, goodAsLeftover: false, addedAt: "2000-01-01", review: "ungeprueft",
};
const neueZutat = (group = ""): ZutatZeile => ({ key: newId(), text: "", ingredientId: null, amount: "", unit: "g", note: "", group, optional: false, frying: false });
const neuerSchritt = (): SchrittZeile => ({ key: newId(), text: "", minutes: "" });

function verschiebe<T>(list: T[], from: number, by: number): T[] {
  const next = [...list];
  next.splice(from + by, 0, ...next.splice(from, 1));
  return next;
}

/** Ganze Zahl; leer = 0, NaN bei Unsinn */
const ganz = (text: string) => (/^\d*$/.test(text.trim()) ? Number(text) : NaN);

export function GerichtFormular({ start }: { start: Start | null }) {
  const katalog = useKatalog();
  const router = useRouter();
  const { notify } = useApp();
  const first = start?.inhalt.recipe ?? LEER;
  const [r, setR] = useState(first);
  const [times, setTimes] = useState({ servings: String(first.servings), prep: String(first.prepMinutes || ""), cook: String(first.cookMinutes || ""), rest: String(first.restMinutes || "") });
  const [lines, setLines] = useState<ZutatZeile[]>(() => first.ingredients.length === 0 ? [neueZutat()] : first.ingredients.map((l) => ({
    key: newId(), text: katalog.hasIngredient(l.ingredientId) ? katalog.ingredient(l.ingredientId).name : l.ingredientId, ingredientId: katalog.hasIngredient(l.ingredientId) ? l.ingredientId : null,
    amount: zahlText(l.amount), unit: l.unit, note: l.note ?? "", group: l.group ?? "", optional: l.optional, frying: l.frying,
  })));
  const [steps, setSteps] = useState<SchrittZeile[]>(() => first.steps.length === 0 ? [neuerSchritt()] : first.steps.map((s) => ({ key: newId(), text: s.text, minutes: s.timerMinutes ? String(s.timerMinutes) : "" })));
  const [photo, setPhoto] = useState<FotoWert>({ blob: null, foto: start?.inhalt.photo ?? null });
  const [errors, setErrors] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pending, begin] = useTransition();
  const [newFor, setNewFor] = useState<string | null>(null);
  const [asking, setAsking] = useState<"ausblenden" | "entwurf" | "alles" | null>(null);
  useVerlassenWarnung(dirty && !pending);

  const set = (patch: Partial<Recipe>) => { setDirty(true); setR((old) => ({ ...old, ...patch })); };
  const setTime = (patch: Partial<typeof times>) => { setDirty(true); setTimes({ ...times, ...patch }); };
  const changeLines = (next: ZutatZeile[]) => { setDirty(true); setLines(next); };
  const changeSteps = (next: SchrittZeile[]) => { setDirty(true); setSteps(next); };
  const setLine = (key: string, patch: Partial<ZutatZeile>) => { setDirty(true); setLines((old) => old.map((l) => (l.key === key ? { ...l, ...patch } : l))); };
  const pick = (key: string, i: Ingredient) => setLine(key, { ingredientId: i.id, text: i.name, unit: i.shopUnit === "kg" ? "g" : i.shopUnit === "l" ? "ml" : i.shopUnit });

  /** Übersetzt die Eingaben in ein Rezept oder nennt, was nicht lesbar ist. */
  function lese(): { recipe: Recipe } | { errors: string[] } {
    const wrong: string[] = [];
    if (!r.originalName.trim()) wrong.push("Bitte gib den Namen des Gerichts ein.");
    const number = (text: string, label: string) => { const n = ganz(text); if (Number.isNaN(n)) wrong.push(`${label}: Bitte gib eine ganze Zahl ein.`); return n; };
    const filled = lines.filter((l) => l.ingredientId || l.text.trim() || l.amount.trim());
    const ingredients = filled.map((l, i): Recipe["ingredients"][number] => {
      const amount = parseAmount(l.amount);
      if (!l.ingredientId) wrong.push(`Zutat ${i + 1} („${l.text}“): Wähle einen Treffer aus der Liste oder lege die Zutat neu an.`);
      if (Number.isNaN(amount)) wrong.push(`Zutat ${i + 1} („${l.text}“): Die Menge muss eine Zahl größer als 0 sein.`);
      return { ingredientId: l.ingredientId ?? "", amount, unit: l.unit, optional: l.optional, frying: l.frying, ...(l.note.trim() ? { note: l.note.trim() } : {}), ...(l.group.trim() ? { group: l.group.trim() } : {}) };
    });
    const recipe: Recipe = {
      ...r, ingredients,
      servings: number(times.servings, "Portionen"), prepMinutes: number(times.prep, "Vorbereitung"), cookMinutes: number(times.cook, "Kochen oder Backen"), restMinutes: number(times.rest, "Ruhezeit"),
      steps: steps.filter((s) => s.text.trim()).map((s, i) => { const n = number(s.minutes, `Schritt ${i + 1}, Timer`); return { text: s.text.trim(), ...(n ? { timerMinutes: n } : {}) }; }),
      equipment: r.equipment.filter((g) => g.length > 0),
      applianceNotes: Object.fromEntries(Object.entries(r.applianceNotes).filter(([a, note]) => note.trim() && r.equipment.flat().includes(a as Appliance))),
      region: r.region?.name.trim() ? r.region : null,
      addedAt: start ? r.addedAt : today(),
    };
    if (recipe.servings < 1) wrong.push("Portionen: mindestens 1.");
    if (!recipe.tip?.trim()) delete recipe.tip;
    return wrong.length > 0 ? { errors: wrong } : { recipe };
  }

  function run<T>(work: () => Promise<Ergebnis<T>>, done: (result: T) => void) {
    setErrors([]);
    begin(async () => {
      const result = await work().catch(() => null);
      if (!result) return setErrors(["Das hat nicht geklappt. Deine Eingaben sind noch da. Prüfe die Verbindung und versuche es noch einmal."]);
      if (!result.ok) return setErrors(result.errors);
      done(result);
    });
  }

  function save(publish: boolean, preview = false) {
    const read = lese();
    if ("errors" in read) return setErrors(read.errors);
    if (photo.foto && !photo.foto.file && !photo.blob) return setErrors(["Das Foto wird noch vorbereitet. Bitte versuche es gleich noch einmal."]);
    run(async () => {
      let foto = photo.foto;
      if (foto && photo.blob) {
        const form = new FormData();
        form.set("bild", new File([photo.blob], "bild.jpg", { type: "image/jpeg" }));
        const upload = await ladeFotoHoch(form);
        if (!upload.ok) return upload;
        foto = { ...foto, file: upload.file };
        // Scheitert danach das Speichern, wird das Foto nicht noch einmal hochgeladen.
        setPhoto({ blob: null, foto });
      }
      return speichereGericht(start?.slug ?? null, { recipe: read.recipe, photo: foto && { ...foto, file: foto.file! } }, publish);
    }, ({ slug }) => {
      setDirty(false);
      notify(publish ? `${read.recipe.originalName} ist veröffentlicht.` : "Der Entwurf ist gespeichert.");
      if (preview) router.push(`/admin/gerichte/${slug}/vorschau`);
      else if (publish) router.push("/admin");
      else if (!start) router.replace(`/admin/gerichte/${slug}`);
      else router.refresh();
    });
  }

  const twin = start ? undefined : katalog.recipes.find((x) => normalize(x.originalName) === normalize(r.originalName));
  const status = !start ? null : start.live ? (start.draft ? "Veröffentlicht. Du bearbeitest einen Entwurf, den noch niemand sieht." : "Veröffentlicht.") : start.original ? "Ausgeblendet. In der App ist dieses Gericht nicht zu sehen." : "Entwurf. In der App ist dieses Gericht noch nicht zu sehen.";
  return (
    <div className="mx-auto max-w-3xl">
      <p className="mb-2"><Link href="/admin" className="text-kobalt underline">Alle Gerichte</Link></p>
      <PageTitle>{start ? first.originalName : "Neues Gericht"}</PageTitle>
      {status && <p className="-mt-3 mb-6 text-schiefer">{status}{start!.live && <> <a href={`/rezept/${start!.slug}`} className="text-kobalt underline">In der App ansehen</a></>}</p>}

      <div className="space-y-6">
        <Abschnitt title="Foto"><FotoFeld value={photo} onChange={(p) => { setDirty(true); setPhoto(p); }} originalPhoto={start?.originalPhoto ?? null} /></Abschnitt>

        <Abschnitt title="Über das Gericht">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Feld label="Name des Gerichts" hint="So wie es heißt, z. B. „Mercimek Çorbası“."><input className="field" maxLength={120} value={r.originalName} onChange={(e) => set({ originalName: e.target.value })} /></Feld>
            <Feld label="Deutsche Bezeichnung" hint="z. B. „Rote Linsensuppe“"><input className="field" maxLength={120} value={r.name} onChange={(e) => set({ name: e.target.value })} /></Feld>
          </div>
          {twin && <p className="rounded-2xl bg-senf-hell px-4 py-3 text-senf">Dieses Gericht gibt es schon. <Link href={`/admin/gerichte/${twin.slug}`} className="font-semibold underline">Vorhandenes bearbeiten</Link></p>}
          <Feld label="Kurze Beschreibung"><textarea className="field" rows={3} maxLength={600} value={r.description} onChange={(e) => set({ description: e.target.value })} /></Feld>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Feld label="Kategorie"><select className="field" value={r.category} onChange={(e) => set({ category: e.target.value as RecipeCategory })}>{RECIPE_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_TEXT[c]}</option>)}</select></Feld>
            <Feld label="Küche"><select className="field" value={r.cuisine} onChange={(e) => set({ cuisine: e.target.value as Cuisine })}>{CUISINES.map((c) => <option key={c} value={c}>{CUISINE_TEXT[c]}</option>)}</select></Feld>
            <Feld label="Aufwand"><select className="field" value={r.difficulty} onChange={(e) => set({ difficulty: Number(e.target.value) as Recipe["difficulty"] })}>{([1, 2, 3] as const).map((d) => <option key={d} value={d}>{DIFFICULTY_TEXT[d]}</option>)}</select></Feld>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Feld label="Portionen"><input className="field" inputMode="numeric" value={times.servings} onChange={(e) => setTime({ servings: e.target.value })} /></Feld>
            <Feld label="Vorbereiten (Min.)"><input className="field" inputMode="numeric" value={times.prep} onChange={(e) => setTime({ prep: e.target.value })} /></Feld>
            <Feld label="Kochen (Min.)"><input className="field" inputMode="numeric" value={times.cook} onChange={(e) => setTime({ cook: e.target.value })} /></Feld>
            <Feld label="Ruhen (Min.)"><input className="field" inputMode="numeric" value={times.rest} onChange={(e) => setTime({ rest: e.target.value })} /></Feld>
          </div>
        </Abschnitt>

        <Abschnitt title="Zutaten">
          <ol className="space-y-4">
            {lines.map((l, n) => {
              const ingredient = l.ingredientId && katalog.hasIngredient(l.ingredientId) ? katalog.ingredient(l.ingredientId) : null;
              const units: Unit[] = ingredient ? [...new Set<Unit>([...unitsFor(ingredient), ...(ingredient.grams.Prise ? ["Prise" as const] : [])])] : [...UNITS];
              return (
                <li key={l.key} className="rounded-2xl border border-linie p-4" aria-label={`Zutat ${n + 1}`}>
                  <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[1fr_7rem_8rem]">
                    <div className="col-span-2 sm:col-span-1">
                      <ZutatSuche withFree label={`Zutat ${n + 1}`} value={l.text} onChange={(text) => setLine(l.key, { text, ingredientId: null })} onPick={(i) => pick(l.key, i)} />
                      {/* onMouseDown: Sonst klappt die Trefferliste zu, und der Knopf rutscht unter dem Finger weg. */}
                      {l.text.trim() && !ingredient && <button type="button" className="btn-quiet mt-1" onMouseDown={(e) => e.preventDefault()} onClick={() => setNewFor(l.key)}><Plus size={18} aria-hidden />„{l.text.trim()}“ neu anlegen</button>}
                    </div>
                    <Feld label="Menge"><input className="field" inputMode="decimal" placeholder="nach Bedarf" value={l.amount} onChange={(e) => setLine(l.key, { amount: e.target.value })} /></Feld>
                    <Feld label="Einheit"><select className="field" value={l.unit} onChange={(e) => setLine(l.key, { unit: e.target.value as Unit })}>{(units.includes(l.unit) ? units : [l.unit, ...units]).map((u) => <option key={u}>{u}</option>)}</select></Feld>
                  </div>
                  <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                    <details className="flex-1" open={l.optional || l.frying || undefined}>
                      <summary className="min-h-11 py-2.5 font-semibold text-kobalt">Details{l.note && `: ${l.note}`}{l.group && ` (${l.group})`}</summary>
                      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                        <Feld label="Hinweis" hint="z. B. „fein gehackt“"><input className="field" maxLength={200} value={l.note} onChange={(e) => setLine(l.key, { note: e.target.value })} /></Feld>
                        <Feld label="Überschrift" hint="z. B. „Für die Soße“. Gleiche Überschrift = eine Gruppe."><input className="field" maxLength={80} value={l.group} onChange={(e) => setLine(l.key, { group: e.target.value })} /></Feld>
                        <Haken label="Kann man weglassen" checked={l.optional} onChange={(optional) => setLine(l.key, { optional })} />
                        <Haken label="Öl zum Frittieren" checked={l.frying} onChange={(frying) => setLine(l.key, { frying })} />
                      </div>
                    </details>
                    <Reihenfolge label={`Zutat ${n + 1}`} index={n} count={lines.length} onMove={(by) => changeLines(verschiebe(lines, n, by))} onRemove={() => changeLines(lines.filter((x) => x.key !== l.key))} />
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn-secondary" onClick={() => changeLines([...lines, neueZutat(lines.at(-1)?.group)])}><Plus size={20} aria-hidden />Zutat hinzufügen</button>
        </Abschnitt>

        <Abschnitt title="Zubereitung">
          <ol className="space-y-4">
            {steps.map((s, n) => (
              <li key={s.key} className="rounded-2xl border border-linie p-4" aria-label={`Schritt ${n + 1}`}>
                <Feld label={`Schritt ${n + 1}`}><textarea className="field" rows={3} maxLength={2000} value={s.text} onChange={(e) => changeSteps(steps.map((x) => (x.key === s.key ? { ...x, text: e.target.value } : x)))} /></Feld>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                  <label className="flex items-center gap-2"><span className="font-semibold">Timer (Min.)</span><input className="field w-24" inputMode="numeric" placeholder="–" value={s.minutes} onChange={(e) => changeSteps(steps.map((x) => (x.key === s.key ? { ...x, minutes: e.target.value } : x)))} /></label>
                  <Reihenfolge label={`Schritt ${n + 1}`} index={n} count={steps.length} onMove={(by) => changeSteps(verschiebe(steps, n, by))} onRemove={() => changeSteps(steps.filter((x) => x.key !== s.key))} />
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="btn-secondary" onClick={() => changeSteps([...steps, neuerSchritt()])}><Plus size={20} aria-hidden />Schritt hinzufügen</button>
          <Feld label="Tipp (freiwillig)"><textarea className="field" rows={2} maxLength={1000} value={r.tip ?? ""} onChange={(e) => set({ tip: e.target.value })} /></Feld>
        </Abschnitt>

        <Abschnitt title="Geräte">
          <p className="text-schiefer">SOFRA schlägt Gerichte nur vor, wenn das nötige Gerät da ist. Mehrere Geräte in einer Zeile heißt: Eines davon reicht.</p>
          {r.equipment.map((group, n) => (
            <div key={n} className="flex items-start gap-2 border-b border-linie pb-4">
              <div className="flex-1"><Auswahl label={n === 0 ? "Man braucht" : "und außerdem"} all={APPLIANCES} text={APPLIANCE_TEXT} value={group} onChange={(g) => set({ equipment: r.equipment.map((x, i) => (i === n ? g : x)) })} /></div>
              <button type="button" className="icon-btn" aria-label={`Gerätezeile ${n + 1} entfernen`} onClick={() => set({ equipment: r.equipment.filter((_, i) => i !== n) })}><Trash2 size={18} aria-hidden /></button>
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => set({ equipment: [...r.equipment, []] })}><Plus size={20} aria-hidden />{r.equipment.length === 0 ? "Gerät angeben" : "Weiteres nötiges Gerät"}</button>
          {[...new Set(r.equipment.flat())].map((a) => (
            <Feld key={a} label={`Hinweis für ${APPLIANCE_TEXT[a]} (freiwillig)`}><textarea className="field" rows={2} maxLength={1000} value={r.applianceNotes[a] ?? ""} onChange={(e) => set({ applianceNotes: { ...r.applianceNotes, [a]: e.target.value } })} /></Feld>
          ))}
        </Abschnitt>

        <Abschnitt title="Einordnung">
          <Auswahl label="Geschmack" all={TASTES} text={TASTE_TEXT} value={r.tastes} onChange={(tastes) => set({ tastes })} />
          <div>
            <Haken label="Gut für Familien mit Kindern" checked={r.family} onChange={(family) => set({ family })} />
            <Haken label="Klassiker" checked={r.classic} onChange={(classic) => set({ classic })} />
            <Haken label="Schmeckt auch am nächsten Tag" checked={r.goodAsLeftover} onChange={(goodAsLeftover) => set({ goodAsLeftover })} />
            <Haken label="Nachgekocht und geprüft" checked={r.review === "geprueft"} onChange={(on) => set({ review: on ? "geprueft" : "ungeprueft" })} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Feld label="Region (freiwillig)"><input className="field" maxLength={80} value={r.region?.name ?? ""} onChange={(e) => set({ region: { name: e.target.value, sourceUrl: r.region?.sourceUrl ?? "" } })} /></Feld>
            {r.region?.name && <Feld label="Link zur Quelle der Region"><input className="field" type="url" maxLength={500} placeholder="https://" value={r.region.sourceUrl} onChange={(e) => set({ region: { name: r.region!.name, sourceUrl: e.target.value } })} /></Feld>}
          </div>
        </Abschnitt>

        {start && (
          <Abschnitt title="Weitere Aktionen">
            <div className="flex flex-wrap gap-2">
              {start.live && <button type="button" className="btn-secondary" disabled={pending} onClick={() => setAsking("ausblenden")}>Aus der App nehmen</button>}
              {start.draft && (start.live || start.original) && <button type="button" className="btn-secondary" disabled={pending} onClick={() => setAsking("entwurf")}>Entwurf verwerfen</button>}
              {start.original ? start.changed && <button type="button" className="btn-secondary" disabled={pending} onClick={() => setAsking("alles")}>Original wiederherstellen</button>
                : <button type="button" className="btn-secondary text-koralle-dunkel" disabled={pending} onClick={() => setAsking("alles")}><Trash2 size={18} aria-hidden />Gericht löschen</button>}
              {!start.changed && !start.draft && <p className="w-full text-sm text-schiefer">Dieses Gericht wird mitgeliefert. Du kannst es ändern oder ausblenden, das Original bleibt erhalten.</p>}
            </div>
          </Abschnitt>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linie bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-3xl space-y-3 px-5 py-3">
          <Fehlerliste errors={errors} />
          <div className="flex gap-2">
            <button type="button" className="icon-btn border border-linie" disabled={pending} onClick={() => save(false, true)} aria-label="Entwurf speichern und Vorschau zeigen" title="Vorschau"><Eye size={20} aria-hidden /></button>
            <button type="button" className="btn-secondary flex-1 px-3" disabled={pending} onClick={() => save(false)} aria-label="Entwurf speichern"><span className="sm:hidden">Entwurf</span><span className="hidden sm:inline">Entwurf speichern</span></button>
            <button type="button" className="btn-primary flex-1 px-3" disabled={pending} onClick={() => save(true)}>{pending ? "Moment …" : "Veröffentlichen"}</button>
          </div>
        </div>
      </div>

      <Sheet open={newFor !== null} onClose={() => setNewFor(null)} title="Neue Zutat">
        {newFor && <ZutatFormular ingredient={null} name={lines.find((l) => l.key === newFor)?.text.trim() ?? ""} onSaved={(i) => { pick(newFor, i); setNewFor(null); notify(`${i.name} ist angelegt.`); }} />}
      </Sheet>
      <Sheet open={asking !== null} onClose={() => setAsking(null)} title={asking === "ausblenden" ? "Aus der App nehmen?" : asking === "entwurf" ? "Entwurf verwerfen?" : start?.original ? "Original wiederherstellen?" : "Gericht löschen?"}>
        <p className="py-2">
          {asking === "ausblenden" ? "Das Gericht ist für niemanden mehr zu sehen, auch nicht in Wochenplänen und Merklisten. Sein Inhalt bleibt hier erhalten, und du kannst es jederzeit wieder veröffentlichen."
            : asking === "entwurf" ? "Deine noch nicht veröffentlichten Änderungen gehen verloren."
            : start?.original ? "Deine Änderungen und dein Foto werden gelöscht. Das mitgelieferte Gericht erscheint wieder in der App."
            : "Rezept und Foto werden endgültig gelöscht. Das lässt sich nicht rückgängig machen."}
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setAsking(null)}>Abbrechen</button>
          <button type="button" className="btn-primary" disabled={pending} onClick={() => {
            const what = asking!;
            setAsking(null);
            run(() => (what === "ausblenden" ? blendeAus(start!.slug) : verwerfe(start!.slug, what)), () => { setDirty(false); notify("Erledigt."); router.push("/admin"); });
          }}>{asking === "ausblenden" ? "Aus der App nehmen" : asking === "entwurf" ? "Verwerfen" : start?.original ? "Wiederherstellen" : "Endgültig löschen"}</button>
        </div>
      </Sheet>
    </div>
  );
}

function Reihenfolge({ label, index, count, onMove, onRemove }: { label: string; index: number; count: number; onMove: (by: number) => void; onRemove: () => void }) {
  return (
    <div className="flex">
      <button type="button" className="icon-btn disabled:opacity-30" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`${label} nach oben`}><ArrowUp size={18} aria-hidden /></button>
      <button type="button" className="icon-btn disabled:opacity-30" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`${label} nach unten`}><ArrowDown size={18} aria-hidden /></button>
      <button type="button" className="icon-btn" onClick={onRemove} aria-label={`${label} entfernen`}><Trash2 size={18} aria-hidden /></button>
    </div>
  );
}
