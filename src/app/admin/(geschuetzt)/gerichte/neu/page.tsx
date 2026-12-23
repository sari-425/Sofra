import type { Metadata } from "next";
import { GerichtFormular } from "@/components/admin/gericht-formular";
import { nurAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Neues Gericht" };

export default async function Page() {
  await nurAdmin();
  return <GerichtFormular start={null} />;
}
