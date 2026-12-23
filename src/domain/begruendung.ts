import type { Katalog } from "./katalog";
import type { Suggestion } from "./empfehlung";
import type { Goal, Profile } from "./types";

const GOAL_TEXT: Record<Goal, string> = {
  proteinreich: "liefert viel Eiweiß",
  gemuesereich: "enthält viel Gemüse",
  kalorienbewusst: "hat höchstens 500 kcal pro Portion",
  "low-carb": "hat wenig Kohlenhydrate",
};

const APPLIANCE_TEXT = { airfryer: "deinem Airfryer", schnellkochtopf: "deinem Schnellkochtopf", reiskocher: "deinem Reiskocher", thermomix: "deinem Thermomix", "monsieur-cuisine": "deiner Monsieur Cuisine", kontaktgrill: "deinem Kontaktgrill" } as const;

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} und ${names.at(-1)}`;
}

/** Zutat mitten im Satz: „grüne Bohnen“ statt „Grüne Bohnen“, ohne Zusätze wie „, gemahlen“. */
export const inSentence = (name: string): string =>
  name
    .replace(/, (gemahlen|vorgekocht|ungesalzen)$| \(.+\)$/, "")
    .replace(/^(Eingelegte|Feiner|Frische|Getrockneter?|Glatte|Grober|Grüne|Junger|Rote|Schwarzer)(?=[ ,])/, (word) => word.toLowerCase());

/** Ein bis zwei Sätze, abgeleitet aus denselben Werten, die auch die Punkte ergeben. */
export function explain(s: Suggestion, profile: Profile, katalog: Katalog): string {
  const names = (ids: string[]) => joinNames(ids.map((id) => inSentence(katalog.ingredient(id).plural)));
  const sentences: string[] = [];
  const { missing, ratio } = s.coverage;
  const title = s.recipe.originalName;

  if (s.kind === "ueberraschung") sentences.push(`${title} hast du hier noch nicht gekocht.`);
  if (missing.length === 0) sentences.push(`Du hast alle Zutaten für ${title} zu Hause.`);
  else if (s.kind !== "ueberraschung" && ratio >= 0.5) {
    const verb = missing.length === 1 && !isPlural(missing[0]!, katalog) ? "fehlt" : "fehlen";
    sentences.push(missing.length <= 4 ? `Du hast das meiste schon zu Hause. Es ${verb} nur ${names(missing)}.` : `Du hast mehr als die Hälfte der Zutaten zu Hause.`);
  } else if (s.kind === "wenig-fehlt") sentences.push(`Für dieses Gericht brauchst du nur noch ${names(missing)}.`);

  if (s.expiring.length > 0) sentences.push(`So verbrauchst du ${names(s.expiring.slice(0, 2))}, bevor es abläuft.`);
  if (sentences.length < 2) {
    const appliance = (Object.keys(APPLIANCE_TEXT) as (keyof typeof APPLIANCE_TEXT)[]).find(
      (a) => profile.appliances.includes(a) && s.recipe.equipment.some((alternatives) => alternatives.includes(a)),
    );
    if (s.signals.likeMatch || s.signals.tasteMatch) {
      sentences.push(appliance ? `Passt zu deinen Vorlieben und gelingt auch mit ${APPLIANCE_TEXT[appliance]}.` : "Passt zu deinen Vorlieben.");
    } else if (s.signals.goals.length > 0) sentences.push(`Es ${GOAL_TEXT[s.signals.goals[0]!]}.`);
    else if (appliance) sentences.push(`Gelingt auch mit ${APPLIANCE_TEXT[appliance]}.`);
    else if (s.recipe.classic) sentences.push("Ein Klassiker der türkischen Küche.");
  }
  return sentences.slice(0, 2).join(" ") || s.recipe.description;
}

function isPlural(id: string, katalog: Katalog): boolean {
  const ingredient = katalog.ingredient(id);
  return ingredient.plural !== ingredient.name || /en$|linsen|nudeln|kerne|blätter/i.test(ingredient.plural);
}
