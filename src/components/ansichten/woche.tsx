"use client";

import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, GripVertical, Plus, Shuffle, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { newId, today, useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { del, put, type Change } from "@/data/store";
import { addDays, formatDay, mondayOf, weekDays } from "@/domain/datum";
import { sourcesFromPlan, totalServings } from "@/domain/einkauf";
import { scoreRecipes } from "@/domain/empfehlung";
import { normalize } from "@/domain/texterkennung";
import { MEAL_SLOTS, type MealSlot, type PlanEntry } from "@/domain/types";
import { fillWeek, moveEntry, removeWithLeftovers } from "@/domain/wochenplan";
import { SLOT_TEXT } from "@/lib/texte";
import { Bild } from "../bild";
import { Loading, PageTitle, Sheet, Stepper, ToggleChip } from "../ui";

type Target = { date: string; slot: MealSlot };

export function Woche() {
  const katalog = useKatalog();
  const { ready, data, profile, commit, notify } = useApp();
  const { saveProfile } = useActions();
  const [offset, setOffset] = useState(0);
  const [round, setRound] = useState(0);
  const [leftovers, setLeftovers] = useState(true);
  const [picking, setPicking] = useState<Target | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));

  if (!ready) return <><PageTitle>Wochenplan</PageTitle><Loading /></>;

  const day = today();
  const days = weekDays(addDays(mondayOf(day), offset * 7));
  const entries = data.plan.filter((e) => days.includes(e.date));
  const slots = MEAL_SLOTS.filter((s) => s !== "fruehstueck" || profile.planBreakfast || entries.some((e) => e.slot === s));
  const opened = data.plan.find((e) => e.id === openId) ?? null;
  const ctx = { data, profile, katalog, today: day };
  const upcoming = days.filter((d) => d >= day);

  const undoable = async (changes: Change[], text: string) => {
    const before = data.plan;
    const touched = new Set(changes.flatMap((c) => (c.type === "delete" ? [c.id] : c.type === "put" ? [c.item.id] : [])));
    const undo = [...touched].map((id) => { const old = before.find((e) => e.id === id); return old ? put("plan", old) : del("plan", id); });
    if (await commit(changes)) notify(text, () => void commit(undo));
  };

  const fill = async (fresh: boolean) => {
    const nextRound = fresh ? round + 1 : round;
    setRound(nextRound);
    // Vergangene Tage bleiben, wie sie waren.
    const old = fresh ? entries.filter((e) => e.date >= day) : [];
    const removed = new Set(old.flatMap((e) => removeWithLeftovers(e.id, data.plan)));
    const created = fillWeek(upcoming, data.plan.filter((e) => !removed.has(e.id)), ctx, { leftovers, newId, round: nextRound });
    if (created.length === 0) return notify(upcoming.length === 0 ? "Diese Woche ist schon vorbei." : "Es ist schon alles geplant, oder zu deinem Profil passt kein weiteres Gericht.");
    await undoable([...[...removed].map((id) => del("plan", id)), ...created.map((e) => put("plan", e))], fresh ? "Neuer Plan für die Woche." : `${created.length} Mahlzeiten eingeplant.`);
  };

  const move = async (id: string, target: Target) => {
    const result = moveEntry(id, target.date, target.slot, data.plan);
    if (!result.ok) return notify(result.reason);
    await undoable(result.changed.map((e) => put("plan", e)), result.changed.length > 1 ? "Gerichte getauscht." : "Gericht verschoben.");
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    if (!over) return;
    const [date, slot] = String(over.id).split("|") as [string, MealSlot];
    const entry = data.plan.find((e) => e.id === active.id);
    if (entry && (entry.date !== date || entry.slot !== slot)) void move(entry.id, { date, slot });
  };

  const toShopping = async () => {
    const relevant = entries.filter((e) => e.date >= day);
    const ids = new Set(relevant.map((e) => e.id));
    // Bereits übertragene Einträge ersetzen, nicht doppelt aufnehmen. Verwaiste gleich mit entfernen.
    const old = data.shoppingSources.filter((s) => s.planEntryId && (ids.has(s.planEntryId) || !data.plan.some((e) => e.id === s.planEntryId)));
    const sources = sourcesFromPlan(relevant, data.plan, newId);
    if (sources.length === 0) return notify("Für die kommenden Tage ist noch nichts geplant.");
    if (await commit([...old.map((s) => del("shoppingSources", s.id)), ...sources.map((s) => put("shoppingSources", s))])) {
      notify(sources.length === 1 ? "1 Gericht steht auf der Einkaufsliste." : `${sources.length} Gerichte stehen auf der Einkaufsliste.`, () => void commit([...sources.map((s) => del("shoppingSources", s.id)), ...old.map((s) => put("shoppingSources", s))]));
    }
  };

  return (
    <>
      <PageTitle>Wochenplan</PageTitle>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center">
          <button type="button" className="icon-btn -ml-3" onClick={() => setOffset(offset - 1)} aria-label="Vorherige Woche"><ChevronLeft aria-hidden /></button>
          <h2 className="min-w-44 text-center text-lg font-bold" aria-live="polite">{formatDay(days[0]!, { day: "numeric", month: "short" })} bis {formatDay(days[6]!, { day: "numeric", month: "short" })}</h2>
          <button type="button" className="icon-btn" onClick={() => setOffset(offset + 1)} aria-label="Nächste Woche"><ChevronRight aria-hidden /></button>
        </div>
        {offset !== 0 && <button type="button" className="btn-quiet" onClick={() => setOffset(0)}>Diese Woche</button>}
        <div className="flex flex-wrap gap-2 md:ml-auto">
          <ToggleChip on={leftovers} onClick={() => setLeftovers(!leftovers)}>Reste mittags nutzen</ToggleChip>
          <ToggleChip on={profile.planBreakfast} onClick={() => void saveProfile({ planBreakfast: !profile.planBreakfast })}>Frühstück</ToggleChip>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {entries.length < days.length * slots.length && upcoming.length > 0 && <button type="button" className="btn-primary" onClick={() => void fill(false)}>Woche füllen</button>}
        {entries.some((e) => e.date >= day) && (
          <>
            <button type="button" className="btn-secondary" onClick={() => void toShopping()}><ShoppingBasket size={18} aria-hidden /> Auf die Einkaufsliste</button>
            <button type="button" className="btn-quiet" onClick={() => void fill(true)}><Shuffle size={18} aria-hidden /> Neu mischen</button>
          </>
        )}
      </div>

      <DndContext id="wochenplan" sensors={sensors} onDragStart={(e) => setDragging(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}
        accessibility={{ screenReaderInstructions: { draggable: "Leertaste zum Aufnehmen, Pfeiltasten zum Bewegen, Leertaste zum Ablegen, Escape zum Abbrechen. Alternativ das Gericht öffnen und Verschieben wählen." } }}>
        <ol className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-7">
          {days.map((d) => (
            <li key={d} className={`card p-3 ${d === day ? "ring-2 ring-koralle" : ""} ${d < day ? "opacity-70" : ""}`}>
              <h3 className="px-1 font-bold">{formatDay(d, { weekday: "long" })} <span className="font-sans text-sm font-medium text-schiefer">{d === day ? "heute" : formatDay(d, { day: "numeric", month: "numeric" })}</span></h3>
              <div className="mt-2 grid gap-2">
                {slots.map((s) => <Platz key={s} target={{ date: d, slot: s }} entry={entries.find((e) => e.date === d && e.slot === s)} onAdd={setPicking} onOpen={setOpenId} />)}
              </div>
            </li>
          ))}
        </ol>
        <DragOverlay>{dragging && <div className="rounded-2xl bg-kobalt px-4 py-3 font-semibold text-white shadow-lg">{katalog.recipe(data.plan.find((e) => e.id === dragging)?.recipeSlug ?? "")?.originalName}</div>}</DragOverlay>
      </DndContext>

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={picking ? `${formatDay(picking.date, { weekday: "long" })}, ${SLOT_TEXT[picking.slot]}` : ""}>
        {picking && <Auswahl slot={picking.slot} onPick={async (slug) => {
          const old = data.plan.find((e) => e.date === picking.date && e.slot === picking.slot);
          setPicking(null);
          const entry: PlanEntry = { id: newId(), ...picking, recipeSlug: slug, servings: old?.servings ?? profile.cookFor, leftoverOf: null };
          await undoable([...(old ? removeWithLeftovers(old.id, data.plan).map((id) => del("plan", id)) : []), put("plan", entry)], `${katalog.recipe(slug)?.originalName} eingeplant.`);
        }} />}
      </Sheet>
      <Sheet open={opened !== null} onClose={() => setOpenId(null)} title={katalog.recipe(opened?.recipeSlug ?? "")?.originalName ?? "Gericht"}>
        {opened && <Details entry={opened} days={days} slots={slots}
          onSwap={() => { setOpenId(null); setPicking({ date: opened.date, slot: opened.slot }); }}
          onMove={(t) => { setOpenId(null); void move(opened.id, t); }}
          onLeftovers={() => {
            const date = addDays(opened.date, 1);
            if (data.plan.some((e) => e.date === date && e.slot === "mittag")) return notify("Am nächsten Mittag ist schon etwas geplant.");
            setOpenId(null);
            void undoable([put("plan", { id: newId(), date, slot: "mittag", recipeSlug: opened.recipeSlug, servings: opened.servings, leftoverOf: opened.id })], "Reste für den nächsten Mittag eingeplant.");
          }}
          onRemove={() => { setOpenId(null); void undoable(removeWithLeftovers(opened.id, data.plan).map((id) => del("plan", id)), "Aus dem Plan entfernt."); }} />}
      </Sheet>
    </>
  );
}

function Platz({ target, entry, onAdd, onOpen }: { target: Target; entry: PlanEntry | undefined; onAdd: (t: Target) => void; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${target.date}|${target.slot}` });
  return (
    <div ref={setNodeRef} data-platz={`${target.date}|${target.slot}`} className={`rounded-2xl transition-colors ${isOver ? "bg-kobalt-hell ring-2 ring-kobalt" : "bg-porzellan"}`}>
      {entry ? <Eintrag entry={entry} onOpen={onOpen} /> : (
        <button type="button" className="flex min-h-13 w-full items-center justify-between rounded-2xl px-3 text-sm text-schiefer hover:text-kobalt" onClick={() => onAdd(target)} aria-label={`${SLOT_TEXT[target.slot]} am ${formatDay(target.date, { weekday: "long" })} planen`}>
          {SLOT_TEXT[target.slot]} <Plus size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

function Eintrag({ entry, onOpen }: { entry: PlanEntry; onOpen: (id: string) => void }) {
  const katalog = useKatalog();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: entry.id });
  const recipe = katalog.recipe(entry.recipeSlug);
  if (!recipe) return null;
  return (
    <div ref={setNodeRef} className={`flex items-center lg:items-start ${isDragging ? "opacity-40" : ""}`}>
      <button type="button" className="flex min-w-0 grow items-center gap-3 rounded-2xl p-2 text-left hover:text-kobalt lg:flex-col lg:items-stretch lg:gap-2" onClick={() => onOpen(entry.id)}>
        <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-linie lg:size-16"><Bild recipe={recipe} sizes="64px" /></span>
        <span className="min-w-0">
          <span className="block text-xs text-schiefer">{SLOT_TEXT[entry.slot]}{entry.leftoverOf && ", Reste"}</span>
          <span lang="tr" className="block leading-tight font-semibold hyphens-auto">{recipe.originalName}</span>
        </span>
      </button>
      {/* Nur der Griff zieht: So lässt sich die Seite auf dem Handy weiter scrollen. */}
      <button type="button" className="flex h-13 w-11 shrink-0 cursor-grab touch-none items-center justify-center text-schiefer lg:w-7" {...listeners} {...attributes} aria-label={`${recipe.originalName} verschieben`}><GripVertical size={18} aria-hidden /></button>
    </div>
  );
}

function Auswahl({ slot, onPick }: { slot: MealSlot; onPick: (slug: string) => void }) {
  const katalog = useKatalog();
  const { data, profile } = useApp();
  const [query, setQuery] = useState("");
  const [day] = useState(today);
  const ranked = useMemo(() => scoreRecipes({ data, profile, katalog, today: day }).filter((s) => s.recipe.category !== "desserts" && s.recipe.category !== "reis-beilagen"), [data, profile, day, katalog]);
  const q = normalize(query);
  const list = ranked
    .filter((s) => normalize(`${s.recipe.originalName} ${s.recipe.name}`).includes(q))
    .sort((a, b) => Number(b.recipe.category === "fruehstueck") * (slot === "fruehstueck" ? 1 : -1) - Number(a.recipe.category === "fruehstueck") * (slot === "fruehstueck" ? 1 : -1));
  return (
    <div className="py-2">
      <input type="search" className="field" aria-label="Gericht suchen" placeholder="Gericht suchen" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="mt-3 divide-y divide-linie">
        {list.map(({ recipe, coverage }) => (
          <li key={recipe.slug}>
            <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left hover:text-kobalt" onClick={() => onPick(recipe.slug)}>
              <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-linie"><Bild recipe={recipe} sizes="48px" /></span>
              <span><span lang="tr" className="block font-semibold">{recipe.originalName}</span><span className="text-sm text-schiefer">{data.pantry.length > 0 ? (coverage.missing.length === 0 ? "alles im Vorrat" : `${coverage.missing.length} Zutaten fehlen`) : recipe.name}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="py-4 text-schiefer">Nichts gefunden, das zu deinem Profil passt.</p>}
    </div>
  );
}

function Details({ entry, days, slots, onSwap, onMove, onLeftovers, onRemove }: { entry: PlanEntry; days: string[]; slots: MealSlot[]; onSwap: () => void; onMove: (t: Target) => void; onLeftovers: () => void; onRemove: () => void }) {
  const { data, commit } = useApp();
  const source = data.plan.find((e) => e.id === entry.leftoverOf);
  const total = totalServings(entry, data.plan);
  return (
    <div className="space-y-5 py-2">
      {source && <p className="rounded-2xl bg-tuerkis-hell px-4 py-3">Reste vom {formatDay(source.date, { weekday: "long" })}. Die Portionen werden dort mitgekocht.</p>}
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold">Portionen</span>
        <Stepper value={entry.servings} label="Portionen" onChange={(n) => void commit([put("plan", { ...entry, servings: n })])} />
      </div>
      {total > entry.servings && <p className="-mt-3 text-sm text-schiefer">Mit Resten kochst du {total} Portionen.</p>}
      <label className="block"><span className="mb-1.5 block font-semibold">Verschieben nach</span>
        <select className="field" value={`${entry.date}|${entry.slot}`} onChange={(e) => { const [date, slot] = e.target.value.split("|") as [string, MealSlot]; onMove({ date, slot }); }}>
          {days.flatMap((d) => slots.map((s) => <option key={`${d}${s}`} value={`${d}|${s}`}>{formatDay(d, { weekday: "long" })}, {SLOT_TEXT[s]}</option>))}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={entry.leftoverOf ? `/rezept/${entry.recipeSlug}` : `/rezept/${entry.recipeSlug}/kochen?portionen=${Math.min(50, total)}`} className="btn-primary">{entry.leftoverOf ? "Rezept ansehen" : "Jetzt kochen"}</Link>
        <button type="button" className="btn-secondary" onClick={onSwap}>Anderes Gericht</button>
        {!entry.leftoverOf && total === entry.servings && <button type="button" className="btn-secondary" onClick={onLeftovers}>Reste für morgen</button>}
        <button type="button" className="btn-secondary text-koralle-dunkel" onClick={onRemove}>Entfernen</button>
      </div>
    </div>
  );
}
