# SOFRA

**Was koche ich heute?** SOFRA schlägt türkische Gerichte vor, die zu Vorrat, Geschmack, Allergien und Küchengeräten passen.

- Drei begründete Vorschläge, Suche und Filter über 47 Gerichte
- Vorrat mit Haltbarkeit, Kochmodus mit Timern
- Wochenplan und eine Einkaufsliste, die Mengen zusammenfasst und den Vorrat abzieht
- Läuft als App auf dem Startbildschirm und ohne Internet

Alle Eingaben bleiben im Browser. Es gibt kein Konto, kein Tracking, keine KI-Anbindung und keine Bezahlfunktion.

> Die Rezepte sind noch nicht nachgekocht oder redaktionell geprüft.

## Starten

Benötigt Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

## Prüfen

| Befehl | Zweck |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Fachlogik, Inhalte, Datenbankschema |
| `npm run build` | Produktionsbuild |
| `npm run test:e2e` | Browser-Tests, vorher bauen |

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/domain` | Fachlogik als reine Funktionen |
| `src/content` | Rezepte, Zutaten, Nährwerte, Bildnachweise |
| `src/data` | Speicherung hinter einer austauschbaren Schnittstelle |
| `src/components`, `src/app` | Oberfläche und Routen |
| `src/ai` | Schnittstellen für spätere KI-Dienste, ohne Anbieter |
| `supabase` | Vorbereitetes Datenbankschema, noch nicht angebunden |

Ein neues Rezept kommt in eine Datei unter `src/content/rezepte`. Danach `npm run seed` ausführen, damit der Datenbankstand folgt.

Die Gründe für den Aufbau stehen in [docs/entscheidungen.md](docs/entscheidungen.md).

Wie SOFRA ins Internet kommt, steht in [docs/veroeffentlichen.md](docs/veroeffentlichen.md).

## Quellen

Nährwerte: USDA FoodData Central. Fotos: Wikimedia Commons, Namen und Lizenzen stehen in der App unter „Quellen und Bildnachweise“. Die Fotos behalten ihre jeweilige Lizenz.
