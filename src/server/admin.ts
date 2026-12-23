import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { baueKatalog, type Ergaenzung } from "@/content/katalog";
import { inhaltSchema, leseErgaenzung, type Inhalt } from "@/content/pruefung";
import { zugang } from "./zugang";

/** Das Cookie gilt nur unter /admin und ist für Skripte im Browser unsichtbar. */
export const COOKIE = { path: "/admin", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" } as const;

export async function supabase(): Promise<SupabaseClient> {
  if (!zugang) redirect("/admin/anmelden");
  const store = await cookies();
  return createServerClient(zugang.url, zugang.key, {
    cookieOptions: COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Beim Anzeigen einer Seite darf Next.js keine Cookies setzen. Das übernimmt proxy.ts.
        }
      },
    },
  });
}

/**
 * Muss am Anfang jeder Admin-Seite und jeder Admin-Aktion stehen. Aktionen sind auch ohne die Seite aufrufbar.
 * Zusätzlich prüft die Datenbank jeden Schreibzugriff selbst.
 */
export const nurAdmin = cache(async (): Promise<SupabaseClient> => {
  const db = await supabase();
  if (!(await istAdmin(db))) redirect("/admin/anmelden");
  return db;
});

export async function istAdmin(db: SupabaseClient): Promise<boolean> {
  const { data } = await db.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return false;
  const { data: row } = await db.from("admins").select("user_id").eq("user_id", id).maybeSingle();
  return row !== null;
}

export interface Bestand {
  veroeffentlicht: Ergaenzung;
  /** Rohfassung der veröffentlichten Zeilen; null = ausgeblendet */
  zeilen: Map<string, Inhalt | null>;
  entwuerfe: Map<string, Inhalt>;
}

/** Aktueller Stand direkt aus der Datenbank, am Zwischenspeicher der App vorbei. */
export async function ladeBestand(db: SupabaseClient): Promise<Bestand> {
  const [gerichte, zutaten, entwuerfe] = await Promise.all([
    db.from("katalog_gerichte").select("slug,inhalt").order("slug"),
    db.from("katalog_zutaten").select("id,inhalt").order("id"),
    db.from("katalog_entwuerfe").select("slug,inhalt").order("slug"),
  ]);
  const error = gerichte.error ?? zutaten.error ?? entwuerfe.error;
  if (error) throw new Error(`Supabase: ${error.message}`);
  const gelesen = (rows: { slug: string; inhalt: unknown }[]) => rows.flatMap((r) => { const p = inhaltSchema.safeParse(r.inhalt); return p.success ? [[r.slug, p.data] as const] : []; });
  return {
    veroeffentlicht: leseErgaenzung(gerichte.data!, zutaten.data!, (text) => console.error(`[Admin] ${text}`)),
    zeilen: new Map<string, Inhalt | null>([...gerichte.data!.map((r) => [r.slug as string, null] as const), ...gelesen(gerichte.data!)]),
    entwuerfe: new Map(gelesen(entwuerfe.data!)),
  };
}

export const katalogAus = (bestand: Bestand) => baueKatalog(bestand.veroeffentlicht);
