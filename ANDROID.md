# Fitness Tracker als Android-App

Die App gibt es zweimal, mit demselben Code:

- **Web-App** unter https://iseekhome.github.io/burpee-tracker/ (läuft im Browser, auch am PC)
- **Android-App** (APK), die GitHub automatisch baut. Sie kann zusätzlich Erinnerungen schicken.

Beide speichern ihre Einträge auf dem Gerät und gleichen sie über Turso ab.

## App aufs Handy holen

1. Auf dem Handy https://github.com/iseekhome/burpee-tracker/releases öffnen.
2. Beim neuesten Release die Datei `fitness-….apk` antippen und herunterladen.
3. Die Datei öffnen. Android fragt beim ersten Mal, ob der Browser Apps installieren darf: **Zulassen**.
4. **Installieren** tippen. Meldet sich Play Protect („Unbekannte App“), wähle **Trotzdem installieren**.
   Die App kommt nicht aus dem Play Store, deshalb fragt Android nach.
5. App öffnen und Benachrichtigungen **erlauben**.

## Mit Turso verbinden (ohne Token abzutippen)

1. Am PC die Web-App öffnen, ⚙️ antippen, dann **Anderes Gerät verbinden**. Ein QR-Code erscheint.
2. Den QR-Code mit der Handy-Kamera scannen. Die Webseite öffnet sich im Browser.
3. Dort auf **In der Android-App öffnen** tippen. Die App verbindet sich und holt alle Einträge.

## Erinnerungen

Unter ⚙️ → **Erinnerungen** lassen sich Uhrzeit, Ein/Aus und eine Test-Benachrichtigung einstellen.
Die Erinnerungen plant das Handy selbst, für 14 Tage im Voraus. Sie brauchen weder Internet noch Claude.
Die App plant sie bei jedem Öffnen und Speichern neu.

Abends kommt genau eine Nachricht: Hast du an dem Tag schon trainiert, ist es ein Lob mit Rang, Punkten, Serie und
einem Vorschlag, wie du den nächsten Rang bis Sonntag erreichst. Sonst ist es die Erinnerung mit dem Wochenstand.
Training, das du am PC einträgst, kennt das Handy erst, wenn du die App dort öffnest.

Kommt nichts an?

- **Wecker & Erinnerungen** erlauben (die App zeigt dafür einen Knopf, wenn es fehlt).
- Einstellungen → Apps → Fitness → Akku → **Nicht eingeschränkt**.

## Updates

Neue Versionen installierst du genauso wie beim ersten Mal: Die neue APK wird über die alte installiert.
**Deine Daten bleiben erhalten.** Das klappt nur, weil jede Version mit demselben Schlüssel signiert ist (siehe unten).

## Für mich als Entwickler: Version veröffentlichen

```
git tag v1.2.0
git push origin v1.2.0
```

GitHub baut die APK (Actions-Tab, ca. 5 Minuten) und hängt sie an ein neues Release.
Läuft der Workflow manuell („Run workflow“) oder per Push auf den Branch `native-app`, liegt die Test-APK
unter Actions → Lauf → **Artifacts**.

## Der Signierschlüssel (wichtig)

Android installiert ein Update nur, wenn es mit demselben Schlüssel signiert ist wie die installierte App.

- Der Schlüssel liegt **nur** auf dem PC in `C:\Users\eirkd\burpee-signing\` und als
  GitHub-Secrets im Repo (Settings → Secrets and variables → Actions):
  `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`, `ANDROID_KEY_ALIAS`.
- Leg vom Ordner `burpee-signing` eine Sicherungskopie an (USB-Stick, Passwortmanager).
  Ohne ihn kannst du die App nur noch neu installieren. Deine Daten liegen dann aber trotzdem in Turso.
- Schlüssel und Passwort gehören **nie** ins Repo.

## Technik in Kürze

- Capacitor packt die Web-App (`index.html`, `app.js`, …) in eine Android-Hülle.
  `npm run build:web` kopiert die Dateien nach `www/`, `npx cap sync android` ins Android-Projekt.
- `native.js` läuft nur in der App: Benachrichtigungen (`@capacitor/local-notifications`) und der Kopplungslink
  `burpees://connect?d=…` (`@capacitor/app`).
- Lokal braucht man kein Java und kein Android SDK. Gebaut wird nur auf GitHub (`.github/workflows/android.yml`).
