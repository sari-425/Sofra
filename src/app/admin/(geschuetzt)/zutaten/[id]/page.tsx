import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ZutatSeite } from "@/components/admin/zutat-formular";
import { katalogAus, ladeBestand, nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Zutat bearbeiten" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const db = await nurAdmin();
  const { id } = await params;
  const katalog = katalogAus(await ladeBestand(db));
  if (!katalog.hasIngredient(id)) notFound();
  return <ZutatSeite key={id} ingredient={katalog.ingredient(id)} />;
}
