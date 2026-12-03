# Burpee Tracker

Kleine Web-App (PWA), um Burpees pro Tag in bis zu fünf Sätzen zu erfassen und auszuwerten.

**App:** https://iseekhome.github.io/burpee-tracker/

## Funktionen

- **Erfassen:** Tag wählen (Standard: heute), bis zu fünf Sätze eintragen, Tagesziel setzen
- **Auswerten:** Kennzahlen, Burpees pro Tag (14 / 30 / 90 Tage), pro Woche (12 Wochen) und Tabelle. Charts beginnen mit der ersten Erfassung.
- Serie (Tage in Folge), Rekord- und Ziel-Meldungen
- Läuft offline und lässt sich auf Android installieren (Chrome → ⋮ → „App installieren“)

## Daten

- Einträge liegen immer im Browser-Speicher des Geräts (`localStorage`).
- Optional werden sie mit einer eigenen [Turso](https://turso.tech)-Datenbank abgeglichen, damit Handy und PC dieselben Daten sehen. URL und Token gibt man in der App unter Einstellungen (Zahnrad) ein. Sie werden nur auf dem jeweiligen Gerät gespeichert und sind nicht Teil dieses Repos.
- Abgleich: pro Tag gewinnt die neuere Änderung, Löschungen werden mit übertragen.
- Backup: Export und Import als JSON-Datei unter Einstellungen.

Tabellen in Turso (legt die App selbst an):

```sql
CREATE TABLE days (date TEXT PRIMARY KEY, sets TEXT NOT NULL, total INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL);
```

## Aufbau

Kein Build-Schritt, keine Abhängigkeiten: `index.html`, `app.js`, `sw.js` (Offline-Cache), `manifest.webmanifest`, `icons/`.
Lokal testen: den Ordner mit einem beliebigen statischen Webserver ausliefern, z. B. `npx serve .`.

Nach Änderungen an Dateien die Cache-Version in `sw.js` (`CACHE`) und `APP_VERSION` in `app.js` hochzählen.
