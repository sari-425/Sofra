import type { Metadata } from "next";
import { ZutatSeite } from "@/components/admin/zutat-formular";
import { nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Neue Zutat" };

export default async function Page() {
  await nurAdmin();
  return <ZutatSeite ingredient={null} />;
}
