# Stand

Übergabe zwischen Chats. Höchstens eine Seite: Veraltetes löschen, nicht anhängen. Zuletzt: 18.12.2026.

## Versionen

- **Live (`main`):** 1.2 „Ein Bunker“.
- **Testversion (`dev`):** 1.2 plus 1.3 „Bunkerwelt“ (Zweig `v1-3-bunkerwelt`). 1.3 ist nicht live und wartet auf das „passt“ des Nutzers.

## 1.3 Bunkerwelt (nur Aussehen, keine Spielregeln, Preise oder Server)

Ziel: das ganze Spiel im Stil der zwei Vorlagebilder des Nutzers. Gemalter Bunker im verschneiten Berg; der Orden liegt hinter einem goldenen Dreieck in der Kommandozentrale (Wand gleitet auf, Gang, goldener Aufzug, Halle mit runder Tresortür und drei Säulen: Schild = Endzeit, Lotus = Erwachen, Auge = Das Auge). Erwachen soll besonders psychedelisch wirken.

Fertig auf `dev`:
- `web/welt.js` Hauptansicht (Bild + Effekte, Aufzugsfahrt, Zoom in Räume), `web/paint.js` Bildhilfe
- `web/werk.js` Werkstatt und Anprobe, `spirit-base.js` / `auge-base.js` gemalte Innenansichten
- `web/orseq.js` Orden-Sequenz, `orden-base.js` gemalte Halle (Tür öffnet nur für Elite, Säulen zeigen echten Fortschritt)
- Läden von Erwachen und Das Auge und die Geräte-Auswahl zeigen die gemalten Bilder (`spirit.js`, `auge.js`, `app.js`)
- Bildpaket (Schritt 2): Intro mit Bunker im Schneesturm (`#ibg`), Endbildschirm Überlebt/Zerstört, Hintergründe für Auge, Erwachen und Warteraum Nachtschicht (`#scrbg`, gesteuert über `body[data-scr]` aus `show()`), gemalte Symbole in der Leiste, Lichterkette im Shop
- Aufgeräumt: `iso.js` gelöscht, `bunker.js` nur noch `kindOf`
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

Offen: was noch im alten Stil ist, mit Reihenfolge: `docs/1_3_alter_stil.md`. Schritte 1 und 2 erledigt. Nächster Schritt: 3, Spielbildschirm Endzeit: eine gemalte Aktenmappe plus je ein Bild pro Krisen-Art (8 Arten aus `DK_TYPES` in `web/cards.js`: Atom & Krieg, Klima & Natur, KI, Biologie & Seuchen, Technik & Netze, Weltall, Gesellschaft, Internet-Mythos). Danach noch Punkt 9 (untere Hälfte der Modus-Seiten, nur Rahmen und Farben) und die gezeichnete Einschlag-Szene im Intro.

## Entscheidungen des Nutzers

- Einordnen (Punkte) und Schützen (Energie) bleiben getrennt.
- Licht + Indizien → Relikte 1:1. Alter Orden-Fortschritt: 400 Punkte = 1 Prüfung.
- Riss-Texte und „Die letzte Nacht“ freigegeben. Kosmisches Bewusstsein / Allsehendes Auge nur als Elite-Belohnung.
- Hauptansicht 1.3 gefällt („das passt, sehr gut“). Bildpaket Schritt 2 freigegeben („passt“).
- Aktenbilder (1.3 Schritt 3): Aktenmappe mit Kategorie-Bildern, nicht 53 einzelne Bilder (18.12.).

## Noch offen (älter)

- Weltwerte und Geräteauswahl im Mehrspieler.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) sind live, aber nie ausdrücklich freigegeben.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Oberflächen-Tests (Playwright) nie gelaufen.
- „Ein Shop“ vereint nur Vorräte-Artikel; Archiv und Funkraum springen in eigene Läden.
- Später laut Konzept: Koop-Crew, Akten-Werkstatt, weitere Krisenverläufe.

## Zusammenarbeit Claude + Astra

Seit 18.12. nach `docs/ki_zusammenarbeit_entwurf.md`: Prüfstufen in `CLAUDE.md`, Astra-Hinweise in `AGENTS.md`, Werkzeuge in `../endzeit-werkzeuge`. Bilder im Bündel funktionieren (18.12.: 11 Bilder in 3 Aufträgen, etwa 6 Tsd. Tokens pro Bild statt 10 Tsd.). Verbrauch messen: `py -I tools/astra_tokens.py`. Nach etwa zwei Wochen (Anfang Januar 2027) vorher/nachher vergleichen.
