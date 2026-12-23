import type { Metadata } from "next";
import { Suspense } from "react";
import { Entdecken } from "@/components/ansichten/entdecken";
import { Loading } from "@/components/ui";

export const metadata: Metadata = { title: "Gerichte entdecken" };

export default function Page() {
  return <Suspense fallback={<Loading />}><Entdecken /></Suspense>;
}
