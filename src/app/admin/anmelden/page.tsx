import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Anmeldung } from "@/components/admin/anmeldung";
import { istAdmin, supabase } from "@/server/admin";
import { zugang } from "@/server/zugang";

export const metadata: Metadata = { title: "Anmelden" };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (zugang && (await istAdmin(await supabase()))) redirect("/admin");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="font-display text-2xl font-extrabold tracking-tight text-koralle">SOFRA</Link>
      <h1 className="mt-6 mb-6 text-4xl font-extrabold tracking-tight">Verwaltung</h1>
      {zugang ? <Anmeldung /> : (
        <div className="card p-6">
          <h2 className="text-xl font-bold">Noch nicht eingerichtet</h2>
          <p className="mt-2">Die Verwaltung braucht ein Supabase-Projekt. Die Schritte stehen in <a className="text-kobalt underline" href="https://github.com/sari-425/Sofra/blob/main/docs/admin.md" rel="noreferrer">docs/admin.md</a>.</p>
        </div>
      )}
    </main>
  );
}
