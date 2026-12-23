import { ladeKatalog } from "@/server/katalog";

export const dynamic = "force-static";

/** Liste für den Service Worker: alles, was offline verfügbar sein soll. */
export async function GET() {
  const katalog = await ladeKatalog();
  return Response.json({
    pages: ["/", "/entdecken", "/vorrat", "/woche", "/einkauf", "/gespeichert", "/profil", "/quellen", "/willkommen", ...katalog.recipes.flatMap((r) => [`/rezept/${r.slug}`, `/rezept/${r.slug}/kochen`])],
    assets: katalog.recipes.flatMap((r) => { const photo = katalog.photo(r.slug); return photo ? [`${photo.src}-480.webp`] : []; }),
  });
}
