import type { NextConfig } from "next";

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
  env: { NEXT_PUBLIC_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "lokal" },
  poweredByHeader: false,
  images: { loader: "custom", loaderFile: "./src/lib/bild-loader.ts", deviceSizes: [1200], imageSizes: [480] },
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
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;
