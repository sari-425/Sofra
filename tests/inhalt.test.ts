import { describe, expect, it } from "vitest";
import { katalog } from "@/content/katalog";
import { recipeAllergens, suitableDiets } from "@/domain/eignung";
import { gramsNeeded } from "@/domain/mengen";
import { nutritionPerServing } from "@/domain/naehrwerte";
import { ALLERGENS } from "@/domain/types";

describe("Zutaten", () => {
  it("haben eindeutige IDs und eine umrechenbare Einkaufseinheit", () => {
    expect(new Set(katalog.ingredients.map((i) => i.id)).size).toBe(katalog.ingredients.length);
    for (const i of katalog.ingredients) expect(i.grams[i.shopUnit], i.id).toBeGreaterThan(0);
  });

  it("verweisen nur auf vorhandene Nährwerte", () => {
    for (const i of katalog.ingredients) if (i.fdcId) expect(katalog.nutrients(i.fdcId), i.id).toBeDefined();
  });

  it("tierische Zutaten tragen das passende Allergen", () => {
    const expected = { milch: "milch", ei: "eier", fisch: "fisch" } as const;
    for (const i of katalog.ingredients) {
      if (i.kind === "milch" || i.kind === "ei" || i.kind === "fisch") expect(i.allergens, i.id).toContain(expected[i.kind]);
    }
  });
});

describe("Rezepte", () => {
  it("decken alle geforderten Gerichte ab", () => {
    expect(katalog.recipes.length).toBeGreaterThanOrEqual(46);
    expect(new Set(katalog.recipes.map((r) => r.slug)).size).toBe(katalog.recipes.length);
  });

  for (const recipe of katalog.recipes) {
    it(`${recipe.originalName} ist vollständig`, () => {
      expect(recipe.steps.length).toBeGreaterThanOrEqual(3);
      expect(recipe.slug).toMatch(/^[a-z-]+$/);
      expect(recipe.prepMinutes).toBeGreaterThan(0);
      for (const line of recipe.ingredients) {
        expect(katalog.hasIngredient(line.ingredientId), line.ingredientId).toBe(true);
        const ingredient = katalog.ingredient(line.ingredientId);
        const grams = gramsNeeded(line, ingredient, recipe, recipe.servings);
        if (line.amount !== null) expect(grams, `${line.ingredientId} in ${line.unit}`).toBeGreaterThan(0);
      }
      // Jeder Gerätehinweis gehört zu einem Gerät, das zur Auswahl steht.
      for (const a of Object.keys(recipe.applianceNotes)) expect(recipe.equipment.flat()).toContain(a);
      const n = nutritionPerServing(recipe, katalog);
      if (n) {
        expect(n.kcal, "kcal").toBeGreaterThan(40);
        expect(n.kcal, "kcal").toBeLessThan(1300);
      }
    });
  }

  it("leiten Allergene aus den Zutaten ab", () => {
    const allergens = (slug: string) => recipeAllergens(katalog.recipe(slug)!, katalog);
    expect(allergens("manti").contains.sort()).toEqual(["eier", "gluten", "milch"]);
    expect(allergens("baklava").contains).toContain("schalenfruechte");
    expect(allergens("hamsi-tava").contains).toContain("fisch");
    expect(allergens("tarhana-corbasi").check).toContain("sellerie");
    for (const r of katalog.recipes) for (const a of allergens(r.slug).contains) expect(ALLERGENS).toContain(a);
  });

  it("leiten Ernährungsformen aus den Zutaten ab", () => {
    const diets = (slug: string) => suitableDiets(katalog.recipe(slug)!, katalog);
    expect(diets("imam-bayildi")).toContain("vegan");
    expect(diets("mucver")).toContain("vegetarisch");
    expect(diets("mucver")).not.toContain("vegan");
    expect(diets("izmir-kofte")).toEqual(["alles"]);
    expect(diets("tavuk-sote")).toEqual(["alles", "gefluegel"]);
    expect(diets("hamsi-tava")).toContain("pescetarisch");
  });

  it("nennen keine Nährwerte, wenn frittiert wird", () => {
    expect(nutritionPerServing(katalog.recipe("icli-kofte")!, katalog)).toBeNull();
  });
});
