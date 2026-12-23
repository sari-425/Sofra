import { ALLERGENS, APPLIANCES, CUISINES, RECIPE_CATEGORIES, type Appliance, type Cuisine } from "@/domain/types";
import { ALLERGEN_TEXT, APPLIANCE_TEXT, CATEGORY_TEXT } from "@/lib/texte";
import { katalog } from "./katalog";

const CUISINE_TEXT: Record<Cuisine, string> = {
  tuerkisch: "Türkisch", deutsch: "Deutsch", italienisch: "Italienisch", arabisch: "Arabisch",
  griechisch: "Griechisch", balkan: "Balkan", asiatisch: "Asiatisch", international: "International",
};

type Value = string | number | boolean | null | undefined | string[] | Record<string, number>;

function literal(value: Value): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  if (Array.isArray(value)) return value.length === 0 ? "'{}'" : `array[${value.map(literal).join(",")}]`;
  return `${literal(JSON.stringify(value))}::jsonb`;
}

const insert = (table: string, columns: string, rows: Value[][]) =>
  `insert into public.${table} (${columns}) values\n${rows.map((r) => `(${r.map(literal).join(", ")})`).join(",\n")};\n`;

/** Der Katalog als SQL. Quelle bleibt der Code; supabase/seed.sql wird daraus erzeugt. */
export function seedSql(): string {
  const { ingredients, recipes } = katalog;
  return [
    "-- Automatisch erzeugt aus src/content. Nicht von Hand ändern: npm run seed\n",
    insert("cuisines", "id, name", CUISINES.map((c) => [c, CUISINE_TEXT[c]])),
    insert("recipe_categories", "id, name, position", RECIPE_CATEGORIES.map((c, i) => [c, CATEGORY_TEXT[c], i + 1])),
    insert("allergens", "id, name", ALLERGENS.map((a) => [a, ALLERGEN_TEXT[a]])),
    insert("kitchen_appliances", "id, name", APPLIANCES.map((a) => [a, APPLIANCE_TEXT[a]])),
    insert("ingredients", "id, name, plural, aliases, category, kind, grams_per_unit, shop_unit, fdc_id, is_free, is_basic, is_vegetable, may_contain_rennet, is_haram",
      ingredients.map((i) => [i.id, i.name, i.plural, i.aliases, i.category, i.kind, i.grams as Record<string, number>, i.shopUnit, i.fdcId, i.free, i.basic, i.vegetable, i.mayContainRennet, i.haram])),
    insert("ingredient_allergens", "ingredient_id, allergen_id, certain",
      ingredients.flatMap((i) => [...i.allergens.map((a) => [i.id, a, true]), ...i.allergensToCheck.filter((a) => !i.allergens.includes(a)).map((a) => [i.id, a, false])])),
    insert("recipes", "id, name, original_name, description, category_id, cuisine_id, region, region_source_url, servings, prep_minutes, cook_minutes, rest_minutes, difficulty, tastes, is_family, is_classic, good_as_leftover, tip, reviewed, added_at",
      recipes.map((r) => [r.slug, r.name, r.originalName, r.description, r.category, r.cuisine, r.region?.name, r.region?.sourceUrl, r.servings, r.prepMinutes, r.cookMinutes, r.restMinutes, r.difficulty, r.tastes, r.family, r.classic, r.goodAsLeftover, r.tip, r.review === "geprueft", r.addedAt])),
    insert("recipe_ingredients", "recipe_id, position, ingredient_id, amount, unit, note, group_name, optional, frying",
      recipes.flatMap((r) => r.ingredients.map((l, i) => [r.slug, i + 1, l.ingredientId, l.amount, l.unit, l.note, l.group, l.optional, l.frying]))),
    insert("recipe_steps", "recipe_id, position, text, timer_minutes", recipes.flatMap((r) => r.steps.map((s, i) => [r.slug, i + 1, s.text, s.timerMinutes]))),
    insert("recipe_appliances", "recipe_id, appliance_id, requirement, note", recipes.flatMap((r) => {
      const required = new Map<Appliance, number>();
      r.equipment.forEach((alternatives, i) => alternatives.forEach((a) => required.has(a) || required.set(a, i + 1)));
      const all = new Set([...required.keys(), ...(Object.keys(r.applianceNotes) as Appliance[])]);
      return [...all].map((a) => [r.slug, a, required.get(a), r.applianceNotes[a]]);
    })),
  ].join("\n");
}
