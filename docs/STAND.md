# Stand

Übergabe zwischen Chats. Höchstens eine Seite: Veraltetes löschen, nicht anhängen. Zuletzt: 19.12.2026.

## Versionen

- **Live (`main`):** 1.3 „Bunkerwelt“ mit Mehrspieler-Korrekturen, -Resten und Feinschliff, Version `4a877f9` (Nutzer: „Ja, live stellen“). Lauf #122 grün, live geprüft.
- **Testversion (`dev`) = Live + Klick-Tests** (19.12., Zweig `v1-3-4-klicktests`, `203a032`, Lauf #125 grün, Klick-Tests dort 4:53 Min., Testseite zeigt `203a032`). Am Spiel selbst ändert sich nichts. Für `main` fehlt noch das „passt“ des Nutzers.
- Klick-Tests: Ein Programm (Playwright) bedient die Spielseite auf PC- und Handy-Größe: Anmelden/Abmelden/Neuladen/Name ändern, alle Räume öffnen, ganze Einzelpartie (erste Akte per Ziehen), zwei Spieler mit Neuladen und Riss. Jeder Test scheitert auch bei Skriptfehlern, Konsolenfehlern oder fehlenden Dateien. Dateien: `tools/tests/ui/`, `playwright.config.mjs`. Auf GitHub eigener Schritt „klicktests“, veröffentlicht wird nur, wenn er grün ist. Die alten Python-Browsertests von vor 1.3 (nie gelaufen) sind gelöscht.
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

- **Nächster Schritt:** Klick-Tests nach „passt“ live stellen. Danach entscheidet der Nutzer. Vorschläge vom 19.12.: Krisenjahr-Texte freigeben (klein), Weltwerte und Geräteauswahl im Mehrspieler (groß, erst Plan).
- Klick-Tests decken noch nicht ab: Erwachen und Das Auge als Gruppenspiel (ab 3 Spielern), Käufe im Shop, Werkstatt-Ausbau, Orden-Prüfungen, Notfunk, Krise der Woche, Letzte Nacht. Neue Teile am besten gleich mit einem Klick-Test bauen.
- Nachbau: Nach dem Testen immer mit `preview_stop` beenden. Nach dem Aufdecken muss jemand „Nächste Akte“ drücken, sonst bleibt der Raum stehen. Zum Riss springen: `riss_idx` aus `rooms` lesen, in der Aufdeck-Phase `idx` auf die Akte davor setzen, Seite neu laden, „Nächste Akte“. Notfunk: eigene HP in `room_players` auf 1 setzen, dann eine echte Krise (nicht „Quatsch“) ablaufen lassen.
- Bewusst so gelassen: Farbthemen färben nur alte Teile, Partikel liegen hinter den gemalten Bildern.
- Weltwerte und Geräteauswahl im Mehrspieler.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) sind live, aber nie ausdrücklich freigegeben.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Datenbank-Tests in der Cloud sind am 18.12. einmal ohne erkennbaren Grund fehlgeschlagen (lokal alle 19 grün, neuer Lauf grün). Wahrscheinlich ein Test mit Zufall; die Fehlermeldung sieht man nur angemeldet bei GitHub.
- „Ein Shop“ vereint nur Vorräte-Artikel; Archiv und Funkraum springen in eigene Läden.
- Später laut Konzept: Koop-Crew, Akten-Werkstatt, weitere Krisenverläufe.

## Entscheidungen des Nutzers

- Einordnen (Punkte) und Schützen (Energie) bleiben getrennt.
- Licht + Indizien → Relikte 1:1. Alter Orden-Fortschritt: 400 Punkte = 1 Prüfung.
- Riss-Texte und „Die letzte Nacht“ freigegeben. Kosmisches Bewusstsein / Allsehendes Auge nur als Elite-Belohnung.
- 1.3: Hauptansicht, Bildpaket, Aktenmappe mit Kategorie-Bildern und Foto „unbekannt“, Einschlag-Szene, Shop mit 5 gemalten Bildern freigegeben. Erwachen und Das Auge behalten den leichten Farbschimmer im Stahl. 1.3 komplett „passt, live“ (18.12.).

## Zusammenarbeit Claude + Astra

Seit 18.12. nach `docs/ki_zusammenarbeit_entwurf.md`: Prüfstufen in `CLAUDE.md`, Astra-Hinweise in `AGENTS.md`, Werkzeuge in `../endzeit-werkzeuge`. Bilder im Bündel funktionieren (etwa 5–6 Tsd. Tokens pro Bild statt 10 Tsd.; Aufträge in `bilder/r5` bis `r8`). Verbrauch messen: `py -I tools/astra_tokens.py`. Nach etwa zwei Wochen (Anfang Januar 2027) vorher/nachher vergleichen.

## Hinweise für Claude

- GitHub-Läufe ohne `gh`: Seite `https://github.com/maxhaerle1512-create/endzeit/actions` lesen (per `curl` oder Browser). Die einfache GitHub-Schnittstelle (`api.github.com`) sperrt nach 60 Abfragen pro Stunde.
- Astra-Review für `app.js` mit `KONTEXT=2` aufrufen: Die Zeilen sind sehr lang, mit dem Standard (15) wurde der Auftrag am 18.12. 39 Tsd. Tokens groß.
- Vor einem Push auf `main` warten, bis kein Lauf mehr läuft: Ein Push auf `dev` stößt danach einen Seitenbau auf `main` an, und ein wartender Lauf bricht einen anderen wartenden ab.
- Git hat hier keinen Namen eingestellt: committen mit `git -c user.name=Claude -c user.email=noreply@anthropic.com commit …`.
- Klick-Tests lokal: `sh ../endzeit-werkzeuge/klicktests.sh [datei] [--project=pc|handy]` (alle etwa 5 Min.). Nur nacheinander (1 Worker): Gleichzeitig wird die PC-Ansicht im Test-Browser so langsam, dass im Mehrspieler die Rundenzeit abläuft. Wenn sie auf GitHub scheitern: Lauf öffnen, unten das Paket „klicktests-…“ mit Bildern und Ablauf (`npx playwright show-trace …/trace.zip`).
- Nachbau-Partien abkürzen: in der Datenbank `endzeit` den Raum auf wenige Akten kürzen (`update rooms set deck=deck[1:2] …`) oder die eigenen HP auf 0 setzen (Notfunk).
