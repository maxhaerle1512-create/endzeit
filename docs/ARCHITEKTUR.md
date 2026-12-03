# Architektur

```
 Browser (web/)                      Supabase (kostenloser Plan)
 ───────────────                     ─────────────────────────────────────────
 Oberfläche, Grafik, Sound           Auth        Konten, Login, Passwort-Reset
 net.js ──── rpc("api_…") ─────────▶ Postgres    Spielregeln als Server-Funktionen
        ◀─── Echtzeit-Änderungen ─── Realtime    meldet Änderungen an Räumen live
 GitHub Pages hostet nur Dateien     Daten bleiben bei Updates und Neustarts erhalten
```

## Wer bestimmt den Spielzustand?

Ausschließlich die Datenbank. Der Browser zeigt nur an und schickt Wünsche, zum Beispiel „Raum ausbauen“ oder „ich ordne Akte 3 als B ein“. Jede Wunsch-Funktion (`api_*`):

- prüft, ob der Spieler angemeldet ist und die Aktion erlaubt ist (genug Vorräte, richtige Akte, Mitglied im Raum, Spielleiter …),
- sperrt die betroffenen Zeilen (`for update`), damit gleichzeitige Klicks nicht doppelt zählen,
- nimmt optional ein `expect` mit (zum Beispiel das aktuelle Level). Ein doppelter Klick wird dann erkannt und ignoriert,
- schreibt die Änderung und einen Eintrag in `history`,
- gibt den neuen Zustand zurück.

Der Browser darf Tabellen nur **lesen** (und nur die eigenen bzw. die seiner Räume, über Row Level Security). Schreiben geht nur über die Funktionen.

## Tabellen

| Tabelle | Inhalt |
|---|---|
| `players` | Profil, Name, Vorräte, Punkte, Abzeichen, Shop-Käufe, Bunker (`bk`: Level, Raum-HP, HP, Gadgets, laufende Reparatur) |
| `cards` | Akten mit Experten-Wertung (aus `web/cards.js` erzeugt) |
| `votes` | Einordnungen aller Spieler → Community-Wertung |
| `solo_runs` | Einzelspieler-Runden mit Ergebnissen pro Akte |
| `rooms` | Mehrspieler-Räume: Code, Spielleiter, Status, Akten, aktuelle Akte, Aufdeck-Ergebnis, Endstand |
| `room_players` | Spieler pro Raum: HP im Match, ausgeschieden, Punkte, Stimme, zuletzt online |
| `room_messages` | Funk (Chat) |
| `history` | Spielhistorie pro Spieler |

## Mehrspieler-Ablauf

1. `api_room_create` legt einen Raum mit Code an, `api_room_join` lässt andere beitreten. In eine laufende Partie kommen nur Mitglieder zurück.
2. `api_room_start` (nur Spielleiter) mischt 10 Akten.
3. `api_room_vote`: Sobald alle aktiven **und online** Spieler abgestimmt haben, deckt der Server **in derselben Transaktion** auf. Er berechnet Punkte, Schaden (inklusive Schild und Tesla-Turm des jeweiligen Bunkers) und wer ausscheidet. Danach steht das Ergebnis für alle gleich in `rooms.reveal`.
4. `api_room_next` geht weiter oder beendet die Partie. Dann landen Belohnungen und Strafen genau einmal in den echten Bunkern.
5. Online-Status: Der Browser meldet sich alle 10 s (`api_room_heartbeat`). Wer 40 s nichts sendet, gilt als offline und hält die Runde nicht mehr auf. Ist der Spielleiter 45 s weg, dürfen andere weiterschalten.
6. Synchronisierung: Supabase Realtime meldet Änderungen sofort. Zusätzlich fragt jeder Browser regelmäßig den Zustand ab, falls Echtzeit-Nachrichten verloren gehen.

## Sicherheit

- Der anon key im Browser ist öffentlich und darf es sein. Was erlaubt ist, entscheiden die Zugriffsregeln und Funktionen.
- Das Datenbank-Passwort (Connection string) liegt nur als GitHub-Secret vor und wird nur für Migrationen und Sicherungen genutzt.
- Namen und Funk-Nachrichten werden im Browser immer als Text angezeigt, nie als HTML.
- Funk ist auf 1 Nachricht pro Sekunde begrenzt, das Erstellen von Räumen auf 3 pro Minute.
