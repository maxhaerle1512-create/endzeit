# Weiterentwicklung

## Grundregeln

1. **Neues immer zuerst auf `dev`.** Das landet auf der Testversion (`/test/`) mit eigener Datenbank.
2. **Live nur per Pull Request `dev → main`**, wenn die Testversion läuft. Vor jedem Live-Update wird die Datenbank gesichert (Actions → Artefakte, 90 Tage).
3. **Datenbank nur über neue Migrationen ändern.** Bestehende Migrationsdateien niemals bearbeiten.
4. **Nichts löschen, nur ergänzen.** Spalten und Tabellen werden hinzugefügt, nicht entfernt oder umbenannt. Damit funktioniert auch eine ältere Webseite noch mit der neueren Datenbank, und ein Revert der Webseite ist jederzeit gefahrlos.

## Eine neue Migration anlegen

Dateiname: `supabase/migrations/JJJJMMTTHHMMSS_kurzer_name.sql`, zum Beispiel `20270115120000_neues_gadget.sql`.

```sql
-- Beispiel: neues Gadget "Drohnenabwehr"
create or replace function public.g_gads() returns jsonb language sql immutable as $$ select '{ … alle Gadgets inkl. "drohne":{"pr":[3000,7000,14000],"use":4,"ty":["ki"]} … }'::jsonb $$;
-- Neue Spalte: immer mit Standardwert, damit alte Spielstände gültig bleiben
alter table public.players add column if not exists titel text not null default '';
-- Am Ende IMMER: Rechte wieder absichern
select public.admin_secure();
```

Lokal prüfen mit `npm run db:reset && npm run test:db`. Beim Push auf `dev` spielt GitHub die Migration in die Test-Datenbank ein, beim Merge in `main` in die Live-Datenbank.

## Was wohin gehört

| Ich will … | Datei |
|---|---|
| Regeln, Preise, Schaden, Belohnungen ändern | neue Migration (Server ist die Wahrheit). Die Anzeige in `web/app.js` (`ROOMS`, `GADS`, `SHOP`) anpassen, damit die Zahlen übereinstimmen |
| Neue Akte | `web/cards.js` (Text; das Bild kommt von der Kategorie: `web/img/k_<kategorie>.webp`) **und** neue Migration mit `insert into public.cards … on conflict do update` |
| Aussehen, Animation, Sound | `web/welt.js`, `web/werk.js`, `web/paint.js`, `web/img/`, `web/sound.js`, `web/index.html` (keine Migration nötig) |
| Neue Server-Aktion | neue `api_…`-Funktion in einer Migration, Aufruf im Browser mit `api('api_…', {...})` |

## Zurückrollen

- **Webseite:** Auf GitHub den Merge-Commit öffnen und **Revert** wählen. Es wird automatisch neu veröffentlicht.
- **Daten:** Die Sicherung aus dem passenden Actions-Lauf herunterladen und mit `pg_restore --clean --if-exists -d "<Connection string>" datei.dump` einspielen. Das ist nur im Notfall nötig, weil Migrationen nichts löschen.

## Mit Claude weiterarbeiten

Lade den Projektordner als Zip hoch oder gib Claude Zugriff auf das GitHub-Repository. Hilfreiche Einleitung für Claude:

> Das ist mein Projekt „Endzeit-Einschätzung Online“. Lies README.md und docs/. Spielregeln laufen als Postgres-Funktionen in supabase/migrations. Änderungen an der Datenbank bitte nur als neue Migration, die mit `select public.admin_secure();` endet. Teste mit tools/tests.

## Bekannte Grenzen dieser ersten Version

- Kostenlose Supabase-Projekte pausieren nach 7 Tagen ohne Aktivität. Der Sicherungs-Workflow (zweimal pro Woche) hält das Live-Projekt wach. Ein pausiertes Projekt lässt sich in Supabase mit einem Klick fortsetzen.
- Spielstände aus der alten Claude-Version werden nicht übernommen. Online startet jeder mit einem neuen Bunker.
- Das Übungsmatch gegen Bots gibt es online absichtlich nicht.
