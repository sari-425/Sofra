# Auf Vercel veröffentlichen

SOFRA läuft ohne Datenbank, Schlüssel und besondere Einstellungen. Nur die Verwaltung unter `/admin` braucht Supabase, siehe [admin.md](admin.md).

## Testversion

1. Auf <https://vercel.com/new> mit GitHub anmelden.
2. Dem Zugriff nur für das Repository `Sofra` zustimmen und es importieren.
3. Alle Vorgaben lassen (Next.js wird erkannt) und auf „Deploy“ klicken.

Danach veröffentlicht jeder Push auf `main` automatisch eine neue Version. Andere Branches erhalten eine geschützte Vorschau.

Die Hauptadresse `….vercel.app` ist öffentlich: Wer sie kennt, kann SOFRA öffnen. Suchmaschinen werden gebeten, sie nicht aufzunehmen (`X-Robots-Tag: noindex`).

## Vor der echten Veröffentlichung

- [ ] Impressum und Datenschutzerklärung ergänzen und rechtlich prüfen lassen. Der Hoster verarbeitet IP-Adressen, auch wenn SOFRA selbst nichts speichert.
- [ ] Vertrag zur Auftragsverarbeitung mit Vercel klären.
- [ ] Bei Nutzung der Verwaltung auch den Vertrag zur Auftragsverarbeitung mit Supabase klären.
- [ ] Rezepte nachkochen und prüfen.
- [ ] Auf echten iPhones und Android-Geräten testen.
- [ ] Bei kommerzieller Nutzung: Tarif wechseln. Der kostenlose Hobby-Tarif ist nur für private, nicht kommerzielle Nutzung.
- [ ] In Vercel unter „Environment Variables“ `SOFRA_OEFFENTLICH` auf `1` setzen und neu veröffentlichen. Erst dann dürfen Suchmaschinen SOFRA aufnehmen.

## Gut zu wissen

- Daten liegen je Adresse im Browser. Zieht SOFRA auf eine eigene Domain um, vorher im Profil eine Sicherung herunterladen und dort einspielen.
- Zurück zur vorigen Version: in Vercel unter „Deployments“ die ältere Version wählen und „Instant Rollback“ nutzen.
