import type { Katalog } from "./katalog";
import type { Ingredient, Unit } from "./types";

const normalize = (s: string) =>
  s.toLocaleLowerCase("de-DE").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export { normalize };

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(kilogramm|kilo|kg)$/, "kg"], [/^(gramm|gr|g)$/, "g"], [/^(milliliter|ml)$/, "ml"], [/^(liter|l)$/, "l"],
  [/^(essloffel|el)$/, "EL"], [/^(teeloffel|tl)$/, "TL"], [/^(stuck|stk|st)$/, "Stück"], [/^zehen?$/, "Zehe"],
  [/^(bund|bunde)$/, "Bund"], [/^(packung|packungen|pck|pack|packchen|beutel)$/, "Packung"], [/^dosen?$/, "Dose"],
];

export interface ParsedItem {
  /** So stand es im Text */
  text: string;
  ingredient: Ingredient | null;
  amount: number | null;
  unit: Unit;
}

/** Sucht Zutaten nach Name, Mehrzahl oder Zweitnamen; genaue Treffer zuerst. */
export function findIngredients(query: string, katalog: Katalog, limit = 8, withFree = false): Ingredient[] {
  const q = normalize(query);
  if (!q) return [];
  return katalog.ingredients
    .filter((i) => withFree || !i.free)
    .map((ingredient) => ({ ingredient, rank: rank(ingredient, q) }))
    .filter((x) => x.rank < 9)
    .sort((a, b) => a.rank - b.rank || a.ingredient.name.localeCompare(b.ingredient.name, "de"))
    .slice(0, limit)
    .map((x) => x.ingredient);
}

function rank(ingredient: Ingredient, q: string): number {
  const own = [ingredient.name, ingredient.plural].map(normalize);
  const aliases = ingredient.aliases.map(normalize);
  if (own.includes(q)) return 0;
  if (aliases.includes(q)) return 1;
  if (own.some((n) => n.startsWith(q))) return 2;
  if (aliases.some((n) => n.startsWith(q))) return 3;
  return own.concat(aliases).some((n) => n.split(" ").some((w) => w.startsWith(q))) ? 4 : 9;
}

/**
 * Liest Freitext wie „Ich habe Kartoffeln, 500 g Hackfleisch und 3 Paprika“.
 * Ordnet nur eindeutige Namen zu, alles andere bleibt sichtbar unerkannt.
 */
export function parseIngredients(text: string, katalog: Katalog): ParsedItem[] {
  return text
    .replace(/^\s*(ich habe|wir haben|es gibt|noch)\s+/i, "")
    .replace(/\bwas kann ich.*$/i, "")
    .split(/,(?!\d)|;|\n|\.(?!\d)|\s+(?:und|sowie|&)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => parseOne(part, katalog));
}

function parseOne(part: string, katalog: Katalog): ParsedItem {
  const match = /^(?:ca\.?\s*)?(\d+(?:[.,]\d+)?|½|ein(?:e|en)?(?=\s))?\s*(.*)$/i.exec(part);
  const rawAmount = match?.[1];
  let rest = (match?.[2] ?? part).trim();
  let amount: number | null = null;
  if (rawAmount) amount = rawAmount === "½" ? 0.5 : /^ein/i.test(rawAmount) ? 1 : Number(rawAmount.replace(",", "."));
  let unit: Unit | null = null;
  const [first, ...others] = rest.split(/\s+/);
  if (first && others.length > 0 && amount !== null) {
    const found = UNIT_WORDS.find(([re]) => re.test(normalize(first)));
    if (found) {
      unit = found[1];
      rest = others.join(" ");
    }
  }
  rest = rest.replace(/^(etwas|noch|ein paar|einige|viel)\s+/i, "");
  const hit = findIngredients(rest, katalog, 1)[0];
  const ingredient = hit && rank(hit, normalize(rest)) <= 1 ? hit : null;
  if (ingredient) {
    const chosen = unit ?? (ingredient.grams.Stück !== undefined ? "Stück" : ingredient.shopUnit);
    // „3 Hackfleisch“ ergibt keine sinnvolle Menge: dann lieber „vorhanden“.
    if (ingredient.grams[chosen] === undefined || (unit === null && chosen !== "Stück")) return { text: rest, ingredient, amount: null, unit: ingredient.shopUnit };
    return { text: rest, ingredient, amount, unit: amount === null ? ingredient.shopUnit : chosen };
  }
  return { text: rest, ingredient: null, amount, unit: unit ?? "Stück" };
}
