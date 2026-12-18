# 1.3: Was noch im alten Stil ist

Stand 18.12.2026, geprüft im Nachbau (PC-Ansicht) und im Code. **Schon gemalt:** Hauptansicht, Werkstatt und Anprobe, Kopfbilder von Endzeit, Erwachen und Das Auge, Orden (Sequenz und Halle), Welten und Deko im Shop.

Sortiert danach, wie oft man es im Spiel sieht. „Bilder vorhanden“ heißt: Astra hat die passenden Bilder schon gemalt, sie werden hier nur noch nicht benutzt. Das geht also ohne neue Bilder.

| # | Was | Heute | Bilder |
|---|---|---|---|
| 1 | **Spielbildschirm Endzeit** (Krisenjahr, Krise der Woche, Nachtschicht, letzte Nacht) | Akten mit einfachen gezeichneten Bildern (53 Stück), bunte Tierliste, Laufschrift oben, Treffer-Effekte. Dazu die Fenster „Lage“ und „Notfunk“ während der Partie | neu nötig (53 Aktenbilder, das ist der größte Posten) |
| 2 | **Endbildschirm** „Überlebt“ / „Bunker zerstört“ | nur Text und Kästen | 2 neue Bilder |
| 3 | **Das Auge spielen** (allein und in der Gruppe) | flache Karte mit kleinem Aktensymbol | 1–2 neue (z. B. Akte auf dem Schreibtisch) |
| 4 | **Erwachen spielen** (Warteraum und Partie) | flache lila Kästen | 1–2 neue |
| 5 | **Warteraum Nachtschicht** | flache Kästen | 1 neues |
| 6 | **Läden „Shop der Basis“ (Erwachen) und „Shop der Kammer“ (Das Auge)** | nur Text, keine Bilder | **vorhanden** (`erw_*`, `au_*`) |
| 7 | **Geräte-Auswahl** vor dem Krisenjahr | Textkästen | **vorhanden** (`g_*`) |
| 8 | **Intro und Anmeldung** | orange Stadt-Silhouette, grüner Terminal-Kasten | 1 neues (Bunker im Schnee von außen) |
| 9 | **Untere Hälfte der Modus-Seiten** (Spielen, Mehrspieler, Tagesfrage, Vitrine, Rang) und die Menüs „Partie starten“ / „Mit Freunden spielen“ | einfache dunkle Kästen | keine; nur Rahmen und Farben angleichen |
| 10 | **Leiste unten** | Symbole als Emoji (▶ ⌂ 👥 🛒) | 4 kleine Symbole neu oder gezeichnet |
| 11 | **Shop-Kleinigkeiten** | „Lichterketten“ ohne Bild. Musik und Effekte nicht geprüft | 1 neues |

## Aufräumen (unsichtbar)

- `web/iso.js` (alter Bunker) wird nirgends mehr benutzt, wird aber bei jedem Start geladen. Kann weg.
- `web/bunker.js` wird nur noch für die Art der Treffer im Spiel gebraucht (`kindOf`), der Rest ist alt.

## Reihenfolge (vom Nutzer am 18.12. bestätigt)

1. **Schnell und ohne Astra:** Punkte 6 und 7 (vorhandene Bilder einsetzen), dazu Aufräumen.
2. **Ein Bildpaket bei Astra** als Bündel (erster echter Bündeltest): Endbildschirm, Intro, Spielhintergründe für Das Auge, Erwachen und den Warteraum, Symbole für die Leiste (Punkte 2–5, 8, 10, 11).
3. **Großer Block:** Spielbildschirm Endzeit mit 53 Aktenbildern (Punkt 1). Vorher mit dir klären, ob jede Akte ein eigenes Bild braucht oder eine gemalte Aktenmappe mit Kategorie-Bild reicht. Die zweite Variante braucht nur etwa 8–10 Bilder.
