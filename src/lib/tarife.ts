/**
 * Vorbereitung auf eine kostenlose und eine Premium-Version.
 * Noch ohne Wirkung: Alle vorhandenen Funktionen sind für alle frei, es gibt keine Bezahlung.
 * Später muss der SERVER den Tarif prüfen; eine Prüfung im Browser lässt sich umgehen.
 */
export type Tarif = "kostenlos" | "premium";

export const FUNKTIONEN = {
  rezepte: "kostenlos",
  vorrat: "kostenlos",
  favoriten: "kostenlos",
  einkaufsliste: "kostenlos",
  wochenplan: "kostenlos",
  "wochenplan-erweitert": "premium",
  ernaehrungsfilter: "premium",
  familienprofile: "premium",
  fotoerkennung: "premium",
  sprachassistent: "premium",
  rezeptassistent: "premium",
} as const satisfies Record<string, Tarif>;

export type Funktion = keyof typeof FUNKTIONEN;

export const enthaelt = (tarif: Tarif, funktion: Funktion): boolean => tarif === "premium" || FUNKTIONEN[funktion] === "kostenlos";
