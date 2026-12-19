# Stand

Übergabe zwischen Chats. Höchstens eine Seite: Veraltetes löschen, nicht anhängen. Zuletzt: 19.12.2026.

## Versionen

- **Live (`main`):** 1.3 „Bunkerwelt“ mit Feinschliff + Klick-Tests, Version `80fa327` (Nutzer: „Ja, live stellen“). Lauf #129 grün, live geprüft.
- **Testversion (`dev`):** dazu 1.4 „Gemeinsame Weltlage“ Teil 1 (Krisenverlauf und Weltlage, Commit `e5c80b8`, Zweig `mehrspieler-welt`) und Teil 2 (Lageentscheidung als Abstimmung, Commit `1588197`, Zweig `mehrspieler-abstimmung`). Lauf #138 grün, Testseite geprüft (neuer Code da, live noch nicht). Noch nicht live: erst nach „passt“ zu allen drei Teilen oder zu einzelnen Teilen, je nachdem, was der Nutzer will.
- Klick-Tests: Ein Programm (Playwright) bedient die Spielseite auf PC- und Handy-Größe: Anmelden/Abmelden/Neuladen/Name ändern, alle Räume öffnen, ganze Einzelpartie (erste Akte per Ziehen), zwei Spieler mit Neuladen, Riss und Abstimmung (Neuladen mitten in der Abstimmung). Jeder Test scheitert auch bei Skriptfehlern, Konsolenfehlern oder fehlenden Dateien. Dateien: `tools/tests/ui/`, `playwright.config.mjs`. Auf GitHub eigener Schritt „klicktests“, veröffentlicht wird nur, wenn er grün ist. Die alten Python-Browsertests von vor 1.3 (nie gelaufen) sind gelöscht.
- `tools/devserver.mjs` hält jetzt eine feste Datenbank-Verbindung (Paket `pg`, vorher psql pro Anfrage: unter Last 1–8 s, jetzt etwa 0,03 s). Braucht einmal `npm install`.
- Davor live: Feinschliff (Riss-Knöpfe springen nicht, Notfunk-Hinweis), Mehrspieler-Reste (200 HP im Warteraum, Funkverkehr-Kasten), HP-Leisten beim Aufdecken.

## Was 1.3 ist (nur Aussehen, keine Spielregeln, Preise oder Server)

Das ganze Spiel im Stil der zwei Vorlagebilder des Nutzers: gemalter Bunker im verschneiten Berg, Orden hinter dem goldenen Dreieck (Gang, Aufzug, Halle mit Tresortür und drei Säulen).
- Hauptansicht `web/welt.js` (+ `paint.js`), Werkstatt/Anprobe `werk.js`, Innenansichten `spirit-base.js` / `auge-base.js`, Orden `orseq.js` / `orden-base.js`
- Intro mit Bunker im Schneesturm und gemalter Einschlag-Szene (testen: Adresse mit `?einschlag=atom|sonne|meteor`), Endbildschirm, Spielhintergründe (`#scrbg` über `body[data-scr]`)
- Spielbildschirm Endzeit: Aktenmappe mit Foto „unbekannt“ bis zur Auswertung, dann Bild der Art (`k_<art>.webp`)
- Modus-Seiten, Menüs und Shop als Stahl mit Messing (CSS am Ende von `web/index.html`, Abschnitte „1.3 Punkt 9“ und „1.3 Punkt 11“)
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

## Offen

- **In Arbeit: Gemeinsame Weltlage im Mehrspieler** (Plan und Regeln: `docs/mehrspieler_welt_entwurf.md`, vom Nutzer am 19.12. mit „OK“ freigegeben; die neuen Texte darin sind noch Entwurf). Drei Teile, jeder einzeln in die Testversion:
  - Teil 1 (Krisenverlauf + gemeinsame Weltlage, 30 s pro Meldung): fertig, Migration `20261231000001_mehrspieler_welt.sql`, Test `db_mp_welt_test.py`. Bot Lena bleibt immer im Normalbetrieb, zu zweit sinkt die Weltlage also bei jeder echten Gefahr. Offener kleiner Astra-Hinweis: Beim Riss-Tausch wird nicht auf „zuletzt gespielt“ geachtet.
  - Teil 2 (Abstimmung nach Meldung 3, 7, 10; 15 s; Mehrheit Ja, Gleichstand/keine Stimme = Nein; auch im Notfunk): fertig, Migration `20270101000001_mehrspieler_abstimmung.sql` (Phase `dec`, `rooms.dec_after`/`decisions`, Tabelle `room_dec_votes`, `api_room_decide`, `room_dec_close`), Test `db_mp_abstimmung_test.py` (jetzt 21 Datenbank-Tests). Ältere Raum-Tests werten Abstimmungen mit `dec_weiter` ohne Stimmen aus. Neue Texte stehen als Entwurf im Plan-Dokument. Offene kleine Astra-Hinweise (wie bei den Meldungen, bewusst gelassen): Stimmen zählen noch bis 1 s nach Ablauf; gehen alle vor der ersten Stimme, wertet erst der Nächste aus, der zurückkommt.
  - **Nächster Schritt: Teil 3 Geräte:** im Warteraum bis zu 3 aus allen 10 wählen (ohne Besitz), jedes einmal; Sensor in Riss-Meldungen gesperrt, Reparatur-Bot nicht bei 0 HP. Vorbild: `20261223000001_geraete.sql` (Einzelspieler). Die neueste Fassung von `room_state`, `room_maybe_reveal` und `api_room_next` steht in der Teil-2-Migration.
- Klick-Tests decken noch nicht ab: Erwachen und Das Auge als Gruppenspiel (ab 3 Spielern), Käufe im Shop, Werkstatt-Ausbau, Orden-Prüfungen, Notfunk, Krise der Woche, Letzte Nacht. Neue Teile am besten gleich mit einem Klick-Test bauen.
- Nachbau: Nach dem Testen immer mit `preview_stop` beenden. Lena stimmt bei Abstimmungen nicht ab, jede Abstimmung dauert dort also die vollen 15 s (Nachbau-Datenbank `endzeit` hat beide Migrationen). Nach dem Aufdecken muss jemand „Nächste Akte“ drücken, sonst bleibt der Raum stehen. Zum Riss springen: `riss_idx` aus `rooms` lesen, in der Aufdeck-Phase `idx` auf die Akte davor setzen, Seite neu laden, „Nächste Akte“. Notfunk: eigene HP in `room_players` auf 1 setzen, dann eine echte Krise (nicht „Quatsch“) ablaufen lassen.
- Bewusst so gelassen: Farbthemen färben nur alte Teile, Partikel liegen hinter den gemalten Bildern.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Datenbank-Tests in der Cloud sind am 18.12. einmal ohne erkennbaren Grund fehlgeschlagen (lokal alle 19 grün, neuer Lauf grün). Wahrscheinlich ein Test mit Zufall; die Fehlermeldung sieht man nur angemeldet bei GitHub.
- „Ein Shop“ vereint nur Vorräte-Artikel; Archiv und Funkraum springen in eigene Läden.
- Später laut Konzept: Koop-Crew, Akten-Werkstatt, weitere Krisenverläufe.

## Entscheidungen des Nutzers

- Einordnen (Punkte) und Schützen (Energie) bleiben getrennt.
- Licht + Indizien → Relikte 1:1. Alter Orden-Fortschritt: 400 Punkte = 1 Prüfung.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) freigegeben, so wie sie live sind (19.12.). Bewusst so gelassen: Im Schwarzen Winter ist der Strom selten in Gefahr, im Lauten Netz wirken die Fragen 3 und 10 gleich.
- Riss-Texte und „Die letzte Nacht“ freigegeben. Kosmisches Bewusstsein / Allsehendes Auge nur als Elite-Belohnung.
- 1.3: Hauptansicht, Bildpaket, Aktenmappe mit Kategorie-Bildern und Foto „unbekannt“, Einschlag-Szene, Shop mit 5 gemalten Bildern freigegeben. Erwachen und Das Auge behalten den leichten Farbschimmer im Stahl. 1.3 komplett „passt, live“ (18.12.).

- Weltlage im Mehrspieler (19.12.): eine gemeinsame Weltlage für den Raum; sie sinkt, wenn die Hälfte oder mehr falsch reagiert (Notfunk und wer nicht einordnet, zählen nicht); Verlauf zufällig; Geräte für alle frei wählbar (fair, wie die gleichen Startwerte); Fieberjahr hat nur 1 Riss; 30 s pro Meldung; Belohnungen unverändert.

## Zusammenarbeit Claude + Astra

Seit 18.12. nach `docs/ki_zusammenarbeit_entwurf.md`: Prüfstufen in `CLAUDE.md`, Astra-Hinweise in `AGENTS.md`, Werkzeuge in `../endzeit-werkzeuge`. Bilder im Bündel funktionieren (etwa 5–6 Tsd. Tokens pro Bild statt 10 Tsd.; Aufträge in `bilder/r5` bis `r8`). Verbrauch messen: `py -I tools/astra_tokens.py`. Nach etwa zwei Wochen (Anfang Januar 2027) vorher/nachher vergleichen.

## Hinweise für Claude

- GitHub-Läufe ohne `gh`: Seite `https://github.com/maxhaerle1512-create/endzeit/actions` lesen (per `curl` oder Browser). Die einfache GitHub-Schnittstelle (`api.github.com`) sperrt nach 60 Abfragen pro Stunde.
- Astra-Review für `app.js` mit `KONTEXT=2` aufrufen: Die Zeilen sind sehr lang, mit dem Standard (15) wurde der Auftrag am 18.12. 39 Tsd. Tokens groß.
- Vor einem Push auf `main` warten, bis kein Lauf mehr läuft: Ein Push auf `dev` stößt danach einen Seitenbau auf `main` an, und ein wartender Lauf bricht einen anderen wartenden ab.
- Git hat hier keinen Namen eingestellt: committen mit `git -c user.name=Claude -c user.email=noreply@anthropic.com commit …`.
- Klick-Tests lokal: `sh ../endzeit-werkzeuge/klicktests.sh [datei] [--project=pc|handy]` (alle etwa 5 Min.). Nur nacheinander (1 Worker): Gleichzeitig wird die PC-Ansicht im Test-Browser so langsam, dass im Mehrspieler die Rundenzeit abläuft. Wenn sie auf GitHub scheitern: Lauf öffnen, unten das Paket „klicktests-…“ mit Bildern und Ablauf (`npx playwright show-trace …/trace.zip`).
- Nachbau-Partien abkürzen: in der Datenbank `endzeit` den Raum auf wenige Akten kürzen (`update rooms set deck=deck[1:2] …`) oder die eigenen HP auf 0 setzen (Notfunk).
