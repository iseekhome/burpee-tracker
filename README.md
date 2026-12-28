# Fitness Tracker

Kleine Web-App (PWA), um Burpees (bis zu fünf Sätze pro Tag), Läufe auf dem Laufband und das Gewicht zu erfassen und auszuwerten.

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

## Gewicht und Abnehmziel (ab 1.3)

- `weight.js` rechnet (Trend, Lücken, Challenge, Korridor, Prognose, Wochen/Monate), getestet in `tests/weight.test.mjs`. `weight-ui.js` zeigt an.
- Messungen liegen in der Turso-Tabelle `weights` (`id`, `at` = Ortszeit, `grams`, `updated_at`, `deleted`). Ältere App-Versionen ignorieren sie.
- Das Profil liegt nur in der Einstellung `profile`, nie im Code. Das Repo ist öffentlich.
- Die Challenge startet am ersten Trainingstag. Jede abgeschlossene Woche zählt anteilig zum geschafften Wochenziel, der Rest schiebt das Zieldatum nach hinten. `weekGoalLog` merkt sich frühere Wochenziele.

## Laufen (ab 1.4)

- Läufe werden von Hand eingetragen: Dauer, Entfernung und Steigung. Kalorien bewusst nicht, die Geräte schätzen sie nur. Technogym bietet Privatpersonen keine offene Schnittstelle. Tempo, km/h und Höhenmeter rechnet die App aus.
- `runs.js` rechnet (getestet in `tests/runs.test.mjs`), `runs-ui.js` zeigt an. Gespeichert wird in der Turso-Tabelle `treadmill_runs`. Ältere App-Versionen ignorieren sie.
- Für Tages- und Wochenziel, Serie, Punkte und Challenge zählt eine Laufminute wie ein Burpee. Der Faktor steht in der Einstellung `runRate` (Erfassen → Ziele).
- Burpee-Rekorde und Burpee-Trophäen zählen weiterhin nur echte Burpees.
