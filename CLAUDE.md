# Arbeitsregeln

## Veröffentlichen
- GitHub Pages liefert das Spiel aus `main` aus. Jeder Push auf `main` ist kurz darauf bei allen Spielern live.
- Vom Eigentümer beauftragte Änderungen nach bestandenen Tests ohne Rückfrage direkt auf `main` pushen, ohne Pull Request.
- Schlägt ein Test fehl, nichts auf `main` pushen, sondern die Ursache nennen.
- Kein Force-Push auf `main`. Zurück auf einen alten Stand geht per `git revert`.
- Nach jedem Update kurz berichten, was sich geändert hat.

## Tests
- `node tests/run.js` startet alle Testfälle parallel (rund eine Minute), `node tests/run.js duell wellen` nur einzelne. Vor jedem Push auf `main` müssen alle bestehen.
- Neue Funktionen bekommen einen Testfall in `tests/faelle.js`.
- Die Sensoren sind simuliert. Das Verhalten auf einem echten iPhone prüfen die Tests nicht.

## Texte
- Das Spiel gibt es auf Deutsch und Englisch. Jeder sichtbare Text läuft über `T` und braucht einen Eintrag im Wörterbuch `EN`. Der Testfall `sprache` meldet fehlende Übersetzungen.

## Bestenliste
- Gegenstelle ist `leaderboard/Code.gs`, ein Apps Script in der Google-Tabelle des Eigentümers. Änderungen daran muss der Eigentümer dort selbst einfügen und neu bereitstellen.
- `BOARD_URL` in `index.html` zeigt auf die Web-App. Ist sie leer, bleibt die Bestenliste ausgeblendet.

## Daten der Spieler
- Bestwerte, Namen und Kalibrierung liegen im `localStorage` (Schlüssel `putt-…`) und müssen Updates überstehen. Geht das nicht, vorher fragen.
