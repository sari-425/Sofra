# Verwaltung einrichten

Unter `/admin` lassen sich Gerichte, Fotos und Zutaten ohne Programmieren pflegen. Dafür braucht SOFRA ein kostenloses Supabase-Projekt. Ohne Supabase läuft die App unverändert mit den mitgelieferten Gerichten.

**Passwörter und Schlüssel gehören nur in Supabase und Vercel, nie in dieses öffentliche Repository oder in einen Chat.**

## 1. Projekt anlegen

Auf <https://supabase.com/dashboard> anmelden und ein neues Projekt anlegen. Als Region eine in der EU wählen, zum Beispiel Frankfurt. Der Free-Tarif genügt.

## 2. Datenbank vorbereiten

1. Im Projekt links den **SQL Editor** öffnen.
2. Den ganzen Inhalt von [`supabase/migrations/20260201000000_admin.sql`](../supabase/migrations/20260201000000_admin.sql) hineinkopieren und **Run** drücken.

Nur diese eine Datei wird gebraucht, das Grundschema nicht. Sie darf nur einmal laufen.

## 3. Admin-Konto anlegen

1. **Authentication → Users → Add user → Create new user**: E-Mail-Adresse und ein langes, nur hier benutztes Passwort eingeben. „Auto Confirm User“ eingeschaltet lassen.
2. In den Einstellungen unter **Authentication** den Schalter **Allow new users to sign up** ausschalten.
3. Im **SQL Editor** ausführen, mit der eigenen E-Mail-Adresse:

```sql
insert into public.admins
select id from auth.users where email = 'DEINE-ADRESSE';
```

Die Meldung muss eine eingefügte Zeile nennen. Wer nicht in dieser Liste steht, kann nichts ändern, selbst mit einem Konto.

## 4. Mit Vercel verbinden

In Vercel beim Projekt unter **Settings → Environment Variables** zwei Werte für „Production“ eintragen:

| Name | Wert |
| --- | --- |
| `SUPABASE_URL` | Project URL, `https://….supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | „Publishable key“ aus **Settings → API Keys** in Supabase |

Den **Secret key** (`service_role`) nirgends eintragen. SOFRA braucht ihn nicht, und er umgeht alle Zugriffsregeln.

Danach unter **Deployments** beim neuesten Eintrag **Redeploy** wählen. Dann `https://DEINE-ADRESSE.vercel.app/admin` öffnen.

## Gut zu wissen

- **Sofort sichtbar:** Veröffentlichtes erscheint beim nächsten Laden der Seite. Entwürfe sieht nur der Admin.
- **Mitgelieferte Gerichte** lassen sich ändern oder ausblenden. Das Original im Code bleibt und ist wiederherstellbar.
- **Allergene** folgen aus den Zutaten. Eine falsche Zutat führt zu falschen Warnungen, deshalb neue Zutaten sorgfältig anlegen.
- **Fotos** werden schon im Browser zugeschnitten und verkleinert. Aufnahmeort und andere Metadaten werden entfernt.
- **Nährwerte** gibt es nur für Zutaten mit geprüften Daten, nicht für selbst angelegte.
- **Passwort vergessen:** In Supabase unter Authentication → Users ein neues setzen.
- **Pause:** Supabase hält Projekte im Free-Tarif an, wenn sie etwa eine Woche kaum genutzt werden. Veröffentlichte Rezepte bleiben dann in der App lesbar. Selbst hochgeladene Fotos, die Verwaltung und neue Deployments gehen erst wieder, wenn das Projekt im Supabase-Dashboard fortgesetzt wurde. Nach langer Pause ist das nicht mehr möglich, also nicht monatelang warten.
- **Datensicherung:** Der Free-Tarif ersetzt keine eigene Sicherung. Die Tabellen `katalog_…` lassen sich im Table Editor als CSV exportieren.
- **Änderungen direkt in Supabase** erscheinen erst nach bis zu einem Tag oder nach dem nächsten Veröffentlichen in der Verwaltung.
