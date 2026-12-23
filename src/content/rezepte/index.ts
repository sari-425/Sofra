import type { Recipe } from "@/domain/types";
import { BEILAGEN } from "./beilagen";
import { DESSERTS } from "./desserts";
import { FRUEHSTUECK } from "./fruehstueck";
import { HAUPTGERICHTE } from "./hauptgerichte";
import { SUPPEN } from "./suppen";
import { TEIGGERICHTE } from "./teiggerichte";
import { VEGETARISCH } from "./vegetarisch";

export const REZEPTE: Recipe[] = [
  ...SUPPEN, ...HAUPTGERICHTE, ...BEILAGEN, ...TEIGGERICHTE, ...VEGETARISCH, ...FRUEHSTUECK, ...DESSERTS,
];

export const REZEPT_NACH_SLUG = new Map(REZEPTE.map((r) => [r.slug, r]));
