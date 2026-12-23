import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RezeptAnsicht } from "@/components/ansichten/rezept";
import { katalog } from "@/content/katalog";

export const dynamicParams = false;
export const generateStaticParams = () => katalog.recipes.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const recipe = katalog.recipe((await params).slug);
  return recipe ? { title: `${recipe.originalName}: ${recipe.name}`, description: recipe.description } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!katalog.recipe(slug)) notFound();
  return <RezeptAnsicht slug={slug} />;
}
