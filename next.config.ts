import type { NextConfig } from "next";
import { zugang } from "./src/server/zugang";

const dev = process.env.NODE_ENV !== "production";

// Bis zur echten Veröffentlichung bleibt SOFRA aus Suchmaschinen heraus.
const oeffentlich = process.env.SOFRA_OEFFENTLICH === "1";

// Next.js braucht Inline-Skripte zum Starten der Seite, deshalb 'unsafe-inline'.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Je Veröffentlichung neu: Daran erkennt der Service Worker, dass er die Offline-Seiten erneuern muss.
  env: { NEXT_PUBLIC_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "lokal", SOFRA_BUILD: Date.now().toString(36) },
  poweredByHeader: false,
  images: { loader: "custom", loaderFile: "./src/lib/bild-loader.ts", deviceSizes: [1200], imageSizes: [480] },
  // Fotos werden vor dem Hochladen verkleinert, siehe foto-feld.tsx.
  experimental: { serverActions: { bodySizeLimit: "3.5mb" } },
  // Hochgeladene Fotos laufen über die eigene Adresse: Besucher sprechen nie direkt mit Supabase, und sie funktionieren offline.
  rewrites: async () => (zugang ? [{ source: "/fotos/:file([a-z0-9-]+\\.webp)", destination: `${zugang.url}/storage/v1/object/public/fotos/:file` }] : []),
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ...(oeffentlich ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
      ],
    },
    { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;
