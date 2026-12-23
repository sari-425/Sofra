import type { Metadata } from "next";
import { Vorrat } from "@/components/ansichten/vorrat";

export const metadata: Metadata = { title: "Vorrat" };

export default function Page() {
  return <Vorrat />;
}
