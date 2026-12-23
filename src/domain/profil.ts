import type { AppData, Profile, RecipeState } from "./types";

export const DEFAULT_PROFILE: Profile = {
  id: "me", adults: 2, children: 0, cookFor: 2, diet: "alles", likes: [], goals: [], tastes: [], allergens: [],
  excludedIngredients: [], halal: false, appliances: [], maxMinutes: null, planBreakfast: false, onboardingDone: false,
};

export const EMPTY_DATA: AppData = {
  profile: null, pantry: [], recipeStates: [], history: [], plan: [], shoppingSources: [], shoppingItems: [], shoppingOverrides: [],
};

export const emptyRecipeState = (slug: string): RecipeState => ({ id: slug, favorite: false, saved: false, tried: false, rating: null, note: "" });
