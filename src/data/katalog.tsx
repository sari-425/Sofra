"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { baueKatalog, type Ergaenzung } from "@/content/katalog";
import type { Katalog } from "@/domain/katalog";

const Context = createContext<Katalog | null>(null);

export function KatalogProvider({ extra, children }: { extra: Ergaenzung; children: ReactNode }) {
  const katalog = useMemo(() => baueKatalog(extra), [extra]);
  return <Context value={katalog}>{children}</Context>;
}

export function useKatalog(): Katalog {
  const value = useContext(Context);
  if (!value) throw new Error("useKatalog braucht den KatalogProvider.");
  return value;
}
