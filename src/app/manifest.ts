import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SOFRA – Dein persönlicher Küchenassistent",
    short_name: "SOFRA",
    description: "Gerichte passend zu Vorrat, Geschmack und Zeit.",
    lang: "de",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f7",
    theme_color: "#f3f6f7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
