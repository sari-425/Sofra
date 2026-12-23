import type { Katalog } from "./katalog";
import type { Allergen, Diet, Profile, Recipe } from "./types";

export interface AllergenInfo {
  /** Sicher enthalten */
  contains: Allergen[];
  /** Je nach Produkt möglich: Packung prüfen */
  check: Allergen[];
}

export function recipeAllergens(recipe: Recipe, katalog: Katalog): AllergenInfo {
  const contains = new Set<Allergen>();
  const check = new Set<Allergen>();
  // Auch optionale Zutaten zählen: lieber einmal zu viel warnen.
  for (const line of recipe.ingredients) {
    const ingredient = katalog.ingredient(line.ingredientId);
    ingredient.allergens.forEach((a) => contains.add(a));
    ingredient.allergensToCheck.forEach((a) => check.add(a));
  }
  contains.forEach((a) => check.delete(a));
  return { contains: [...contains], check: [...check] };
}

/** Die strengste Ernährungsform, für die das Rezept passt, und alle weniger strengen. */
export function suitableDiets(recipe: Recipe, katalog: Katalog): Diet[] {
  const kinds = new Set(recipe.ingredients.map((l) => katalog.ingredient(l.ingredientId).kind));
  const diets: Diet[] = ["alles"];
  const meat = kinds.has("fleisch"), poultry = kinds.has("gefluegel"), fish = kinds.has("fisch");
  if (!meat) diets.push("gefluegel");
  if (!meat && !poultry) diets.push("pescetarisch");
  if (!meat && !poultry && !fish) {
    diets.push("vegetarisch");
    if (!kinds.has("milch") && !kinds.has("ei") && !kinds.has("honig")) diets.push("vegan");
  }
  return diets;
}

export type MainProtein = "fleisch" | "haehnchen" | "fisch" | "vegetarisch";

export function mainProtein(recipe: Recipe, katalog: Katalog): MainProtein {
  const kinds = new Set(recipe.ingredients.map((l) => katalog.ingredient(l.ingredientId).kind));
  if (kinds.has("fleisch")) return "fleisch";
  if (kinds.has("gefluegel")) return "haehnchen";
  if (kinds.has("fisch")) return "fisch";
  return "vegetarisch";
}

export const isHaram = (recipe: Recipe, katalog: Katalog) => recipe.ingredients.some((l) => katalog.ingredient(l.ingredientId).haram);

/** Bei Fleisch entscheidet das Siegel, bei Käse das Lab: Ein Rezept allein kann halal nicht garantieren. */
export function halalNote(recipe: Recipe, katalog: Katalog): string {
  if (isHaram(recipe, katalog)) return "Nicht halal: enthält Schweinefleisch oder Alkohol.";
  const protein = mainProtein(recipe, katalog);
  const rennet = recipe.ingredients.some((l) => katalog.ingredient(l.ingredientId).mayContainRennet);
  const notes: string[] = [];
  if (protein === "fleisch" || protein === "haehnchen") notes.push("Nur halal, wenn du Fleisch mit Halal-Siegel verwendest.");
  if (rennet) notes.push("Achte bei Käse auf Lab aus einer Halal-Quelle oder mikrobielles Lab.");
  return notes.length > 0 ? notes.join(" ") : "Enthält kein Fleisch, kein Schwein und keinen Alkohol. Prüfe bei Fertigprodukten die Packung.";
}

export type Obstacle =
  | { type: "allergen"; allergen: Allergen; certain: boolean }
  | { type: "zutat"; ingredientId: string }
  | { type: "ernaehrung" }
  | { type: "halal" }
  | { type: "geraet" };

/** Alles, was laut Profil gegen dieses Rezept spricht. Leer = geeignet. */
export function obstacles(recipe: Recipe, profile: Profile, katalog: Katalog): Obstacle[] {
  const result: Obstacle[] = [];
  const allergens = recipeAllergens(recipe, katalog);
  for (const allergen of profile.allergens) {
    if (allergens.contains.includes(allergen)) result.push({ type: "allergen", allergen, certain: true });
    else if (allergens.check.includes(allergen)) result.push({ type: "allergen", allergen, certain: false });
  }
  for (const line of recipe.ingredients) {
    if (!line.optional && profile.excludedIngredients.includes(line.ingredientId)) {
      result.push({ type: "zutat", ingredientId: line.ingredientId });
    }
  }
  if (!suitableDiets(recipe, katalog).includes(profile.diet)) result.push({ type: "ernaehrung" });
  if (profile.halal && isHaram(recipe, katalog)) result.push({ type: "halal" });
  if (!canCookWith(recipe, profile)) result.push({ type: "geraet" });
  return result;
}

export function canCookWith(recipe: Recipe, profile: Profile): boolean {
  if (profile.appliances.length === 0) return true;
  return recipe.equipment.every((alternatives) => alternatives.some((a) => profile.appliances.includes(a)));
}

export const isSuitable = (recipe: Recipe, profile: Profile, katalog: Katalog) => obstacles(recipe, profile, katalog).length === 0;

export const activeMinutes = (recipe: Recipe) => recipe.prepMinutes + recipe.cookMinutes;
export const totalMinutes = (recipe: Recipe) => activeMinutes(recipe) + recipe.restMinutes;
