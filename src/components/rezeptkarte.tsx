import { Clock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { totalMinutes } from "@/domain/eignung";
import type { Recipe } from "@/domain/types";
import { minutesText } from "@/lib/texte";
import { Bild } from "./bild";

export function RezeptKarte({ recipe, hint }: { recipe: Recipe; hint?: ReactNode }) {
  return (
    <Link href={`/rezept/${recipe.slug}`} className="group block">
      <div className="relative aspect-4/3 overflow-hidden rounded-3xl bg-linie">
        <Bild recipe={recipe} sizes="(max-width: 640px) 50vw, 300px" className="transition-transform duration-500 group-hover:scale-105" />
      </div>
      <h3 className="mt-2.5 text-lg leading-tight font-bold group-hover:text-kobalt" lang="tr">{recipe.originalName}</h3>
      <p className="text-sm text-schiefer">{recipe.name}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-schiefer">
        <Clock size={14} aria-hidden /> {minutesText(totalMinutes(recipe))}
        {hint && <span className="font-medium text-tuerkis">· {hint}</span>}
      </p>
    </Link>
  );
}

export function Regal({ title, recipes, href }: { title: string; recipes: Recipe[]; href?: string }) {
  if (recipes.length === 0) return null;
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {href && <Link href={href} className="shrink-0 py-2 font-semibold text-kobalt hover:underline">Alle ansehen</Link>}
      </div>
      <ul className="scroll-row -mx-5 scroll-px-5 px-5 pb-1 md:-mx-8 md:scroll-px-8 md:px-8">
        {recipes.map((r) => <li key={r.slug} className="w-48 shrink-0 snap-start sm:w-60"><RezeptKarte recipe={r} /></li>)}
      </ul>
    </section>
  );
}
