-- =====================================================================
-- Migration 5: Spielmodus „Spirituelles Erwachen“
-- Eigener Modus mit eigener Basis, eigener Währung (Licht) und eigenen Shops.
-- Teilt NICHTS mit Bunker, Vorräten oder dem Kosmetik-Shop.
-- =====================================================================

-- ---------- Spirituelle Basis (Fortschritt, Währung, Besitz) ----------
create table if not exists public.s_profile (
  user_id    uuid primary key references public.players(id) on delete cascade,
  licht      integer not null default 0 check (licht >= 0),   -- eigene Währung ✦
  lvl        jsonb   not null default '{}',                     -- Ausbau-Stufen: ring, insel, waechter, knoten, kugel
  own        jsonb   not null default '[]',                     -- gekaufte Musik und Effekte
  eq         jsonb   not null default '{"mus":"","fx":{}}',     -- aktive Musik und eingeschaltete Effekte
  games      integer not null default 0,
  wins       integer not null default 0,
  rounds_won integer not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------- Fragen ----------
create table if not exists public.s_questions (
  id     serial primary key,
  text   text not null unique,
  active boolean not null default true
);

-- ---------- Räume, Spieler, Antworten ----------
create table if not exists public.s_rooms (
  id           bigserial primary key,
  code         text not null unique,
  host         uuid not null references public.players(id) on delete cascade,
  status       text not null default 'lobby' check (status in ('lobby','playing','ended')),
  phase        text check (phase in ('write','judge','reveal')),
  round        integer not null default -1,
  rounds_total integer not null default 0,
  judges       uuid[] not null default '{}',   -- Beurteiler-Reihenfolge (eine Runde = ein Eintrag)
  qdeck        integer[] not null default '{}', -- Fragen in Spielreihenfolge
  deadline     timestamptz,                     -- Server-Zeitlimit der aktuellen Phase
  reveal       jsonb,
  final        jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  ended_at     timestamptz
);
create table if not exists public.s_players (
  room_id   bigint not null references public.s_rooms(id) on delete cascade,
  user_id   uuid not null references public.players(id) on delete cascade,
  name      text not null,
  score     integer not null default 0,
  licht     integer not null default 0,   -- in dieser Partie verdientes Licht
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);
-- Antworten sind für Spieler NIE direkt lesbar (keine Select-Policy). Nur über Server-Funktionen,
-- die bis zur Auflösung keine Namen herausgeben.
create table if not exists public.s_answers (
  id         bigserial primary key,
  room_id    bigint not null references public.s_rooms(id) on delete cascade,
  round      integer not null,
  user_id    uuid not null references public.players(id) on delete cascade,
  body       text not null check (char_length(body) between 2 and 280),
  tok        text not null,                 -- zufällige anonyme Kennung für die Auswahl
  sortkey    double precision not null,     -- zufällige Anzeige-Reihenfolge
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, round, user_id),
  unique (room_id, round, tok)
);
-- Jede abgeschlossene Runde genau einmal (Belohnungen werden hier festgeschrieben)
create table if not exists public.s_events (
  id         bigserial primary key,
  room_id    bigint not null references public.s_rooms(id) on delete cascade,
  round      integer not null,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, round)
);
create index if not exists s_players_user on public.s_players(user_id);
create index if not exists s_answers_room on public.s_answers(room_id, round);

create or replace function public.s_is_member(p_room bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from s_players where room_id = p_room and user_id = auth.uid()) $$;

alter table public.s_profile   enable row level security;
alter table public.s_questions enable row level security;
alter table public.s_rooms     enable row level security;
alter table public.s_players   enable row level security;
alter table public.s_answers   enable row level security;
alter table public.s_events    enable row level security;
drop policy if exists sp_own on public.s_profile;    create policy sp_own on public.s_profile for select to authenticated using (user_id = auth.uid());
drop policy if exists sr_mem on public.s_rooms;      create policy sr_mem on public.s_rooms   for select to authenticated using (public.s_is_member(id));
drop policy if exists spl_mem on public.s_players;   create policy spl_mem on public.s_players for select to authenticated using (public.s_is_member(room_id));
-- s_answers, s_events, s_questions: absichtlich keine Policy → nur über Server-Funktionen
grant select on public.s_profile, public.s_rooms, public.s_players to authenticated;
revoke insert, update, delete on public.s_profile, public.s_rooms, public.s_players, public.s_answers, public.s_events, public.s_questions from anon, authenticated;
do $$ begin
  alter publication supabase_realtime add table public.s_rooms, public.s_players;
exception when others then null; end $$;

-- ---------- Regeln an einer Stelle ----------
create or replace function public.g_sp() returns jsonb language sql immutable as $$ select '{
  "minPlayers": 3, "maxPlayers": 8, "passes": 2,
  "writeSec": 90, "judgeSec": 60, "revealSec": 14, "grace": 3,
  "lichtAnswer": 10, "lichtWin": 25, "lichtJudge": 5, "lichtMatch": 40, "lichtTie": 20
}'::jsonb $$;

-- Shop der spirituellen Basis: drei getrennte Bereiche. Preise steigen steil,
-- die ersten Käufe sind nach einer Partie erreichbar.
create or replace function public.g_sshop() returns jsonb language sql immutable as $$ select '{
 "gad": {
  "ring":     {"n":"Lichtring",            "p":[25,150,600,2000,6000]},
  "insel":    {"n":"Schwebende Insel",     "p":[40,400,2500]},
  "waechter": {"n":"Maschinenelfen-Wächter","p":[60,800,3000,9000]},
  "knoten":   {"n":"Glasfaser-Knoten",     "p":[100,700,4000]},
  "kugel":    {"n":"Erwachens-Kugel",      "p":[25000], "need":{"ring":5,"insel":3,"waechter":2}}
 },
 "mus": {
  "sp_medi":  {"n":"Meditations-Loop",  "p":30},
  "sp_drone": {"n":"Trippy-Drone",      "p":300},
  "sp_erw":   {"n":"Erwachens-Melodie", "p":1200},
  "sp_elfen": {"n":"Chor der Elfen",    "p":4000}
 },
 "fx": {
  "aura":    {"n":"Aura-Welle",          "p":50},
  "mandala": {"n":"Mandala-Regen",       "p":500},
  "sporen":  {"n":"Lichtsporen",         "p":1500},
  "puls":    {"n":"Farb-Puls",           "p":3000},
  "herz":    {"n":"Herzschlag des Kerns","p":8000}
 }
}'::jsonb $$;

-- ---------- Profil ----------
create or replace function public.s_me() returns public.s_profile language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); s s_profile;
begin
  select * into s from s_profile where user_id = p.id for no key update;
  if not found then insert into s_profile (user_id) values (p.id) returning * into s; end if;
  return s;
end $$;
create or replace function public.s_view(s public.s_profile) returns jsonb language sql stable as $$
  select jsonb_build_object('licht', s.licht, 'lvl', s.lvl, 'own', s.own, 'eq', s.eq, 'games', s.games, 'wins', s.wins, 'roundsWon', s.rounds_won,
    'shop', public.g_sshop(), 'rules', public.g_sp()) $$;
create or replace function public.api_sp_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s s_profile := s_me();
begin
  -- laufende Partie anbieten (Rückkehr nach Neuladen)
  return s_view(s) || jsonb_build_object('active', (select r.code from s_rooms r join s_players sp on sp.room_id = r.id
    where sp.user_id = s.user_id and r.status in ('lobby','playing') and r.updated_at > now() - interval '2 hours' order by r.updated_at desc limit 1));
end $$;

-- Kaufen, Musik wählen, Effekte schalten
create or replace function public.api_sp_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s s_profile := s_me(); sh jsonb := g_sshop(); id text := a->>'id'; act text := a->>'act'; cur int; price int; nd record;
begin
  if act = 'buy' then
    if sh->'gad' ? id then
      cur := coalesce((s.lvl->>id)::int, 0);
      if a ? 'expect' and (a->>'expect')::int <> cur then return s_view(s) || '{"dup":true}'; end if;
      if cur >= jsonb_array_length(sh->'gad'->id->'p') then raise exception 'Höchste Stufe erreicht'; end if;
      for nd in select key, value::int v from jsonb_each_text(coalesce(sh->'gad'->id->'need', '{}')) loop
        if coalesce((s.lvl->>nd.key)::int, 0) < nd.v then raise exception 'Voraussetzung fehlt: % Stufe %', sh->'gad'->nd.key->>'n', nd.v; end if;
      end loop;
      price := (sh->'gad'->id->'p'->>cur)::int;
      if s.licht < price then raise exception 'Nicht genug Licht'; end if;
      s.licht := s.licht - price; s.lvl := jsonb_set(s.lvl, array[id], to_jsonb(cur + 1));
    elsif sh->'mus' ? id or sh->'fx' ? id then
      if s.own ? id then return s_view(s) || '{"dup":true}'; end if;
      price := coalesce((sh->'mus'->id->>'p')::int, (sh->'fx'->id->>'p')::int);
      if s.licht < price then raise exception 'Nicht genug Licht'; end if;
      s.licht := s.licht - price; s.own := s.own || to_jsonb(id);
      if sh->'mus' ? id then s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(id)); else s.eq := jsonb_set(s.eq, array['fx', id], 'true'); end if;
    else raise exception 'Unbekannter Gegenstand'; end if;
    insert into history (user_id, kind, data) values (s.user_id, 'erwachen_kauf', jsonb_build_object('id', id, 'licht', price));
  elsif act = 'music' then
    if id <> '' and not s.own ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(coalesce(id, '')));
  elsif act = 'fx' then
    if not s.own ? id or not sh->'fx' ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, array['fx', id], to_jsonb(not coalesce((s.eq->'fx'->>id)::boolean, false)));
  else raise exception 'Unbekannte Aktion'; end if;
  update s_profile set licht = s.licht, lvl = s.lvl, own = s.own, eq = s.eq, updated_at = now() where user_id = s.user_id;
  return s_view(s);
end $$;

-- ---------- Raum ----------
create or replace function public.s_lock(c text) returns public.s_rooms language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms;
begin
  select * into r from s_rooms where code = upper(trim(c)) for update;
  if not found then raise exception 'Raum nicht gefunden'; end if;
  return r;
end $$;
create or replace function public.s_online(ts timestamptz) returns boolean language sql stable as $$ select ts > now() - interval '40 seconds' $$;

-- Wer muss in dieser Runde schreiben? Alle Spieler außer dem Beurteiler, die online sind.
create or replace function public.s_writers(r public.s_rooms) returns setof uuid language sql stable security definer set search_path = public as $$
  select user_id from s_players where room_id = r.id and user_id <> coalesce(r.judges[r.round + 1], '00000000-0000-0000-0000-000000000000') and s_online(last_seen) $$;

-- Zustand für einen Spieler. Antworten erst ab der Beurteilung sichtbar, Namen erst bei der Auflösung.
create or replace function public.s_state(r public.s_rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'round', r.round, 'rounds', r.rounds_total,
    'host', r.host = uid, 'me', uid, 'now', now_ms(), 'judge', r.judges[r.round + 1], 'isJudge', r.judges[r.round + 1] = uid,
    'deadline', case when r.deadline is null then null else (extract(epoch from r.deadline) * 1000)::bigint end,
    'q', (select text from s_questions where id = r.qdeck[r.round + 1]),
    'nextJudge', r.judges[r.round + 2],
    'written', (select count(*) from s_answers a where a.room_id = r.id and a.round = r.round),
    'need', (select count(*) from s_writers(r)),
    'mine', (select body from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = uid),
    'answers', case when r.phase = 'judge' then (select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'mine', a.user_id = uid) order by a.sortkey), '[]')
                    from s_answers a where a.room_id = r.id and a.round = r.round) end,
    'reveal', r.reveal, 'final', r.final,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'score', p.score, 'licht', p.licht, 'online', s_online(p.last_seen),
        'host', p.user_id = r.host, 'me', p.user_id = uid, 'judge', p.user_id = r.judges[r.round + 1],
        'done', exists (select 1 from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = p.user_id)) order by p.joined_at), '[]')
      from s_players p where p.room_id = r.id)) $$;

create or replace function public.api_sp_create(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); c text; r s_rooms; tries int := 0;
begin
  perform s_me();
  if (select count(*) from s_rooms where host = p.id and created_at > now() - interval '1 minute') >= 3 then raise exception 'Bitte kurz warten'; end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    exit when not exists (select 1 from s_rooms where code = c) and not exists (select 1 from rooms where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'Kein freier Code'; end if;
  end loop;
  insert into s_rooms (code, host) values (c, p.id) returning * into r;
  insert into s_players (room_id, user_id, name) values (r.id, p.id, p.name);
  return s_state(r, p.id);
end $$;

create or replace function public.api_sp_join(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  perform s_me();
  if exists (select 1 from s_players where room_id = r.id and user_id = p.id) then
    update s_players set last_seen = now(), name = p.name where room_id = r.id and user_id = p.id;
  else
    if r.status <> 'lobby' then raise exception 'Die Runde läuft schon. Nur Mitspieler können zurück.'; end if;
    if (select count(*) from s_players where room_id = r.id) >= (g_sp()->>'maxPlayers')::int then raise exception 'Raum ist voll'; end if;
    insert into s_players (room_id, user_id, name) values (r.id, p.id, p.name);
  end if;
  update s_rooms set updated_at = now() where id = r.id;
  perform s_tick(r.id);
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

create or replace function public.api_sp_leave(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); nh uuid;
begin
  if r.status = 'lobby' then
    delete from s_players where room_id = r.id and user_id = p.id;
    if r.host = p.id then
      select user_id into nh from s_players where room_id = r.id order by joined_at limit 1;
      if nh is null then delete from s_rooms where id = r.id; else update s_rooms set host = nh, updated_at = now() where id = r.id; end if;
    end if;
  else
    update s_players set last_seen = now() - interval '1 hour' where room_id = r.id and user_id = p.id;
    perform s_tick(r.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Start: Beurteiler-Reihenfolge = jeder Spieler „passes“-mal, reihum in zufälliger Sitzordnung
create or replace function public.api_sp_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); seat uuid[]; n int; j uuid[] := '{}'; k int; cfg jsonb := g_sp(); q int[];
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return s_state(r, p.id) || '{"dup":true}'; end if;
  select array_agg(user_id order by random()), count(*) into seat, n from s_players where room_id = r.id and s_online(last_seen);
  if n < (cfg->>'minPlayers')::int then raise exception 'Mindestens % Spieler nötig (gerade online: %)', cfg->>'minPlayers', n; end if;
  delete from s_players where room_id = r.id and not (user_id = any(seat));
  for k in 1..(cfg->>'passes')::int loop j := j || seat; end loop;
  select array_agg(id order by random()) into q from (select id from s_questions where active order by random() limit array_length(j, 1)) x;
  if coalesce(array_length(q, 1), 0) < array_length(j, 1) then raise exception 'Zu wenige Fragen in der Datenbank'; end if;
  update s_players set score = 0, licht = 0 where room_id = r.id;
  update s_rooms set status = 'playing', phase = 'write', round = 0, rounds_total = array_length(j, 1), judges = j, qdeck = q,
    deadline = now() + make_interval(secs => (cfg->>'writeSec')::int), reveal = null, final = null, updated_at = now() where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'erwachen_start', jsonb_build_object('code', r.code) from s_players where room_id = r.id;
  return s_state(r, p.id);
end $$;

-- Antwort abgeben oder bis zum Zeitende ändern. Nur Schreiber, nur in der Schreibphase, Zeit wird auf dem Server geprüft.
create or replace function public.api_sp_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); t text; cfg jsonb := g_sp();
begin
  if not exists (select 1 from s_players where room_id = r.id and user_id = p.id) then raise exception 'Du bist nicht in diesem Raum'; end if;
  update s_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'write' or (a->>'round')::int <> r.round then return s_state(r, p.id) || '{"dup":true}'; end if;
  if r.judges[r.round + 1] = p.id then raise exception 'Du bist in dieser Runde Beurteiler'; end if;
  if now() > r.deadline + make_interval(secs => (cfg->>'grace')::int) then raise exception 'Die Zeit ist abgelaufen'; end if;
  t := regexp_replace(trim(coalesce(a->>'text', '')), '\s+', ' ', 'g');
  if char_length(t) < 2 then raise exception 'Bitte schreib eine Antwort'; end if;
  if char_length(t) > 280 then raise exception 'Höchstens 280 Zeichen'; end if;
  if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links'; end if;
  insert into s_answers (room_id, round, user_id, body, tok, sortkey) values (r.id, r.round, p.id, t, substr(md5(random()::text || clock_timestamp()::text), 1, 10), random())
    on conflict (room_id, round, user_id) do update set body = excluded.body, updated_at = now();
  perform s_tick(r.id);
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

-- Runde abschließen: Gewinner (oder keiner), Belohnungen genau einmal, Namen werden aufgedeckt
create or replace function public.s_finish_round(p_room bigint, win_tok text, why text) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb := g_sp(); w uuid; judge uuid; ans jsonb;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase = 'reveal' then return; end if;
  judge := r.judges[r.round + 1];
  if win_tok is not null then select user_id into w from s_answers where room_id = r.id and round = r.round and tok = win_tok; end if;
  select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'id', a.user_id, 'name', sp.name, 'win', a.user_id = w) order by a.sortkey), '[]') into ans
    from s_answers a join s_players sp on sp.room_id = a.room_id and sp.user_id = a.user_id where a.room_id = r.id and a.round = r.round;
  -- Einmaligkeit: zweiter Abschluss derselben Runde scheitert am Unique-Schlüssel
  insert into s_events (room_id, round, data) values (r.id, r.round, jsonb_build_object('winner', w, 'why', why, 'answers', ans));
  -- Teilnahme: jede abgegebene Antwort, Beurteiler-Dienst (nur wenn er gewählt hat), Rundensieg
  update s_players sp set licht = licht + (cfg->>'lichtAnswer')::int from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = sp.user_id and sp.room_id = r.id;
  if w is not null then
    update s_players set score = score + 1, licht = licht + (cfg->>'lichtWin')::int where room_id = r.id and user_id = w;
    update s_players set licht = licht + (cfg->>'lichtJudge')::int where room_id = r.id and user_id = judge;
  end if;
  update s_rooms set phase = 'reveal', deadline = now() + make_interval(secs => (cfg->>'revealSec')::int), updated_at = now(),
    reveal = jsonb_build_object('round', r.round, 'winner', w, 'winName', (select name from s_players where room_id = r.id and user_id = w), 'why', why,
      'judge', judge, 'judgeName', (select name from s_players where room_id = r.id and user_id = judge), 'q', (select text from s_questions where id = r.qdeck[r.round + 1]), 'answers', ans)
  where id = r.id;
end $$;

-- Beurteiler wählt eine Antwort (nur per anonymer Kennung)
create or replace function public.api_sp_pick(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  update s_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'judge' or (a->>'round')::int <> r.round then return s_state(r, p.id) || '{"dup":true}'; end if;
  if r.judges[r.round + 1] <> p.id then raise exception 'Nur der Beurteiler wählt'; end if;
  if not exists (select 1 from s_answers where room_id = r.id and round = r.round and tok = a->>'tok') then raise exception 'Antwort nicht gefunden'; end if;
  perform s_finish_round(r.id, a->>'tok', 'gewaehlt');
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

-- Nächste Runde oder Ende. Fällt der nächste Beurteiler aus (offline), übernimmt der nächste in der Reihe.
create or replace function public.s_advance(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb := g_sp(); nxt int; on_ int;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'reveal' then return; end if;
  select count(*) into on_ from s_players where room_id = r.id and s_online(last_seen);
  nxt := r.round + 1;
  if nxt >= r.rounds_total or on_ < 2 then perform s_end(r.id); return; end if;
  -- Beurteiler offline? Platz mit dem nächsten Online-Spieler in der Reihe tauschen
  if not exists (select 1 from s_players where room_id = r.id and user_id = r.judges[nxt + 1] and s_online(last_seen)) then
    for k in nxt + 1 .. r.rounds_total - 1 loop
      if exists (select 1 from s_players where room_id = r.id and user_id = r.judges[k + 1] and s_online(last_seen)) then
        r.judges := r.judges[1:nxt] || r.judges[k + 1] || r.judges[nxt + 2:k] || r.judges[nxt + 1] || r.judges[k + 2:]; exit;
      end if;
    end loop;
  end if;
  update s_rooms set round = nxt, phase = 'write', judges = r.judges, reveal = null, deadline = now() + make_interval(secs => (cfg->>'writeSec')::int), updated_at = now() where id = r.id;
end $$;

-- Ende: meiste Punkte gewinnt (Gleichstand = geteilter Sieg). Licht geht ins eigene Profil, nie in den Bunker.
create or replace function public.s_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb := g_sp(); mx int; nw int; sp record; st jsonb := '[]'; rk int := 0; bonus int; win boolean;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  select max(score) into mx from s_players where room_id = r.id;
  select count(*) into nw from s_players where room_id = r.id and score = mx and mx > 0;
  for sp in select * from s_players where room_id = r.id order by score desc, licht desc, joined_at loop
    rk := rk + 1; win := mx > 0 and sp.score = mx;
    bonus := case when not win then 0 when nw = 1 then (cfg->>'lichtMatch')::int else (cfg->>'lichtTie')::int end;
    insert into s_profile (user_id) values (sp.user_id) on conflict do nothing;
    update s_profile set licht = licht + sp.licht + bonus, games = games + 1, wins = wins + (case when win then 1 else 0 end),
      rounds_won = rounds_won + sp.score, updated_at = now() where user_id = sp.user_id;
    st := st || jsonb_build_object('id', sp.user_id, 'name', sp.name, 'rank', rk, 'score', sp.score, 'win', win, 'licht', sp.licht + bonus);
    insert into history (user_id, kind, data) values (sp.user_id, 'erwachen_ende', jsonb_build_object('code', r.code, 'punkte', sp.score, 'sieg', win, 'licht', sp.licht + bonus));
  end loop;
  update s_rooms set status = 'ended', phase = null, deadline = null, ended_at = now(), updated_at = now(),
    final = jsonb_build_object('standings', st, 'rounds', r.round + 1, 'tie', nw > 1) where id = r.id;
end $$;

-- Zeitsteuerung auf dem Server: wird bei jeder Anfrage eines Spielers aufgerufen.
create or replace function public.s_tick(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb := g_sp(); need int; done int;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  if r.phase = 'write' then
    select count(*) into need from s_writers(r);
    select count(*) into done from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id in (select s_writers(r));
    if now() > r.deadline + make_interval(secs => (cfg->>'grace')::int) or (need > 0 and done >= need) then
      if not exists (select 1 from s_answers where room_id = r.id and round = r.round) then perform s_finish_round(r.id, null, 'keine_antworten');
      elsif not exists (select 1 from s_players where room_id = r.id and user_id = r.judges[r.round + 1] and s_online(last_seen)) then perform s_finish_round(r.id, null, 'beurteiler_weg');
      else update s_rooms set phase = 'judge', deadline = now() + make_interval(secs => (cfg->>'judgeSec')::int), updated_at = now() where id = r.id; end if;
    end if;
  elsif r.phase = 'judge' and now() > r.deadline + make_interval(secs => (cfg->>'grace')::int) then
    perform s_finish_round(r.id, null, 'zeit_beurteiler');
  elsif r.phase = 'reveal' and now() > r.deadline then
    perform s_advance(r.id);
  end if;
end $$;

create or replace function public.api_sp_state(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Nicht angemeldet'; end if;
  if not exists (select 1 from s_players where room_id = r.id and user_id = uid) then raise exception 'Du bist nicht in diesem Raum'; end if;
  update s_players set last_seen = now() where room_id = r.id and user_id = uid;
  perform s_tick(r.id);
  select * into r from s_rooms where id = r.id;
  return s_state(r, uid);
end $$;

-- Weiter nach der Auflösung (Spielleiter oder Beurteiler; sonst automatisch nach Ablauf)
create or replace function public.api_sp_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  if r.status = 'playing' and r.phase = 'reveal' and (a->>'round')::int = r.round and (r.host = p.id or r.judges[r.round + 1] = p.id) then perform s_advance(r.id); end if;
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

-- RLS-Hilfsfunktion freigeben (admin_secure gibt sonst nur api_* frei)
create or replace function public.admin_secure() returns void language plpgsql as $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname like 'api\_%' or f.proname in ('is_room_member', 's_is_member') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

-- ---------- Fragen (offen, nicht wertend, keine Religion bevorzugt) ----------
insert into public.s_questions (text) values
 ('Was ist für dich Bewusstsein?'),
 ('Woran merkst du, dass du wirklich wach bist – nicht nur nicht schlafend?'),
 ('Was bleibt von dir, wenn du alle Rollen ablegst?'),
 ('Was hat dich zuletzt still werden lassen?'),
 ('Gibt es einen Unterschied zwischen dir und deinen Gedanken?'),
 ('Was würdest du deinem jüngeren Ich über Angst sagen?'),
 ('Was ist für dich ein heiliger Ort – und warum?'),
 ('Wann hast du dich zuletzt mit allem verbunden gefühlt?'),
 ('Was ist Zeit, wenn niemand auf die Uhr schaut?'),
 ('Woran erkennst du Weisheit bei einem Menschen?'),
 ('Was bedeutet loslassen für dich ganz konkret?'),
 ('Was ist die wichtigste Frage, die du dir nie laut stellst?'),
 ('Was passiert deiner Meinung nach mit uns nach dem Tod?'),
 ('Wenn das Universum dir eine Nachricht schicken könnte: Was stünde drin?'),
 ('Was ist der Unterschied zwischen Glück und Frieden?'),
 ('Was hat Stille dir schon einmal beigebracht?'),
 ('Welche Gewohnheit bringt dich näher zu dir selbst?'),
 ('Was ist Liebe, wenn man alle Romantik weglässt?'),
 ('Was würde sich ändern, wenn alle Menschen gleichzeitig erwachen?'),
 ('Ist das Ich eine Erfindung? Begründe in einem Satz.'),
 ('Was ist für dich ein Zeichen – und glaubst du an Zeichen?'),
 ('Was nimmst du aus einem schweren Moment mit, den du überstanden hast?'),
 ('Was ist echte Freiheit?'),
 ('Wenn du nur noch ein Gefühl behalten dürftest: welches?'),
 ('Was ist der Sinn von Leid – oder gibt es keinen?'),
 ('Wie würdest du Erleuchtung einem Kind erklären?'),
 ('Was ist dein persönliches Ritual für einen Neuanfang?'),
 ('Was verbindet dich mit der Natur?'),
 ('Was weißt du, ohne es beweisen zu können?'),
 ('Welche Frage würdest du einem weisen Wesen stellen?'),
 ('Was ist das Gegenteil von Angst?'),
 ('Was macht einen Moment unvergesslich?'),
 ('Wohin gehen Gedanken, wenn wir sie loslassen?'),
 ('Was hat dich verändert, ohne dass du es geplant hast?'),
 ('Wie fühlt sich Dankbarkeit in deinem Körper an?'),
 ('Was ist dein innerer Kompass – und wann hast du ihn ignoriert?'),
 ('Was würdest du tun, wenn du wüsstest, dass alles miteinander verbunden ist?'),
 ('Gibt es Zufälle? Antworte mit einem Beispiel.'),
 ('Was ist Mitgefühl, wenn niemand zuschaut?'),
 ('Was ist das Wertvollste, das man nicht kaufen kann?'),
 ('Welcher Traum hat dir etwas über dich verraten?'),
 ('Was heißt es für dich, ganz im Jetzt zu sein?'),
 ('Was würde eine Maschinenelfe über die Menschheit sagen?'),
 ('Was ist dein Licht – und wem zeigst du es?'),
 ('Was ist Wahrheit, wenn jeder seine eigene hat?'),
 ('Welches Wort beschreibt deine Seele heute?'),
 ('Was hast du verziehen – und was hat es mit dir gemacht?'),
 ('Was ist ein gutes Leben in einem einzigen Satz?')
on conflict (text) do nothing;

select public.admin_secure();
