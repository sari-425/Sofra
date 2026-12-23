"use client";

import { Bookmark, Check, ChefHat, Clock, Heart, Info, MapPin, ShoppingBasket, Star, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { useKatalog } from "@/data/katalog";
import { today, useActions } from "@/data/aktionen";
import { useApp } from "@/data/provider";
import { halalNote, obstacles, recipeAllergens, suitableDiets, totalMinutes, type Obstacle } from "@/domain/eignung";
import { formatAmount, nameFor, scale } from "@/domain/mengen";
import { meetsGoal, nutritionPerServing } from "@/domain/naehrwerte";
import { GOALS, type Recipe, type RecipeIngredient } from "@/domain/types";
import { coverage, stock } from "@/domain/vorrat";
import { ALLERGEN_TEXT, APPLIANCE_TEXT, DIET_TEXT, DIFFICULTY_TEXT, GOAL_TEXT, minutesText } from "@/lib/texte";
import { Bild } from "../bild";
import { GekochtDialog } from "../gekocht-dialog";
import { PlanDialog } from "../plan-dialog";
import { Stepper, Veraltet } from "../ui";

export function RezeptAnsicht({ slug }: { slug: string }) {
  const recipe = useKatalog().recipe(slug);
  return recipe ? <Ansicht recipe={recipe} /> : <Veraltet />;
}

function Ansicht({ recipe }: { recipe: Recipe }) {
  const katalog = useKatalog();
  const slug = recipe.slug;
  const { ready, data, profile } = useApp();
  const { stateOf, updateState, addToShopping } = useActions();
  // Erst die Nutzerwahl, sonst der gespeicherte Haushalt, sonst das Rezept.
  const [chosen, setChosen] = useState<number | null>(null);
  const servings = chosen ?? (ready && data.profile ? profile.cookFor : recipe.servings);
  const [dialog, setDialog] = useState<"gekocht" | "plan" | null>(null);
  const state = stateOf(slug);
  const photo = katalog.photo(slug);

  const cover = useMemo(() => (ready ? coverage(recipe, servings, stock(data.pantry, katalog, today()), katalog) : null), [ready, recipe, servings, data.pantry, katalog]);
  const problems = ready ? obstacles(recipe, profile, katalog) : [];

  return (
    <article>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <div className="relative -mx-5 aspect-4/3 overflow-hidden bg-linie sm:mx-0 sm:rounded-3xl">
            <Bild recipe={recipe} alt={recipe.originalName} sizes="(max-width: 1024px) 100vw, 600px" priority />
          </div>
          <p className="mt-2 text-xs text-schiefer">{photo ? !photo.own && <>Foto: {photo.artist}, {photo.license}. <Link href="/quellen" className="underline">Bildnachweise</Link></> : "Für dieses Gericht gibt es noch kein Foto."}</p>
        </div>
        <div>
          <h1 lang="tr" className="text-5xl leading-none font-extrabold tracking-tight">{recipe.originalName}</h1>
          <p className="mt-2 font-display text-xl text-schiefer">{recipe.name}</p>
          <p className="mt-4 text-lg leading-relaxed">{recipe.description}</p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-medium">
            <li className="flex items-center gap-1.5"><Clock size={18} aria-hidden />{minutesText(totalMinutes(recipe))}</li>
            <li className="flex items-center gap-1.5"><ChefHat size={18} aria-hidden />{DIFFICULTY_TEXT[recipe.difficulty]}</li>
            {recipe.region && <li className="flex items-center gap-1.5"><MapPin size={18} aria-hidden />{recipe.region.name}</li>}
          </ul>
          <p className="mt-2 text-sm text-schiefer">
            {minutesText(recipe.prepMinutes)} vorbereiten{recipe.cookMinutes > 0 && `, ${minutesText(recipe.cookMinutes)} kochen`}{recipe.restMinutes > 0 && `, ${minutesText(recipe.restMinutes)} ruhen`}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href={`/rezept/${slug}/kochen?portionen=${servings}`} className="btn-primary">Jetzt kochen</Link>
            <button type="button" className="btn-secondary" onClick={() => setDialog("plan")}>Einplanen</button>
            <button type="button" className="icon-btn border border-linie bg-white" aria-pressed={state.favorite} aria-label="Favorit" title="Favorit" onClick={() => void updateState(slug, { favorite: !state.favorite })}>
              <Heart size={20} aria-hidden className={state.favorite ? "fill-koralle text-koralle" : ""} />
            </button>
            <button type="button" className="icon-btn border border-linie bg-white" aria-pressed={state.saved} aria-label="Für später merken" title="Für später merken" onClick={() => void updateState(slug, { saved: !state.saved })}>
              <Bookmark size={20} aria-hidden className={state.saved ? "fill-kobalt text-kobalt" : ""} />
            </button>
          </div>
        </div>
      </div>

      {problems.length > 0 && <Warnung problems={problems} />}

      <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[22rem_1fr]">
        <section className="card p-5 md:p-6 lg:sticky lg:top-6" aria-labelledby="zutaten">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="zutaten" className="text-2xl font-bold">Zutaten</h2>
            <span className="flex items-center gap-2"><Users size={18} aria-hidden className="text-schiefer" /><Stepper value={servings} onChange={setChosen} label="Portionen" /></span>
          </div>
          <ZutatenListe recipe={recipe} servings={servings} available={data.pantry.length > 0 ? cover?.available : undefined} />
          {ready && data.pantry.length > 0 && cover && (
            <p className="mt-3 text-sm font-medium text-tuerkis">{cover.missing.length === 0 ? "Alles da, du kannst loslegen." : `${cover.available.length} von ${cover.available.length + cover.missing.length} Zutaten sind im Vorrat.`}</p>
          )}
          <button type="button" className="btn-secondary mt-4 w-full" onClick={() => void addToShopping(slug, servings)}><ShoppingBasket size={18} aria-hidden /> {ready && data.pantry.length > 0 ? "Fehlendes auf die Einkaufsliste" : "Auf die Einkaufsliste"}</button>
        </section>

        <div className="space-y-10">
          <section aria-labelledby="zubereitung">
            <h2 id="zubereitung" className="text-2xl font-bold">Zubereitung</h2>
            <ol className="mt-4 space-y-5">
              {recipe.steps.map((s, i) => (
                <li key={i} className="grid grid-cols-[2.25rem_1fr] gap-3">
                  <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-kobalt font-display font-bold text-white">{i + 1}</span>
                  <p className="max-w-prose pt-1 text-lg leading-relaxed">{s.text}{s.timerMinutes && <span className="ml-2 text-base font-semibold whitespace-nowrap text-tuerkis">{minutesText(s.timerMinutes)}</span>}</p>
                </li>
              ))}
            </ol>
            {recipe.tip && <p className="mt-6 max-w-prose rounded-2xl bg-tuerkis-hell px-5 py-4"><strong>Tipp:</strong> {recipe.tip}</p>}
          </section>

          <Eigenes recipe={recipe} onCooked={() => setDialog("gekocht")} />
          <Fakten recipe={recipe} />
        </div>
      </div>

      <GekochtDialog key={servings} recipe={recipe} servings={servings} open={dialog === "gekocht"} onClose={() => setDialog(null)} />
      <PlanDialog recipe={recipe} servings={servings} open={dialog === "plan"} onClose={() => setDialog(null)} />
    </article>
  );
}

function Warnung({ problems }: { problems: Obstacle[] }) {
  const katalog = useKatalog();
  const certain = problems.flatMap((p) => (p.type === "allergen" && p.certain ? [ALLERGEN_TEXT[p.allergen]] : []));
  const possible = problems.flatMap((p) => (p.type === "allergen" && !p.certain ? [ALLERGEN_TEXT[p.allergen]] : []));
  const excluded = problems.flatMap((p) => (p.type === "zutat" ? [katalog.ingredient(p.ingredientId).plural] : []));
  return (
    <div role="alert" className="mt-8 flex gap-4 rounded-3xl bg-koralle-hell p-5 md:p-6">
      <TriangleAlert className="mt-0.5 shrink-0 text-koralle-dunkel" aria-hidden />
      <div>
        <p className="font-display text-lg font-bold">Passt nicht zu deinem Profil</p>
        <ul className="mt-1 space-y-1">
          {certain.length > 0 && <li><strong>Enthält {certain.join(", ")}.</strong> SOFRA nennt keinen Ersatz als sicher, weil wir das nicht prüfen können.</li>}
          {possible.length > 0 && <li><strong>Kann {possible.join(", ")} enthalten.</strong> Prüfe die Packungen der Zutaten.</li>}
          {excluded.length > 0 && <li>Enthält {excluded.join(", ")}, das möchtest du nicht essen.</li>}
          {problems.some((p) => p.type === "ernaehrung") && <li>Entspricht nicht deiner Ernährungsform.</li>}
          {problems.some((p) => p.type === "halal") && <li>Ist nicht halal.</li>}
          {problems.some((p) => p.type === "geraet") && <li>Dir fehlt ein nötiges Küchengerät.</li>}
        </ul>
      </div>
    </div>
  );
}

export function ZutatenListe({ recipe, servings, available }: { recipe: Recipe; servings: number; available?: string[] }) {
  const katalog = useKatalog();
  const text = (l: RecipeIngredient) => {
    const amount = l.amount === null ? null : scale(l.amount, recipe.servings, servings);
    return { amount: amount === null ? "nach Bedarf" : l.unit === "Stück" ? formatAmount(amount, l.unit).replace(" Stück", "") : formatAmount(amount, l.unit), name: nameFor(katalog.ingredient(l.ingredientId), amount, l.unit) };
  };
  return (
    <ul className="mt-3 divide-y divide-linie">
      {recipe.ingredients.map((l, i) => {
        const { amount, name } = text(l);
        const have = available?.includes(l.ingredientId);
        return (
          <Fragment key={i}>
            {l.group && l.group !== recipe.ingredients[i - 1]?.group && <li className="pt-4 pb-1 font-display font-bold">{l.group}</li>}
            <li className="grid grid-cols-[6rem_1fr_1.25rem] gap-3 py-2">
              <span className="font-semibold tabular-nums">{amount}</span>
              <span>{name}{(l.note || l.optional) && <span className="text-schiefer">, {[l.note, l.optional && "nach Belieben"].filter(Boolean).join(", ")}</span>}</span>
              {have && <Check size={18} className="mt-0.5 text-tuerkis" role="img" aria-label="im Vorrat" />}
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

function Eigenes({ recipe, onCooked }: { recipe: Recipe; onCooked: () => void }) {
  const { ready, data } = useApp();
  const { stateOf, updateState } = useActions();
  const state = stateOf(recipe.slug);
  const [note, setNote] = useState<string | null>(null);
  const count = data.history.filter((h) => h.recipeSlug === recipe.slug).length;
  return (
    <section className="card p-5 md:p-6" aria-labelledby="eigenes">
      <h2 id="eigenes" className="text-2xl font-bold">Dein Urteil</h2>
      <p className="mt-1 text-schiefer">{count > 0 ? `${count}-mal gekocht.` : state.tried ? "Schon ausprobiert." : "Noch nicht gekocht."} Deine Sterne beeinflussen künftige Vorschläge.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div role="group" aria-label="Bewertung" className="-ml-2 flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="icon-btn" disabled={!ready} aria-pressed={state.rating === n} aria-label={n === 1 ? "1 Stern" : `${n} Sterne`} onClick={() => void updateState(recipe.slug, { rating: state.rating === n ? null : n, ...(state.rating === n ? {} : { tried: true }) })}>
              <Star aria-hidden className={(state.rating ?? 0) >= n ? "fill-koralle text-koralle" : "text-schiefer"} />
            </button>
          ))}
        </div>
        <button type="button" className="btn-secondary" onClick={onCooked}>Als gekocht eintragen</button>
        <label className="flex min-h-11 items-center gap-2.5 font-medium">
          <input type="checkbox" className="size-5 accent-kobalt" checked={state.tried} onChange={(e) => void updateState(recipe.slug, { tried: e.target.checked })} /> Schon ausprobiert
        </label>
      </div>
      <label className="mt-4 block"><span className="mb-1.5 block font-semibold">Eigene Notiz</span>
        <textarea className="field" rows={3} maxLength={2000} placeholder="Zum Beispiel: beim nächsten Mal mehr Zitrone" value={note ?? state.note} onChange={(e) => setNote(e.target.value)}
          onBlur={() => { if (note !== null && note !== state.note) void updateState(recipe.slug, { note }).then(() => setNote(null)); }} />
      </label>
    </section>
  );
}

function Fakten({ recipe }: { recipe: Recipe }) {
  const katalog = useKatalog();
  const { profile } = useApp();
  const allergens = recipeAllergens(recipe, katalog);
  const nutrition = nutritionPerServing(recipe, katalog);
  const strictest = suitableDiets(recipe, katalog).at(-1)!;
  const goals = GOALS.filter((g) => meetsGoal(recipe, g, katalog));
  const notes = Object.entries(recipe.applianceNotes) as [keyof typeof APPLIANCE_TEXT, string][];
  return (
    <section aria-label="Weitere Angaben" className="grid gap-x-10 gap-y-8 sm:grid-cols-2 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold">
      <div>
        <h2>Allergene</h2>
        <p>{allergens.contains.length > 0 ? <>Enthält <strong>{allergens.contains.map((a) => ALLERGEN_TEXT[a]).join(", ")}</strong>.</> : "Keine der 14 Hauptallergene in den Grundzutaten."}</p>
        {allergens.check.length > 0 && <p className="mt-1">Je nach Produkt möglich: {allergens.check.map((a) => ALLERGEN_TEXT[a]).join(", ")}.</p>}
        <p className="mt-2 text-sm text-schiefer">Aus den Zutaten abgeleitet. Spuren sind nicht erfasst. Bei Allergien zählt immer die Packung.</p>
      </div>
      <div>
        <h2>Geräte</h2>
        {recipe.equipment.length === 0 ? <p>Keine besonderen Geräte nötig.</p> : <ul>{recipe.equipment.map((alt, i) => <li key={i}>{alt.map((a) => APPLIANCE_TEXT[a]).join(" oder ")}</li>)}</ul>}
        {notes.map(([a, note]) => (
          <details key={a} className="mt-2"><summary className="min-h-11 py-2 font-semibold text-kobalt">Mit {APPLIANCE_TEXT[a]}{profile.appliances.includes(a) && " (hast du)"}</summary><p className="pb-2">{note}</p></details>
        ))}
      </div>
      <div>
        <h2>Nährwerte pro Portion</h2>
        {nutrition ? (
          <>
            <dl className="max-w-72 divide-y divide-linie [&>div]:flex [&>div]:justify-between [&>div]:py-1.5 [&_dd]:font-semibold [&_dd]:tabular-nums">
              <div><dt>Energie</dt><dd>ca. {Math.round(nutrition.kcal / 10) * 10} kcal</dd></div>
              <div><dt>Eiweiß</dt><dd>{Math.round(nutrition.protein)} g</dd></div>
              <div><dt>Kohlenhydrate</dt><dd>{Math.round(nutrition.carbs)} g</dd></div>
              <div><dt>Fett</dt><dd>{Math.round(nutrition.fat)} g</dd></div>
              <div><dt>Ballaststoffe</dt><dd>{Math.round(nutrition.fiber)} g</dd></div>
            </dl>
            <p className="mt-2 text-sm text-schiefer">Richtwerte, berechnet aus rohen Zutaten. <Link href="/quellen" className="underline">Datenquelle</Link></p>
          </>
        ) : <p>Nicht berechnet, weil für wichtige Zutaten verlässliche Daten fehlen oder Frittieröl verwendet wird.</p>}
      </div>
      <div>
        <h2>Ernährung</h2>
        <ul>
          <li>{strictest === "alles" ? "Enthält Fleisch" : DIET_TEXT[strictest]}</li>
          {goals.map((g) => <li key={g}>{GOAL_TEXT[g]}</li>)}
        </ul>
        <p className="mt-2"><strong>Halal:</strong> {halalNote(recipe, katalog)}</p>
      </div>
      {recipe.review === "ungeprueft" && <p className="flex gap-3 text-sm text-schiefer sm:col-span-2"><Info size={18} className="mt-0.5 shrink-0" aria-hidden />Dieses Rezept ist noch nicht redaktionell geprüft oder nachgekocht. Mengen und Garzeiten sind Richtwerte.</p>}
    </section>
  );
}
