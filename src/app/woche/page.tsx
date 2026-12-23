import type { Metadata } from "next";
import { Woche } from "@/components/ansichten/woche";

export const metadata: Metadata = { title: "Wochenplan" };

export default function Page() {
  return <Woche />;
}
