import bilder from "@/content/bilder.json";
import { katalog } from "@/content/katalog";

export const dynamic = "force-static";

/** Liste für den Service Worker: alles, was offline verfügbar sein soll. */
export function GET() {
  return Response.json({
    pages: ["/", "/entdecken", "/vorrat", "/woche", "/einkauf", "/gespeichert", "/profil", "/quellen", "/willkommen", ...katalog.recipes.flatMap((r) => [`/rezept/${r.slug}`, `/rezept/${r.slug}/kochen`])],
    assets: Object.keys(bilder).map((slug) => `/rezepte/${slug}-480.webp`),
  });
}
