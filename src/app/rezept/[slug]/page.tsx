import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RezeptAnsicht } from "@/components/ansichten/rezept";
import { ladeKatalog } from "@/server/katalog";

export const generateStaticParams = async () => (await ladeKatalog()).recipes.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const recipe = (await ladeKatalog()).recipe((await params).slug);
  return recipe ? { title: `${recipe.originalName}: ${recipe.name}`, description: recipe.description } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await ladeKatalog()).recipe(slug)) notFound();
  return <RezeptAnsicht slug={slug} />;
}
