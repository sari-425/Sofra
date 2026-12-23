/** Zentrale Fachtypen. Diese Datei kennt weder React noch eine Datenbank. */

export const UNITS = [
  "g", "kg", "ml", "l", "EL", "TL", "Prise", "Stück", "Zehe", "Bund", "Zweig", "Blatt", "Dose", "Packung", "Scheibe",
] as const;
export type Unit = (typeof UNITS)[number];

export const SHOPPING_CATEGORIES = ["obst-gemuese", "fleisch-fisch", "milchprodukte", "trocken", "gewuerze", "sonstiges"] as const;
export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

/** Die 14 kennzeichnungspflichtigen Allergene nach EU-Verordnung 1169/2011, Anhang II. */
export const ALLERGENS = [
  "gluten", "krebstiere", "eier", "fisch", "erdnuesse", "soja", "milch", "schalenfruechte",
  "sellerie", "senf", "sesam", "sulfite", "lupinen", "weichtiere",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export type IngredientKind = "pflanzlich" | "fleisch" | "gefluegel" | "fisch" | "milch" | "ei" | "honig";

export interface Ingredient {
  id: string;
  name: string;
  /** Bezeichnung in Listen, z. B. „Zwiebeln“. */
  plural: string;
  aliases: string[];
  category: ShoppingCategory;
  kind: IngredientKind;
  /** Sicher enthalten. */
  allergens: Allergen[];
  /** Je nach Hersteller möglich: Packung prüfen. */
  allergensToCheck: Allergen[];
  /** Gramm je Einheit. g und kg sind immer möglich. */
  grams: Partial<Record<Unit, number>>;
  /** Einheit, in der man die Zutat üblicherweise einkauft. */
  shopUnit: Unit;
  /** Nummer in USDA FoodData Central (SR Legacy); null, wenn dort kein passender Eintrag existiert. */
  fdcId: number | null;
  /** Leitungswasser: nie auf der Einkaufsliste, nie „fehlend“. */
  free: boolean;
  /** Salz und Pfeffer: zählen bei Vorschlägen nicht als „fehlend“. */
  basic: boolean;
  /** Zählt zur Gemüsemenge. */
  vegetable: boolean;
  /** Käse kann tierisches Lab enthalten. */
  mayContainRennet: boolean;
  /** Schweinefleisch oder Alkohol. In der türkischen Sammlung kommt beides nicht vor. */
  haram: boolean;
}

export const RECIPE_CATEGORIES = ["suppen", "hauptgerichte", "reis-beilagen", "teiggerichte", "vegetarisch", "fruehstueck", "desserts"] as const;
export type RecipeCategory = (typeof RECIPE_CATEGORIES)[number];

export const APPLIANCES = [
  "backofen", "herd", "airfryer", "thermomix", "monsieur-cuisine", "schnellkochtopf", "reiskocher",
  "mikrowelle", "kontaktgrill", "kuechenmaschine", "mixer", "dampfgarer",
] as const;
export type Appliance = (typeof APPLIANCES)[number];

export const TASTES = ["traditionell", "hausmannskost", "regional", "modern", "international"] as const;
export type Taste = (typeof TASTES)[number];

export const DIETS = ["alles", "gefluegel", "pescetarisch", "vegetarisch", "vegan"] as const;
export type Diet = (typeof DIETS)[number];

export const LIKES = ["fleisch", "haehnchen", "fisch"] as const;
export type Like = (typeof LIKES)[number];

export const GOALS = ["proteinreich", "gemuesereich", "kalorienbewusst", "low-carb"] as const;
export type Goal = (typeof GOALS)[number];

export const CUISINES = ["tuerkisch", "deutsch", "italienisch", "arabisch", "griechisch", "balkan", "asiatisch", "international"] as const;
export type Cuisine = (typeof CUISINES)[number];

export interface RecipeIngredient {
  ingredientId: string;
  /** null = nach Bedarf */
  amount: number | null;
  unit: Unit;
  note?: string;
  optional: boolean;
  /** Frittieröl: Die aufgenommene Menge ist unbekannt, deshalb keine Nährwerte. */
  frying: boolean;
  group?: string;
}

export interface RecipeStep {
  text: string;
  timerMinutes?: number;
}

export interface Recipe {
  slug: string;
  name: string;
  originalName: string;
  description: string;
  category: RecipeCategory;
  cuisine: Cuisine;
  region: { name: string; sourceUrl: string } | null;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  restMinutes: number;
  difficulty: 1 | 2 | 3;
  /** Jede innere Liste ist eine Bedingung, ihre Einträge sind Alternativen. */
  equipment: Appliance[][];
  applianceNotes: Partial<Record<Appliance, string>>;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tastes: Taste[];
  family: boolean;
  classic: boolean;
  goodAsLeftover: boolean;
  tip?: string;
  addedAt: string;
  review: "ungeprueft" | "geprueft";
}

export interface Profile {
  id: "me";
  adults: number;
  children: number;
  cookFor: number;
  diet: Diet;
  likes: Like[];
  goals: Goal[];
  tastes: Taste[];
  allergens: Allergen[];
  excludedIngredients: string[];
  halal: boolean;
  /** Leer = noch nicht angegeben, dann wird nicht nach Geräten gefiltert. */
  appliances: Appliance[];
  /** null = egal */
  maxMinutes: number | null;
  planBreakfast: boolean;
  onboardingDone: boolean;
}

export interface PantryItem {
  id: string;
  /** null = eigenes Lebensmittel, das keiner Rezeptzutat entspricht */
  ingredientId: string | null;
  name: string;
  category: ShoppingCategory;
  /** null = vorhanden, Menge unbekannt */
  amount: number | null;
  unit: Unit;
  bestBefore: string | null;
  addedAt: string;
}

export interface RecipeState {
  /** Rezept-Slug */
  id: string;
  favorite: boolean;
  saved: boolean;
  tried: boolean;
  rating: number | null;
  note: string;
}

export interface CookEvent {
  id: string;
  recipeSlug: string;
  cookedAt: string;
  servings: number;
}

export const MEAL_SLOTS = ["fruehstueck", "mittag", "abend"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface PlanEntry {
  id: string;
  /** Kalendertag JJJJ-MM-TT */
  date: string;
  slot: MealSlot;
  recipeSlug: string;
  servings: number;
  /** Reste von diesem Eintrag: Die Portionen werden dort mitgekocht. */
  leftoverOf: string | null;
}

/** Ein Rezept, dessen Zutaten auf der Einkaufsliste stehen sollen. */
export interface ShoppingSource {
  id: string;
  recipeSlug: string;
  servings: number;
  /** Verknüpfung zum Wochenplan: Dann gelten immer Rezept und Portionen des Eintrags. */
  planEntryId: string | null;
}

export interface ManualShoppingItem {
  id: string;
  ingredientId: string | null;
  name: string;
  category: ShoppingCategory;
  amount: number | null;
  unit: Unit;
  checked: boolean;
}

/** Änderungen des Nutzers an einer berechneten Zeile. Gilt, solange der Bedarf nicht steigt. */
export interface ShoppingOverride {
  /** Zutat-ID */
  id: string;
  /** Fehlende Gramm, als die Änderung gemacht wurde */
  baseGrams: number;
  checked: boolean;
  removed: boolean;
  /** eigene Menge in Einkaufseinheit */
  amount: number | null;
}

export interface AppData {
  profile: Profile | null;
  pantry: PantryItem[];
  recipeStates: RecipeState[];
  history: CookEvent[];
  plan: PlanEntry[];
  shoppingSources: ShoppingSource[];
  shoppingItems: ManualShoppingItem[];
  shoppingOverrides: ShoppingOverride[];
}
