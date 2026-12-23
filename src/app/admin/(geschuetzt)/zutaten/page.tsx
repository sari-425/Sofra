import type { Metadata } from "next";
import { Plus } from "lucide-react";
import Link from "next/link";
import { ZutatenListe } from "@/components/admin/zutaten-liste";
import { PageTitle } from "@/components/ui";
import { katalogAus, ladeBestand, nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Zutaten" };

export default async function Page() {
  const katalog = katalogAus(await ladeBestand(await nurAdmin()));
  const rows = katalog.ingredients.map(({ id, name, allergens, category }) => ({ id, name, allergens, category })).sort((a, b) => a.name.localeCompare(b.name, "de"));
  return (
    <>
      <PageTitle action={<Link href="/admin/zutaten/neu" className="btn-primary"><Plus size={20} aria-hidden />Neue Zutat</Link>}>Zutaten</PageTitle>
      <ZutatenListe rows={rows} />
    </>
  );
}
