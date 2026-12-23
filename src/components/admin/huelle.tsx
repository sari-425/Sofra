"use client";

import { ExternalLink, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { abmelden } from "@/server/aktionen";

export function AdminHuelle({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ingredients = path.startsWith("/admin/zutaten");
  const tab = "btn px-4 aria-[current]:bg-kobalt aria-[current]:text-white [&:not([aria-current])]:hover:bg-kobalt-hell";
  return (
    <>
      <header className="border-b border-linie bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 px-5 py-2">
          <p className="mr-auto py-2 sm:mr-4 font-display text-xl font-extrabold tracking-tight">SOFRA <span className="font-semibold text-schiefer">Verwaltung</span></p>
          <nav aria-label="Verwaltung" className="order-last flex w-full gap-1 sm:order-none sm:mr-auto sm:w-auto">
            <Link href="/admin" aria-current={ingredients ? undefined : "page"} className={tab}>Gerichte</Link>
            <Link href="/admin/zutaten" aria-current={ingredients ? "page" : undefined} className={tab}>Zutaten</Link>
          </nav>
          <Link href="/" prefetch={false} className="icon-btn" aria-label="App öffnen" title="App öffnen"><ExternalLink size={20} aria-hidden /></Link>
          <form action={abmelden}><button className="icon-btn" aria-label="Abmelden" title="Abmelden"><LogOut size={20} aria-hidden /></button></form>
        </div>
      </header>
      <main id="inhalt" className="mx-auto max-w-5xl px-5 pt-6 pb-40">{children}</main>
    </>
  );
}
