import type { Metadata } from "next";
import { Willkommen } from "@/components/ansichten/willkommen";

export const metadata: Metadata = { title: "Willkommen" };

export default function Page() {
  return <Willkommen />;
}
