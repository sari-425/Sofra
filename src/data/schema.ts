import { z } from "zod";
import {
  ALLERGENS, APPLIANCES, DIETS, GOALS, LIKES, MEAL_SLOTS, SHOPPING_CATEGORIES, TASTES, UNITS, type AppData,
} from "@/domain/types";

/** Prüft alles, was gespeichert, geladen oder importiert wird. */
const id = z.string().min(1).max(100);
const day = z.iso.date();
const amount = z.number().positive().max(100_000);
const servings = z.number().int().min(1).max(50);
const name = z.string().trim().min(1).max(80);
const slug = z.string().regex(/^[a-z0-9-]+$/).max(80);

export const profileSchema = z.object({
  id: z.literal("me"),
  adults: z.number().int().min(0).max(20),
  children: z.number().int().min(0).max(20),
  cookFor: servings,
  diet: z.enum(DIETS),
  likes: z.array(z.enum(LIKES)),
  goals: z.array(z.enum(GOALS)),
  tastes: z.array(z.enum(TASTES)),
  allergens: z.array(z.enum(ALLERGENS)),
  excludedIngredients: z.array(id).max(200),
  halal: z.boolean(),
  appliances: z.array(z.enum(APPLIANCES)),
  maxMinutes: z.number().int().min(5).max(600).nullable(),
  planBreakfast: z.boolean(),
  onboardingDone: z.boolean(),
});

const listItem = {
  id, ingredientId: id.nullable(), name, category: z.enum(SHOPPING_CATEGORIES), amount: amount.nullable(), unit: z.enum(UNITS),
};

export const collectionSchemas = {
  pantry: z.object({ ...listItem, bestBefore: day.nullable(), addedAt: day }),
  recipeStates: z.object({
    id: slug, favorite: z.boolean(), saved: z.boolean(), tried: z.boolean(), rating: z.number().int().min(1).max(5).nullable(), note: z.string().max(2000),
  }),
  history: z.object({ id, recipeSlug: slug, cookedAt: z.iso.datetime(), servings }),
  plan: z.object({ id, date: day, slot: z.enum(MEAL_SLOTS), recipeSlug: slug, servings, leftoverOf: id.nullable() }),
  shoppingSources: z.object({ id, recipeSlug: slug, servings: z.number().int().min(1).max(500), planEntryId: id.nullable() }),
  shoppingItems: z.object({ ...listItem, checked: z.boolean() }),
  shoppingOverrides: z.object({ id, baseGrams: z.number(), checked: z.boolean(), removed: z.boolean(), amount: amount.nullable() }),
};

export type CollectionName = keyof typeof collectionSchemas;
export const COLLECTIONS = Object.keys(collectionSchemas) as CollectionName[];

const MAX_ITEMS = 5000;
export const backupSchema = z.object({
  app: z.literal("sofra"),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  data: z.object({
    profile: profileSchema.nullable(),
    pantry: z.array(collectionSchemas.pantry).max(MAX_ITEMS),
    recipeStates: z.array(collectionSchemas.recipeStates).max(MAX_ITEMS),
    history: z.array(collectionSchemas.history).max(MAX_ITEMS),
    plan: z.array(collectionSchemas.plan).max(MAX_ITEMS),
    shoppingSources: z.array(collectionSchemas.shoppingSources).max(MAX_ITEMS),
    shoppingItems: z.array(collectionSchemas.shoppingItems).max(MAX_ITEMS),
    shoppingOverrides: z.array(collectionSchemas.shoppingOverrides).max(MAX_ITEMS),
  }),
}) satisfies z.ZodType<{ data: AppData }>;
