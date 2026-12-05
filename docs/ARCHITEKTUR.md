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
2. `api_room_start` (nur Spielleiter) mischt alle Akten. Ist der Stapel durch, hängt `api_room_next` einen neuen an; die zuletzt gespielten 20 Akten kommen darin ans Ende.
3. `api_room_vote`: Sobald alle aktiven **und online** Spieler abgestimmt haben, deckt der Server **in derselben Transaktion** auf. Er berechnet Punkte, Schaden (inklusive Schild und Tesla-Turm des jeweiligen Bunkers) und wer ausscheidet. Danach steht das Ergebnis für alle gleich in `rooms.reveal`.
4. `api_room_next` geht weiter oder beendet die Partie. Dann landen Belohnungen und Strafen genau einmal in den echten Bunkern.
5. Online-Status: Der Browser meldet sich alle 10 s (`api_room_heartbeat`). Wer 40 s nichts sendet, gilt als offline und hält die Runde nicht mehr auf. Ist der Spielleiter 45 s weg, dürfen andere weiterschalten.
6. Synchronisierung: Supabase Realtime meldet Änderungen sofort. Zusätzlich fragt jeder Browser regelmäßig den Zustand ab, falls Echtzeit-Nachrichten verloren gehen.

## Schadenssystem (seit Migration 4)

Zentrale Tabellen-Funktionen, an denen man erweitert:

| Funktion | Inhalt |
|---|---|
| `g_items()` | zerstörbare Gegenstände mit Eigenschaften (`elektro`, `vernetzt`, `fragil`, `tank` …) und Reparaturpreis |
| `g_hazards()` | 13 Gefahrenarten mit Anfälligkeit je Eigenschaft |
| `card_hz(id, ty)` | Gefahrenart einer Akte; neue Akten erben die ihrer Kategorie |
| `g_mp()` | Mehrspieler-Regeln: Endzeit-Druck, Bonus, Schutz-Obergrenze, Rotation |

Ablauf eines Treffers (`bk_hit2` im Einzelspieler, `mp_hit` im Match):
1. Gesamtschaden = Grundschaden × (1 − Schutz der passenden Gadgets) × (1 − Schild). Tesla-Turm kann alles abfangen.
2. Ein bis zwei Räume verlieren Raum-HP.
3. Ein bis zwei Gegenstände werden per gewichtetem Zufall nach Anfälligkeit ausgewählt und verlieren Zustand (eigener Topf, wird **nicht** zusätzlich von den Bunker-HP abgezogen). Der Faraday-Käfig schirmt Elektronik gegen Strom, Cyber und KI zusätzlich ab.
4. Wirkung: Gadget-Stufe × Zustandsfaktor (1 / 0,6 / 0,3 / 0). Gekaufte Stufe bleibt immer erhalten.

Im Mehrspieler hat jede Basis einen Match-Bunker (`room_players.mbk`), eine Kopie zum Start. Am Ende gehen Gegenstandsschäden in den echten Bunker über: Verlierer voll, alle anderen zur Hälfte.

## Modus „Spirituelles Erwachen“ (Migration 5)

Komplett getrennt vom Bunker: eigene Tabellen mit Präfix `s_`, eigene Währung (`s_profile.licht`), eigener Shop (`g_sshop()`), eigene Regeln (`g_sp()`).

| Tabelle | Inhalt |
|---|---|
| `s_profile` | Licht, Ausbaustufen, gekaufte Musik/Effekte |
| `s_rooms` | Raum, Phase (`write` → `judge` → `reveal`), Runde, Beurteiler-Reihenfolge, Server-Frist |
| `s_players` | Mitspieler, Punkte, in der Partie verdientes Licht |
| `s_answers` | Antworten mit zufälliger Kennung und Reihenfolge. **Keine Lese-Policy**: nur über `s_state()` |
| `s_events` | genau ein Eintrag pro abgeschlossener Runde |
| `s_questions` | Fragen (neue einfach per Migration ergänzen) |

Zeitsteuerung: `s_tick()` läuft bei jeder Anfrage (Abruf alle 2 s, Echtzeit-Änderungen lösen einen Abruf aus) und schaltet die Phase weiter, wenn die Frist abgelaufen ist oder alle geschrieben haben. Die Anzeige im Browser ist nur ein Countdown, entscheiden tut der Server.

Anonymität: In der Beurteilungs-Phase liefert der Server nur `{tok, text, mine}`. Namen stehen erst in `reveal`, nachdem gewählt wurde.

## Modus „Verschwörungstheorien“ / Basis „DAS AUGE“ (Migration 8)
- Tabellen: c_theories (Behauptung, Faktenlage, expert 0=S…5=F, image_url), c_votes (eine Stimme pro Person und Theorie), c_profile (Indizien, Ausbau, Besitz), c_solo (Einzelspieler-Läufe; Stapel und Position liegen auf dem Server).
- Faktenlage und Stimmen sind nicht direkt lesbar (RLS ohne Policy); nur über api_c_*.
- Community-Referenz: ref = (n·Mittel + k·expert) / (n + k), k = 5, ohne die eigene Stimme. Punkte: Abstand ≤ 0,5 → 100, ≤ 1,25 → 60, ≤ 2 → 25, sonst 0; Serie +10 % je Treffer (max. +50 %); Indizien = Punkte / 10.
- Mehrspieler: s_rooms.mode ('erwachen' | 'auge'), s_rooms.target, s_rooms.cdeck, s_answers.tier. Regeln je Modus über s_cfg(mode). Ende, sobald jemand das Punkteziel hat oder nach 3 Beurteiler-Durchgängen. Einordnungen fließen am Rundenende in c_votes (src = 'mp').
- Client: auge-base.js (Kammer auf Canvas, set/aha/destroy), auge.js (Basis, Shop, Einzelspieler, Räume, Vorlesen). Einladungslink #auge-CODE.
- Theorien pflegen: tools/theorien.py bearbeiten, SQL erzeugen und als neue Migration einspielen (on conflict aktualisiert vorhandene Einträge).

## Modus „Der Orden“ (Migration 9)
Eigener Fortschritt: `o_profile` (Bewusstsein `bw`, `rang`, gelöste Rätsel `init`, Fragmente `frag`). Regeln an einer Stelle in `g_orden()`. Bewusstsein wird nur über `o_add()` gutgeschrieben, das den Rang neu berechnet (Rang k = genug Bewusstsein **und** Rätsel k gelöst).

| Tabelle | Inhalt |
|---|---|
| `o_rooms`, `o_players` | Räume für Riss (`mode='riss'`) und Kaninchenbau (`mode='kb'`), lesbar für Mitglieder (Echtzeit) |
| `o_secret`, `o_hands`, `o_posts`, `o_votes`, `o_events` | Geheimnis der Runde, eigene Szene/Spuren, Hinweise/Pinnwand/Prüfungen, Stimmen, einmalige Auswertung. **Keine Lese-Regel** – nur über `o_state()` |
| `r_scenes` | Riss-Szenen: Text mit Platzhaltern `{0}`…`{5}` und je 3 Varianten pro Detail |
| `kb_cases` | Fälle mit drei Wahrheiten, jede mit eigenen Spuren. Der Schläfer bekommt Spuren einer falschen Wahrheit |
| `e_places`, `e_journeys`, `e_echos`, `e_reads`, `e_passes`, `e_done` | Echos: Orte, Reisen, Botschaften, wer was gelesen hat, Bewusstsein nur einmal pro Ort und Woche |
| `o_riddles` | Lösungen der Initiationsrätsel als md5-Hash (nicht lesbar) |

- Riss-Phasen: `h1` → `h2` → `vote` → `reveal`, drei Szenen pro Partie. Kaninchenbau: `ermitteln` → `vote` → `reveal`. Zeitsteuerung wie beim Erwachen über `o_tick()` bei jeder Anfrage.
- Echos: Die richtige Tür ist `e_door(ort, woche)` und wechselt jede Woche ohne Zeitplan-Job.
- Neue Szenen, Fälle oder Orte: per neuer Migration mit `insert … on conflict do update`.
- Hinweis: Das Repository ist öffentlich. Wer die Migration liest, kann die Rätsel-Hashes mit Ausprobieren knacken. Für den Freundeskreis reicht das; wer es strenger will, trägt die Hashes direkt im Supabase-Dashboard ein.
- Client: `orden-base.js` (Tempel auf Canvas), `orden.js` (Tempel, Räume, Pinnwand, Echos). Einladungslink `#orden-CODE`.

## Sicherheit

- Der anon key im Browser ist öffentlich und darf es sein. Was erlaubt ist, entscheiden die Zugriffsregeln und Funktionen.
- Das Datenbank-Passwort (Connection string) liegt nur als GitHub-Secret vor und wird nur für Migrationen und Sicherungen genutzt.
- Namen und Funk-Nachrichten werden im Browser immer als Text angezeigt, nie als HTML.
- Funk ist auf 1 Nachricht pro Sekunde begrenzt, das Erstellen von Räumen auf 3 pro Minute.
