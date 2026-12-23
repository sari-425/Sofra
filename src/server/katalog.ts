import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { baueKatalog, KEINE_ERGAENZUNG, type Ergaenzung } from "@/content/katalog";
import { leseErgaenzung } from "@/content/pruefung";
import { zugang } from "./zugang";

/** Merkmal im Zwischenspeicher: Nach dem Veröffentlichen wird genau das erneuert. */
export const KATALOG_TAG = "katalog";

/**
 * Veröffentlichte Ergänzungen aus Supabase. Ohne Zugangsdaten läuft SOFRA nur mit den mitgelieferten Gerichten.
 * Ist Supabase nicht erreichbar, wird bewusst ein Fehler geworfen: Next.js behält dann die letzten
 * guten Seiten, statt korrigierte Rezepte still auf den alten Stand zurückzusetzen.
 */
export const ladeErgaenzung = cache(async (): Promise<{ extra: Ergaenzung; stand: string }> => {
  if (!zugang) return { extra: KEINE_ERGAENZUNG, stand: "" };
  const [gerichte, zutaten] = await Promise.all([lies("katalog_gerichte?select=slug,inhalt&order=slug"), lies("katalog_zutaten?select=id,inhalt&order=id")]);
  if (gerichte.length + zutaten.length === 0) return { extra: KEINE_ERGAENZUNG, stand: "" };
  const extra = leseErgaenzung(gerichte, zutaten, (text) => console.error(`[Katalog] ${text}`));
  return { extra, stand: `-${createHash("sha256").update(JSON.stringify(extra)).digest("hex").slice(0, 10)}` };
});

export const ladeKatalog = cache(async () => baueKatalog((await ladeErgaenzung()).extra));

async function lies(path: string): Promise<Record<string, unknown>[]> {
  const response = await fetch(`${zugang!.url}/rest/v1/${path}`, {
    // Der Build-Stempel gehört zum Schlüssel des Zwischenspeichers. Ohne ihn übernähme ein neuer Build alte Rezepte aus dem Build-Cache.
    headers: { apikey: zugang!.key, "x-sofra-build": process.env.SOFRA_BUILD ?? "" },
    next: { tags: [KATALOG_TAG], revalidate: 86_400 },
  });
  if (!response.ok) throw new Error(`Supabase antwortet mit ${response.status}. Stimmen SUPABASE_URL und SUPABASE_PUBLISHABLE_KEY, und wurde das SQL aus docs/admin.md ausgeführt?`);
  return response.json();
}
