import type { Allergen, Ingredient, IngredientKind, ShoppingCategory, Unit } from "@/domain/types";

interface Options {
  plural?: string;
  aka?: string[];
  kind?: IngredientKind;
  has?: Allergen[];
  check?: Allergen[];
  /** Gramm je Esslöffel (15 ml). TL, ml und l ergeben sich daraus. */
  el?: number;
  grams?: Partial<Record<Unit, number>>;
  shop?: Unit;
  fdc?: number;
  free?: boolean;
  basic?: boolean;
  veg?: boolean;
  rennet?: boolean;
  haram?: boolean;
}

function zutat(id: string, name: string, category: ShoppingCategory, o: Options = {}): Ingredient {
  const grams: Partial<Record<Unit, number>> = { Prise: 0.3, ...o.grams, g: 1, kg: 1000 };
  if (o.el) {
    grams.EL = o.el;
    grams.TL = o.el / 3;
    grams.ml = o.el / 15;
    grams.l = (o.el / 15) * 1000;
  }
  return {
    id, name, category,
    plural: o.plural ?? name,
    aliases: o.aka ?? [],
    kind: o.kind ?? "pflanzlich",
    allergens: o.has ?? [],
    allergensToCheck: o.check ?? [],
    grams,
    shopUnit: o.shop ?? "g",
    fdcId: o.fdc ?? null,
    free: o.free ?? false,
    basic: o.basic ?? false,
    vegetable: o.veg ?? false,
    mayContainRennet: o.rennet ?? false,
    haram: o.haram ?? false,
  };
}

const G = "obst-gemuese", F = "fleisch-fisch", M = "milchprodukte", T = "trocken", W = "gewuerze", S = "sonstiges";

/**
 * Stückgewichte sind übliche Küchen-Richtwerte.
 * fdc verweist auf USDA FoodData Central, SR Legacy (gemeinfrei).
 */
export const ZUTATEN: Ingredient[] = [
  // Obst und Gemüse
  zutat("zwiebel", "Zwiebel", G, { plural: "Zwiebeln", grams: { Stück: 100 }, shop: "Stück", fdc: 170000, veg: true }),
  zutat("rote-zwiebel", "Rote Zwiebel", G, { plural: "Rote Zwiebeln", grams: { Stück: 100 }, shop: "Stück", fdc: 170000, veg: true }),
  zutat("fruehlingszwiebel", "Frühlingszwiebel", G, { plural: "Frühlingszwiebeln", aka: ["Lauchzwiebel", "Lauchzwiebeln"], grams: { Stück: 15, Bund: 120 }, shop: "Stück", fdc: 170005, veg: true }),
  zutat("knoblauch", "Knoblauch", G, { aka: ["Knoblauchzehe", "Knoblauchzehen"], grams: { Zehe: 4, Stück: 40 }, shop: "Zehe", fdc: 169230 }),
  zutat("tomate", "Tomate", G, { plural: "Tomaten", grams: { Stück: 100 }, shop: "Stück", fdc: 170457, veg: true }),
  zutat("spitzpaprika-gruen", "Grüne Spitzpaprika", G, { aka: ["Çarliston", "Sivri Biber", "grüne Paprika"], grams: { Stück: 50 }, shop: "Stück", fdc: 170427, veg: true }),
  zutat("paprika-rot", "Rote Paprika", G, { aka: ["Paprika", "Paprikaschote", "Paprikaschoten"], grams: { Stück: 160 }, shop: "Stück", fdc: 170108, veg: true }),
  zutat("chili-gruen", "Grüne Chili", G, { plural: "Grüne Chilis", aka: ["Chilischote"], grams: { Stück: 15 }, shop: "Stück", fdc: 170497 }),
  zutat("aubergine", "Aubergine", G, { plural: "Auberginen", grams: { Stück: 280 }, shop: "Stück", fdc: 169228, veg: true }),
  zutat("zucchini", "Zucchini", G, { grams: { Stück: 250 }, shop: "Stück", fdc: 169291, veg: true }),
  zutat("kartoffel", "Kartoffel", G, { plural: "Kartoffeln", grams: { Stück: 120 }, shop: "g", fdc: 170026 }),
  zutat("moehre", "Möhre", G, { plural: "Möhren", aka: ["Karotte", "Karotten"], grams: { Stück: 80 }, shop: "Stück", fdc: 170393, veg: true }),
  zutat("gruene-bohnen", "Grüne Bohnen", G, { aka: ["Stangenbohnen", "Taze Fasulye"], fdc: 169961, veg: true }),
  zutat("schwarzkohl", "Schwarzkohl", G, { aka: ["Karalahana", "Grünkohl", "Cavolo nero"], fdc: 168421, veg: true }),
  zutat("spinat", "Spinat", G, { aka: ["Blattspinat"], fdc: 168462, veg: true }),
  zutat("gurke", "Gurke", G, { plural: "Gurken", aka: ["Salatgurke"], grams: { Stück: 400 }, shop: "Stück", fdc: 168409, veg: true }),
  zutat("salatblaetter", "Romanasalat", G, { aka: ["Kopfsalat", "Salat"], grams: { Stück: 300, Blatt: 15 }, shop: "Stück", fdc: 169247, veg: true }),
  zutat("champignons", "Champignons", G, { aka: ["Pilze"], grams: { Stück: 18 }, fdc: 169251, veg: true }),
  zutat("artischockenboden", "Artischockenboden", G, { plural: "Artischockenböden", aka: ["Artischocken"], grams: { Stück: 80 }, shop: "Stück", fdc: 169205, veg: true }),
  zutat("erbsen", "Erbsen", G, { aka: ["TK-Erbsen"], fdc: 170419, veg: true }),
  zutat("petersilie", "Glatte Petersilie", G, { aka: ["Petersilie"], grams: { Bund: 40, EL: 4 }, shop: "Bund", fdc: 170416 }),
  zutat("dill", "Dill", G, { grams: { Bund: 30, EL: 3 }, shop: "Bund", fdc: 172233 }),
  zutat("minze-frisch", "Frische Minze", G, { grams: { Bund: 30, EL: 3 }, shop: "Bund", fdc: 173475 }),
  zutat("zitrone", "Zitrone", G, { plural: "Zitronen", aka: ["Zitronensaft"], grams: { Stück: 100, EL: 15, TL: 5 }, shop: "Stück", fdc: 167747 }),

  // Fleisch und Fisch
  zutat("rinderhack", "Rinderhackfleisch", F, { aka: ["Hackfleisch", "Hack", "Rinderhack"], kind: "fleisch", fdc: 174036 }),
  zutat("lammhack", "Lammhackfleisch", F, { aka: ["Lammhack"], kind: "fleisch", fdc: 174370 }),
  zutat("rindfleisch", "Rindfleisch zum Schmoren", F, { aka: ["Rindfleisch", "Rindergulasch", "Gulasch"], kind: "fleisch", fdc: 171206 }),
  zutat("lammfleisch", "Lammfleisch zum Schmoren", F, { aka: ["Lammfleisch", "Lamm", "Lammgulasch"], kind: "fleisch", fdc: 172508 }),
  zutat("haehnchenbrust", "Hähnchenbrust", F, { aka: ["Hähnchen", "Hähnchenbrustfilet", "Huhn", "Hähnchenfleisch"], kind: "gefluegel", fdc: 171077 }),
  zutat("kutteln", "Kutteln, vorgekocht", F, { aka: ["Kutteln", "İşkembe", "Pansen"], kind: "fleisch" }),
  zutat("sardellen", "Frische Sardellen", F, { aka: ["Hamsi", "Sardellen", "Anchovis"], kind: "fisch", has: ["fisch"], fdc: 174182 }),

  // Milchprodukte und Eier
  zutat("ei", "Ei", M, { plural: "Eier", kind: "ei", has: ["eier"], grams: { Stück: 55 }, shop: "Stück", fdc: 171287 }),
  zutat("milch", "Milch", M, { aka: ["Vollmilch"], kind: "milch", has: ["milch"], el: 15.5, shop: "ml", fdc: 171265 }),
  zutat("joghurt", "Naturjoghurt", M, { aka: ["Joghurt", "Vollmilchjoghurt"], kind: "milch", has: ["milch"], el: 16, fdc: 171284 }),
  zutat("suezme-joghurt", "Süzme-Joghurt", M, { aka: ["Abgetropfter Joghurt", "griechischer Joghurt", "Süzme Yoğurt"], kind: "milch", has: ["milch"], el: 17, fdc: 171304 }),
  zutat("butter", "Butter", M, { kind: "milch", has: ["milch"], el: 14, fdc: 173430 }),
  zutat("beyaz-peynir", "Beyaz Peynir", M, { aka: ["Feta", "Schafskäse", "Weißkäse", "Hirtenkäse"], kind: "milch", has: ["milch"], fdc: 173420, rennet: true }),
  zutat("kasar", "Kaşar-Käse", M, { aka: ["Kaşar", "Kasar", "Reibekäse"], kind: "milch", has: ["milch"], rennet: true }),
  zutat("kuenefe-kaese", "Künefe-Käse, ungesalzen", M, { aka: ["Künefelik Peynir"], kind: "milch", has: ["milch"], rennet: true }),
  zutat("schmelzkaese-trabzon", "Junger, gut schmelzender Käse", M, { aka: ["Kolot-Käse", "Telli Peynir"], kind: "milch", has: ["milch"], rennet: true }),

  // Trockenprodukte
  zutat("rote-linsen", "Rote Linsen", T, { aka: ["Linsen"], check: ["gluten"], fdc: 174284 }),
  zutat("weisse-bohnen", "Getrocknete weiße Bohnen", T, { aka: ["Weiße Bohnen", "Kuru Fasulye"], fdc: 175202 }),
  zutat("kichererbsen", "Getrocknete Kichererbsen", T, { aka: ["Kichererbsen"], fdc: 173756 }),
  zutat("borlotti-bohnen", "Getrocknete Borlotti-Bohnen", T, { aka: ["Barbunya", "Borlotti"], fdc: 175189 }),
  zutat("bulgur-grob", "Grober Bulgur", T, { aka: ["Bulgur", "Pilavlık Bulgur"], has: ["gluten"], fdc: 170688 }),
  zutat("bulgur-fein", "Feiner Bulgur", T, { aka: ["Köftelik Bulgur"], has: ["gluten"], fdc: 170688 }),
  zutat("reis", "Mittelkornreis", T, { aka: ["Reis", "Baldo-Reis", "Milchreis", "Pilavreis"], el: 13, fdc: 169760 }),
  zutat("sehriye", "Şehriye (kleine Nudeln)", T, { aka: ["Şehriye", "Suppennudeln", "Fadennudeln", "Reisnudeln Arpa"], has: ["gluten"], check: ["eier"], el: 11, fdc: 168927 }),
  zutat("mehl", "Weizenmehl", T, { aka: ["Mehl", "Weizenmehl 405", "Weizenmehl 550"], has: ["gluten"], el: 9, fdc: 169761 }),
  zutat("maismehl", "Maismehl", T, { check: ["gluten"], el: 9, fdc: 169750 }),
  zutat("reismehl", "Reismehl", T, { check: ["gluten"], el: 10, fdc: 169714 }),
  zutat("griess", "Hartweizengrieß", T, { aka: ["Grieß", "İrmik"], has: ["gluten"], el: 11, fdc: 168933 }),
  zutat("speisestaerke", "Speisestärke", T, { aka: ["Stärke", "Maisstärke"], el: 8, fdc: 169698 }),
  zutat("tarhana", "Tarhana", T, { has: ["gluten", "milch"], check: ["sellerie"], kind: "milch", el: 10 }),
  zutat("yufka", "Yufka-Blatt", T, { plural: "Yufka-Blätter", aka: ["Yufka", "Yufkateig"], has: ["gluten"], grams: { Stück: 160 }, shop: "Stück" }),
  zutat("filoteig", "Filoteig", T, { aka: ["Baklavalık Yufka", "Filoteigblätter"], has: ["gluten"], fdc: 172791 }),
  zutat("kadayif", "Kadayıf-Teigfäden", T, { aka: ["Kadayıf", "Engelshaar"], has: ["gluten"] }),
  zutat("fladenbrot", "Fladenbrot (Pide)", T, { aka: ["Fladenbrot", "Pide"], has: ["gluten"], check: ["sesam"], grams: { Stück: 400 }, shop: "Stück" }),
  zutat("semmelbroesel", "Semmelbrösel", T, { aka: ["Paniermehl"], has: ["gluten"], check: ["milch", "sesam", "eier"], el: 7, fdc: 174928 }),
  zutat("trockenhefe", "Trockenhefe", T, { aka: ["Hefe"], grams: { Packung: 7, TL: 3 }, shop: "Packung", fdc: 175043 }),
  zutat("backpulver", "Backpulver", T, { check: ["gluten"], grams: { Packung: 15, TL: 4 }, shop: "Packung" }),
  zutat("natron", "Natron", T, { grams: { TL: 5 } }),
  zutat("zucker", "Zucker", T, { el: 12.5, fdc: 169655 }),
  zutat("puderzucker", "Puderzucker", T, { el: 8, fdc: 169655 }),
  zutat("vanillezucker", "Vanillezucker", T, { grams: { Packung: 8, TL: 4 }, shop: "Packung" }),
  zutat("walnuesse", "Walnusskerne", T, { aka: ["Walnüsse"], has: ["schalenfruechte"], fdc: 170187 }),
  zutat("pistazien", "Pistazienkerne", T, { aka: ["Pistazien"], has: ["schalenfruechte"], el: 9, fdc: 170184 }),
  zutat("haselnuesse", "Haselnusskerne", T, { aka: ["Haselnüsse"], has: ["schalenfruechte"], grams: { Stück: 1 } }),
  zutat("pinienkerne", "Pinienkerne", T, { check: ["schalenfruechte"], el: 9, fdc: 170591 }),
  zutat("korinthen", "Korinthen", T, { aka: ["Kuş Üzümü"], check: ["sulfite"], el: 9, fdc: 171724 }),
  zutat("weinblaetter", "Eingelegte Weinblätter", T, { aka: ["Weinblätter"], check: ["sulfite"], fdc: 169393 }),

  // Gewürze
  zutat("salz", "Salz", W, { el: 18, fdc: 173468, basic: true }),
  zutat("pfeffer", "Schwarzer Pfeffer", W, { aka: ["Pfeffer"], el: 6.9, fdc: 170931, basic: true }),
  zutat("pul-biber", "Pul Biber (Chiliflocken)", W, { aka: ["Pul Biber", "Chiliflocken"], el: 5.4, fdc: 170932 }),
  zutat("paprikapulver", "Paprikapulver edelsüß", W, { aka: ["Paprikapulver"], el: 6.8, fdc: 171329 }),
  zutat("kreuzkuemmel", "Kreuzkümmel, gemahlen", W, { aka: ["Kreuzkümmel", "Cumin", "Kimyon"], check: ["senf", "sellerie"], el: 6, fdc: 170923 }),
  zutat("minze-getrocknet", "Getrocknete Minze", W, { aka: ["Nane"], el: 1.6, fdc: 172239 }),
  zutat("thymian", "Getrockneter Thymian", W, { aka: ["Thymian", "Kekik"], el: 2.7, fdc: 170938 }),
  zutat("piment", "Piment, gemahlen", W, { aka: ["Piment", "Yenibahar"], el: 6, fdc: 171315 }),
  zutat("zimt", "Zimt, gemahlen", W, { aka: ["Zimt"], el: 7.8, fdc: 171320 }),
  zutat("lorbeer", "Lorbeerblatt", W, { plural: "Lorbeerblätter", aka: ["Lorbeer"], grams: { Stück: 0.2 }, shop: "Stück", fdc: 170917 }),
  zutat("sumach", "Sumach", W, { aka: ["Sumak"], el: 7 }),

  // Sonstiges
  zutat("wasser", "Wasser", S, { el: 15, shop: "ml", free: true, fdc: 173647 }),
  zutat("olivenoel", "Olivenöl", S, { el: 13.5, shop: "ml", fdc: 171413 }),
  zutat("sonnenblumenoel", "Sonnenblumenöl", S, { aka: ["Pflanzenöl", "Öl", "Bratöl", "Rapsöl"], el: 13.6, shop: "ml", fdc: 171017 }),
  zutat("tomatenmark", "Tomatenmark", S, { aka: ["Domates Salçası"], el: 16, fdc: 170459 }),
  zutat("paprikamark", "Paprikamark", S, { aka: ["Biber Salçası"], el: 16 }),
  zutat("fleischbruehe", "Rinderbrühe", S, { aka: ["Brühe", "Fleischbrühe"], kind: "fleisch", check: ["sellerie", "gluten", "milch", "soja"], el: 15, shop: "ml", fdc: 172883 }),
  zutat("essig", "Traubenessig", S, { aka: ["Essig", "Weinessig", "Weißweinessig"], check: ["sulfite"], el: 15, shop: "ml", fdc: 172240 }),
  zutat("granatapfelsirup", "Granatapfelsirup", S, { aka: ["Nar Ekşisi"], check: ["sulfite"], el: 20, shop: "ml" }),
];

export const ZUTAT_NACH_ID = new Map(ZUTATEN.map((z) => [z.id, z]));
