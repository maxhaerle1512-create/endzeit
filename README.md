# Endzeit-Einschätzung – Online (Early Access)

Das Weltuntergangs-Spiel als eigenständige Web-App: mit Konten, dauerhaftem Spielstand und echtem Mehrspieler über einen zentralen Server. Das Projekt ist bewusst **nicht fertig**. Es ist eine Grundlage, auf der laufend weitergebaut wird, während Freunde schon spielen.

## Was drin ist

- **Konten:** Registrieren, Anmelden, Abmelden, Passwort zurücksetzen, eigener Spielername.
- **Dauerhafter Spielstand:** Bunker, Räume, Gadgets, HP, Vorräte, Shop-Käufe, Abzeichen und Historie liegen in der Datenbank. Es ist egal, welches Gerät man benutzt.
- **Einzelspieler:** 12 Akten pro Partie. Du schätzt jede Akte ein und bereitest den Bunker mit Energie vor (Normalbetrieb, Vorsorge, Vollalarm). Der Server mischt die Akten, wertet jede Antwort aus, berechnet Schaden und Energie und zahlt am Ende aus.
- **Mehrspieler (Basis gegen Basis):**
  - Ablauf: Raum mit 5-stelligem Code erstellen, Freunde treten per Code oder Link bei, der Spielleiter startet.
  - Nachtschicht: 12 Akten, je 25 Sekunden. Alle starten gleich (200 HP, 16 Energie) und wählen wie im Einzelspieler eine Reaktion. Niemand fliegt raus: Wer auf 0 fällt, spielt im Notfunk weiter und darf einmal eine Hilfslieferung schicken. Es gewinnt, wer die meisten Punkte hat (Überleben +200). Am Ende gibt es Auszeichnungen und Vorräte.
  - Der echte Bunker bleibt unberührt, außer der Raum wurde mit der Hardcore-Regel erstellt.
  - Läuft auch, wenn jemand die Seite schließt oder die Verbindung verliert.
  - Ist der Spielleiter länger als 45 Sekunden weg, dürfen die anderen weiterschalten.
- **Schutz vor Schummeln:** Der Browser darf nichts direkt in die Datenbank schreiben. Jede Aktion läuft über geprüfte Server-Funktionen, die gegen doppelte Klicks und gleichzeitige Zugriffe abgesichert sind.

## Aufbau

```
web/                    Spiel im Browser (HTML/JS, ohne Build-Schritt)
  net.js                Verbindung zum Server (Supabase oder lokaler Testserver)
  config.js             Platzhalter; wird beim Veröffentlichen automatisch gefüllt
supabase/migrations/    Datenbank: Tabellen, Zugriffsregeln, Spielregeln (nummeriert)
tools/                  Lokaler Testserver, Test-Datenbank, automatische Tests
.github/workflows/      Veröffentlichen (Test + Live), Sicherungen
docs/                   Architektur und Anleitung zur Weiterentwicklung
```

Mehr dazu steht in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) und [docs/WEITERENTWICKLUNG.md](docs/WEITERENTWICKLUNG.md).

---

## Einmalig einrichten (ca. 30–45 Minuten, alles kostenlos)

Du brauchst: ein **GitHub-Konto** und ein **Supabase-Konto** (Anmeldung bei Supabase geht direkt mit GitHub). Ein PC ist bequemer, am Handy geht es aber auch im Browser.

### 1. Zwei Supabase-Projekte anlegen (Live + Test)

1. Auf <https://supabase.com> anmelden und **New project** wählen.
2. Name `endzeit-live`, Region **Frankfurt (eu-central-1)**. Das Datenbank-Passwort sicher notieren.
3. Dasselbe nochmal mit dem Namen `endzeit-test`.
4. In **jedem** Projekt Folgendes notieren:
   - **Project Settings → API:** die **Project URL** und den **anon public key**. Dieser Schlüssel darf öffentlich sein, er ist durch die Zugriffsregeln geschützt.
   - **Connect** oben, dann **Session pooler:** die **Connection string** (URI). Darin `[YOUR-PASSWORD]` durch dein Datenbank-Passwort ersetzen. Das ist geheim.
5. In **jedem** Projekt unter **Authentication → Sign In / Providers → Email**:
   - **Confirm email** ausschalten. Der kostenlose E-Mail-Versand von Supabase schafft nur wenige Mails pro Stunde, und sonst bleiben Freunde bei der Registrierung hängen.
   - Wenn du Bestätigungsmails willst, kannst du später in den Einstellungen einen eigenen Mail-Dienst (SMTP) eintragen.
6. Unter **Authentication → URL Configuration** als **Site URL** die spätere Spieladresse eintragen: `https://DEIN-NAME.github.io/endzeit/`.

### 2. Code zu GitHub bringen

1. Auf GitHub ein neues Repository `endzeit` anlegen. **Privat** ist möglich, GitHub Pages braucht dafür aber ein Bezahlkonto; mit **Öffentlich** bleibt alles kostenlos.
2. Den Inhalt dieses Ordners hochladen, zum Beispiel mit **Add file → Upload files**, dann alle Dateien und Ordner hineinziehen. Achtung: Den Ordner `.github` muss man am PC per Drag & Drop mitnehmen, sonst fehlt die automatische Veröffentlichung.
3. Einen zweiten Branch `dev` anlegen (Branch-Menü oben links, `dev` eintippen, **Create branch**).

### 3. Zugangsdaten bei GitHub hinterlegen

Gehe im Repository auf **Settings → Secrets and variables → Actions**.

**Secrets** (geheim):

| Name | Wert |
|---|---|
| `SUPABASE_DB_URL_LIVE` | Connection string von `endzeit-live` |
| `SUPABASE_DB_URL_TEST` | Connection string von `endzeit-test` |

**Variables** (nicht geheim, optional – die publishable keys stehen bereits in `.github/workflows/deploy.yml`; Variables überschreiben sie):

| Name | Wert |
|---|---|
| `SUPABASE_URL_LIVE` | Project URL von `endzeit-live` |
| `SUPABASE_ANON_KEY_LIVE` | anon key von `endzeit-live` |
| `SUPABASE_URL_TEST` | Project URL von `endzeit-test` |
| `SUPABASE_ANON_KEY_TEST` | anon key von `endzeit-test` |

### 4. Seite einschalten

1. **Settings → Pages → Source:** **GitHub Actions** wählen.
2. **Actions → Veröffentlichen → Run workflow** starten, beim ersten Mal auf `main`.
3. Der Ablauf testet zuerst die Spielregeln, richtet dann die Datenbank ein und stellt am Ende die Seite online.

Danach ist das Spiel erreichbar unter:

- **Live:** `https://DEIN-NAME.github.io/endzeit/`. Diesen Link schickst du Freunden.
- **Test:** `https://DEIN-NAME.github.io/endzeit/test/`, mit eigener Datenbank. Dort kannst du Neues ausprobieren, ohne die echten Spielstände zu gefährden.

---

## Updates veröffentlichen

1. Änderung auf den Branch **`dev`** bringen. Sie landet automatisch auf `/test/` mit der Test-Datenbank.
2. Dort ausprobieren.
3. Passt alles, `dev` in `main` übernehmen (Pull Request **dev → main**, dann **Merge**). Vor jedem Live-Update wird die Datenbank automatisch gesichert.
4. **Fehler im Live-Spiel?** Den letzten Merge auf GitHub mit **Revert** rückgängig machen. Die vorherige Version ist nach 1–2 Minuten wieder online. Spielstände bleiben dabei erhalten, weil Datenbank-Änderungen nur hinzufügen und nie löschen (siehe docs/WEITERENTWICKLUNG.md).

## Lokal entwickeln (optional, PC)

Du brauchst Node.js 20+ und PostgreSQL 16.

```
npm install         # einmalig: Datenbank-Anschluss für den Server und das Test-Werkzeug
npm run db:reset    # lokale Datenbank mit allen Migrationen
npm run dev         # Spiel auf http://localhost:8787 (Login läuft lokal)
npm run test:db     # automatische Prüfungen der Spielregeln
npm run test:ui     # Klick-Tests: ein Programm spielt auf PC- und Handy-Größe (Playwright, Edge oder Chrome)
```

Die lokalen Skripte erwarten PostgreSQL auf Port 54329. Das lässt sich über `PGHOST`/`PGPORT` ändern.
