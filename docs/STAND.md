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
- Spielbildschirm Endzeit (Schritt 3): gemalte Aktenmappe (`akte_mappe`) mit Foto und Klammer. Vor der Auswertung zeigt das Foto „unbekannt“ (Radar), danach das Bild der Art (`k_<art>.webp`, 8 Stück); auch die Kärtchen in Tierliste und Zeitstrahl. Die Art bleibt bis zur Auswertung geheim (Mythos ist immer „Quatsch“). Dahinter der Endzeit-Raum (`#scrbg`), Laufschrift als Funkband, Tierliste in Stahl mit leuchtenden Buchstaben, Fenster „Lage“ und „Notfunk“ als Metalltafeln
- Modus-Seiten und Menüs (Punkt 9): untere Hälfte von Endzeit, Erwachen und Auge sowie die Menüs als Stahltafeln mit Messingrand und Nieten (nur CSS am Ende von `web/index.html`, Abschnitt „1.3 Punkt 9“). Erwachen und Auge behalten einen leichten Farbschimmer (vom Nutzer so gewollt, 18.12.)
- Intro (Schritt 4): Einschlag-Szene gemalt statt gezeichnet. Stadt im Tal unter dem Bunkerberg; je Katastrophe (Atom, Sonnensturm, Meteor, zufällig) ein Bild davor und eins nach dem Blitz (`ein_<art>1_bg`, `ein_<art>2_bg`), der Meteor fliegt als eigenes Bild ein (`ein_feuerball`). Darüber Zoom, Funken, Blitz, Druckwelle; Ablauf, Töne und Zeiten wie vorher. Nur die Bilder der gewählten Art werden geladen. Testen: Adresse mit `?einschlag=atom|sonne|meteor`
- Shop (Punkt 11): Karten als Stahl mit Messing, Musik und Effekte mit 5 gemalten Bildern (`sh_*.webp`) und Schein in der Farbe des Artikels, Reiter mit kleinen Bildern, Werkstatt abgedunkelt dahinter (CSS am Ende von `web/index.html`, Abschnitt „1.3 Punkt 11“; `shopArt` in `app.js`)
- Aufgeräumt: `iso.js` und `art.js` (53 gezeichnete Aktenbilder) gelöscht, `bunker.js` nur noch `kindOf`
- Bilder: `web/img/*.webp`. Bildaufträge mit Stil-Brief: siehe Werkzeug-README.

Offen: Die Liste `docs/1_3_alter_stil.md` ist abgearbeitet (alle 11 Punkte erledigt). Bewusst nicht geändert: Farbthemen färben nur alte Teile, Partikel liegen hinter den gemalten Bildern. Danach fehlt für 1.3 nur das „passt“ des Nutzers für live. Mehrspieler am 18.12. im Nachbau mit Bot „Lena“ bis Akte 9 von 12 gespielt (dann vom Nutzer gestoppt): Warteraum, Akte mit Foto erst nach der Auswertung, Tierliste, Zeitstrahl, Bunker-Bilder bei den Krisen und Riss mit Faktencheck laufen. Nicht gesehen: Endbildschirm und Notfunk im Mehrspieler. Aufgefallen, aber Code seit 1.2 unverändert: Leiste oben „Basis im Match“ hinkt eine Akte hinter den HP der Spielerleiste her; Spielerleiste doppelt (oben und unter dem Funkband); Riss-Tafel noch mit lila Rahmen (alter Stil).

**Nächster Schritt (neuer Chat):** 1.3 live schalten. Nutzer hat „passt, live“ gesagt. `main` kann direkt auf `dev` vorgespult werden (20 Teile, keine Datenbank-Änderungen). Danach Live-Seite prüfen.

## Entscheidungen des Nutzers

- Einordnen (Punkte) und Schützen (Energie) bleiben getrennt.
- Licht + Indizien → Relikte 1:1. Alter Orden-Fortschritt: 400 Punkte = 1 Prüfung.
- Riss-Texte und „Die letzte Nacht“ freigegeben. Kosmisches Bewusstsein / Allsehendes Auge nur als Elite-Belohnung.
- Hauptansicht 1.3 gefällt („das passt, sehr gut“). Bildpaket Schritt 2 freigegeben („passt“).
- Aktenbilder (1.3 Schritt 3): Aktenmappe mit Kategorie-Bildern, nicht 53 einzelne Bilder. Bilder und Ablauf mit Foto „unbekannt“ freigegeben („passt“, 18.12.).
- Modus-Seiten (Punkt 9): Erwachen und Das Auge behalten den leichten Farbschimmer im Stahl, kein reiner Stahl wie bei Endzeit (18.12.).
- Einschlag-Szene im Intro: Bilder freigegeben („passt, einbauen“, 18.12.).
- Shop Musik und Effekte: Vorschlag Stahl-Karten plus 5 gemalte Bilder gewünscht („Ja, umsetzen“, 18.12.).

## Noch offen (älter)

- Weltwerte und Geräteauswahl im Mehrspieler.
- Krisenjahr-Verläufe (`docs/krisenjahr_entwurf.md`) sind live, aber nie ausdrücklich freigegeben.
- Erstattung alter Käufe (bewusst nicht gebaut), Lagergrenzen (`g_caps`) nicht gesenkt.
- Oberflächen-Tests (Playwright) nie gelaufen.
- Datenbank-Tests in der Cloud sind am 18.12. einmal ohne erkennbaren Grund fehlgeschlagen (lokal alle 19 grün, neuer Lauf grün). Wahrscheinlich ein Test mit Zufall; die Fehlermeldung sieht man nur angemeldet bei GitHub.
- „Ein Shop“ vereint nur Vorräte-Artikel; Archiv und Funkraum springen in eigene Läden.
- Später laut Konzept: Koop-Crew, Akten-Werkstatt, weitere Krisenverläufe.

## Zusammenarbeit Claude + Astra

Seit 18.12. nach `docs/ki_zusammenarbeit_entwurf.md`: Prüfstufen in `CLAUDE.md`, Astra-Hinweise in `AGENTS.md`, Werkzeuge in `../endzeit-werkzeuge`. Bilder im Bündel funktionieren (18.12.: zweimal 11 Bilder in 3 Aufträgen und 7 Bilder in 2 Aufträgen, 5 Bilder in 1 Auftrag, etwa 5–6 Tsd. Tokens pro Bild statt 10 Tsd.; Aufträge in `bilder/r5` bis `r8`). Verbrauch messen: `py -I tools/astra_tokens.py`. Nach etwa zwei Wochen (Anfang Januar 2027) vorher/nachher vergleichen.
