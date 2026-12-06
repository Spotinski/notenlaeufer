# Notenläufer

Noten lesen lernen mit der Gitarre. Die App zeigt eine Note, du spielst sie, und das Mikrofon prüft die Tonhöhe. Plek, das Plektrum, läuft nur weiter, wenn der Ton stimmt.

## Auf dem iPad nutzen

Safari gibt das Mikrofon nur auf Seiten frei, die über `https://` laufen. Dieses Repository ist dafür als GitHub-Pages-Seite gedacht:

1. Unter *Settings → General → Danger Zone* die Sichtbarkeit auf **Public** stellen. Für private Repositories gibt es GitHub Pages nur mit einem bezahlten Konto.
2. Unter *Settings → Pages* bei *Source* „Deploy from a branch“ wählen, dann Branch `main` und Ordner `/ (root)`, speichern.
3. Nach ein bis zwei Minuten läuft die App unter **https://spotinski.github.io/notenlaeufer/**.

Danach die Adresse in Safari öffnen, über *Teilen → Zum Home-Bildschirm* hinzufügen und beim ersten Level das Mikrofon erlauben. Nach dem ersten Laden funktioniert die App auch offline.

Zum Ausprobieren am Rechner reicht ein lokaler Server im Ordner, etwa `python3 -m http.server 8000`, dann `http://localhost:8000` öffnen. Auf `localhost` erlauben Browser das Mikrofon auch ohne HTTPS.

## Aufbau

| Datei | Inhalt |
|---|---|
| `js/pitch.js` | Tonerkennung (YIN-Verfahren) und Erkennung des Anschlags |
| `js/music.js` | Notensatz, Griffbrett und Figuren als SVG |
| `js/content.js` | Welten, Level, Lieder und die Auswahl der Übungsnoten |
| `js/store.js` | Fortschritt im Browser speichern |
| `js/synth.js` | Referenztöne (gezupfte Saite) und Soundeffekte |
| `js/app.js` | Bildschirme: Karte, Level, Ergebnis, Stimmgerät, Einstellungen |

Alles läuft im Browser. Es wird nichts aufgenommen oder verschickt.

Schriften: Fredoka und Nunito unter der SIL Open Font License (siehe `fonts/`). Der Violinschlüssel stammt aus Noto Music (ebenfalls OFL).
