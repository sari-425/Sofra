"use client";

import { useEffect } from "react";

/** Macht die App nach dem ersten Besuch offline nutzbar. Nur im fertigen Build. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);
  return null;
}
