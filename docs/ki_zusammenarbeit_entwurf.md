# Entwurf: Bessere Zusammenarbeit von Claude und Astra (weniger Verbrauch)

Stand 18.12.2026 · gemeinsam von Claude (Opus 5.5) und Astra (gpt-6.3-astra über Codex) · **dein Go am 18.12., umgesetzt am 18.12. (siehe Abschnitt 10)**

## 1. So arbeiten wir heute

- Du sprichst nur mit Claude. Claude ruft Astra im Hintergrund auf (Programm „Codex“, Modell gpt-6.3-astra).
- Astra macht zwei Dinge: **Bilder malen** (ein eigener Aufruf pro Bild, mehrere gleichzeitig) und **Code prüfen** (Claude schickt den Code mit, Astra schreibt die Antwort in eine Datei).
- Astra hat kein Gedächtnis zwischen den Aufrufen und kann Claude nicht direkt antworten. Jeder Aufruf beginnt bei null.
- Claude macht alles andere: Planung, Code, Datenbank, Tests, Prüfung im Nachbau mit Screenshots, Hochladen und das Gespräch mit dir.
- Wissen über das Projekt liegt vor allem in Claudes Gedächtnis-Notizen. Astra sieht diese Notizen nicht.

**Gemessen (keine Schätzung):**

| | Wert |
|---|---|
| Grundlast pro Astra-Aufruf | etwa 60–70 Tsd. Eingabe-Tokens, auch bei kleinen Aufgaben (davon der größte Teil aus dem Zwischenspeicher, dem sogenannten Cache) |
| Astra am 16.12. | 14 Text-Aufrufe, 0,82 Mio. Eingabe-Tokens |
| Astra am 17.12. | 15 Text-Aufrufe, 0,34 Mio. |
| Astra am 18.12. | 50 Bild-Aufrufe (3,3 Mio.) + 4 Text-Aufrufe |
| Claude, dieser Chat | 182 Tsd. Tokens Verlauf, davon etwa 52 Tsd. feste Last bei **jeder** Antwort (Werkzeuge, Skills, Connectoren, viele davon hier ungenutzt) |
| Claude-Limit | Das 5-Stunden-Fenster stand heute bei 91 % |

## 2. Schwachstellen

1. **Sehr lange Chats.** Claude liest bei jeder Antwort den ganzen Verlauf neu. Das ist auf Claudes Seite der größte Posten.
2. **Viele kleine Astra-Aufrufe.** Jeder kostet die volle Grundlast, auch wenn die eigentliche Frage klein ist.
3. **Unnötige Fehlversuche.** Heute ist ein Review gescheitert, weil Astra die Dateien nicht öffnen konnte. Dabei stand der Hinweis, den Code mitzuschicken, schon in Claudes Notiz.
4. **Prüfung nach Schema.** Jeder fertige Teil bekommt ein Astra-Review, egal wie klein oder riskant er ist.
5. **Viele Screenshots.** Jede Prüfung im Nachbau braucht viele Bilder, und jedes Bild kostet Claude Tokens.
6. **Wackelige Werkzeuge.** Datenbank und Nachbau liegen in einem Temp-Ordner. Jeder Testlauf löscht die Daten im Nachbau, danach muss alles neu eingerichtet werden (heute zweimal).
7. **Wissen nur bei Claude.** Den Projektstand kennt nur Claude. Astra muss jedes Mal alles neu erklärt bekommen.
8. **Keine automatischen Tests für die Oberfläche.** Deshalb wird viel von Hand mit Screenshots geprüft.

## 3. Wer macht was (Empfehlung)

| Aufgabe | Wer |
|---|---|
| Architektur, Programmierung, Datenbank, Tests, Hochladen | Claude |
| Spielmechanik und Balancing | Claude setzt um, Astra gibt nur bei großen Änderungen eine zweite Meinung |
| Ideen und neue Inhalte | Claude, auf deinen Wunsch auch Astra als zweite Stimme |
| UI und Design | Claude baut, Astra malt |
| **Alle Bilder** | Astra |
| Fehlersuche | Claude. Astra nur, wenn ein Fehler wiederkommt oder Claude feststeckt |
| Code-Review | Astra, aber nur ab Stufe „mittel mit Risiko“ (siehe Abschnitt 5) |

Mehrere Modelle lohnen sich nur, wenn eine **unabhängige zweite Sicht** etwas bringt: bei riskanten Änderungen, bei Bildern und wenn jemand feststeckt. Sonst reicht ein Modell.

## 4. Der neue Ablauf

1. **Ein Chat pro Aufgabenblock.** Am Ende jedes Blocks schreibt Claude den Stand in eine kurze Datei. Der nächste Chat startet damit, statt mit dem langen Verlauf.
2. **Gemeinsame Dateien im Projekt** (kurz halten, keine Chronik):
   - `docs/STAND.md`: aktueller Stand, offene Punkte, deine Entscheidungen (höchstens eine Seite)
   - `CLAUDE.md` und `AGENTS.md`: je ein paar Zeilen mit Regeln und Verweis auf STAND.md. Claude liest CLAUDE.md, Astra liest AGENTS.md jeweils von selbst, wenn Astra im Projektordner gestartet wird.
3. **Reviews:** nur der Diff (also nur die geänderten Zeilen) und die betroffenen Abschnitte. Zusammengehörige Änderungen werden gemeinsam geprüft statt jede Kleinigkeit einzeln. Fester Satz im Auftrag: „Keine Werkzeuge, nur den gelieferten Code prüfen, fehlenden Kontext kennzeichnen.“
4. **Bilder:** ein fester Stil-Brief für alle Bilder. Mehrere Bilder (3–5) in einem Aufruf testen statt einem Aufruf pro Bild. Vorhandene Bilder wiederverwenden.
5. **Screenshots:** zuerst per Text prüfen. Danach nur wenige, kleine Bilder, gesammelt in einem Schritt.
6. **Nachbau stabil machen:** eine eigene Datenbank nur für die Tests. Dann bleibt der Nachbau nach Testläufen erhalten. Die Werkzeuge kommen aus dem Temp-Ordner in einen festen Ordner.
7. **Weniger Grundlast:**
   - Claude: Connectoren und Plugins, die hier nie gebraucht werden (zum Beispiel Docs, Chrome, Video), kannst du in den Einstellungen abschalten.
   - Astra: ein schlankes Profil mit weniger Zusatzfunktionen ausprobieren.
8. **Günstigere Modelle** (zum Beispiel gpt-6.2-sol oder gpt-6-luna bei Astra) nur nach einem Vergleichstest einsetzen. Über ihre Qualität wissen wir heute nichts Belastbares.

## 5. Wie viel Prüfung pro Aufgabe

| Stufe | Beispiele | Ablauf |
|---|---|---|
| **Klein** | Text, Farbe, ein einzelner Fehler in einer Datei | Claude allein, Syntaxprüfung, ein kurzer Blick in den Nachbau, wenn man es sehen kann. Kein Astra. |
| **Mittel** | Neues Feature in der Oberfläche, mehrere Dateien | Passende Tests, Nachbau auf PC und Handy. Astra-Review nur bei Abläufen, Timern, Navigation oder Speicherständen. |
| **Komplex** | Datenbankfunktionen, Fortschritt, Spielwährung, Käufe, Berechtigungen, Migrationen | Alle Tests, Nachbau, Astra-Review ist Pflicht. |
| **Kritisch** | Drohender Datenverlust, Fehler in der Live-Version, Architekturentscheidungen | Erst ein Plan, dann dein OK, Review, Prüfung der Sicherung. |

**Zusätzliche Prüfung nur, wenn** Spielwährung, Fortschritt oder Berechtigungen betroffen sind, ein Fehler zurückkommt, Tests die Änderung nicht abdecken oder Claude sich unsicher ist.

## 6. Wo am meisten gespart wird (Reihenfolge ist eine Schätzung, keine Prozentzahlen)

1. Kürzere Chats mit Übergabedatei (Claude)
2. Weniger und gebündelte Astra-Aufrufe, vor allem bei Bildern (Astra)
3. Reviews nur noch bei Risiko und nur mit dem Diff (Astra)
4. Unbenutzte Connectoren abschalten (Claude, wirkt bei jeder Antwort)
5. Stabiler Nachbau und weniger Screenshots (Claude)

## 7. Risiken

- Weniger Reviews heißt: Ein Fehler kann eher durchrutschen. Die Testversion fängt das ab, bevor etwas live geht.
- Neue Chats kennen Details nicht. Das geht nur gut, wenn STAND.md wirklich gepflegt wird.
- Das Pflegen der Dateien kostet selbst ein wenig.
- Günstigere Modelle können schlechter sein, deshalb erst nach einem Test.
- Mehrere Bilder in einem Aufruf können bei Fehlern mehr Nacharbeit bedeuten.

## 8. So messen wir den Erfolg

- **Claude:** Limit in Prozent vor und nach jeder Aufgabe notieren. Das ist nur eine Näherung, weil das 5-Stunden-Fenster mitläuft.
- **Astra:** Ein kleines Skript zählt die Tokens pro Tag aus Astras Protokollen, getrennt nach Cache und Nicht-Cache. Als Vergleich dienen die Werte vom 16. bis 18.12. oben.
- **Leerlauftest:** derselbe Mini-Auftrag an Astra, einmal normal und einmal mit schlankem Profil.
- **Qualität:** Wie viele Fehler fallen erst in der Testversion auf? Wie viele Korrekturrunden gibt es pro Aufgabe?
- Nach etwa zwei Wochen vergleichen wir ähnliche Aufgaben vorher und nachher.

## 9. Was noch fehlt

- **Nutzt du Astra oder Codex auch direkt**, also ohne Claude (z. B. in ChatGPT)? Das sehen wir nicht, und dann wären die Zahlen oben nicht vollständig.
- Wie viel deines ChatGPT-Kontingents Astras Tokens verbrauchen, können wir nicht auslesen.
- Warum Astra heute die Dateien nicht lesen konnte, ist noch ungeklärt.
- Deine Zustimmung, dass Claude Werkzeuge in einen festen Ordner verschiebt und CLAUDE.md, AGENTS.md und STAND.md anlegt.
- Wer Connectoren und Plugins in den Einstellungen abschaltet: Das machst du selbst, Claude zeigt dir welche.

## 10. Umgesetzt am 18.12.2026

- **Gemeinsame Dateien:** `docs/STAND.md` (eine Seite), `CLAUDE.md` (Regeln, Prüfstufen, Sparregeln), `AGENTS.md` (für Astra). Astra liest AGENTS.md von selbst, wenn sie im Projektordner startet.
- **Werkzeuge** liegen jetzt fest in `../endzeit-werkzeuge` (Anleitung dort in README.md), nicht mehr im Temp-Ordner.
- **Eigene Test-Datenbank** `endzeit_test`: Der Nachbau behält seine Daten nach Testläufen.
- **Reviews:** `astra_review.sh` baut den Auftrag selbst aus dem Diff, mit dem festen Satz und dem schlanken Profil. Claude muss den Code nicht mehr abschreiben.
- **Bilder:** `gen.sh` setzt den Stil-Brief automatisch davor und erlaubt Bündel (3–5 Bilder pro Aufruf). Bündel noch nicht mit echten Bildern getestet.
- **Schlankes Profil für Astra**, gemessen mit demselben Mini-Auftrag: normal 13,1 Tsd. Eingabe-Tokens, schlank 8,6 Tsd. (etwa ein Drittel weniger, bei jedem Review).
- **Messskript** `tools/astra_tokens.py`: Tokens pro Tag, getrennt nach Cache, dazu Astras Limit (5 Stunden und Woche). Das beantwortet auch einen Teil der Frage nach deinem ChatGPT-Kontingent.
- **Geklärt:** Astra konnte die Dateien nicht öffnen, weil sie unter Windows im Nur-Lesen-Modus keine Befehle starten darf und im Hintergrund niemand die Freigabe geben kann. Deshalb steht jetzt alles im Auftrag.
- **Geklärt:** Alle 84 Astra-Aufrufe auf diesem PC kamen von Claude. Ob du Astra zusätzlich in ChatGPT nutzt, sehen wir weiterhin nicht.
