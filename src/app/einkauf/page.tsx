import type { Metadata } from "next";
import { Einkauf } from "@/components/ansichten/einkauf";

export const metadata: Metadata = { title: "Einkaufsliste" };

export default function Page() {
  return <Einkauf />;
}
