import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Kochmodus } from "@/components/ansichten/kochmodus";
import { ladeKatalog } from "@/server/katalog";

export const generateStaticParams = async () => (await ladeKatalog()).recipes.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: `${(await ladeKatalog()).recipe((await params).slug)?.originalName ?? "Rezept"} kochen`, robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await ladeKatalog()).recipe(slug)) notFound();
  return <Suspense><Kochmodus slug={slug} /></Suspense>;
}
