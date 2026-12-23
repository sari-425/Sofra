import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GerichtFormular } from "@/components/admin/gericht-formular";
import { katalog as mitgeliefert } from "@/content/katalog";
import { katalogAus, ladeBestand, nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Gericht bearbeiten" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const db = await nurAdmin();
  const { slug } = await params;
  const bestand = await ladeBestand(db);
  const original = mitgeliefert.recipe(slug);
  const row = bestand.zeilen.get(slug);
  const inhalt = bestand.entwuerfe.get(slug) ?? row ?? (original ? { recipe: original, photo: null } : undefined);
  if (!inhalt) notFound();
  return (
    <GerichtFormular
      key={slug}
      start={{
        slug, inhalt,
        live: katalogAus(bestand).recipe(slug) !== undefined,
        draft: bestand.entwuerfe.has(slug),
        original: original !== undefined,
        changed: bestand.zeilen.has(slug),
        originalPhoto: mitgeliefert.photo(slug) ?? null,
      }}
    />
  );
}
