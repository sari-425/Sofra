import type { Metadata } from "next";
import { Profil } from "@/components/ansichten/profil";

export const metadata: Metadata = { title: "Profil und Einstellungen" };

export default function Page() {
  return <Profil />;
}
