import { expect, test } from "@playwright/test";

test("Nach dem ersten Besuch funktioniert SOFRA ohne Internet", async ({ page, context }) => {
  await page.goto("/willkommen");
  await page.getByRole("button", { name: "Überspringen" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Fertig, sobald die neue Version die Seite übernommen hat.
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 20_000 }).toBe(true);

  await context.setOffline(true);
  // Eine nie besuchte Rezeptseite samt Kochmodus
  await page.goto("/rezept/menemen/kochen?portionen=3");
  await expect(page.getByText("Schritt 1 von")).toBeVisible();
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByText("Schritt 2 von")).toBeVisible();

  await page.goto("/vorrat");
  await page.getByLabel("Was hast du da?").fill("3 Eier");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("3 Stück")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Vorschläge für heute" }).getByRole("listitem")).toHaveCount(3);
});
