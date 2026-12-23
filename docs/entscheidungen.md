# Architekturentscheidungen

## 1. Daten zuerst lokal, Datenbank vorbereitet
**Entscheidung:** Alle Nutzerdaten liegen in IndexedDB im Browser. Die Oberfläche kennt nur die Schnittstelle `DataStore` (`src/data/store.ts`).
**Warum:** Keine Kosten, kein Konto, funktioniert offline, keine personenbezogenen Daten auf einem Server.
**Folge:** Kein Abgleich zwischen Geräten. Löscht man die Browserdaten, sind sie weg, deshalb gibt es Sicherungsdateien.
**Später:** Eine zweite Umsetzung von `DataStore` für Supabase. Schema und Zugriffsregeln liegen in `supabase/` und sind getestet.

## 2. Fachlogik ohne React und Datenbank
`src/domain/` enthält nur reine Funktionen. Sie laufen in Tests in Millisekunden und später unverändert auf einem Server.

## 3. Regeln statt KI
Vorschläge entstehen aus nachvollziehbaren Punkten (`src/domain/empfehlung.ts`), jeder Vorschlag nennt seine Gründe. Das kostet nichts und erfindet nichts. Die Schnittstellen für spätere KI-Dienste stehen in `src/ai/`.

## 4. Allergene werden abgeleitet, nie eingetippt
Ein Rezept hat kein eigenes Allergenfeld. SOFRA berechnet es aus den Zutaten, damit beides nicht auseinanderläuft. „Je nach Produkt möglich“ blendet ein Gericht bei einer Allergie ebenfalls aus. Einen Ersatz bezeichnet SOFRA nie als sicher.

## 5. Mengen werden in Gramm verglichen
Jede Zutat kennt ihr Gewicht je Einheit. So lassen sich „2 Zwiebeln“ und „500 g Zwiebeln“ zusammenzählen. Umrechnungen von Stück oder Löffel sind Richtwerte.

## 6. Nährwerte nur mit Datenquelle
Quelle ist USDA FoodData Central (SR Legacy, gemeinfrei). Fehlen Daten oder wird frittiert, steht dort „nicht berechnet“.

## 7. Einkaufsliste wird berechnet
Gespeichert werden nur Gerichte und eigene Änderungen. Bedarf minus Vorrat ergibt die Liste jedes Mal neu, deshalb kann sie nicht veralten.

## 8. Allergien und Halal im Datenbankschema
Beides kann Gesundheit oder Religion offenlegen (Art. 9 DSGVO). Das Schema speichert es nur mit Einwilligung, zeigt es nie dem Haushalt und löscht es beim Widerruf.
