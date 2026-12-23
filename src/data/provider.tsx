"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_PROFILE, EMPTY_DATA } from "@/domain/profil";
import type { AppData, Profile } from "@/domain/types";
import { createIndexedDbStore } from "./indexeddb";
import { applyChanges, type Change, type DataStore } from "./store";

interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}

interface AppContext {
  ready: boolean;
  data: AppData;
  profile: Profile;
  /** Speichert und zeigt sofort das Ergebnis. false, wenn das Speichern scheiterte. */
  commit(changes: Change[]): Promise<boolean>;
  replaceAll(data: AppData): Promise<boolean>;
  toast: Toast | null;
  notify(text: string, undo?: () => void): void;
  dismissToast(): void;
  storageError: string | null;
}

const Context = createContext<AppContext | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const store = useRef<DataStore | null>(null);
  // Immer der neueste Stand, damit schnelle Klicks hintereinander nichts überschreiben.
  const latest = useRef<AppData>(EMPTY_DATA);
  // Ohne dauerhaften Speicher läuft die App nur im Arbeitsspeicher weiter.
  const memoryOnly = useRef(false);
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  const show = useCallback((next: AppData) => {
    latest.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    const s = createIndexedDbStore();
    store.current = s;
    let active = true;
    const load = () =>
      s.load().then(
        (loaded) => active && show(loaded),
        () => {
          memoryOnly.current = true;
          if (active) setStorageError("Dein Browser erlaubt hier kein dauerhaftes Speichern, zum Beispiel im privaten Modus. Deine Eingaben gehen beim Schließen verloren.");
        },
      );
    void load().then(() => active && setReady(true));
    const unsubscribe = s.subscribe(() => void load());
    return () => {
      active = false;
      unsubscribe();
    };
  }, [show]);

  const notify = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now(), text, ...(undo ? { undo } : {}) }), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const commit = useCallback(
    async (changes: Change[]) => {
      show(applyChanges(latest.current, changes));
      if (memoryOnly.current) return true;
      try {
        await store.current?.commit(changes);
        return true;
      } catch {
        // Auf den zuletzt gespeicherten Stand zurück, damit nichts Falsches angezeigt wird.
        const saved = await store.current?.load().catch(() => null);
        if (saved) {
          show(saved);
          notify("Das konnte nicht gespeichert werden. Bitte versuche es noch einmal.");
        }
        return false;
      }
    },
    [notify, show],
  );

  const replaceAll = useCallback(
    async (next: AppData) => {
      try {
        if (!memoryOnly.current) await store.current?.replaceAll(next);
        show(next);
        return true;
      } catch {
        return false;
      }
    },
    [show],
  );

  const value = useMemo<AppContext>(
    () => ({ ready, data, profile: data.profile ?? DEFAULT_PROFILE, commit, replaceAll, toast, notify, dismissToast, storageError }),
    [ready, data, commit, replaceAll, toast, notify, dismissToast, storageError],
  );
  return <Context value={value}>{children}</Context>;
}

export function useApp(): AppContext {
  const value = useContext(Context);
  if (!value) throw new Error("useApp braucht den AppDataProvider.");
  return value;
}
