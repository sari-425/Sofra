import type { Allergen, Appliance, Cuisine, Diet, Goal, Like, MealSlot, Recipe, RecipeCategory, ShoppingCategory, Taste } from "@/domain/types";

export const ALLERGEN_TEXT: Record<Allergen, string> = {
  gluten: "Gluten", krebstiere: "Krebstiere", eier: "Eier", fisch: "Fisch", erdnuesse: "Erdnüsse", soja: "Soja", milch: "Milch",
  schalenfruechte: "Schalenfrüchte (Nüsse)", sellerie: "Sellerie", senf: "Senf", sesam: "Sesam", sulfite: "Sulfite", lupinen: "Lupinen", weichtiere: "Weichtiere",
};
export const APPLIANCE_TEXT: Record<Appliance, string> = {
  backofen: "Backofen", herd: "Herd", airfryer: "Airfryer", thermomix: "Thermomix", "monsieur-cuisine": "Monsieur Cuisine", schnellkochtopf: "Schnellkochtopf",
  reiskocher: "Reiskocher", mikrowelle: "Mikrowelle", kontaktgrill: "Kontaktgrill", kuechenmaschine: "Küchenmaschine", mixer: "Mixer", dampfgarer: "Dampfgarer",
};
export const DIET_TEXT: Record<Diet, string> = { alles: "Ich esse alles", gefluegel: "Kein rotes Fleisch", pescetarisch: "Fisch, aber kein Fleisch", vegetarisch: "Vegetarisch", vegan: "Vegan" };
export const LIKE_TEXT: Record<Like, string> = { fleisch: "Fleisch", haehnchen: "Hähnchen", fisch: "Fisch" };
export const GOAL_TEXT: Record<Goal, string> = { proteinreich: "Proteinreich", gemuesereich: "Vitaminreich: viel Gemüse", kalorienbewusst: "Kalorienbewusst", "low-carb": "Low Carb" };
export const TASTE_TEXT: Record<Taste, string> = {
  traditionell: "Traditionell türkisch", hausmannskost: "Türkische Hausmannskost", regional: "Regionale Spezialitäten", modern: "Moderne türkische Küche", international: "International",
};
export const CATEGORY_TEXT: Record<RecipeCategory, string> = {
  suppen: "Suppen", hauptgerichte: "Hauptgerichte", "reis-beilagen": "Reis & Beilagen", teiggerichte: "Teiggerichte", vegetarisch: "Vegetarisch", fruehstueck: "Frühstück", desserts: "Desserts",
};
export const CUISINE_TEXT: Record<Cuisine, string> = {
  tuerkisch: "Türkisch", deutsch: "Deutsch", italienisch: "Italienisch", arabisch: "Arabisch", griechisch: "Griechisch", balkan: "Balkan", asiatisch: "Asiatisch", international: "International",
};
export const SHOPPING_TEXT: Record<ShoppingCategory, string> = {
  "obst-gemuese": "Obst & Gemüse", "fleisch-fisch": "Fleisch & Fisch", milchprodukte: "Milchprodukte & Eier", trocken: "Trockenprodukte", gewuerze: "Gewürze", sonstiges: "Sonstiges",
};
export const SLOT_TEXT: Record<MealSlot, string> = { fruehstueck: "Frühstück", mittag: "Mittag", abend: "Abend" };
export const DIFFICULTY_TEXT: Record<Recipe["difficulty"], string> = { 1: "Einfach", 2: "Mittel", 3: "Anspruchsvoll" };

export function minutesText(minutes: number): string {
  if (minutes < 60) return `${minutes} Min.`;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m === 0 ? `${h} Std.` : `${h} Std. ${m} Min.`;
}
