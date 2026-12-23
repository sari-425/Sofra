import { Plus } from "lucide-react";
import Link from "next/link";
import { GerichteListe, type GerichtZeile } from "@/components/admin/gerichte-liste";
import { PageTitle } from "@/components/ui";
import { katalog as mitgeliefert } from "@/content/katalog";
import { alsPhoto } from "@/content/pruefung";
import { katalogAus, ladeBestand, nurAdmin } from "@/server/admin";

export default async function Page() {
  const bestand = await ladeBestand(await nurAdmin());
  const live = katalogAus(bestand);
  const slugs = new Set([...bestand.entwuerfe.keys(), ...bestand.zeilen.keys(), ...mitgeliefert.recipes.map((r) => r.slug)]);
  const rows = [...slugs].flatMap((slug): GerichtZeile[] => {
    const draft = bestand.entwuerfe.get(slug);
    const recipe = draft?.recipe ?? live.recipe(slug) ?? mitgeliefert.recipe(slug);
    if (!recipe) return [];
    const photo = draft?.photo ? alsPhoto(draft.photo) : live.photo(slug);
    return [{
      slug, name: recipe.name, originalName: recipe.originalName, category: recipe.category, checked: recipe.review === "geprueft",
      photo: photo?.src ?? null,
      status: live.recipe(slug) ? (draft ? "geaendert" : "live") : mitgeliefert.recipe(slug) ? "ausgeblendet" : "entwurf",
    }];
  }).sort((a, b) => a.originalName.localeCompare(b.originalName, "tr"));
  return (
    <>
      <PageTitle action={<Link href="/admin/gerichte/neu" className="btn-primary"><Plus size={20} aria-hidden />Neues Gericht</Link>}>Gerichte</PageTitle>
      <GerichteListe rows={rows} />
    </>
  );
}
