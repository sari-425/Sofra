import { expect, test as base, type Page } from "@playwright/test";

/** Jeder Test schlägt fehl, wenn die Seite einen Fehler in die Konsole schreibt. */
const test = base.extend<{ page: Page }>({
  page: async ({ page }, run) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await run(page);
    expect(errors).toEqual([]);
  },
});

async function skipOnboarding(page: Page) {
  await page.goto("/");
  await page.waitForURL("**/willkommen");
  await page.getByRole("button", { name: "Überspringen" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("region", { name: "Vorschläge für heute" }).getByRole("listitem")).toHaveCount(3);
}

async function addPantry(page: Page, text: string) {
  await page.goto("/vorrat");
  await page.getByLabel("Was hast du da?").fill(text);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByLabel("Was hast du da?")).toHaveValue("");
}

test("Onboarding speichert Profil, Geräte und Vorrat dauerhaft", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL("**/willkommen");
  await page.getByRole("button", { name: "Kinder erhöhen" }).click();
  const next = page.getByRole("button", { name: "Weiter" });
  await next.click();
  await page.getByRole("button", { name: "Vegetarisch", exact: true }).click();
  await next.click();
  await page.getByRole("button", { name: "Schalenfrüchte (Nüsse)" }).click();
  await page.getByLabel("Das mag ich nicht").fill("Auber");
  await page.getByRole("option", { name: "Aubergine" }).click();
  await next.click();
  await page.getByRole("button", { name: "Türkische Hausmannskost" }).click();
  await next.click();
  await page.getByRole("button", { name: "Herd", exact: true }).click();
  await next.click();
  await page.getByLabel("Schreib es einfach auf, getrennt mit Komma").fill("Rote Linsen, Zwiebeln und 3 Möhren");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("Rote Linsen", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Gerichte zeigen" }).click();
  await page.waitForURL((u) => u.pathname === "/");

  await page.goto("/profil");
  await expect(page.getByRole("button", { name: "Vegetarisch", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Herd", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Backofen" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Aubergine wieder erlauben" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Portionen beim Kochen" })).toContainText("3");
  await page.goto("/vorrat");
  await expect(page.getByText("3 Stück")).toBeVisible();
});

test("Vorschläge passen zum Vorrat und wechseln auf Wunsch", async ({ page }) => {
  await skipOnboarding(page);
  await addPantry(page, "1 kg Hähnchen, 5 Zwiebeln, 4 rote Paprika, 10 grüne Paprika, 500 g Champignons, 10 Tomaten, Knoblauch, Olivenöl, Thymian, Pul Biber");
  await page.goto("/");
  const suggestions = page.getByRole("region", { name: "Vorschläge für heute" }).getByRole("listitem");
  await expect(suggestions.first()).toContainText("Tavuk Sote");
  await expect(suggestions.first()).toContainText("Du hast alle Zutaten");
  const before = await suggestions.nth(2).getByRole("heading").textContent();
  await page.getByRole("button", { name: "Überrasch mich!" }).click();
  await expect(suggestions.nth(2).getByRole("heading")).not.toHaveText(before!);
});

test("Suche, Kategorien und Filter arbeiten zusammen", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/entdecken");
  await expect(page.getByRole("status").filter({ hasText: "Gericht" })).toHaveText("47 Gerichte");
  await page.getByRole("searchbox").fill("karniyarik");
  await expect(page.getByRole("heading", { name: "Karnıyarık" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Gericht" })).toHaveText("1 Gericht");
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Suppen" }).click();
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByRole("button", { name: "Vegan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /zeigen$/ }).click();
  // Alle Suppen enthalten Butter, Joghurt oder Fleisch.
  await expect(page.getByText("Dazu haben wir nichts gefunden.")).toBeVisible();
  await page.getByRole("button", { name: "Suche und Filter zurücksetzen" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gericht" })).toHaveText("47 Gerichte");
});

test("Allergien blenden Gerichte aus und warnen auf der Rezeptseite", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/profil");
  await page.getByRole("button", { name: "Milch", exact: true }).click();
  await expect(page.getByRole("button", { name: "Milch", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/entdecken?q=cacik");
  await expect(page.getByText("0 Gerichte")).toBeVisible();
  await page.getByRole("button", { name: /1 ausgeblendet/ }).click();
  await page.getByRole("link", { name: /Cacık/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Passt nicht" })).toContainText("Enthält Milch");
});

test("Portionen passen alle Mengen an", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/rezept/tavuk-sote");
  const list = page.getByRole("region", { name: "Zutaten" });
  await expect(list).toContainText("300 g");
  for (let i = 0; i < 4; i++) await list.getByRole("button", { name: "Portionen erhöhen" }).click();
  await expect(list).toContainText("900 g");
  await expect(list).toContainText("4 ½ EL");
});

test("Favorit, Notiz und Bewertung bleiben erhalten", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/rezept/kisir");
  await page.getByRole("button", { name: "Favorit" }).click();
  await page.getByRole("button", { name: "4 Sterne" }).click();
  await page.getByLabel("Eigene Notiz").fill("Mehr Zitrone");
  await page.getByLabel("Eigene Notiz").blur();
  await expect(page.getByRole("checkbox", { name: "Schon ausprobiert" })).toBeChecked();
  await page.goto("/gespeichert");
  await expect(page.getByRole("heading", { name: "Kısır" })).toBeVisible();
  await page.getByRole("button", { name: "Notizen" }).click();
  await expect(page.getByText("Mehr Zitrone")).toBeVisible();
});

test("Kochen: Schritte, Timer und bestätigter Vorratsabzug mit Rückgängig", async ({ page }) => {
  await skipOnboarding(page);
  await addPantry(page, "1 kg Reis, 250 g Butter");
  await page.clock.install();
  await page.goto("/rezept/pirinc-pilavi/kochen?portionen=4");
  await expect(page.getByText("Schritt 1 von 5")).toBeVisible();
  await page.getByRole("button", { name: /Timer starten: 20/ }).click();
  await expect(page.getByRole("list", { name: "Laufende Timer" })).toContainText("20:00");
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByText("Schritt 2 von 5")).toBeVisible();
  await page.clock.runFor(20 * 60_000 + 500);
  await expect(page.getByText("Zeit ist um!")).toBeVisible();
  await page.getByRole("button", { name: "Zurück" }).click();
  await expect(page.getByText("Schritt 1 von 5")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByRole("button", { name: "Fertig gekocht" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Rest 700 g");
  await dialog.getByRole("checkbox", { name: /Butter/ }).uncheck();
  await dialog.getByRole("button", { name: "Bestätigen und abziehen" }).click();
  await page.waitForURL("**/rezept/pirinc-pilavi");
  await expect(page.getByText("1-mal gekocht.")).toBeVisible();
  await page.getByRole("link", { name: "Vorrat" }).first().click();
  await expect(page.getByText("700 g")).toBeVisible();
  await expect(page.getByText("250 g")).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByText("1 kg")).toBeVisible();
});

test("Vorrat: Haltbarkeit, Bearbeiten, Entfernen und Eingabefehler", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/vorrat");
  await page.getByRole("button", { name: "Einzeln mit Haltbarkeit eintragen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Milc");
  await dialog.getByRole("option", { name: "Milch", exact: true }).click();
  await dialog.getByLabel("Menge").fill("abc");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog.getByRole("alert")).toContainText("größer als 0");
  await dialog.getByLabel("Menge").fill("1,5");
  await dialog.getByLabel("Einheit").selectOption("l");
  await dialog.getByLabel("Mindestens haltbar bis").fill(new Date(Date.now() + 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }));
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { name: "Bald verbrauchen" })).toBeVisible();
  await expect(page.getByText("läuft morgen ab").first()).toBeVisible();
  await expect(page.getByText("1,5 l")).toBeVisible();
  await page.getByRole("button", { name: "Milch entfernen" }).click();
  await expect(page.getByText("Dein Vorrat ist noch leer.")).toBeVisible();
});

test("Einkaufsliste fasst zusammen, zieht Vorrat ab und füllt ihn wieder auf", async ({ page }) => {
  await skipOnboarding(page);
  await addPantry(page, "1 Zwiebel");
  for (const slug of ["kuru-fasulye", "tas-kebabi"]) {
    await page.goto(`/rezept/${slug}`);
    const up = page.getByRole("region", { name: "Zutaten" }).getByRole("button", { name: "Portionen erhöhen" });
    await up.click();
    await up.click();
    await page.getByRole("button", { name: /Einkaufsliste$/ }).click();
    await expect(page.getByText("steht auf der Einkaufsliste.")).toBeVisible();
  }
  await page.goto("/einkauf");
  // 2 + 2 Zwiebeln, 1 ist da
  const onions = page.getByRole("checkbox", { name: /^Zwiebeln/ });
  await expect(onions).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Zwiebeln – 3 Stück" })).toBeVisible();
  await page.getByRole("button", { name: "Menge von Zwiebeln ändern" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("6");
  await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
  await page.getByLabel("Artikel hinzufügen").fill("Spülmittel");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByRole("checkbox", { name: "Spülmittel" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Zwiebeln – 6 Stück" }).check();
  await page.getByRole("button", { name: "1 gekauften Artikel in den Vorrat legen" }).click();
  await expect(onions).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Spülmittel" })).toBeVisible();
  await expect(onions).toHaveCount(0);
});

test("Wochenplan füllen, verschieben und zur Einkaufsliste", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/woche");
  // Die nächste Woche ist immer vollständig planbar, egal an welchem Tag der Test läuft.
  await page.getByRole("button", { name: "Nächste Woche" }).click();
  await page.getByRole("button", { name: "Woche füllen" }).click();
  const handles = page.getByRole("button", { name: /verschieben$/ });
  await expect(handles).toHaveCount(14);

  const slots = page.locator("[data-platz]");
  const nameAt = (i: number) => slots.nth(i).locator("[lang=tr]").textContent();
  // Letzter Abend mit dem Abend davor tauschen: dort hängen keine Reste mehr dran.
  const from = 13, to = 11;
  const [a, b] = [await nameAt(from), await nameAt(to)];
  const hadLeftovers = await slots.nth(12).getByText("Reste").count();
  await handles.nth(from).scrollIntoViewIfNeeded();
  const start = (await handles.nth(from).boundingBox())!, end = (await slots.nth(to).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 10, { steps: 3 });
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 });
  await page.mouse.up();
  if (hadLeftovers) await expect(page.getByText("Reste gibt es erst nach dem Kochen")).toBeVisible();
  else await expect.poll(async () => [await nameAt(from), await nameAt(to)]).toEqual([b, a]);

  await page.getByRole("button", { name: "Auf die Einkaufsliste" }).click();
  await expect(page.getByText(/Gerichte stehen auf der Einkaufsliste/)).toBeVisible();
  await page.getByRole("button", { name: "Auf die Einkaufsliste" }).click();
  await page.getByRole("link", { name: "Einkauf", exact: true }).first().or(page.getByRole("link", { name: "Einkauf", exact: true }).last()).filter({ visible: true }).click();
  // Zweimal übertragen darf nichts verdoppeln.
  const planned = await page.getByText("aus dem Plan").count();
  expect(planned).toBeLessThanOrEqual(14);
  await expect(page.getByRole("heading", { name: "Obst & Gemüse" })).toBeVisible();
});

test("Wochenplan: Gericht wählen, Reste einplanen und entfernen", async ({ page }) => {
  await skipOnboarding(page);
  await page.goto("/woche");
  await page.getByRole("button", { name: "Nächste Woche" }).click();
  await page.getByRole("button", { name: "Abend am Montag planen" }).click();
  await page.getByRole("dialog").getByRole("searchbox").fill("Kuru");
  await page.getByRole("dialog").getByRole("button", { name: /Kuru Fasulye/ }).click();
  await page.getByRole("button", { name: /^Abend\s*Kuru Fasulye/ }).click();
  await page.getByRole("button", { name: "Reste für morgen" }).click();
  await page.getByRole("button", { name: /Reste\s*Kuru Fasulye/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Reste vom Montag");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Abend\s*Kuru Fasulye/ }).click();
  await page.getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByRole("button", { name: /Kuru Fasulye/ })).toHaveCount(0);
});

test("Sicherung: herunterladen, löschen, einspielen, Falsches ablehnen", async ({ page }, info) => {
  await skipOnboarding(page);
  await addPantry(page, "7 Eier");
  await page.goto("/profil");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Sicherung herunterladen" }).click()]);
  const path = info.outputPath("sicherung.json");
  await download.saveAs(path);
  await page.getByRole("button", { name: "Alle Daten löschen" }).click();
  await page.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page.getByText("Alle Daten wurden")).toBeVisible();
  await page.getByLabel("Sicherungsdatei").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"app":"sofra"}') });
  await expect(page.getByText("keine gültige SOFRA-Sicherung")).toBeVisible();
  await page.getByLabel("Sicherungsdatei").setInputFiles(path);
  await page.getByRole("button", { name: "Ersetzen" }).click();
  await expect(page.getByText("Sicherung eingespielt.")).toBeVisible();
  await page.goto("/vorrat");
  await expect(page.getByText("7 Stück")).toBeVisible();
});

test("Alle Seiten passen ohne seitliches Scrollen auf schmale und breite Bildschirme", async ({ page }) => {
  await skipOnboarding(page);
  await addPantry(page, "Kartoffeln, 500 g Hackfleisch");
  await page.goto("/woche");
  await page.getByRole("button", { name: "Nächste Woche" }).click();
  await page.getByRole("button", { name: "Woche füllen" }).click();
  await page.getByRole("button", { name: "Auf die Einkaufsliste" }).click();
  await expect(page.getByText(/auf der Einkaufsliste\./)).toBeVisible();
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/entdecken", "/vorrat", "/woche", "/einkauf", "/gespeichert", "/profil", "/quellen", "/willkommen", "/rezept/zeytinyagli-taze-fasulye", "/rezept/izmir-kofte/kochen"]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} bei ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test("Unbekanntes Rezept zeigt eine hilfreiche Seite", async ({ browser }) => {
  // Ohne Konsolenprüfung: Der Browser meldet die gewollte Antwort 404 als Fehler.
  const page = await browser.newPage();
  const response = await page.goto("/rezept/gibt-es-nicht");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("Diese Seite gibt es nicht.")).toBeVisible();
  await page.close();
});
