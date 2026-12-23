import type { Ingredient, Profile, Recipe, Unit } from "@/domain/types";

/**
 * Schnittstellen für spätere KI-Funktionen. Es ist KEIN Anbieter angebunden, es entstehen keine Kosten.
 *
 * Regeln für jede Umsetzung:
 *  - Sie läuft auf dem Server. Schlüssel gelangen nie in den Browser.
 *  - Ergebnisse sind Vorschläge. Nichts wird ohne Bestätigung gespeichert oder abgezogen.
 *  - Allergene leitet immer `recipeAllergens` aus den Zutaten ab, nie ein Sprachmodell.
 */

/** Eine erkannte Zutat, die der Nutzer noch bestätigen muss. */
export interface ErkannteZutat {
  ingredientId: Ingredient["id"] | null;
  name: string;
  amount: number | null;
  unit: Unit;
  /** 0 bis 1 */
  confidence: number;
}

/** A: Zutaten auf einem Foto erkennen. */
export interface Fotoerkennung {
  erkennen(foto: Blob, signal?: AbortSignal): Promise<ErkannteZutat[]>;
}

export type Absicht =
  | { type: "zutaten-hinzufuegen"; zutaten: ErkannteZutat[] }
  | { type: "gericht-suchen"; anfrage: string; maxMinuten: number | null }
  | { type: "auf-einkaufsliste"; zutaten: ErkannteZutat[] }
  | { type: "naechster-schritt" }
  | { type: "timer"; minuten: number }
  | { type: "unklar"; rueckfrage: string };

/** B: Gesprochenes in eine Absicht übersetzen. */
export interface Sprachassistent {
  verstehen(text: string, signal?: AbortSignal): Promise<Absicht>;
}

export interface Rezeptanpassung {
  recipe: Recipe;
  aenderungen: string[];
}

/** C: Ein Rezept anpassen oder Fragen dazu beantworten. */
export interface Rezeptassistent {
  anpassen(recipe: Recipe, wunsch: string, profile: Profile, signal?: AbortSignal): Promise<Rezeptanpassung>;
  fragen(recipe: Recipe, frage: string, signal?: AbortSignal): Promise<string>;
}

/** D: Ideen für Reste, die über die Rezeptsammlung hinausgehen. */
export interface Resteverwertung {
  ideen(reste: ErkannteZutat[], profile: Profile, signal?: AbortSignal): Promise<Recipe[]>;
}

/** E: Wochenplan nach Ernährungszielen auswerten. Keine medizinische Beratung. */
export interface Ernaehrungsassistent {
  auswerten(gerichte: Recipe[], profile: Profile, signal?: AbortSignal): Promise<string[]>;
}

export interface KiDienste {
  foto: Fotoerkennung;
  sprache: Sprachassistent;
  rezept: Rezeptassistent;
  reste: Resteverwertung;
  ernaehrung: Ernaehrungsassistent;
}

/** Fehlt ein Dienst, zeigt die Oberfläche die Funktion nicht als nutzbar an. */
export const kiDienste: Readonly<Partial<KiDienste>> = {};
