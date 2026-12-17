-- 1.1 „Krisenjahr“ (Teil 3): Krise der Woche
--  * Jede Woche (Montag bis Sonntag, deutsche Zeit) gibt es einen festen Krisenverlauf mit festen Akten, für alle gleich.
--  * Gespielt wird allein, wann man will. Für die Wochenliste zählt nur der erste Versuch; weitere Versuche sind Übung.
--  * Die Wochenliste zeigt dich und deine Mitspieler aus dem Mehrspieler (ohne Mitspieler: die besten 10).
--  * Der Wochensieger (höchste Punktzahl aller ersten Versuche) bekommt nach Ende der Woche ein Erinnerungsstück.
--  * Wer eine Woche verpasst, verliert nichts.

alter table public.solo_runs add column if not exists week text;            -- z. B. '2026-W51'
alter table public.solo_runs add column if not exists counts boolean not null default false;

create table if not exists public.week_results (
  week       text not null,
  user_id    uuid not null references public.players(id) on delete cascade,
  run_id     bigint not null,
  score      int not null default 0,
  surv       boolean,
  done       boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (week, user_id)
);
create table if not exists public.weeks (week text primary key, path_id text not null, deck text[] not null, created_at timestamptz not null default now());
alter table public.weeks enable row level security;
revoke all on public.weeks from anon, authenticated;
create table if not exists public.week_awarded (week text primary key, user_id uuid, created_at timestamptz not null default now());
alter table public.week_results enable row level security;
alter table public.week_awarded enable row level security;
revoke all on public.week_results, public.week_awarded from anon, authenticated;

create or replace function public.week_id(t timestamptz default now()) returns text language sql stable as $$
  select to_char(t at time zone 'Europe/Berlin', 'IYYY-"W"IW') $$;
-- Vorwoche nach Berliner Kalender (auch bei Zeitumstellung richtig)
create or replace function public.week_prev() returns text language sql stable as $$
  select to_char((now() at time zone 'Europe/Berlin') - interval '7 days', 'IYYY-"W"IW') $$;
-- Wertungsschluss: eine Woche wird erst einen Tag nach ihrem Ende ausgezeichnet (am Sonntag begonnene Runden zählen noch)
create or replace function public.week_closed(w text) returns boolean language sql stable as $$
  select w < to_char((now() at time zone 'Europe/Berlin') - interval '1 day', 'IYYY-"W"IW') $$;
create or replace function public.week_num(w text) returns int language sql immutable as $$
  select (split_part(w, '-W', 1))::int * 100 + (split_part(w, '-W', 2))::int $$;

-- fester Verlauf der Woche
create or replace function public.week_path(w text) returns text language sql stable as $$
  select id from public.crisis_paths order by id offset (public.week_num(w) % (select count(*) from public.crisis_paths)) limit 1 $$;
-- feste Akten der Woche: je Platz eine, ausgewählt über einen Hash aus Woche, Platz und Akte
create or replace function public.week_deck_calc(w text) returns text[] language sql stable as $$
  select array_agg(c order by pos) from (
    select distinct on (pos) pos, card_id c from public.crisis_slots where path_id = public.week_path(w)
    order by pos, md5(w || ':' || pos || ':' || card_id)) x $$;
-- beim ersten Gebrauch gespeichert, damit sich die Woche nicht mehr ändert, auch wenn Inhalte nachgepflegt werden
create or replace function public.week_get(w text) returns public.weeks language plpgsql volatile security definer set search_path = public as $$
declare r weeks;
begin
  select * into r from weeks where week = w;
  if not found then
    insert into weeks (week, path_id, deck) values (w, week_path(w), week_deck_calc(w)) on conflict do nothing;
    select * into r from weeks where week = w;
  end if;
  return r;
end $$;
create or replace function public.week_deck(w text) returns text[] language sql volatile as $$ select (public.week_get(w)).deck $$;

-- Ergebnis eintragen, sobald die gezählte Runde abgerechnet ist
create or replace function public.week_on_done() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.week is not null and new.counts and new.status = 'done' and old.status is distinct from 'done' then
    update week_results set score = coalesce((new.summary->>'tot')::int, 0), surv = coalesce((new.summary->>'surv')::boolean, false), done = true
    where week = new.week and user_id = new.user_id and run_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists solo_runs_week on public.solo_runs;
create trigger solo_runs_week after update on public.solo_runs for each row execute function public.week_on_done();

-- Wochensieger auszeichnen (nur für abgelaufene Wochen, je Woche einmal)
create or replace function public.week_award(w text) returns void language plpgsql volatile security definer set search_path = public as $$
declare win record; mates text[];
begin
  if not week_closed(w) then return; end if;
  if exists (select 1 from week_awarded where week = w) then return; end if;
  -- gleiche Reihenfolge wie in der Wochenliste
  select r.user_id, r.score, p.name into win from week_results r join players p on p.id = r.user_id
    where r.week = w and r.done order by r.score desc, r.surv desc nulls last, r.created_at, r.run_id limit 1;
  if win.user_id is null then return; end if;
  insert into week_awarded (week, user_id) values (w, win.user_id) on conflict do nothing;
  if not found then return; end if;
  select coalesce(array_agg(p.name order by r.score desc), '{}') into mates from week_results r join players p on p.id = r.user_id
    where r.week = w and r.done and r.user_id <> win.user_id;
  insert into keepsakes (user_id, kind, room_id, title, line, mates, ev)
  values (win.user_id, 'woche', null, 'Krise der Woche ' || replace(w, '-W', ' · Woche '),
    'Wochensieger mit ' || win.score || ' Punkten. ' || coalesce((select name from crisis_paths where id = coalesce((select path_id from weeks where week = w), week_path(w))), 'Die Krise') || ' überstanden, besser als alle anderen.',
    mates, week_num(w))
  on conflict do nothing;
exception when others then raise warning 'week_award: %', sqlerrm;
end $$;
-- alle abgelaufenen, noch nicht ausgezeichneten Wochen nachholen
create or replace function public.week_award_all() returns void language plpgsql volatile security definer set search_path = public as $$
declare w text;
begin
  for w in select distinct r.week from week_results r where r.done and not exists (select 1 from week_awarded a where a.week = r.week) order by 1 loop
    perform week_award(w);
  end loop;
end $$;

-- Wochenliste und Stand
create or replace function public.api_week(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); w text := week_id(); prev text := week_prev(); mine week_results; board jsonb; mates uuid[]; lw jsonb; wk weeks := week_get(week_id());
begin
  perform week_award_all();
  select * into mine from week_results where week = w and user_id = p.id;
  select coalesce(array_agg(distinct o.user_id), '{}') into mates from room_players m join room_players o on o.room_id = m.room_id and o.user_id <> m.user_id where m.user_id = p.id;
  if cardinality(mates) > 0 then
    select coalesce(jsonb_agg(jsonb_build_object('name', pl.name, 'score', r.score, 'surv', r.surv, 'done', r.done, 'me', r.user_id = p.id)
      order by r.done desc, r.score desc, r.surv desc nulls last, r.created_at, r.run_id), '[]') into board
    from week_results r join players pl on pl.id = r.user_id where r.week = w and (r.user_id = p.id or r.user_id = any(mates));
  else
    -- die besten 10 fertigen ersten Versuche (dein eigener Stand steht in „mine“)
    select coalesce(jsonb_agg(x order by k), '[]') into board from (
      select jsonb_build_object('name', pl.name, 'score', r.score, 'surv', r.surv, 'done', r.done, 'me', r.user_id = p.id) x,
        row_number() over (order by r.score desc, r.surv desc nulls last, r.created_at, r.run_id) k
      from week_results r join players pl on pl.id = r.user_id where r.week = w and r.done
      order by r.score desc, r.surv desc nulls last, r.created_at, r.run_id limit 10) z;
  end if;
  select jsonb_build_object('week', a2.week, 'name', pl.name, 'me', a2.user_id = p.id) into lw from week_awarded a2 join players pl on pl.id = a2.user_id where a2.week = prev;
  return jsonb_build_object('week', w, 'label', replace(w, '-W', ' · Woche '),
    'path', (select jsonb_build_object('id', id, 'name', name, 'intro', intro) from crisis_paths where id = wk.path_id),
    'played', mine.user_id is not null, 'mine', case when mine.user_id is null then null else jsonb_build_object('score', mine.score, 'surv', mine.surv, 'done', mine.done) end,
    'board', board, 'mates', cardinality(mates) > 0, 'lastWinner', lw);
end $$;

-- Start: wie api_solo_start, mit {"mode": "woche"} der feste Verlauf der Woche
alter function public.api_solo_start(jsonb) rename to solo_start_base;
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); w text := week_id(); res jsonb; first boolean; wk weeks;
begin
  if coalesce(a->>'mode', '') <> 'woche' then return solo_start_base(a - 'mode' - 'week'); end if;
  -- Seite zeigt noch die alte Woche: nicht still einen Versuch der neuen Woche verbrauchen
  if a ? 'week' and a->>'week' is distinct from w then raise exception 'Eine neue Woche hat begonnen. Bitte die Seite neu laden.'; end if;
  wk := week_get(w);
  res := solo_start_base((a - 'mode' - 'week') || jsonb_build_object('path', wk.path_id));
  -- erster Versuch: wer den Eintrag anlegt, dessen Runde zählt (auch bei gleichzeitigen Starts nur eine)
  insert into week_results (week, user_id, run_id) values (w, p.id, (res->>'run')::bigint) on conflict (week, user_id) do nothing;
  first := found;
  update solo_runs set deck = wk.deck, week = w, counts = first where id = (res->>'run')::bigint;
  return res || jsonb_build_object('deck', to_jsonb(wk.deck), 'week', jsonb_build_object('id', w, 'counts', first));
end $$;
revoke all on function public.solo_start_base(jsonb) from public, anon, authenticated;

select public.admin_secure();
