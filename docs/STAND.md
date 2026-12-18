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
- Aufgeräumt: `iso.js` gelöscht, `bunker.js` nur noch `kindOf`
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

Offen: was noch im alten Stil ist, mit Reihenfolge: `docs/1_3_alter_stil.md`. Schritt 1 erledigt. Nächster Schritt: 2, ein Bildpaket bei Astra (Endbildschirm, Intro, Spielhintergründe Auge/Erwachen/Warteraum, Symbole für die Leiste, Lichterketten).

## Entscheidungen des Nutzers

- Einordnen (Punkte) und Schützen (Energie) bleiben getrennt.
- Licht + Indizien → Relikte 1:1. Alter Orden-Fortschritt: 400 Punkte = 1 Prüfung.
- Riss-Texte und „Die letzte Nacht“ freigegeben. Kosmisches Bewusstsein / Allsehendes Auge nur als Elite-Belohnung.
- Hauptansicht 1.3 gefällt („das passt, sehr gut“).

## Noch offen (älter)

- Weltwerte und Geräteauswahl im Mehrspieler.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) sind live, aber nie ausdrücklich freigegeben.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Oberflächen-Tests (Playwright) nie gelaufen.
- „Ein Shop“ vereint nur Vorräte-Artikel; Archiv und Funkraum springen in eigene Läden.
- Später laut Konzept: Koop-Crew, Akten-Werkstatt, weitere Krisenverläufe.

## Zusammenarbeit Claude + Astra

Seit 18.12. nach `docs/ki_zusammenarbeit_entwurf.md`: Prüfstufen in `CLAUDE.md`, Astra-Hinweise in `AGENTS.md`, Werkzeuge in `../endzeit-werkzeuge`. Verbrauch messen: `py -I tools/astra_tokens.py`. Nach etwa zwei Wochen (Anfang Januar 2027) vorher/nachher vergleichen.
