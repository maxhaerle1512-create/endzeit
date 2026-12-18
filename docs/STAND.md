# Stand

Übergabe zwischen Chats. Höchstens eine Seite: Veraltetes löschen, nicht anhängen. Zuletzt: 18.12.2026.

## Versionen

- **Live (`main`):** 1.3 „Bunkerwelt“, seit 18.12.2026 (Version `e7a7531`, GitHub-Lauf #101: Tests, Sicherung `backup-e7a7531` (90 Tage), Veröffentlichen alles grün). `main` wurde nur auf `dev` vorgespult, keine Datenbank-Änderungen.
- **Testversion (`dev`):** 1.3 plus kleine Mehrspieler-Korrekturen (Zweig `v1-3-1-mehrspieler`, nicht live, wartet auf „passt“):
  - Beim Aufdecken zeigen die Spielerleisten die HP von vorher, bis die Kampf-Animation den Schaden zeigt (vorher sprangen sie sofort, „Basis im Match“ erst danach). Merker `G.hpHold` in `app.js`.
  - Spielerleiste oben auf dem Spielbildschirm ausgeblendet (steht dort schon unter dem Funkband), sonst überall wie vorher.
  - Riss-Tafel als Stahl mit Messing und leichtem lila Schimmer (wie Erwachen) statt lila Rahmen.
  - Geprüft im Nachbau mit Bot „Lena“ (PC + Handy, Akten 1–3 mit Riss): HP oben und in der Leiste immer gleich, keine Fehler. Astra-Review: 3 Randfälle gefunden und behoben.
- Geprüft auf der Live-Seite: neue Bilder da (`img/ein_atom1_bg.webp`, `img/sh_musik.webp`, `img/akte_mappe.webp`), `iso.js`/`art.js` weg, Intro zeigt die gemalte Einschlag-Szene, keine Fehler in der Konsole.

## Was 1.3 ist (nur Aussehen, keine Spielregeln, Preise oder Server)

Das ganze Spiel im Stil der zwei Vorlagebilder des Nutzers: gemalter Bunker im verschneiten Berg, Orden hinter dem goldenen Dreieck (Gang, Aufzug, Halle mit Tresortür und drei Säulen).
- Hauptansicht `web/welt.js` (+ `paint.js`), Werkstatt/Anprobe `werk.js`, Innenansichten `spirit-base.js` / `auge-base.js`, Orden `orseq.js` / `orden-base.js`
- Intro mit Bunker im Schneesturm und gemalter Einschlag-Szene (testen: Adresse mit `?einschlag=atom|sonne|meteor`), Endbildschirm, Spielhintergründe (`#scrbg` über `body[data-scr]`)
- Spielbildschirm Endzeit: Aktenmappe mit Foto „unbekannt“ bis zur Auswertung, dann Bild der Art (`k_<art>.webp`)
- Modus-Seiten, Menüs und Shop als Stahl mit Messing (CSS am Ende von `web/index.html`, Abschnitte „1.3 Punkt 9“ und „1.3 Punkt 11“)
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

## Offen

- **Nächster Schritt:** Nutzer schaut die Mehrspieler-Korrekturen in der Testversion an; bei „passt“ `main` auf `dev` vorspulen (keine Datenbank-Änderungen). Im Mehrspieler nie gesehen: Endbildschirm und Notfunk. Aufgefallen: Im Warteraum zeigt die Spielerleiste „100 HP“, die Partie startet aber mit 200.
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
