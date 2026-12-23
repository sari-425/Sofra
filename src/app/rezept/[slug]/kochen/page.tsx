import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Kochmodus } from "@/components/ansichten/kochmodus";
import { katalog } from "@/content/katalog";

export const dynamicParams = false;
export const generateStaticParams = () => katalog.recipes.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: `${katalog.recipe((await params).slug)?.originalName ?? "Rezept"} kochen`, robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!katalog.recipe(slug)) notFound();
  return <Suspense><Kochmodus slug={slug} /></Suspense>;
}
