import { inSentence } from "@/domain/begruendung";
import { describe, expect, it } from "vitest";
import { katalog } from "@/content/katalog";
import { explain } from "@/domain/begruendung";
import { addDays, mondayOf, weekDays } from "@/domain/datum";
import { isSuitable, mainProtein, obstacles } from "@/domain/eignung";
import { shoppingLines, sourcesFromPlan } from "@/domain/einkauf";
import { suggest, scoreRecipes } from "@/domain/empfehlung";
import { proposeDeductions } from "@/domain/kochen";
import { formatAmount, scale } from "@/domain/mengen";
import { emptyRecipeState } from "@/domain/profil";
import { findIngredients, parseIngredients } from "@/domain/texterkennung";
import type { PlanEntry, ShoppingSource } from "@/domain/types";
import { coverage, freshness, stock } from "@/domain/vorrat";
import { fillWeek, MAX_MEAT_PER_WEEK, moveEntry, removeWithLeftovers } from "@/domain/wochenplan";
import { ctx, data, item, newId, pantryFor, profile, TODAY } from "./helfer";

const recipe = (slug: string) => katalog.recipe(slug)!;
const source = (recipeSlug: string, servings: number): ShoppingSource => ({ id: newId(), recipeSlug, servings, planEntryId: null });
const lines = (d: Parameters<typeof data>[0]) => shoppingLines(data(d), katalog, TODAY);
const line = (d: Parameters<typeof data>[0], id: string) => lines(d).find((l) => l.key === id);

describe("Portionen und Mengen", () => {
  it("skaliert linear", () => expect(scale(500, 4, 6)).toBe(750));
  it("schreibt Mengen küchentauglich", () => {
    expect(formatAmount(1.5, "TL")).toBe("1 ½ TL");
    expect(formatAmount(0.25, "TL")).toBe("¼ TL");
    expect(formatAmount(1300, "ml")).toBe("1,3 l");
    expect(formatAmount(0.65, "l")).toBe("650 ml");
    expect(formatAmount(2, "Zehe")).toBe("2 Zehen");
    expect(formatAmount(2.98, "Stück")).toBe("3 Stück");
  });
});

describe("Datum", () => {
  it("findet den Montag und übersteht Jahreswechsel und Zeitumstellung", () => {
    expect(mondayOf("2026-12-27")).toBe("2026-12-21");
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
    expect(weekDays("2026-12-28").at(-1)).toBe("2027-01-03");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
  });
});

describe("Allergene und Ausschlüsse", () => {
  it("schließt sichere und mögliche Allergene aus", () => {
    expect(obstacles(recipe("manti"), profile({ allergens: ["eier"] }), katalog)).toContainEqual({ type: "allergen", allergen: "eier", certain: true });
    expect(obstacles(recipe("mercimek-corbasi"), profile({ allergens: ["gluten"] }), katalog)).toContainEqual({ type: "allergen", allergen: "gluten", certain: false });
  });
  it("schlägt mit Milchallergie nie etwas mit Milch vor", () => {
    for (let round = 0; round < 30; round++) {
      for (const s of suggest(ctx({}, { allergens: ["milch"] }), round)) {
        const has = s.recipe.ingredients.some((l) => { const i = katalog.ingredient(l.ingredientId); return i.allergens.includes("milch") || i.allergensToCheck.includes("milch"); });
        expect(has, s.recipe.slug).toBe(false);
      }
    }
  });
  it("beachtet ausgeschlossene Zutaten, aber nicht optionale", () => {
    expect(isSuitable(recipe("menemen"), profile({ excludedIngredients: ["zwiebel"] }), katalog)).toBe(true);
    expect(isSuitable(recipe("menemen"), profile({ excludedIngredients: ["tomate"] }), katalog)).toBe(false);
  });
  it("beachtet Geräte: Alternativen reichen, alle Bedingungen zählen", () => {
    expect(isSuitable(recipe("mucver"), profile({ appliances: ["airfryer"] }), katalog)).toBe(true);
    expect(isSuitable(recipe("izmir-kofte"), profile({ appliances: ["herd"] }), katalog)).toBe(false);
    expect(isSuitable(recipe("izmir-kofte"), profile({ appliances: ["herd", "backofen"] }), katalog)).toBe(true);
    expect(isSuitable(recipe("cacik"), profile({ appliances: ["mikrowelle"] }), katalog)).toBe(true);
  });
});

describe("Vorrat", () => {
  it("erkennt Frische", () => {
    expect(freshness(item("milch", 1, "l", "2026-12-22"), TODAY)).toBe("abgelaufen");
    expect(freshness(item("milch", 1, "l", TODAY), TODAY)).toBe("bald");
    expect(freshness(item("milch", 1, "l", "2026-12-30"), TODAY)).toBe("ok");
  });
  it("addiert Einheiten und ignoriert Abgelaufenes", () => {
    const s = stock([item("mehl", 1, "kg"), item("mehl", 200, "g"), item("mehl", 5, "kg", "2026-01-01")], katalog, TODAY);
    expect(s.get("mehl")).toBe(1200);
  });
  it("zählt unbekannte Mengen als vorhanden und Salz nicht als fehlend", () => {
    const c = coverage(recipe("pirinc-pilavi"), 4, stock([item("reis", null, "g"), item("butter", 250, "g")], katalog, TODAY), katalog);
    expect(c.missing).toEqual(["sonnenblumenoel"]);
  });
});

describe("Empfehlungen", () => {
  it("nennt zuerst ein Gericht, für das alles da ist", () => {
    const [first] = suggest(ctx({ pantry: pantryFor("tavuk-sote") }));
    expect(first?.kind).toBe("vorrat");
    expect(first?.recipe.slug).toBe("tavuk-sote");
    expect(explain(first!, profile(), katalog)).toContain("alle Zutaten");
  });
  it("begründet, was fehlt", () => {
    const all = suggest(ctx({ pantry: pantryFor("izmir-kofte", ["kartoffel"]) }));
    const izmir = all.find((s) => s.recipe.slug === "izmir-kofte");
    expect(explain(izmir!, profile(), katalog)).toContain("fehlen nur Kartoffeln");
  });
  it("liefert drei verschiedene Hauptmahlzeiten, auch ohne Vorrat", () => {
    const s = suggest(ctx());
    expect(new Set(s.map((x) => x.recipe.slug)).size).toBe(3);
    expect(s.every((x) => !["desserts", "reis-beilagen", "fruehstueck"].includes(x.recipe.category))).toBe(true);
  });
  it("wechselt mit jeder Runde", () => {
    const names = new Set([0, 1, 2, 3].map((r) => suggest(ctx(), r)[2]?.recipe.slug));
    expect(names.size).toBe(4);
  });
  it("überrascht nur mit Unbekanntem", () => {
    const history = katalog.recipes.slice(0, 20).map((r) => ({ id: newId(), recipeSlug: r.slug, cookedAt: "2026-01-02T12:00:00Z", servings: 2 }));
    for (let r = 0; r < 12; r++) {
      const s = suggest(ctx({ history }), r).find((x) => x.kind === "ueberraschung");
      expect(history.some((h) => h.recipeSlug === s?.recipe.slug)).toBe(false);
    }
  });
  it("stuft gerade Gekochtes herab, schlecht Bewertetes verschwindet", () => {
    const cooked = { id: "h", recipeSlug: "kuru-fasulye", cookedAt: "2026-12-22T18:00:00Z", servings: 4 };
    const score = (c: ReturnType<typeof ctx>) => scoreRecipes(c).find((s) => s.recipe.slug === "kuru-fasulye")?.score;
    expect(score(ctx({ history: [cooked] }))!).toBeLessThan(score(ctx())!);
    expect(score(ctx({ recipeStates: [{ ...emptyRecipeState("kuru-fasulye"), rating: 1 }] }))).toBeUndefined();
  });
  it("lernt aus Bewertungen", () => {
    const liked = ctx({ recipeStates: ["kuru-fasulye", "imam-bayildi", "kisir"].map((s) => ({ ...emptyRecipeState(s), rating: 5 })) });
    const score = (c: ReturnType<typeof ctx>) => scoreRecipes(c).find((s) => s.recipe.slug === "zeytinyagli-taze-fasulye")!.score;
    expect(score(liked)).toBeGreaterThan(score(ctx()));
  });
  it("bevorzugt, was bald abläuft", () => {
    const s = scoreRecipes(ctx({ pantry: [item("spinat", 500, "g", "2026-12-24")] }));
    expect(s.find((x) => x.recipe.slug === "gozleme")!.expiring).toEqual(["spinat"]);
  });
});

describe("Einkaufsliste", () => {
  it("fasst gleiche Zutaten zusammen: drei Rezepte, 5 Zwiebeln, eine Zeile", () => {
    const shoppingSources = [source("kuru-fasulye", 4), source("tas-kebabi", 4), source("menemen", 2), source("bulgur-pilavi", 4)];
    const zwiebeln = lines({ shoppingSources }).filter((l) => l.key === "zwiebel");
    expect(zwiebeln).toHaveLength(1);
    expect(zwiebeln[0]).toMatchObject({ amount: 5, unit: "Stück", name: "Zwiebeln" });
  });
  it("zieht den Vorrat genau einmal ab", () => {
    const shoppingSources = [source("kuru-fasulye", 4), source("tas-kebabi", 4)];
    expect(line({ shoppingSources, pantry: [item("zwiebel", 3, "Stück")] }, "zwiebel")?.amount).toBe(1);
    expect(line({ shoppingSources, pantry: [item("zwiebel", 4, "Stück")] }, "zwiebel")).toBeUndefined();
  });
  it("vereinheitlicht Einheiten", () => {
    // 3 EL + 2 EL Olivenöl = 75 ml
    expect(line({ shoppingSources: [source("bulgur-pilavi", 4), source("menemen", 2)] }, "olivenoel")).toMatchObject({ amount: 75, unit: "ml" });
  });
  it("führt Wasser und Optionales nicht auf und sortiert nach Kategorie", () => {
    const l = lines({ shoppingSources: [source("menemen", 2), source("sutlac", 6)] });
    expect(l.some((x) => x.key === "wasser" || x.key === "zwiebel")).toBe(false);
    expect(l.map((x) => x.category)).toEqual([...l].sort((a, b) => ["obst-gemuese", "fleisch-fisch", "milchprodukte", "trocken", "gewuerze", "sonstiges"].indexOf(a.category) - ["obst-gemuese", "fleisch-fisch", "milchprodukte", "trocken", "gewuerze", "sonstiges"].indexOf(b.category)).map((x) => x.category));
  });
  it("verwirft Haken und eigene Mengen, wenn der Bedarf steigt", () => {
    const one = [source("tas-kebabi", 4)];
    const base = line({ shoppingSources: one }, "zwiebel")!;
    const shoppingOverrides = [{ id: "zwiebel", baseGrams: base.grams, checked: true, removed: false, amount: 6 }];
    expect(line({ shoppingSources: one, shoppingOverrides }, "zwiebel")).toMatchObject({ checked: true, amount: 6, edited: true });
    expect(line({ shoppingSources: [...one, source("kuru-fasulye", 4)], shoppingOverrides }, "zwiebel")).toMatchObject({ checked: false, amount: 4 });
  });
  it("rechnet Reste beim Ursprungsgericht mit", () => {
    const main: PlanEntry = { id: "a", date: TODAY, slot: "abend", recipeSlug: "kuru-fasulye", servings: 2, leftoverOf: null };
    const rest: PlanEntry = { ...main, id: "b", date: "2026-12-24", slot: "mittag", leftoverOf: "a" };
    const s = sourcesFromPlan([main, rest], [main, rest], newId);
    expect(s).toHaveLength(1);
    expect(s[0]?.servings).toBe(4);
    // Die Liste folgt dem Plan: ohne Reste halbe Menge, ohne Eintrag keine Zeile.
    const beans = (plan: PlanEntry[]) => line({ shoppingSources: s, plan }, "weisse-bohnen")?.amount;
    expect([beans([main, rest]), beans([main]), beans([])]).toEqual([400, 200, undefined]);
  });
});

describe("Kochen", () => {
  it("schlägt Abzüge vor, verändert aber nichts, und nimmt zuerst, was abläuft", () => {
    const pantry = [item("reis", 1, "kg", "2027-06-01"), item("reis", 100, "g", "2026-12-25"), item("butter", null, "g")];
    const before = structuredClone(pantry);
    const d = proposeDeductions(recipe("pirinc-pilavi"), 4, pantry, katalog, TODAY);
    expect(pantry).toEqual(before);
    expect(d.filter((x) => x.item.ingredientId === "reis").map((x) => [x.use, x.left])).toEqual([[100, 0], [0.2, 0.8]]);
    expect(d.find((x) => x.item.ingredientId === "butter")).toMatchObject({ use: null, left: null });
  });
  it("zieht nie mehr ab, als da ist", () => {
    const [d] = proposeDeductions(recipe("pirinc-pilavi"), 40, [item("reis", 200, "g")], katalog, TODAY);
    expect(d).toMatchObject({ use: 200, left: 0 });
  });
});

describe("Wochenplan", () => {
  const days = weekDays("2026-12-21");
  const plan = (p = {}, leftovers = false, round = 0) => fillWeek(days, [], ctx({}, p), { leftovers, newId, round });

  it("füllt 14 Mahlzeiten ohne Wiederholung und mit begrenztem Fleisch", () => {
    for (const round of [0, 1, 2, 3]) {
      const p = plan({}, false, round);
      expect(p).toHaveLength(14);
      expect(new Set(p.map((e) => e.recipeSlug)).size).toBe(14);
      const meat = p.filter((e) => mainProtein(recipe(e.recipeSlug), katalog) === "fleisch").map((e) => days.indexOf(e.date)).sort();
      expect(meat.length).toBeLessThanOrEqual(MAX_MEAT_PER_WEEK);
      meat.slice(1).forEach((d, i) => expect(d - meat[i]!).toBeGreaterThan(1));
    }
  });
  it("plant Reste nur nach dem Kochen ein", () => {
    const p = plan({}, true);
    const rests = p.filter((e) => e.leftoverOf);
    expect(rests.length).toBeGreaterThan(0);
    for (const r of rests) expect(p.find((e) => e.id === r.leftoverOf)!.date < r.date).toBe(true);
  });
  it("lässt Vorhandenes stehen und plant Frühstück nur auf Wunsch", () => {
    const mine: PlanEntry = { id: "x", date: days[0]!, slot: "abend", recipeSlug: "lahmacun", servings: 4, leftoverOf: null };
    const p = fillWeek(days, [mine], ctx(), { leftovers: false, newId });
    expect(p).toHaveLength(13);
    expect(p.some((e) => e.recipeSlug === "lahmacun" || e.slot === "fruehstueck")).toBe(false);
    expect(plan({ planBreakfast: true }).filter((e) => e.slot === "fruehstueck")).toHaveLength(7);
  });
  it("tauscht beim Verschieben und schützt Reste", () => {
    const a: PlanEntry = { id: "a", date: days[0]!, slot: "abend", recipeSlug: "guvec", servings: 2, leftoverOf: null };
    const b: PlanEntry = { ...a, id: "b", date: days[1]!, slot: "mittag", leftoverOf: "a" };
    const c: PlanEntry = { ...a, id: "c", date: days[2]!, recipeSlug: "kisir" };
    const moved = moveEntry("a", days[2]!, "abend", [a, c]);
    expect(moved).toMatchObject({ ok: true });
    if (moved.ok) expect(moved.changed.find((e) => e.id === "c")).toMatchObject({ date: days[0], slot: "abend" });
    expect(moveEntry("a", days[2]!, "abend", [a, b, c]).ok).toBe(false);
    expect(removeWithLeftovers("a", [a, b, c])).toEqual(["a", "b"]);
  });
});

describe("Zutaten aus Text", () => {
  it("liest Sätze", () => {
    const p = parseIngredients("Ich habe Kartoffeln, 500 g Hackfleisch und 3 Paprika. Was kann ich kochen?", katalog);
    expect(p.map((x) => [x.ingredient?.id, x.amount, x.unit])).toEqual([["kartoffel", null, "g"], ["rinderhack", 500, "g"], ["paprika-rot", 3, "Stück"]]);
  });
  it("versteht Kommazahlen und türkische Schreibweisen", () => {
    expect(parseIngredients("1,5 kg Mehl, pul biber", katalog).map((x) => [x.ingredient?.id, x.amount])).toEqual([["mehl", 1.5], ["pul-biber", null]]);
  });
  it("rät nicht bei Unbekanntem", () => expect(parseIngredients("Drachenfrucht", katalog)[0]?.ingredient).toBeNull());
  it("findet alle Beispiele aus der Produktidee", () => {
    for (const w of ["Kartoffeln", "Zwiebeln", "Knoblauch", "Tomaten", "Paprika", "Eier", "Milch", "Joghurt", "Reis", "Hackfleisch", "Hähnchen", "Mehl", "Linsen"]) {
      expect(parseIngredients(w, katalog)[0]?.ingredient, w).not.toBeNull();
    }
  });
  it("sucht unabhängig von Akzenten", () => expect(findIngredients("kasar", katalog)[0]?.id).toBe("kasar"));
});

describe("Begründungstexte", () => {
  it("schreibt Zutaten mitten im Satz richtig", () => {
    expect(["Grüne Bohnen", "Getrockneter Thymian", "Pul Biber (Chiliflocken)", "Paprikapulver edelsüß", "Zimt, gemahlen"].map(inSentence))
      .toEqual(["grüne Bohnen", "getrockneter Thymian", "Pul Biber", "Paprikapulver edelsüß", "Zimt"]);
  });
});
