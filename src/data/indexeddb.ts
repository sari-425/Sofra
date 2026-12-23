import { EMPTY_DATA } from "@/domain/profil";
import type { AppData } from "@/domain/types";
import { COLLECTIONS, collectionSchemas, profileSchema } from "./schema";
import type { Change, DataStore } from "./store";

const DB_NAME = "sofra";
const DB_VERSION = 1;
const STORES = ["profile", ...COLLECTIONS];

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Die Datenbank wird von einem anderen Tab blockiert."));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Speichern abgebrochen."));
  });
}

export function createIndexedDbStore(): DataStore {
  let connection: Promise<IDBDatabase> | null = null;
  const db = () => (connection ??= open().catch((error: unknown) => {
    connection = null;
    throw error;
  }));
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("sofra");

  return {
    async load() {
      const tx = (await db()).transaction(STORES, "readonly");
      const read = (name: string) =>
        new Promise<unknown[]>((resolve, reject) => {
          const request = tx.objectStore(name).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const [profiles, ...lists] = await Promise.all(STORES.map(read));
      const data: AppData = { ...EMPTY_DATA };
      const profile = profileSchema.safeParse(profiles?.[0]);
      data.profile = profile.success ? profile.data : null;
      COLLECTIONS.forEach((name, i) => {
        // Beschädigte Einzelwerte überspringen, statt die ganze App zu blockieren.
        const valid = (lists[i] ?? []).flatMap((raw) => {
          const parsed = collectionSchemas[name].safeParse(raw);
          return parsed.success ? [parsed.data] : [];
        });
        Object.assign(data, { [name]: valid });
      });
      return data;
    },

    async commit(changes: Change[]) {
      if (changes.length === 0) return;
      // Erst alles prüfen, dann schreiben.
      const checked = changes.map((change) => {
        if (change.type === "profile") return { store: "profile", put: profileSchema.parse(change.profile) };
        if (change.type === "delete") return { store: change.collection, delete: change.id };
        return { store: change.collection, put: collectionSchemas[change.collection].parse(change.item) };
      });
      const tx = (await db()).transaction([...new Set(checked.map((c) => c.store))], "readwrite");
      const finished = done(tx);
      for (const c of checked) {
        if (c.put) tx.objectStore(c.store).put(c.put);
        else if (c.delete) tx.objectStore(c.store).delete(c.delete);
      }
      await finished;
      channel?.postMessage("changed");
    },

    async replaceAll(data) {
      const tx = (await db()).transaction(STORES, "readwrite");
      const finished = done(tx);
      for (const name of STORES) tx.objectStore(name).clear();
      if (data.profile) tx.objectStore("profile").put(data.profile);
      for (const name of COLLECTIONS) for (const item of data[name]) tx.objectStore(name).put(item);
      await finished;
      channel?.postMessage("changed");
    },

    subscribe(listener) {
      channel?.addEventListener("message", listener);
      return () => channel?.removeEventListener("message", listener);
    },
  };
}
