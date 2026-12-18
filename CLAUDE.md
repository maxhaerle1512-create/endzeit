# Endzeit – Kurzregeln für Claude

Zuerst `docs/STAND.md` lesen (Stand, offene Punkte, Entscheidungen). `docs/ARCHITEKTUR.md` und `docs/WEITERENTWICKLUNG.md` nur bei Bedarf.

- **Nutzer:** Anfänger. Deutsch, einfach, ohne Fachwörter. Spielwirtschaft (Preise, Umrechnungen) entscheidet er selbst.
- **Zweige:** eigener Zweig ab `dev`. Fertige Teile ohne Rückfrage nach `dev` (Testversion). `main` (live) nur nach „passt“ und einer Rückfrage.
- **Datenbank:** nur neue Dateien in `supabase/migrations/`, Ende immer `select public.admin_secure();`. Nur `api_*` ist für Spieler aufrufbar, Hilfsfunktionen nie so nennen.
- **Neue Spieltexte** zuerst als Entwurf in `docs/`.
- **Lokale Werkzeuge:** Ordner `../endzeit-werkzeuge` (README dort): Datenbank, Tests, Nachbau, Astra, Bilder.

## Prüfstufen

| Stufe | Beispiele | Prüfung |
|---|---|---|
| klein | Text, Farbe, ein Fehler in einer Datei | Syntax, kurzer Blick in den Nachbau. Kein Astra. |
| mittel | Oberfläche, mehrere Dateien | passende Tests, Nachbau PC + Handy. Astra nur bei Abläufen, Timern, Navigation, Speicherständen. |
| komplex | DB-Funktionen, Fortschritt, Währung, Käufe, Rechte, Migrationen | alle Tests, Nachbau, Astra-Review Pflicht. |
| kritisch | Datenverlust, Fehler live, Architektur | erst Plan + OK des Nutzers, Review, Sicherung prüfen. |

## Sparsam arbeiten

- Astra-Review: nur Diff + betroffene Abschnitte, Zusammengehöriges gebündelt, Satz „Keine Werkzeuge, nur den gelieferten Code prüfen, fehlenden Kontext kennzeichnen.“ Aufruf siehe Werkzeug-README.
- Nachbau zuerst per Text prüfen (`read_page`, `get_page_text`), dann wenige kleine Screenshots in einem Schritt.
- Am Ende eines Aufgabenblocks `docs/STAND.md` aktualisieren (eine Seite, keine Chronik) und einen neuen Chat vorschlagen.
