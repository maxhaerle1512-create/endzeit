# 1.3: Was noch im alten Stil ist

Stand 18.12.2026, geprüft im Nachbau (PC-Ansicht) und im Code. **Schon gemalt:** Hauptansicht, Werkstatt und Anprobe, Kopfbilder von Endzeit, Erwachen und Das Auge, Orden (Sequenz und Halle), Welten und Deko im Shop.

Sortiert danach, wie oft man es im Spiel sieht. „Bilder vorhanden“ heißt: Astra hat die passenden Bilder schon gemalt, sie werden hier nur noch nicht benutzt. Das geht also ohne neue Bilder.

| # | Was | Heute | Bilder |
|---|---|---|---|
| 1 | ~~Spielbildschirm Endzeit~~ | **erledigt 18.12.:** gemalte Aktenmappe, Foto „unbekannt“ bis zur Auswertung, danach eins von 8 Bildern je Art; Endzeit-Raum dahinter, Funkband, Tierliste in Stahl, „Lage“ und „Notfunk“ als Metalltafeln | – |
| 2 | ~~Endbildschirm „Überlebt“ / „Bunker zerstört“~~ | **erledigt 18.12.:** gemalter Bunker am Morgen bzw. brennend als Hintergrund (auch im Mehrspieler: Notfunk = zerstört) | – |
| 3 | ~~Das Auge spielen (allein und in der Gruppe)~~ | **erledigt 18.12.:** Hintergrund Akte auf dem Schreibtisch (Warteraum und Partie) | – |
| 4 | ~~Erwachen spielen (Warteraum und Partie)~~ | **erledigt 18.12.:** Hintergrund Lichtmandala über dem See | – |
| 5 | ~~Warteraum Nachtschicht~~ | **erledigt 18.12.:** Hintergrund Funkraum | – |
| 6 | ~~Läden „Shop der Basis“ (Erwachen) und „Shop der Kammer“ (Das Auge)~~ | **erledigt 18.12.:** Gadgets mit Bild, Musik und Effekte mit Ausschnitt des Hintergrunds | – |
| 7 | ~~Geräte-Auswahl vor dem Krisenjahr~~ | **erledigt 18.12.:** jedes Gerät mit Bild | – |
| 8 | ~~Intro und Anmeldung~~ | **erledigt 18.12.:** nach der Einschlag-Szene erscheint der Bunker im Schneesturm, Anmelde-Kasten in Bernstein statt Grün. Die Einschlag-Szene ist jetzt auch gemalt: Stadt im Tal unter dem Bunkerberg, je Katastrophe (Atom, Sonnensturm, Meteor) ein Bild davor und eins nach dem Blitz, der Meteor fliegt einzeln ein (Bilder `ein_*`, Aufträge in `r7`) | – |
| 9 | ~~Untere Hälfte der Modus-Seiten und Menüs~~ | **erledigt 18.12.:** Stahltafeln mit Messingrand und Nieten wie im Spielbildschirm (Endzeit: Rang, Vitrine, Spielen, Mehrspieler, Tagesfrage; Erwachen und Auge mit leichtem Farbschimmer ihrer Welt). Überschrift „Spielen“ als Messingschild, Knöpfe und Code-Felder in Stahl. Menüs „Partie starten“, „Mit Freunden spielen“, „Kommandozentrale“ als Messingtafel | – |
| 10 | ~~Leiste unten~~ | **erledigt 18.12.:** 4 gemalte Symbole | – |
| 11 | **Shop: Musik und Effekte** | Geprüft 18.12. (Nachbau PC und Code): noch ganz alter Stil. Alle 12 Musik- und 19 Effekte-Karten sind schwarze Kästen mit einem einfachen Zeichen (Note, Stern, Halbkreis, Blitz); Reiter oben mit einfachen Zeichen; Hintergrund schlicht schwarz. Farbthemen färben nur alte Teile (Knöpfe, Überschriften, Glühen), in den gemalten Räumen sieht man sie kaum. Partikel liegen laut Code hinter den gemalten Bildern (im Spiel nicht geprüft). Vorschlag: Karten als Stahl mit Messing wie Punkt 9 (ohne Bilder) plus 5 gemalte Symbole (Musik, Effekt-Paket, Partikel, Farbthema, Effekt). Entscheidung des Nutzers offen | 5 neue (Vorschlag) |

## Aufräumen (unsichtbar)

Erledigt 18.12.: `web/iso.js` und `web/art.js` (53 gezeichnete Aktenbilder) gelöscht, `web/bunker.js` enthält nur noch `kindOf` (Art des Einschlags).

## Reihenfolge (vom Nutzer am 18.12. bestätigt)

1. ~~Schnell und ohne Astra: Punkte 6 und 7, dazu Aufräumen.~~ **Erledigt 18.12.**
2. ~~Ein Bildpaket bei Astra als Bündel: Punkte 2–5, 8, 10, 11.~~ **Erledigt 18.12.** (11 Bilder, Aufträge in `../endzeit-werkzeuge/bilder/r5`)
3. ~~Großer Block: Spielbildschirm Endzeit (Punkt 1).~~ **Erledigt 18.12.** (11 Bilder, Aufträge in `../endzeit-werkzeuge/bilder/r6`)
4. ~~Punkt 9 (nur Rahmen und Farben).~~ **Erledigt 18.12.**
5. ~~Einschlag-Szene im Intro.~~ **Erledigt 18.12.** (7 Bilder, Aufträge in `../endzeit-werkzeuge/bilder/r7`). Offen: nur noch Punkt 11 (Shop: Musik und Effekte).
