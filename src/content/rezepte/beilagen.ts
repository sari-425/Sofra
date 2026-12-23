import { rezept } from "./format";

const REISKOCHER = "Butter und Nudeln oder Zwiebeln kurz in der Pfanne rösten, dann mit den übrigen Zutaten im Reiskocher garen. Wassermenge deines Geräts beachten.";

export const BEILAGEN = [
  rezept({
    slug: "pirinc-pilavi", name: "Butterreis", originalName: "Pirinç Pilavı",
    description: "Lockerer, körniger Reis mit Butter. Die Beilage zu fast allem.",
    category: "reis-beilagen", servings: 4, prepMinutes: 5, cookMinutes: 20, restMinutes: 30, difficulty: 1,
    equipment: [["herd", "reiskocher"]], applianceNotes: { reiskocher: REISKOCHER },
    ingredients: [["reis", 300, "g"], ["butter", 2, "EL"], ["sonnenblumenoel", 1, "EL"], ["wasser", 550, "ml", "heiß"], ["salz", 1.5, "TL"]],
    steps: [
      ["Den Reis mit warmem Salzwasser bedecken und einweichen.", 20],
      "Den Reis abspülen, bis das Wasser klar ist, und gut abtropfen lassen.",
      ["Butter und Öl erhitzen und den Reis darin unter Rühren glasig rösten.", 3],
      ["Heißes Wasser und Salz zugeben, aufkochen, dann zugedeckt bei kleinster Hitze garen, bis das Wasser aufgenommen ist.", 13],
      ["Vom Herd nehmen, ein Küchentuch unter den Deckel legen und ruhen lassen. Danach auflockern.", 10],
    ],
    tastes: ["traditionell", "hausmannskost"], family: true, classic: true, goodAsLeftover: true,
  }),
  rezept({
    slug: "bulgur-pilavi", name: "Bulgur mit Tomaten und Paprika", originalName: "Bulgur Pilavı",
    description: "Herzhafter Bulgur mit Zwiebel, Paprika und Tomate. Auch solo ein Essen.",
    category: "reis-beilagen", servings: 4, prepMinutes: 10, cookMinutes: 25, difficulty: 1,
    equipment: [["herd", "reiskocher"]], applianceNotes: { reiskocher: REISKOCHER },
    ingredients: [
      ["bulgur-grob", 300, "g"], ["zwiebel", 1, "Stück", "fein gewürfelt"], ["spitzpaprika-gruen", 2, "Stück", "gewürfelt"], ["tomate", 2, "Stück", "gewürfelt"],
      ["tomatenmark", 1, "EL"], ["olivenoel", 3, "EL"], ["wasser", 600, "ml", "heiß"], ["salz", 1.5, "TL"], ["pfeffer", 0.25, "TL"],
    ],
    steps: [
      ["Zwiebel und Spitzpaprika im Olivenöl weich dünsten.", 5],
      ["Tomatenmark kurz rösten, die Tomaten zugeben und einkochen lassen.", 4],
      "Den Bulgur einrühren und eine Minute mitrösten.",
      ["Heißes Wasser, Salz und Pfeffer zugeben, aufkochen und zugedeckt bei kleiner Hitze garen.", 12],
      ["Vom Herd nehmen und zugedeckt ruhen lassen. Dann auflockern.", 10],
    ],
    tastes: ["traditionell", "hausmannskost"], family: true, classic: true, goodAsLeftover: true,
  }),
  rezept({
    slug: "sehriyeli-pilav", name: "Reis mit gerösteten Nudeln", originalName: "Şehriyeli Pilav",
    description: "Butterreis mit goldbraun gerösteten kleinen Nudeln.",
    category: "reis-beilagen", servings: 4, prepMinutes: 5, cookMinutes: 20, restMinutes: 10, difficulty: 1,
    equipment: [["herd", "reiskocher"]], applianceNotes: { reiskocher: REISKOCHER },
    ingredients: [["reis", 280, "g"], ["sehriye", 50, "g"], ["butter", 2, "EL"], ["sonnenblumenoel", 1, "EL"], ["wasser", 580, "ml", "heiß"], ["salz", 1.5, "TL"]],
    steps: [
      "Den Reis abspülen, bis das Wasser klar bleibt, und abtropfen lassen.",
      ["Butter und Öl erhitzen und die Nudeln unter ständigem Rühren goldbraun rösten.", 4],
      "Den Reis zugeben und zwei Minuten mitrösten.",
      ["Heißes Wasser und Salz zugeben, aufkochen und zugedeckt bei kleinster Hitze garen.", 13],
      ["Vom Herd nehmen, zugedeckt ruhen lassen und auflockern.", 10],
    ],
    tastes: ["traditionell", "hausmannskost"], family: true, goodAsLeftover: true,
  }),
  rezept({
    slug: "cacik", name: "Joghurt mit Gurke", originalName: "Cacık",
    description: "Kühler Gurkenjoghurt mit Knoblauch und Minze. In zehn Minuten fertig.",
    category: "reis-beilagen", servings: 4, prepMinutes: 10, cookMinutes: 0, difficulty: 1, equipment: [],
    ingredients: [
      ["joghurt", 500, "g"], ["gurke", 1, "Stück", "fein gewürfelt oder geraspelt"], ["knoblauch", 1, "Zehe", "fein gerieben"], ["wasser", 150, "ml", "kalt"],
      ["minze-getrocknet", 1, "TL"], ["dill", 1, "EL", "gehackt", { optional: true }], ["olivenoel", 1, "EL"], ["salz", 0.75, "TL"],
    ],
    steps: [
      "Joghurt, Knoblauch und Salz glatt rühren.",
      "Das kalte Wasser nach und nach unterrühren, bis die Mischung löffelbar flüssig ist.",
      "Gurke, Minze und nach Belieben Dill unterheben.",
      "Mit Olivenöl beträufeln und kalt servieren.",
    ],
    tastes: ["traditionell", "hausmannskost"], family: true, classic: true,
  }),
  rezept({
    slug: "haydari", name: "Joghurtcreme mit Kräutern", originalName: "Haydari",
    description: "Feste Joghurtcreme mit Knoblauch, Minze und Weißkäse. Ideal zu Brot.",
    category: "reis-beilagen", servings: 4, prepMinutes: 10, cookMinutes: 2, restMinutes: 30, difficulty: 1,
    equipment: [["herd", "mikrowelle"]], applianceNotes: { mikrowelle: "Die Butter in kurzen Intervallen schmelzen und die Minze danach einrühren." },
    ingredients: [
      ["suezme-joghurt", 400, "g"], ["beyaz-peynir", 80, "g", "zerdrückt"], ["knoblauch", 1, "Zehe", "fein gerieben"], ["dill", 2, "EL", "gehackt"],
      ["butter", 1, "EL"], ["minze-getrocknet", 1, "TL"], ["olivenoel", 1, "EL"], ["salz", 0.25, "TL"],
    ],
    steps: [
      "Die Butter schmelzen, die Minze kurz darin ziehen lassen und abkühlen.",
      "Joghurt, Käse, Knoblauch und Dill glatt rühren.",
      "Die Minzbutter unterrühren und vorsichtig salzen, denn der Käse ist schon salzig.",
      ["Kalt stellen und vor dem Servieren mit Olivenöl beträufeln.", 30],
    ],
    tastes: ["traditionell", "modern"],
  }),
];
