import type { Metadata } from "next";
import { Gespeichert } from "@/components/ansichten/gespeichert";

export const metadata: Metadata = { title: "Gespeicherte Rezepte" };

export default function Page() {
  return <Gespeichert />;
}
