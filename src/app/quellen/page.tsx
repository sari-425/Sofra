import type { Metadata } from "next";
import { BILDER } from "@/components/bild";
import { PageTitle } from "@/components/ui";
import { katalog } from "@/content/katalog";

export const metadata: Metadata = { title: "Quellen und Bildnachweise" };

export default function Page() {
  const regional = katalog.recipes.filter((r) => r.region);
  return (
    <div className="max-w-3xl">
      <PageTitle>Quellen und Bildnachweise</PageTitle>
      <div className="space-y-10 leading-relaxed [&_a]:text-kobalt [&_a]:underline [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:font-bold">
        <section>
          <h2>Rezepte</h2>
          <p>Die Rezepte sind für SOFRA formuliert und beschreiben gängige Hausversionen. Sie wurden noch nicht nachgekocht oder redaktionell geprüft. Mengen und Garzeiten sind deshalb Richtwerte.</p>
        </section>
        <section>
          <h2>Nährwerte</h2>
          <p>Berechnet aus den rohen Zutaten mit Daten aus <a href="https://fdc.nal.usda.gov/" rel="noreferrer">USDA FoodData Central</a> (SR Legacy, gemeinfrei). Wo Daten fehlen oder Frittieröl verwendet wird, zeigen wir keine Werte.</p>
        </section>
        <section>
          <h2>Herkunft regionaler Gerichte</h2>
          <ul className="list-disc space-y-1 pl-5">
            {regional.map((r) => <li key={r.slug}><span lang="tr">{r.originalName}</span>: {r.region!.name} (<a href={r.region!.sourceUrl} rel="noreferrer">Quelle</a>)</li>)}
          </ul>
        </section>
        <section>
          <h2>Fotos</h2>
          <p className="mb-3">Alle Fotos wurden verkleinert und werden im Zuschnitt gezeigt. Gerichte ohne passendes freies Foto zeigen ein Muster.</p>
          <ul className="space-y-2">
            {katalog.recipes.flatMap((r) => {
              const b = BILDER[r.slug];
              return b ? [<li key={r.slug}><span lang="tr" className="font-semibold">{r.originalName}</span>: {b.artist}, <a href={b.source} rel="noreferrer">Wikimedia Commons</a>, {b.licenseUrl ? <a href={b.licenseUrl} rel="noreferrer">{b.license}</a> : b.license}</li>] : [];
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
