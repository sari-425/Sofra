import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RezeptAnsicht } from "@/components/ansichten/rezept";
import { katalog as mitgeliefert } from "@/content/katalog";
import { alsPhoto } from "@/content/pruefung";
import { KatalogProvider } from "@/data/katalog";
import { ladeBestand, nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Vorschau" };

/** Zeigt den Entwurf genau so, wie er in der App aussehen wird. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const db = await nurAdmin();
  const { slug } = await params;
  const { veroeffentlicht, entwuerfe, zeilen } = await ladeBestand(db);
  const inhalt = entwuerfe.get(slug) ?? zeilen.get(slug);
  const recipe = inhalt?.recipe ?? mitgeliefert.recipe(slug);
  if (!recipe) notFound();
  const photo = inhalt?.photo ? alsPhoto(inhalt.photo) : null;
  const extra = { ...veroeffentlicht, recipes: [...veroeffentlicht.recipes.filter((r) => r.slug !== slug), { slug, recipe, photo }] };
  return (
    <>
      <p className="mb-6 rounded-2xl bg-senf-hell px-4 py-3 text-senf">Vorschau des gespeicherten Stands. Der Kochmodus geht erst nach dem Veröffentlichen. <Link href={`/admin/gerichte/${slug}`} className="font-semibold underline">Zurück zum Bearbeiten</Link></p>
      <KatalogProvider extra={extra}><RezeptAnsicht slug={slug} /></KatalogProvider>
    </>
  );
}
