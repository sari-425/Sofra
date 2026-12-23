import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Huelle } from "@/components/huelle";
import { ServiceWorker } from "@/components/service-worker";
import { AppDataProvider } from "@/data/provider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SOFRA – Was kochen wir heute?", template: "%s – SOFRA" },
  description: "Dein persönlicher Küchenassistent: Gerichte passend zu Vorrat, Geschmack und Zeit. Mit Wochenplan und Einkaufsliste.",
  applicationName: "SOFRA",
  appleWebApp: { capable: true, title: "SOFRA", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#f3f6f7", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>
        <AppDataProvider><Huelle>{children}</Huelle></AppDataProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
