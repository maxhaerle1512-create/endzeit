# Änderungen

## 0.3.0 · Neuer Modus „Spirituelles Erwachen“ (Dezember 2026, zuerst Testversion)
- Ab 3 Spielern: Eine Frage, alle außer dem Beurteiler schreiben (90 s). Der Beurteiler sieht die Antworten anonym in zufälliger Reihenfolge (60 s) und wählt eine. Rundensieg = 1 Punkt.
- Jeder ist genau zweimal Beurteiler (Runden = 2 × Spielerzahl). Meiste Punkte gewinnt, Gleichstand = geteilter Sieg.
- Eigene Basis (Maschinenelfen, schwebend, leuchtend) mit eigener Währung „Licht“ und drei eigenen Shops: Gadgets (Ringe, Inseln, Wächter, Knoten, Erwachens-Kugel), Musik (4 Klangteppiche), Effekte (5). Teilt nichts mit dem Bunker.
- Server prüft Zeitlimits, Rollen und Anonymität; Antworten sind für Spieler nie direkt lesbar. Jede Runde wird genau einmal ausgezahlt.
- 48 offene, nicht wertende Fragen.

## 0.2.0 · Schadenssystem und Endlos-Mehrspieler (Dezember 2026, zuerst Testversion)
- Mehrspieler läuft, bis nur noch eine Basis steht. Akten rotieren ohne Wiederholung innerhalb von 20 Runden; ab Runde 10 steigt der Endzeit-Druck.
- Rundensieger-Bonus: 25 % weniger Schaden in der nächsten Runde, nicht stapelbar, nicht für Spieler mit über 40 HP Vorsprung.
- Angriffssequenz: beide Basen nebeneinander, eigene Flugbahn für jede der 13 Gefahrenarten, danach Einschlag und neuer Zustand.
- Gegenstände (11 Gadgets, Lichterkette, Flagge) haben 4 Zustände und eine Anfälligkeit je Gefahrenart. Beschädigte Gadgets schützen schwächer. Reparatur einzeln oder alles auf einmal; Besitz geht nie verloren.
- Bunker-Zusammenbruch zerstört Gadgets nur noch (reparierbar), statt Stufen zu entfernen.
- Jedes Aufdecken ist ein Ereignis mit eindeutiger ID (Tabelle room_events), doppelte Verbuchung ausgeschlossen.
- Behoben: seltener Datenbank-Deadlock, wenn mehrere Spieler genau gleichzeitig abstimmen.

## 0.1.0 · Early Access (Dezember 2026)
- Eigenständige Web-App mit Konten (Supabase Auth), Spielername, Abmelden, Passwort-Reset.
- Spielstand, Bunker, Räume, Gadgets, Shop, Abzeichen und Historie dauerhaft in Postgres.
- Alle Spielregeln (Einzelspieler, Bunker-Wirtschaft, Reparaturen, Mehrspieler) als geprüfte Server-Funktionen.
- Mehrspieler „Basis gegen Basis“ mit Räumen, Einladungscode/-link, Live-Synchronisierung, Online-Status, Rückkehr in laufende Partien, Weiterspielen ohne Spielleiter.
- Test- und Live-Umgebung, automatische Tests vor jedem Update, Sicherung vor jedem Live-Update.
