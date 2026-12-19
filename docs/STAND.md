# Stand

Übergabe zwischen Chats. Höchstens eine Seite: Veraltetes löschen, nicht anhängen. Zuletzt: 19.12.2026.

## Versionen

- **Testversion (`dev`) neu, 19.12. (Zweig `v1-3-3-feinschliff`):** Im Riss springen die Knöpfe beim Wechsel zu „Entscheiden“ nicht mehr (vorher PC 24 Pixel, Handy mehr; beide Kopfzeilen liegen jetzt übereinander, nur eine ist sichtbar). Nach „Fertig“ steht nicht mehr wieder „Erst schreiben …“ da. Im Nachbau auf dem Handy gemessen: Knöpfe bleiben stehen. Noch nicht live.

- **Live (`main`):** 1.3 „Bunkerwelt“ mit Mehrspieler-Korrekturen und -Resten, Version `3950ef8` (Nutzer: „nach Umsetzung direkt live“). Lauf #109 (dev) grün; Lauf #111 (main): Tests und Sicherung `backup-3950ef8` grün, nur das Seiten-Veröffentlichen scheiterte an GitHub („No artifacts named github-pages“, Paket war da). Seitenbau über einen Push auf dev neu angestoßen: Lauf #113 grün, live geprüft (Version `3950ef8`, neuer Code da, keine Fehler beim Laden). Keine Datenbank-Änderungen.
- Mehrspieler-Reste (18.12., Zweig `v1-3-2-mehrspieler-reste`): Warteraum zeigt 200 HP statt 100 (`players()` nimmt dort die volle Basis); in der Funkphase kein ausgegrauter Knopf „Einordnung bestätigen“ mehr; der Funkverkehr-Kasten blieb nach einer Mehrspieler-Partie im Einzelspiel stehen (jetzt in `loadCard` versteckt).
- Im Nachbau mit Bot „Lena“ zwei Partien bis zum Ende gespielt: Notfunk (Basis auf 0, Hinweis, Bunker abgedunkelt), Hilfslieferung (+20 HP, danach weg, Auszeichnung „Retter der Nacht“), Riss-Runden im Notfunk, Endbildschirm „NOTFUNK“ mit Platz, Punkten und Rangliste, „Zum Start“. Alles ok.
- Davor (`da4b463`, Lauf #106): HP-Leisten beim Aufdecken (Merker `G.hpHold`), Spielerleiste nicht doppelt, Riss-Tafel als Stahl.

## Was 1.3 ist (nur Aussehen, keine Spielregeln, Preise oder Server)

Das ganze Spiel im Stil der zwei Vorlagebilder des Nutzers: gemalter Bunker im verschneiten Berg, Orden hinter dem goldenen Dreieck (Gang, Aufzug, Halle mit Tresortür und drei Säulen).
- Hauptansicht `web/welt.js` (+ `paint.js`), Werkstatt/Anprobe `werk.js`, Innenansichten `spirit-base.js` / `auge-base.js`, Orden `orseq.js` / `orden-base.js`
- Intro mit Bunker im Schneesturm und gemalter Einschlag-Szene (testen: Adresse mit `?einschlag=atom|sonne|meteor`), Endbildschirm, Spielhintergründe (`#scrbg` über `body[data-scr]`)
- Spielbildschirm Endzeit: Aktenmappe mit Foto „unbekannt“ bis zur Auswertung, dann Bild der Art (`k_<art>.webp`)
- Modus-Seiten, Menüs und Shop als Stahl mit Messing (CSS am Ende von `web/index.html`, Abschnitte „1.3 Punkt 9“ und „1.3 Punkt 11“)
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

## Offen

- **Nächster Schritt:** Der neue Notfunk-Hinweis (nennt die einmalige Hilfslieferung) wartet auf die Freigabe des Nutzers: `docs/notfunk_hinweis_entwurf.md`. Danach in `notfunk()` in `web/app.js` einsetzen. Weitere Ideen vom 19.12.: automatische Klick-Tests (mittel), Weltwerte und Geräteauswahl im Mehrspieler (groß).
- Nachbau: Nach dem Testen immer mit `preview_stop` beenden. Nach dem Aufdecken muss jemand „Nächste Akte“ drücken, sonst bleibt der Raum stehen. Zum Riss springen: `riss_idx` aus `rooms` lesen, in der Aufdeck-Phase `idx` auf die Akte davor setzen, Seite neu laden, „Nächste Akte“.
- Bewusst so gelassen: Farbthemen färben nur alte Teile, Partikel liegen hinter den gemalten Bildern.
- Weltwerte und Geräteauswahl im Mehrspieler.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) sind live, aber nie ausdrücklich freigegeben.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Oberflächen-Tests (Playwright) nie gelaufen.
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
- Nachbau-Partien abkürzen: in der Datenbank `endzeit` den Raum auf wenige Akten kürzen (`update rooms set deck=deck[1:2] …`) oder die eigenen HP auf 0 setzen (Notfunk).
