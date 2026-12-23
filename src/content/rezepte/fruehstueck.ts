import { rezept } from "./format";

export const FRUEHSTUECK = [
  rezept({
    slug: "menemen", name: "Rührei mit Tomaten und Paprika", originalName: "Menemen",
    description: "Saftiges Ei mit Tomaten und grüner Spitzpaprika, direkt aus der Pfanne.",
    category: "fruehstueck", servings: 2, prepMinutes: 5, cookMinutes: 15, difficulty: 1,
    ingredients: [
      ["ei", 4, "Stück"], ["tomate", 4, "Stück", "gerieben oder fein gewürfelt"], ["spitzpaprika-gruen", 3, "Stück", "in Ringen"], ["zwiebel", 1, "Stück", "fein gewürfelt", { optional: true }],
      ["olivenoel", 2, "EL"], ["pul-biber", 0.5, "TL"], ["salz", 0.75, "TL"],
    ],
    steps: [
      ["Spitzpaprika und nach Belieben Zwiebel im Olivenöl weich dünsten.", 5],
      ["Die Tomaten zugeben und einkochen, bis kaum noch Flüssigkeit übrig ist.", 7],
      "Salzen, die Eier hineinschlagen und nur leicht verrühren.",
      ["Bei kleiner Hitze stocken lassen, bis die Eier gar sind.", 3],
      "Mit Pul Biber bestreuen und mit Brot servieren.",
    ],
    tastes: ["traditionell", "hausmannskost"], family: true, classic: true,
  }),
  rezept({
    slug: "cilbir", name: "Pochierte Eier auf Joghurt", originalName: "Çılbır",
    description: "Pochierte Eier auf Knoblauchjoghurt mit heißer Paprikabutter.",
    category: "fruehstueck", servings: 2, prepMinutes: 5, cookMinutes: 10, difficulty: 2,
    ingredients: [
      ["ei", 4, "Stück", "sehr frisch"], ["joghurt", 300, "g", "zimmerwarm"], ["knoblauch", 1, "Zehe", "fein gerieben"], ["essig", 2, "EL"], ["butter", 2, "EL"],
      ["pul-biber", 1, "TL"], ["salz", 0.5, "TL"], ["dill", 1, "EL", "gehackt", { optional: true }],
    ],
    steps: [
      "Joghurt, Knoblauch und Salz verrühren und auf zwei Teller verteilen.",
      "Wasser mit dem Essig zum Sieden bringen, es soll nicht sprudeln.",
      ["Die Eier einzeln in Tassen aufschlagen, ins Wasser gleiten lassen und pochieren.", 4],
      "Herausheben, abtropfen lassen und auf den Joghurt setzen.",
      "Die Butter aufschäumen, Pul Biber einrühren und darüberträufeln. Nach Belieben mit Dill bestreuen.",
    ],
    tip: "Für Schwangere, kleine Kinder und Menschen mit schwachem Immunsystem die Eier vollständig durchgaren.",
    tastes: ["traditionell", "modern"],
  }),
  rezept({
    slug: "kuymak", name: "Käse-Maisbrei", originalName: "Kuymak",
    region: { name: "Schwarzmeerregion", sourceUrl: "https://tr.wikipedia.org/wiki/Kuymak" },
    description: "Schmelzender Käse mit geröstetem Maismehl und Butter, mit Brot aus der Pfanne gegessen.",
    category: "fruehstueck", servings: 4, prepMinutes: 5, cookMinutes: 15, difficulty: 2,
    ingredients: [["butter", 80, "g"], ["maismehl", 5, "EL"], ["wasser", 400, "ml", "heiß"], ["schmelzkaese-trabzon", 250, "g", "in Stücken"], ["salz", 0.25, "TL"]],
    steps: [
      "Die Butter in einer schweren Pfanne schmelzen.",
      ["Das Maismehl einrühren und unter Rühren rösten, bis es duftet.", 4],
      ["Das heiße Wasser unter ständigem Rühren angießen und eindicken lassen.", 4],
      ["Den Käse zugeben und nicht mehr viel rühren, bis er schmilzt und Fäden zieht.", 5],
      "Vorsichtig salzen und sofort heiß servieren.",
    ],
    tastes: ["regional", "traditionell"], family: true,
  }),
];
