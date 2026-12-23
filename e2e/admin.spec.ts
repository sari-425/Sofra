import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

async function login(page: Page, email = "admin@example.test", password = "nur-fuer-den-test") {
  await page.goto("/admin/anmelden");
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

test("Ohne Admin-Konto kommt niemand hinein", async ({ page }) => {
  for (const path of ["/admin", "/admin/gerichte/neu", "/admin/gerichte/menemen", "/admin/zutaten"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/anmelden$/);
  }
  await login(page, "admin@example.test", "falsch");
  await expect(page.getByText("E-Mail-Adresse oder Passwort stimmt nicht.")).toBeVisible();
  await login(page, "gast@example.test");
  await expect(page.getByText("Dieses Konto ist nicht als Admin eingetragen.")).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/anmelden$/);
});

test("Gericht mit neuer Zutat und Foto anlegen, veröffentlichen, ändern, löschen", async ({ page, context }) => {
  await login(page);
  await page.getByRole("link", { name: "Neues Gericht" }).click();

  // Unvollständiges bleibt draußen, Eingaben bleiben stehen.
  await page.getByLabel("Name des Gerichts").fill("Çılbır");
  await expect(page.getByText("Dieses Gericht gibt es schon.")).toBeVisible();
  await page.getByLabel("Name des Gerichts").fill("Şahane Probe");
  await expect(page.getByText("Dieses Gericht gibt es schon.")).toBeHidden();
  await page.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(page.getByText("Es fehlen Zutaten.")).toBeVisible();

  // Foto: hochkant, damit der Zuschnitt greift.
  const png = await page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 1300, height: 1900 });
    const x = c.getContext("2d")!;
    x.fillStyle = "#c93a26"; x.fillRect(0, 0, 1300, 1900);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await page.getByLabel("Foto auswählen").setInputFiles({ name: "sahane-probe.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByRole("img", { name: "Neues Foto" })).toBeVisible();
  await page.getByLabel("Ausschnitt verschieben").fill("20");

  await page.getByLabel("Deutsche Bezeichnung").fill("Eier auf Knoblauchjoghurt");
  await page.getByLabel("Kurze Beschreibung").fill("Pochierte Eier auf Joghurt.");
  await page.getByLabel("Vorbereiten (Min.)").fill("10");
  const first = page.getByRole("listitem", { name: "Zutat 1", exact: true });
  await first.getByRole("combobox", { name: "Zutat 1" }).fill("Ei");
  await page.getByRole("option", { name: "Ei", exact: true }).click();
  await first.getByLabel("Menge").fill("4");
  await page.getByRole("button", { name: "Zutat hinzufügen" }).click();

  // Zutat, die es noch nicht gibt, mitten im Formular anlegen.
  const second = page.getByRole("listitem", { name: "Zutat 2", exact: true });
  // „Reis“ hat Treffer: Der Knopf muss auch bei offener Liste auf den ersten Klick reagieren.
  await second.getByRole("combobox", { name: "Zutat 2" }).fill("Reis");
  await expect(page.getByRole("listbox", { name: "Treffer" }).getByRole("option").first()).toBeVisible();
  await second.getByRole("button", { name: "neu anlegen" }).click();
  await page.getByRole("button", { name: "Schließen" }).click();
  await second.getByRole("combobox", { name: "Zutat 2" }).fill("Testnussmus");
  await second.getByRole("button", { name: "neu anlegen" }).click();
  const dialog = page.getByRole("dialog", { name: "Neue Zutat" });
  await dialog.getByRole("group", { name: "Enthält diese Allergene" }).getByRole("button", { name: "Schalenfrüchte (Nüsse)" }).click();
  await dialog.getByLabel("1 EL").fill("16");
  await dialog.getByRole("button", { name: "Zutat speichern" }).click();
  await expect(dialog.getByText("Bitte bestätige, dass du die Allergene geprüft hast.")).toBeVisible();
  await dialog.getByLabel("Ich habe die Allergene geprüft").check();
  await dialog.getByRole("button", { name: "Zutat speichern" }).click();
  await expect(dialog).toBeHidden();
  await second.getByLabel("Menge").fill("1,5");
  await second.getByLabel("Einheit").selectOption("EL");
  await page.getByLabel("Schritt 1", { exact: true }).getByRole("textbox").first().fill("Eier pochieren.");

  // Entwurf: Vorschau ja, App nein.
  await page.getByRole("button", { name: "Entwurf speichern", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/gerichte\/sahane-probe$/);
  expect((await page.request.get("/rezept/sahane-probe")).status()).toBe(404);
  await page.getByRole("button", { name: "Entwurf speichern und Vorschau zeigen" }).click();
  await expect(page.getByText("Vorschau des gespeicherten Stands.")).toBeVisible();
  await expect(page.getByText("Schalenfrüchte (Nüsse)")).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Bearbeiten" }).click();

  await page.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(page.getByText("Şahane Probe ist veröffentlicht.")).toBeVisible();

  // In der App: Text, Allergene und Foto über die eigene Adresse
  await page.goto("/rezept/sahane-probe");
  await expect(page.getByRole("heading", { name: "Şahane Probe" })).toBeVisible();
  await expect(page.getByLabel("Weitere Angaben").getByText("Eier, Schalenfrüchte (Nüsse)")).toBeVisible();
  const photo = page.getByRole("img", { name: "Şahane Probe" });
  await expect(photo).toHaveAttribute("src", /^\/fotos\/foto-[0-9a-f]{16}-(480|1200)\.webp$/);
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth / i.naturalHeight)).toBeCloseTo(4 / 3, 2);
  expect(await (await page.request.get("/offline.json")).text()).toContain("/rezept/sahane-probe");
  const src = (await photo.getAttribute("src"))!;

  // Das Anmelde-Cookie ist nur unter /admin gültig und für Skripte unsichtbar.
  const cookies = (await context.cookies("http://localhost:3210/admin")).filter((c) => c.name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  for (const c of cookies) expect(c).toMatchObject({ httpOnly: true, path: "/admin", secure: true });

  await page.goto("/admin/gerichte/sahane-probe");
  await page.getByRole("button", { name: "Gericht löschen" }).click();
  await page.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  expect((await page.request.get("/rezept/sahane-probe")).status()).toBe(404);
  expect((await page.request.get(src)).status()).toBe(404);
});

test("Mitgeliefertes Gericht ändern, ausblenden und wiederherstellen", async ({ page }) => {
  await login(page);
  await page.getByLabel("Gerichte suchen").fill("menemen");
  await page.getByRole("link", { name: /Menemen/ }).click();
  await page.getByLabel("Kurze Beschreibung").fill("Unsere eigene Fassung.");
  await page.getByLabel("Nachgekocht und geprüft").check();
  await page.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  expect(await (await page.request.get("/rezept/menemen")).text()).toContain("Unsere eigene Fassung.");

  await page.goto("/admin/gerichte/menemen");
  await page.getByRole("button", { name: "Aus der App nehmen" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Aus der App nehmen" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  expect((await page.request.get("/rezept/menemen")).status()).toBe(404);

  await page.goto("/admin/gerichte/menemen");
  await expect(page.getByLabel("Kurze Beschreibung")).toHaveValue("Unsere eigene Fassung.");
  await page.getByRole("button", { name: "Original wiederherstellen" }).click();
  await page.getByRole("button", { name: "Wiederherstellen", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  const html = await (await page.request.get("/rezept/menemen")).text();
  expect(html).not.toContain("Unsere eigene Fassung.");

  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/admin\/anmelden$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/anmelden$/);
});
