"use client";

import { useEffect } from "react";

/** Macht die App nach dem ersten Besuch offline nutzbar. Nur im fertigen Build. */
export function ServiceWorker({ stand }: { /** Ändert sich mit den Inhalten, damit neue Gerichte auch offline da sind. */ stand: string }) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_VERSION}${stand}`).catch(() => undefined);
    }
  }, [stand]);
  return null;
}
