import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
const NACHBAU = "http://localhost:3211";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "de-DE", timezoneId: "Europe/Berlin", trace: "off" },
  projects: [
    { name: "handy", use: { ...devices["Pixel 7"] }, testIgnore: "admin.spec.ts" },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: "admin.spec.ts" },
    // Danach, weil sich dabei die Gerichte in der App ändern.
    { name: "admin", use: { ...devices["Pixel 7"] }, testMatch: "admin.spec.ts", dependencies: ["handy", "desktop"] },
  ],
  // Getestet wird der fertige Build, verbunden mit einem Nachbau von Supabase.
  webServer: [
    { command: "node e2e/supabase-nachbau.mjs", url: NACHBAU, reuseExistingServer: false },
    {
      command: `npx next build && npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false, timeout: 180_000,
      env: { SUPABASE_URL: NACHBAU, SUPABASE_PUBLISHABLE_KEY: "nachbau" },
    },
  ],
});
