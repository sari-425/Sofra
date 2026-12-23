import type { ReactNode } from "react";
import { AdminHuelle } from "@/components/admin/huelle";
import { nurAdmin } from "@/server/admin";

// Nie vorab erzeugen: Jede Anfrage wird einzeln geprüft.
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  await nurAdmin();
  return <AdminHuelle>{children}</AdminHuelle>;
}
