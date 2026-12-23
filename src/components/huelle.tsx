"use client";

import { Bookmark, CalendarDays, Home, Refrigerator, Search, ShoppingBasket, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useApp } from "@/data/provider";

const MAIN = [
  { href: "/", label: "Start", icon: Home },
  { href: "/entdecken", label: "Entdecken", icon: Search },
  { href: "/vorrat", label: "Vorrat", icon: Refrigerator },
  { href: "/woche", label: "Woche", icon: CalendarDays },
  { href: "/einkauf", label: "Einkauf", icon: ShoppingBasket },
] as const;
const SIDE = [
  { href: "/gespeichert", label: "Gespeichert", icon: Bookmark },
  { href: "/profil", label: "Profil", icon: UserRound },
] as const;

export function Huelle({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { storageError } = useApp();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  if (path.startsWith("/admin")) return <>{children}<Hinweis /></>;
  // Kochmodus und Onboarding brauchen den ganzen Bildschirm.
  if (path.endsWith("/kochen") || path === "/willkommen") return <><main id="inhalt">{children}</main><Hinweis /></>;
  return (
    <>
      <a href="#inhalt" className="btn-primary fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">Zum Inhalt</a>
      <header className="mx-auto flex max-w-6xl items-center gap-2 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8 md:pt-5">
        <Link href="/" className="mr-auto py-2 font-display text-2xl font-extrabold tracking-tight text-koralle">SOFRA</Link>
        <nav aria-label="Hauptbereiche" className="hidden items-center gap-1 md:flex">
          {MAIN.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className="btn px-4 aria-[current]:bg-kobalt aria-[current]:text-white [&:not([aria-current])]:hover:bg-kobalt-hell">{label}</Link>
          ))}
        </nav>
        {SIDE.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-label={label} aria-current={active(href) ? "page" : undefined} className="icon-btn aria-[current]:bg-kobalt aria-[current]:text-white aria-[current]:hover:bg-kobalt"><Icon size={22} aria-hidden /></Link>
        ))}
      </header>
      {storageError && <p role="alert" className="mx-auto mt-3 max-w-6xl bg-senf-hell px-5 py-3 text-senf md:rounded-2xl md:px-8">{storageError}</p>}
      <main id="inhalt" className="mx-auto max-w-6xl px-5 pt-5 pb-36 md:px-8 md:pt-8 md:pb-20">{children}</main>
      <nav aria-label="Hauptbereiche" className="fixed inset-x-0 bottom-0 z-20 border-t border-linie bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {MAIN.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? "page" : undefined} className="group flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-schiefer aria-[current]:font-bold aria-[current]:text-koralle">
                <Icon size={23} aria-hidden />{label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Hinweis />
    </>
  );
}

function Hinweis() {
  const { toast, dismissToast } = useApp();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismissToast, toast.undo ? 9000 : 5000);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] md:bottom-6">
      {toast && (
        <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl bg-tinte py-1.5 pr-1.5 pl-5 text-white shadow-lg">
          <p className="py-2">{toast.text}</p>
          {toast.undo && <button type="button" className="btn shrink-0 px-3 text-[#ffc9bd] underline" onClick={() => { toast.undo?.(); dismissToast(); }}>Rückgängig</button>}
          <button type="button" className="icon-btn hover:bg-white/15" onClick={dismissToast} aria-label="Hinweis schließen"><X size={18} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
