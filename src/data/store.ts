import type { AppData } from "@/domain/types";
import type { CollectionName } from "./schema";

type ItemOf<C extends CollectionName> = AppData[C][number];

export type Change =
  | { type: "profile"; profile: NonNullable<AppData["profile"]> }
  | { [C in CollectionName]: { type: "put"; collection: C; item: ItemOf<C> } }[CollectionName]
  | { type: "delete"; collection: CollectionName; id: string };

/**
 * Schnittstelle zur Datenhaltung. Die Oberfläche kennt nur sie.
 * Heute: IndexedDB im Browser. Später: eine Umsetzung für Supabase.
 */
export interface DataStore {
  load(): Promise<AppData>;
  /** Alle Änderungen gemeinsam oder keine. */
  commit(changes: Change[]): Promise<void>;
  replaceAll(data: AppData): Promise<void>;
  /** Meldet Änderungen aus anderen Tabs oder Geräten. */
  subscribe(listener: () => void): () => void;
}

export const put = <C extends CollectionName>(collection: C, item: ItemOf<C>) => ({ type: "put", collection, item }) as Change;
export const del = (collection: CollectionName, id: string): Change => ({ type: "delete", collection, id });

/** Wendet Änderungen auf eine Kopie an, damit die Oberfläche sofort reagiert. */
export function applyChanges(data: AppData, changes: Change[]): AppData {
  const next: AppData = { ...data };
  for (const change of changes) {
    if (change.type === "profile") {
      next.profile = change.profile;
      continue;
    }
    const list = next[change.collection] as { id: string }[];
    const id = change.type === "put" ? change.item.id : change.id;
    const index = list.findIndex((x) => x.id === id);
    let updated: { id: string }[];
    if (change.type === "delete") updated = list.filter((x) => x.id !== id);
    else updated = index === -1 ? [...list, change.item] : list.with(index, change.item);
    Object.assign(next, { [change.collection]: updated });
  }
  return next;
}
