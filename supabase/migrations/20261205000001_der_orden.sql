-- =====================================================================
-- Migration 9: Modus „Der Orden“ mit drei Spielen
--   · Der Riss        (Mehrspieler, Mandela-Effekt: wer lebt in einer anderen Zeitlinie?)
--   · Der Kaninchenbau (Mehrspieler, Anomalie untersuchen, ein Schläfer führt in die Irre)
--   · Echos           (allein, jederzeit: Botschaften anderer Suchender – Licht oder Schatten?)
-- Eigene Währung „Bewusstsein“, eigene Ränge, Initiationsrätsel, Saison-Fragmente.
-- Teilt NICHTS mit Bunker, Licht (Erwachen) oder Indizien (Auge).
-- =====================================================================

-- ---------- Profil im Orden ----------
create table if not exists public.o_profile (
  user_id    uuid primary key references public.players(id) on delete cascade,
  bw         integer not null default 0 check (bw >= 0),   -- Bewusstsein ◬
  rang       integer not null default 0,
  init       integer[] not null default '{}',              -- gelöste Initiationsrätsel
  frag       integer[] not null default '{}',              -- gesammelte Fragmente der Saison
  games      integer not null default 0,
  wins       integer not null default 0,
  updated_at timestamptz not null default now()
);
-- Lösungen der Rätsel (nur als Hash, keine Lese-Regel → nur der Server vergleicht)
create table if not exists public.o_riddles (nr integer primary key, hash text not null);

-- ---------- Räume (Riss + Kaninchenbau) ----------
create table if not exists public.o_rooms (
  id           bigserial primary key,
  code         text not null unique,
  mode         text not null check (mode in ('riss','kb')),
  host         uuid not null references public.players(id) on delete cascade,
  status       text not null default 'lobby' check (status in ('lobby','playing','ended')),
  phase        text,
  round        integer not null default -1,
  rounds_total integer not null default 0,
  deadline     timestamptz,
  pub          jsonb not null default '{}',   -- öffentliche Infos der Runde (Titel, Fall, Theorien)
  reveal       jsonb,
  final        jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  ended_at     timestamptz
);
create table if not exists public.o_players (
  room_id   bigint not null references public.o_rooms(id) on delete cascade,
  user_id   uuid not null references public.players(id) on delete cascade,
  name      text not null,
  score     integer not null default 0,
  bw        integer not null default 0,     -- in dieser Partie verdientes Bewusstsein
  extra     jsonb not null default '{}',    -- z. B. verbrauchte Klarheit
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);
-- Geheimnisse, Hände, Beiträge, Stimmen: KEINE Lese-Regel → nur über Server-Funktionen
create table if not exists public.o_secret (room_id bigint primary key references public.o_rooms(id) on delete cascade, data jsonb not null default '{}');
create table if not exists public.o_hands (
  room_id bigint not null references public.o_rooms(id) on delete cascade,
  user_id uuid not null references public.players(id) on delete cascade,
  round   integer not null,
  data    jsonb not null,
  primary key (room_id, user_id, round));
create table if not exists public.o_posts (
  id         bigserial primary key,
  room_id    bigint not null references public.o_rooms(id) on delete cascade,
  round      integer not null,
  sub        integer not null default 0,
  user_id    uuid not null references public.players(id) on delete cascade,
  kind       text not null check (kind in ('hint','clue','link','note','check')),
  body       jsonb not null,
  created_at timestamptz not null default now());
create index if not exists o_posts_room on public.o_posts(room_id, round);
create table if not exists public.o_votes (
  room_id bigint not null references public.o_rooms(id) on delete cascade,
  round   integer not null,
  user_id uuid not null references public.players(id) on delete cascade,
  data    jsonb not null,
  primary key (room_id, round, user_id));
create table if not exists public.o_events (
  id bigserial primary key, room_id bigint not null references public.o_rooms(id) on delete cascade,
  round integer not null, data jsonb not null, created_at timestamptz not null default now(), unique (room_id, round));
create index if not exists o_players_user on public.o_players(user_id);

-- ---------- Inhalte ----------
create table if not exists public.r_scenes (id serial primary key, title text not null unique, tpl text not null, slots jsonb not null, active boolean not null default true);
create table if not exists public.kb_cases (id serial primary key, title text not null unique, text text not null, truths jsonb not null, active boolean not null default true);

-- ---------- Echos ----------
create table if not exists public.e_places (id integer primary key, zone integer not null, ord integer not null, name text not null, text text not null, doors jsonb not null, unique (zone, ord));
create table if not exists public.e_journeys (
  id          bigserial primary key,
  user_id     uuid not null references public.players(id) on delete cascade,
  zone        integer not null,
  side        text not null check (side in ('licht','schatten')),
  pos         integer not null default 1,
  status      text not null default 'active' check (status in ('active','done','fallen','aborted')),
  week        date not null,
  shown       bigint[] not null default '{}',
  last_passed integer,
  last_res    jsonb,
  started_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now());
create index if not exists e_journeys_user on public.e_journeys(user_id, status);
create table if not exists public.e_echos (
  id         bigserial primary key,
  place_id   integer not null references public.e_places(id),
  user_id    uuid not null references public.players(id) on delete cascade,
  week       date not null,
  side       text not null,
  verb       text not null check (verb in ('nimm','meide')),
  door       integer not null check (door between 0 and 2),
  extra      text not null default '',
  earned     integer not null default 0,
  reads      integer not null default 0,
  created_at timestamptz not null default now(),
  unique (place_id, user_id, week));
create index if not exists e_echos_place on public.e_echos(place_id, week);
create table if not exists public.e_reads (echo_id bigint not null references public.e_echos(id) on delete cascade, journey_id bigint not null references public.e_journeys(id) on delete cascade, user_id uuid not null, flagged boolean not null, primary key (echo_id, journey_id));
create table if not exists public.e_passes (user_id uuid not null references public.players(id) on delete cascade, place_id integer not null, week date not null, primary key (user_id, place_id, week));
create table if not exists public.e_done (user_id uuid not null references public.players(id) on delete cascade, zone integer not null, week date not null, primary key (user_id, zone, week));

-- ---------- Zugriffsregeln ----------
create or replace function public.o_is_member(p_room bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from o_players where room_id = p_room and user_id = auth.uid()) $$;
alter table public.o_profile  enable row level security;
alter table public.o_riddles  enable row level security;
alter table public.o_rooms    enable row level security;
alter table public.o_players  enable row level security;
alter table public.o_secret   enable row level security;
alter table public.o_hands    enable row level security;
alter table public.o_posts    enable row level security;
alter table public.o_votes    enable row level security;
alter table public.o_events   enable row level security;
alter table public.r_scenes   enable row level security;
alter table public.kb_cases   enable row level security;
alter table public.e_places   enable row level security;
alter table public.e_journeys enable row level security;
alter table public.e_echos    enable row level security;
alter table public.e_reads    enable row level security;
alter table public.e_passes   enable row level security;
alter table public.e_done     enable row level security;
drop policy if exists op_own on public.o_profile;  create policy op_own on public.o_profile for select to authenticated using (user_id = auth.uid());
drop policy if exists or_mem on public.o_rooms;    create policy or_mem on public.o_rooms   for select to authenticated using (public.o_is_member(id));
drop policy if exists opl_mem on public.o_players; create policy opl_mem on public.o_players for select to authenticated using (public.o_is_member(room_id));
grant select on public.o_profile, public.o_rooms, public.o_players to authenticated;
revoke insert, update, delete on public.o_profile, public.o_riddles, public.o_rooms, public.o_players, public.o_secret, public.o_hands, public.o_posts, public.o_votes, public.o_events,
  public.r_scenes, public.kb_cases, public.e_places, public.e_journeys, public.e_echos, public.e_reads, public.e_passes, public.e_done from anon, authenticated;
revoke select on public.o_riddles, public.o_secret, public.o_hands, public.o_posts, public.o_votes, public.o_events, public.r_scenes, public.kb_cases,
  public.e_places, public.e_journeys, public.e_echos, public.e_reads, public.e_passes, public.e_done from anon, authenticated;
do $$ begin
  alter publication supabase_realtime add table public.o_rooms, public.o_players;
exception when others then null; end $$;

-- ---------- Regeln an einer Stelle ----------
create or replace function public.g_orden() returns jsonb language sql immutable as $$ select '{
 "ranks": [
  {"n":"Novize",    "bw":0},
  {"n":"Suchender", "bw":500,   "gift":"+1 Klarheit im Kaninchenbau"},
  {"n":"Seher",     "bw":2000,  "gift":"Echos: Zone 2 „Das Innere“"},
  {"n":"Hüter",     "bw":6000,  "gift":"Mehr Wortbausteine für Echos, +1 Klarheit"},
  {"n":"Erwachter", "bw":15000, "gift":"Titel „Erwachter“, der Tempel erstrahlt"}
 ],
 "riddles": [
  {"nr":1, "hint":"Fünf Säulen tragen den Tempel. Lies, womit sie beginnen."},
  {"nr":2, "hint":"Am Ende des Zwischenreichs steht ein Wort, das nur im Spiegel Sinn ergibt."},
  {"nr":3, "hint":"Acht Fragmente, acht Zeichen. Ordne sie, und die Saison flüstert ein Wort."},
  {"nr":4, "hint":"Als in Tübingen die Uhren stehen blieben – welche Zeit zeigten sie? Nur Ziffern."}
 ],
 "saison": {"nr":1, "name":"Die Uhren stehen still", "frags":[
  {"l":"S","t":"Sie sagen, die Zeit sei stehen geblieben. Sie irren."},
  {"l":"C","t":"Chroniken sprechen von Nächten, in denen nichts geschah – und doch alles."},
  {"l":"H","t":"Hinter jeder Erklärung wartet eine zweite."},
  {"l":"A","t":"Alles, was du siehst, hat jemand für dich ausgewählt."},
  {"l":"T","t":"Traue dem Schläfer nicht. Er trägt dein Gesicht."},
  {"l":"T","t":"Tief im Zwischenreich hallen die Stimmen derer, die vor dir gingen."},
  {"l":"E","t":"Erwachen heißt nicht, alles zu glauben. Es heißt, zu prüfen."},
  {"l":"N","t":"Nur wer seinen eigenen Zweifel kennt, findet den Weg."}
 ]},
 "riss": {"minPlayers":3, "maxPlayers":8, "scenes":3, "hintSec":60, "voteSec":40, "revealSec":16, "grace":3,
          "ptHint":5, "ptCatch":20, "ptHidden":30, "ptSelf":40, "ptWin":25},
 "kb":   {"minPlayers":3, "maxPlayers":8, "investSec":180, "voteSec":45, "revealSec":30, "grace":3, "klarheit":2,
          "ptTheory":40, "ptSleeperFound":20, "ptFake":5, "ptPin":2, "ptPinMax":3, "ptSleeperWrong":40, "ptSleeperHidden":30, "ptWin":25},
 "echo": {"lichtShare":0.67, "ptPass":10, "ptZone":50, "ptFlag":5, "ptAuthor":3, "authorCap":30, "show":3,
          "extras":["", "Vertrau mir.", "Ich war hier.", "Es ist eine Falle.", "Glaub nicht den anderen."],
          "extrasHueter":["Das Licht lügt nicht.", "Der Schatten sieht dich.", "Wach auf."]},
 "drop": {"riss":0.5, "kb":0.7, "zone":1.0}
}'::jsonb $$;

-- ---------- Profil, Rang, Fragmente ----------
create or replace function public.o_rank_of(p_bw int, p_init int[]) returns int language plpgsql immutable as $$
declare r int := 0; k int; rk jsonb := g_orden()->'ranks';
begin
  for k in 1 .. jsonb_array_length(rk) - 1 loop
    if p_bw >= (rk->k->>'bw')::int and k = any(p_init) then r := k; else exit; end if;
  end loop;
  return r;
end $$;
create or replace function public.o_me() returns public.o_profile language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); o o_profile;
begin
  select * into o from o_profile where user_id = p.id for no key update;
  if not found then insert into o_profile (user_id) values (p.id) returning * into o; end if;
  return o;
end $$;
-- Bewusstsein gutschreiben (einzige Stelle) und Rang neu berechnen
create or replace function public.o_add(p_uid uuid, p_amount int, p_why text) returns void language plpgsql volatile security definer set search_path = public as $$
declare o o_profile; nr int;
begin
  if p_amount <= 0 then return; end if;
  insert into o_profile (user_id) values (p_uid) on conflict do nothing;
  select * into o from o_profile where user_id = p_uid for update;
  nr := o_rank_of(o.bw + p_amount, o.init);
  update o_profile set bw = bw + p_amount, rang = nr, updated_at = now() where user_id = p_uid;
  if nr > o.rang then insert into history (user_id, kind, data) values (p_uid, 'orden_rang', jsonb_build_object('rang', nr, 'grund', p_why)); end if;
end $$;
-- Ein fehlendes Fragment der Saison finden (mit Wahrscheinlichkeit)
create or replace function public.o_drop(p_uid uuid, p_chance float) returns int language plpgsql volatile security definer set search_path = public as $$
declare o o_profile; f int;
begin
  if random() >= p_chance then return null; end if;
  insert into o_profile (user_id) values (p_uid) on conflict do nothing;
  select * into o from o_profile where user_id = p_uid for update;
  select x into f from generate_series(1, jsonb_array_length(g_orden()->'saison'->'frags')) x where not (x = any(o.frag)) order by random() limit 1;
  if f is null then return null; end if;
  update o_profile set frag = array_append(frag, f), updated_at = now() where user_id = p_uid;
  return f;
end $$;
create or replace function public.o_view(o public.o_profile) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('bw', o.bw, 'rang', o.rang, 'init', to_jsonb(o.init), 'games', o.games, 'wins', o.wins,
    'frag', (select coalesce(jsonb_agg(jsonb_build_object('nr', f, 'l', g_orden()->'saison'->'frags'->(f - 1)->>'l', 't', g_orden()->'saison'->'frags'->(f - 1)->>'t') order by f), '[]') from unnest(o.frag) f),
    'ranks', g_orden()->'ranks', 'riddles', g_orden()->'riddles', 'saison', jsonb_build_object('nr', g_orden()->'saison'->'nr', 'name', g_orden()->'saison'->>'name', 'total', jsonb_array_length(g_orden()->'saison'->'frags')),
    'rules', jsonb_build_object('riss', g_orden()->'riss', 'kb', g_orden()->'kb', 'echo', (g_orden()->'echo') - 'extrasHueter'),
    'klarheit', (g_orden()->'kb'->>'klarheit')::int + (case when o.rang >= 1 then 1 else 0 end) + (case when o.rang >= 3 then 1 else 0 end)) $$;
create or replace function public.api_o_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me();
begin
  return o_view(o) || jsonb_build_object(
    'active', (select jsonb_build_object('code', r.code, 'mode', r.mode) from o_rooms r join o_players op on op.room_id = r.id
      where op.user_id = o.user_id and r.status in ('lobby','playing') and r.updated_at > now() - interval '2 hours' order by r.updated_at desc limit 1),
    'journey', (select jsonb_build_object('id', j.id, 'zone', j.zone, 'pos', j.pos) from e_journeys j where j.user_id = o.user_id and j.status = 'active' order by j.id desc limit 1),
    'echoWeek', jsonb_build_object('passes', (select count(*) from e_passes where user_id = o.user_id and week = date_trunc('week', now())::date),
                                   'echos', (select count(*) from e_echos where user_id = o.user_id and week = date_trunc('week', now())::date),
                                   'earned', (select coalesce(sum(earned), 0) from e_echos where user_id = o.user_id)));
end $$;

-- Initiationsrätsel lösen: der Reihe nach, höchstens 8 Versuche pro 10 Minuten
create or replace function public.api_o_solve(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); v_nr int := (a->>'nr')::int; ans text; ok boolean; nxt int;
begin
  nxt := coalesce((select max(x) from unnest(o.init) x), 0) + 1;
  if v_nr is null or v_nr <> nxt then raise exception 'Löse die Rätsel der Reihe nach (als Nächstes: Rätsel %)', nxt; end if;
  if (select count(*) from history where user_id = o.user_id and kind = 'orden_versuch' and created_at > now() - interval '10 minutes') >= 8 then
    raise exception 'Zu viele Versuche. Der Orden lässt dich 10 Minuten warten.'; end if;
  ans := upper(regexp_replace(coalesce(a->>'answer', ''), '[^A-Za-z0-9]', '', 'g'));
  ok := exists (select 1 from o_riddles where o_riddles.nr = v_nr and hash = md5(ans));
  insert into history (user_id, kind, data) values (o.user_id, 'orden_versuch', jsonb_build_object('nr', v_nr, 'ok', ok));
  if not ok then return o_view(o) || jsonb_build_object('solved', false); end if;
  update o_profile set init = array_append(init, v_nr), rang = o_rank_of(bw, array_append(init, v_nr)), updated_at = now() where user_id = o.user_id returning * into o;
  return o_view(o) || jsonb_build_object('solved', true, 'nr', v_nr);
end $$;

-- ---------- Räume: gemeinsamer Teil ----------
create or replace function public.o_lock(c text) returns public.o_rooms language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms;
begin
  select * into r from o_rooms where code = upper(trim(c)) for update;
  if not found then raise exception 'Raum nicht gefunden'; end if;
  return r;
end $$;
create or replace function public.o_cfg(m text) returns jsonb language sql immutable as $$ select g_orden()->m $$;
create or replace function public.o_online_ids(p_room bigint) returns setof uuid language sql stable security definer set search_path = public as $$
  select user_id from o_players where room_id = p_room and s_online(last_seen) $$;
create or replace function public.o_name(p_room bigint, p_uid uuid) returns text language sql stable security definer set search_path = public as $$
  select name from o_players where room_id = p_room and user_id = p_uid $$;

-- Text einer Riss-Szene für eine Version zusammensetzen
create or replace function public.o_riss_text(p_scene int, p_base jsonb, p_slot int, p_opt int) returns text language plpgsql stable security definer set search_path = public as $$
declare s r_scenes; t text; i int; v int;
begin
  select * into s from r_scenes where id = p_scene;
  t := s.tpl;
  for i in 0 .. jsonb_array_length(s.slots) - 1 loop
    v := case when i = p_slot then p_opt else (p_base->>i)::int end;
    t := replace(t, '{' || i || '}', s.slots->i->>v);
  end loop;
  return t;
end $$;

-- Neue Riss-Runde: Szene, verändertes Detail, wer in der anderen Zeitlinie lebt
create or replace function public.o_riss_round(p_room bigint, p_round int) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; sec jsonb; scene int; s r_scenes; nslots int; slot int; a int; b int; base jsonb := '[]'; i int; ids uuid[]; n int; odd uuid[]; kol boolean; cfg jsonb := o_cfg('riss'); u uuid; info jsonb;
begin
  select * into r from o_rooms where id = p_room for update;
  select data into sec from o_secret where room_id = p_room;
  scene := (sec->'scenes'->>p_round)::int;
  select * into s from r_scenes where id = scene;
  nslots := jsonb_array_length(s.slots);
  for i in 0 .. nslots - 1 loop base := base || to_jsonb(floor(random() * jsonb_array_length(s.slots->i))::int); end loop;
  slot := floor(random() * nslots)::int;
  a := (base->>slot)::int;
  b := (a + 1 + floor(random() * (jsonb_array_length(s.slots->slot) - 1))::int) % jsonb_array_length(s.slots->slot);
  select array_agg(x order by random()), count(*) into ids, n from o_online_ids(p_room) x;
  kol := n >= 4 and random() < 0.12;
  odd := ids[1:(case when n >= 6 and not kol then 2 else 1 end)];
  -- Normal: die „Anderen“ sehen das veränderte Detail. Kollektiver Riss: die Mehrheit sieht es, nur einer das Original.
  info := jsonb_build_object('scene', scene, 'base', base, 'slot', slot, 'orig', a, 'alt', b, 'odd', to_jsonb(odd), 'kol', kol);
  update o_secret set data = jsonb_set(data, array['r' || p_round], info) where room_id = p_room;
  delete from o_hands where room_id = p_room and round = p_round;
  foreach u in array ids loop
    insert into o_hands (room_id, user_id, round, data) values (p_room, u, p_round,
      jsonb_build_object('text', o_riss_text(scene, base, slot, case when (u = any(odd)) <> kol then b else a end)));
  end loop;
  update o_rooms set round = p_round, phase = 'h1', pub = jsonb_build_object('title', s.title, 'odd', array_length(odd, 1)),
    deadline = now() + make_interval(secs => (cfg->>'hintSec')::int), reveal = null, updated_at = now() where id = p_room;
end $$;

-- Kaninchenbau vorbereiten: Fall, Wahrheit, falsche Fährte, Schläfer, Spuren pro Spieler
create or replace function public.o_kb_setup(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare c kb_cases; t int; d int; ids uuid[]; n int; sl uuid; u uuid; perm int[]; opts jsonb := '[]'; k int; toks jsonb := '{}';
  pool jsonb; hand jsonb; tk text; idx int := 0; cl int[]; cfg jsonb := o_cfg('kb');
begin
  select * into c from kb_cases where active order by random() limit 1;
  if not found then raise exception 'Keine Fälle in der Datenbank'; end if;
  t := floor(random() * 3)::int;
  d := (t + 1 + floor(random() * 2)::int) % 3;
  select array_agg(x order by random()), count(*) into ids, n from o_online_ids(p_room) x;
  sl := ids[1];
  select array_agg(x order by random()) into perm from generate_series(0, 2) x;
  for k in 1 .. 3 loop opts := opts || jsonb_build_object('k', k - 1, 'kat', c.truths->perm[k]->>'kat', 'titel', c.truths->perm[k]->>'titel'); end loop;
  -- echte Spuren reihum verteilen, damit möglichst viele verschiedene auf den Tisch kommen
  select array_agg(x order by random()) into cl from generate_series(0, jsonb_array_length(c.truths->t->'clues') - 1) x;
  foreach u in array ids loop
    hand := '[]';
    for k in 1 .. 2 loop
      tk := substr(md5(random()::text || clock_timestamp()::text || u::text || k), 1, 10);
      if u = sl then
        pool := c.truths->d->'clues';
        hand := hand || jsonb_build_object('tok', tk, 'text', pool->>((floor(random() * jsonb_array_length(pool))::int)));
        toks := toks || jsonb_build_object(tk, true);
      else
        hand := hand || jsonb_build_object('tok', tk, 'text', c.truths->t->'clues'->>(cl[1 + idx % array_length(cl, 1)]));
        toks := toks || jsonb_build_object(tk, false); idx := idx + 1;
      end if;
    end loop;
    -- zwei gleiche Spuren in einer Hand vermeiden
    if hand->0->>'text' = hand->1->>'text' and u = sl then
      hand := jsonb_set(hand, '{1,text}', to_jsonb(c.truths->d->'clues'->>((floor(random() * jsonb_array_length(c.truths->d->'clues'))::int))));
    end if;
    insert into o_hands (room_id, user_id, round, data) values (p_room, u, 0, jsonb_build_object('clues', hand, 'sleeper', u = sl,
      'decoy', case when u = sl then c.truths->d->>'titel' end));
  end loop;
  update o_secret set data = jsonb_build_object('case', c.id, 'truth', t, 'decoy', d, 'sleeper', sl, 'perm', to_jsonb(perm), 'toks', toks) where room_id = p_room;
  update o_rooms set round = 0, phase = 'ermitteln', pub = jsonb_build_object('title', c.title, 'text', c.text, 'opts', opts),
    deadline = now() + make_interval(secs => (cfg->>'investSec')::int), reveal = null, updated_at = now() where id = p_room;
end $$;

-- ---------- Zustand für einen Spieler ----------
create or replace function public.o_state(r public.o_rooms, uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare j jsonb; hand jsonb; sec jsonb; pr int; kl int;
begin
  j := jsonb_build_object('rid', r.id, 'code', r.code, 'mode', r.mode, 'status', r.status, 'phase', r.phase, 'round', r.round, 'rounds', r.rounds_total,
    'host', r.host = uid, 'me', uid, 'now', now_ms(), 'pub', r.pub, 'reveal', r.reveal, 'final', r.final,
    'deadline', case when r.deadline is null then null else (extract(epoch from r.deadline) * 1000)::bigint end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'score', p.score, 'bw', p.bw, 'online', s_online(p.last_seen),
        'host', p.user_id = r.host, 'me', p.user_id = uid,
        'done', case
          when r.phase in ('h1','h2') then exists (select 1 from o_posts x where x.room_id = r.id and x.round = r.round and x.kind = 'hint' and x.sub = (case when r.phase = 'h1' then 1 else 2 end) and x.user_id = p.user_id)
          when r.phase = 'vote' then exists (select 1 from o_votes v where v.room_id = r.id and v.round = r.round and v.user_id = p.user_id)
          else false end) order by p.joined_at), '[]') from o_players p where p.room_id = r.id));
  if r.status <> 'playing' then return j; end if;
  select data into hand from o_hands where room_id = r.id and user_id = uid and round = r.round;
  j := j || jsonb_build_object('hand', hand, 'myVote', (select data from o_votes where room_id = r.id and round = r.round and user_id = uid));
  if r.mode = 'riss' then
    -- Hinweise der laufenden Runde erst nach deren Ende zeigen, die eigenen sofort
    j := j || jsonb_build_object('hints', (select coalesce(jsonb_agg(jsonb_build_object('name', o_name(r.id, x.user_id), 'uid', x.user_id, 'sub', x.sub, 'text', x.body->>'text', 'me', x.user_id = uid) order by x.sub, x.id), '[]')
      from o_posts x where x.room_id = r.id and x.round = r.round and x.kind = 'hint'
        and (x.user_id = uid or r.phase in ('vote','reveal') or (r.phase = 'h2' and x.sub = 1))));
  else
    pr := coalesce((select (extra->>'kl')::int from o_players where room_id = r.id and user_id = uid), 0);
    select (g_orden()->'kb'->>'klarheit')::int + (case when op.rang >= 1 then 1 else 0 end) + (case when op.rang >= 3 then 1 else 0 end) into kl from o_profile op where op.user_id = uid;
    j := j || jsonb_build_object('klarheit', greatest(0, coalesce(kl, (g_orden()->'kb'->>'klarheit')::int) - pr),
      'board', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'name', o_name(r.id, x.user_id), 'uid', x.user_id, 'me', x.user_id = uid, 'body', x.body - 'tok') order by x.id), '[]')
        from o_posts x where x.room_id = r.id and x.round = r.round and x.kind in ('clue','link','note')),
      'checks', (select coalesce(jsonb_object_agg(x.body->>'post', (x.body->>'fake')::boolean), '{}') from o_posts x where x.room_id = r.id and x.round = r.round and x.kind = 'check' and x.user_id = uid));
  end if;
  return j;
end $$;

-- ---------- Lobby ----------
create or replace function public.api_o_create(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); c text; r o_rooms; tries int := 0; m text := coalesce(a->>'mode', '');
begin
  if m not in ('riss','kb') then raise exception 'Unbekanntes Spiel'; end if;
  perform o_me();
  if (select count(*) from o_rooms where host = p.id and created_at > now() - interval '1 minute') >= 3 then raise exception 'Bitte kurz warten'; end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    exit when not exists (select 1 from o_rooms where code = c) and not exists (select 1 from s_rooms where code = c) and not exists (select 1 from rooms where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'Kein freier Code'; end if;
  end loop;
  insert into o_rooms (code, mode, host) values (c, m, p.id) returning * into r;
  insert into o_players (room_id, user_id, name) values (r.id, p.id, p.name);
  insert into o_secret (room_id) values (r.id);
  return o_state(r, p.id);
end $$;

create or replace function public.api_o_join(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row();
begin
  perform o_me();
  if exists (select 1 from o_players where room_id = r.id and user_id = p.id) then
    update o_players set last_seen = now(), name = p.name where room_id = r.id and user_id = p.id;
  else
    if r.status <> 'lobby' then raise exception 'Die Runde läuft schon. Nur Mitspieler können zurück.'; end if;
    if (select count(*) from o_players where room_id = r.id) >= (o_cfg(r.mode)->>'maxPlayers')::int then raise exception 'Raum ist voll'; end if;
    insert into o_players (room_id, user_id, name) values (r.id, p.id, p.name);
  end if;
  update o_rooms set updated_at = now() where id = r.id;
  perform o_tick(r.id);
  select * into r from o_rooms where id = r.id;
  return o_state(r, p.id);
end $$;

create or replace function public.api_o_leave(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row(); nh uuid;
begin
  if r.status = 'lobby' then
    delete from o_players where room_id = r.id and user_id = p.id;
    if r.host = p.id then
      select user_id into nh from o_players where room_id = r.id order by joined_at limit 1;
      if nh is null then delete from o_rooms where id = r.id; else update o_rooms set host = nh, updated_at = now() where id = r.id; end if;
    end if;
  else
    update o_players set last_seen = now() - interval '1 hour' where room_id = r.id and user_id = p.id;
    perform o_tick(r.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.api_o_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row(); n int; cfg jsonb := o_cfg(r.mode); sc jsonb; ns int;
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return o_state(r, p.id) || '{"dup":true}'; end if;
  select count(*) into n from o_online_ids(r.id);
  if n < (cfg->>'minPlayers')::int then raise exception 'Mindestens % Spieler nötig (gerade online: %)', cfg->>'minPlayers', n; end if;
  delete from o_players where room_id = r.id and not s_online(last_seen);
  update o_players set score = 0, bw = 0, extra = '{}' where room_id = r.id;
  update o_rooms set status = 'playing', final = null, updated_at = now() where id = r.id;
  if r.mode = 'riss' then
    ns := least((cfg->>'scenes')::int, (select count(*) from r_scenes where active));
    select jsonb_agg(id) into sc from (select id from r_scenes where active order by random() limit ns) x;
    update o_secret set data = jsonb_build_object('scenes', sc) where room_id = r.id;
    update o_rooms set rounds_total = ns where id = r.id;
    perform o_riss_round(r.id, 0);
  else
    update o_rooms set rounds_total = 1 where id = r.id;
    perform o_kb_setup(r.id);
  end if;
  insert into history (user_id, kind, data) select user_id, 'orden_start', jsonb_build_object('code', r.code, 'mode', r.mode) from o_players where room_id = r.id;
  select * into r from o_rooms where id = r.id;
  return o_state(r, p.id);
end $$;

-- ---------- Riss: Hinweis prüfen ----------
create or replace function public.o_riss_hint_ok(p_room bigint, p_round int, p_text text) returns void language plpgsql stable security definer set search_path = public as $$
declare t text := lower(p_text); s r_scenes; i int; k int; w text;
begin
  if t ~ '[0-9]' then raise exception 'Keine Zahlen – beschreib es, ohne Details direkt zu nennen'; end if;
  if t ~ '(rot|blau|grün|gruen|gelb|schwarz|weiß|weiss|grau|braun|lila|violett|orange|rosa|pink|türkis|tuerkis|golden|silber|beige)'
    or t ~ '\m(eins|zwei|drei|vier|fünf|fuenf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwanzig|dreißig|hundert)\M' then
    raise exception 'Keine Farben oder Zahlwörter – beschreib es, ohne Details direkt zu nennen'; end if;
  select s2.* into s from r_scenes s2 where s2.id = ((select data from o_secret where room_id = p_room)->('r' || p_round)->>'scene')::int;
  for i in 0 .. jsonb_array_length(s.slots) - 1 loop
    for k in 0 .. jsonb_array_length(s.slots->i) - 1 loop
      w := lower(s.slots->i->>k);
      if char_length(w) >= 3 and position(w in t) > 0 then raise exception 'Zu direkt – nenne keine Details aus der Szene, sondern umschreib sie'; end if;
    end loop;
  end loop;
end $$;

-- ---------- Aktionen (beide Spiele) ----------
create or replace function public.api_o_act(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row(); act text := a->>'act'; t text; v_sub int; hand jsonb; tk text; x o_posts; sec jsonb; fake boolean; kl int; used int; tgt uuid; th int;
begin
  if not exists (select 1 from o_players where room_id = r.id and user_id = p.id) then raise exception 'Du bist nicht in diesem Raum'; end if;
  update o_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or (a->>'round')::int is distinct from r.round then return o_state(r, p.id) || '{"dup":true}'; end if;
  if now() > r.deadline + make_interval(secs => (o_cfg(r.mode)->>'grace')::int) then perform o_tick(r.id); select * into r from o_rooms where id = r.id; return o_state(r, p.id) || '{"late":true}'; end if;

  if r.mode = 'riss' and act = 'hint' then
    if r.phase not in ('h1','h2') then return o_state(r, p.id) || '{"dup":true}'; end if;
    v_sub := case when r.phase = 'h1' then 1 else 2 end;
    t := regexp_replace(trim(coalesce(a->>'text', '')), '\s+', ' ', 'g');
    if char_length(t) < 2 then raise exception 'Bitte schreib einen Hinweis'; end if;
    if char_length(t) > 80 then raise exception 'Höchstens 80 Zeichen'; end if;
    if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links'; end if;
    perform o_riss_hint_ok(r.id, r.round, t);
    delete from o_posts op where op.room_id = r.id and op.round = r.round and op.kind = 'hint' and op.user_id = p.id and op.sub = v_sub;
    insert into o_posts (room_id, round, sub, user_id, kind, body) values (r.id, r.round, v_sub, p.id, 'hint', jsonb_build_object('text', t));

  elsif r.mode = 'riss' and act = 'vote' then
    if r.phase <> 'vote' then return o_state(r, p.id) || '{"dup":true}'; end if;
    tgt := nullif(a->>'target', '')::uuid;
    if tgt is not null and (tgt = p.id or not exists (select 1 from o_players where room_id = r.id and user_id = tgt)) then raise exception 'Ungültige Wahl'; end if;
    insert into o_votes (room_id, round, user_id, data) values (r.id, r.round, p.id, jsonb_build_object('target', tgt, 'self', coalesce((a->>'self')::boolean, false)))
      on conflict (room_id, round, user_id) do update set data = excluded.data;

  elsif r.mode = 'kb' and act in ('pin','note','link','check') then
    if r.phase <> 'ermitteln' then return o_state(r, p.id) || '{"dup":true}'; end if;
    if act <> 'check' and (select count(*) from o_posts where room_id = r.id and user_id = p.id and kind <> 'check' and created_at > now() - interval '3 seconds') >= 4 then raise exception 'Nicht so schnell'; end if;
    if act = 'pin' then
      select data into hand from o_hands where room_id = r.id and user_id = p.id and round = 0;
      tk := a->>'tok';
      select e->>'text' into t from jsonb_array_elements(hand->'clues') e where e->>'tok' = tk;
      if t is null then raise exception 'Diese Spur hast du nicht'; end if;
      if exists (select 1 from o_posts where room_id = r.id and user_id = p.id and kind = 'clue' and body->>'tok' = tk) then return o_state(r, p.id) || '{"dup":true}'; end if;
      insert into o_posts (room_id, round, user_id, kind, body) values (r.id, 0, p.id, 'clue', jsonb_build_object('tok', tk, 'text', t));
    elsif act = 'note' then
      t := regexp_replace(trim(coalesce(a->>'text', '')), '\s+', ' ', 'g');
      if char_length(t) < 2 or char_length(t) > 140 then raise exception 'Notiz: 2 bis 140 Zeichen'; end if;
      if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links'; end if;
      insert into o_posts (room_id, round, user_id, kind, body) values (r.id, 0, p.id, 'note', jsonb_build_object('text', t));
    elsif act = 'link' then
      if (a->>'a')::bigint = (a->>'b')::bigint then raise exception 'Zwei verschiedene Spuren wählen'; end if;
      if (select count(*) from o_posts where room_id = r.id and kind = 'clue' and id in ((a->>'a')::bigint, (a->>'b')::bigint)) <> 2 then raise exception 'Spur nicht gefunden'; end if;
      if exists (select 1 from o_posts where room_id = r.id and kind = 'link' and least((body->>'a')::bigint, (body->>'b')::bigint) = least((a->>'a')::bigint, (a->>'b')::bigint)
                 and greatest((body->>'a')::bigint, (body->>'b')::bigint) = greatest((a->>'a')::bigint, (a->>'b')::bigint)) then return o_state(r, p.id) || '{"dup":true}'; end if;
      insert into o_posts (room_id, round, user_id, kind, body) values (r.id, 0, p.id, 'link', jsonb_build_object('a', (a->>'a')::bigint, 'b', (a->>'b')::bigint));
    else -- check: Klarheit einsetzen. Echte Spur kostet 1 Klarheit, eine entlarvte Fälschung kostet nichts.
      select * into x from o_posts where room_id = r.id and kind = 'clue' and id = (a->>'post')::bigint;
      if not found then raise exception 'Spur nicht gefunden'; end if;
      if x.user_id = p.id then raise exception 'Deine eigenen Spuren kennst du schon'; end if;
      if exists (select 1 from o_posts where room_id = r.id and kind = 'check' and user_id = p.id and (body->>'post')::bigint = x.id) then return o_state(r, p.id) || '{"dup":true}'; end if;
      select (g_orden()->'kb'->>'klarheit')::int + (case when rang >= 1 then 1 else 0 end) + (case when rang >= 3 then 1 else 0 end) into kl from o_profile where user_id = p.id;
      used := coalesce((select (extra->>'kl')::int from o_players where room_id = r.id and user_id = p.id), 0);
      if used >= coalesce(kl, 2) then raise exception 'Keine Klarheit mehr'; end if;
      select data into sec from o_secret where room_id = r.id;
      fake := coalesce((sec->'toks'->>(x.body->>'tok'))::boolean, false);
      insert into o_posts (room_id, round, user_id, kind, body) values (r.id, 0, p.id, 'check', jsonb_build_object('post', x.id, 'fake', fake));
      if not fake then update o_players set extra = jsonb_set(extra, '{kl}', to_jsonb(used + 1)) where room_id = r.id and user_id = p.id; end if;
    end if;

  elsif r.mode = 'kb' and act = 'vote' then
    if r.phase <> 'vote' then return o_state(r, p.id) || '{"dup":true}'; end if;
    th := (a->>'theory')::int; tgt := nullif(a->>'sleeper', '')::uuid;
    if th is null or th not between 0 and 2 then raise exception 'Bitte eine Theorie wählen'; end if;
    if tgt is not null and (tgt = p.id or not exists (select 1 from o_players where room_id = r.id and user_id = tgt)) then raise exception 'Ungültige Wahl'; end if;
    insert into o_votes (room_id, round, user_id, data) values (r.id, r.round, p.id, jsonb_build_object('theory', th, 'sleeper', tgt))
      on conflict (room_id, round, user_id) do update set data = excluded.data;
  else
    raise exception 'Unbekannte Aktion';
  end if;
  perform o_tick(r.id);
  select * into r from o_rooms where id = r.id;
  return o_state(r, p.id);
end $$;

-- ---------- Auswertung Riss ----------
create or replace function public.o_riss_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; cfg jsonb := o_cfg('riss'); info jsonb; s r_scenes; odd uuid[]; mx int; pl record; hinted boolean; pts jsonb := '{}'; v jsonb; pt int; caught jsonb := '{}'; o uuid; vc int; votes jsonb;
begin
  select * into r from o_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase = 'reveal' then return; end if;
  select data->('r' || r.round) into info from o_secret where room_id = p_room;
  select * into s from r_scenes where id = (info->>'scene')::int;
  select array_agg(x::uuid) into odd from jsonb_array_elements_text(info->'odd') x;
  select coalesce(max(c), 0) into mx from (select count(*) c from o_votes where room_id = p_room and round = r.round and data->>'target' is not null group by data->>'target') q;
  foreach o in array odd loop
    select count(*) into vc from o_votes where room_id = p_room and round = r.round and (data->>'target')::uuid = o;
    caught := caught || jsonb_build_object(o::text, vc > 0 and vc = mx);
  end loop;
  select coalesce(jsonb_object_agg(user_id::text, data), '{}') into votes from o_votes where room_id = p_room and round = r.round;
  insert into o_events (room_id, round, data) values (p_room, r.round, jsonb_build_object('odd', to_jsonb(odd), 'caught', caught));
  for pl in select * from o_players where room_id = p_room loop
    pt := 0; v := votes->(pl.user_id::text);
    hinted := exists (select 1 from o_posts where room_id = p_room and round = r.round and kind = 'hint' and user_id = pl.user_id);
    if hinted then pt := pt + (cfg->>'ptHint')::int; end if;
    if v is not null and (v->>'target')::uuid = any(odd) then pt := pt + (cfg->>'ptCatch')::int; end if;
    if pl.user_id = any(odd) then
      -- Unentdeckt zählt nur, wer auch mitgespielt hat (Hinweis geschrieben)
      if hinted and not (caught->>(pl.user_id::text))::boolean then pt := pt + (cfg->>'ptHidden')::int; end if;
      if v is not null and (v->>'self')::boolean then pt := pt + (cfg->>'ptSelf')::int; end if;
    end if;
    update o_players set score = score + pt, bw = bw + pt where room_id = p_room and user_id = pl.user_id;
    pts := pts || jsonb_build_object(pl.user_id::text, pt);
  end loop;
  update o_rooms set phase = 'reveal', deadline = now() + make_interval(secs => (cfg->>'revealSec')::int), updated_at = now(),
    reveal = jsonb_build_object('round', r.round, 'title', s.title, 'kol', info->'kol',
      'orig', o_riss_text(s.id, info->'base', (info->>'slot')::int, (info->>'orig')::int),
      'alt',  o_riss_text(s.id, info->'base', (info->>'slot')::int, (info->>'alt')::int),
      'wOrig', s.slots->((info->>'slot')::int)->>((info->>'orig')::int), 'wAlt', s.slots->((info->>'slot')::int)->>((info->>'alt')::int),
      'odd', (select jsonb_agg(jsonb_build_object('id', u, 'name', o_name(p_room, u), 'caught', (caught->>(u::text))::boolean, 'sees', case when (info->>'kol')::boolean then 'orig' else 'alt' end)) from unnest(odd) u),
      'votes', (select coalesce(jsonb_agg(jsonb_build_object('name', o_name(p_room, user_id), 'target', o_name(p_room, (data->>'target')::uuid), 'self', (data->>'self')::boolean)), '[]') from o_votes where room_id = p_room and round = r.round),
      'pts', pts)
  where id = p_room;
end $$;

-- ---------- Auswertung Kaninchenbau ----------
create or replace function public.o_kb_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; cfg jsonb := o_cfg('kb'); sec jsonb; c kb_cases; t int; sl uuid; truek int; cons int; nmax int; mxs int; svotes int; caught boolean; correct boolean;
  pl record; pt int; v jsonb; pts jsonb := '{}'; votes jsonb; nf int; np int; k int;
begin
  select * into r from o_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase = 'reveal' then return; end if;
  select data into sec from o_secret where room_id = p_room;
  select * into c from kb_cases where id = (sec->>'case')::int;
  t := (sec->>'truth')::int; sl := (sec->>'sleeper')::uuid;
  for k in 0 .. 2 loop if (sec->'perm'->>k)::int = t then truek := k; end if; end loop;
  -- Theorie der Gruppe = meiste Stimmen (Gleichstand = keine Einigung)
  select max(n) into nmax from (select count(*) n from o_votes where room_id = p_room and round = 0 group by data->>'theory') q;
  select min((data->>'theory')::int) into cons from o_votes where room_id = p_room and round = 0 group by data->>'theory' having count(*) = nmax;
  if (select count(*) from (select 1 from o_votes where room_id = p_room and round = 0 group by data->>'theory' having count(*) = nmax) q) > 1 then cons := null; end if;
  correct := cons is not null and cons = truek;
  select coalesce(max(n), 0) into mxs from (select count(*) n from o_votes where room_id = p_room and round = 0 and data->>'sleeper' is not null group by data->>'sleeper') q;
  select count(*) into svotes from o_votes where room_id = p_room and round = 0 and (data->>'sleeper')::uuid = sl;
  caught := svotes > 0 and svotes = mxs;
  select coalesce(jsonb_object_agg(user_id::text, data), '{}') into votes from o_votes where room_id = p_room and round = 0;
  insert into o_events (room_id, round, data) values (p_room, 0, jsonb_build_object('correct', correct, 'caught', caught));
  for pl in select * from o_players where room_id = p_room loop
    pt := 0; v := votes->(pl.user_id::text);
    if pl.user_id = sl then
      if not correct then pt := pt + (cfg->>'ptSleeperWrong')::int; end if;
      if not caught then pt := pt + (cfg->>'ptSleeperHidden')::int; end if;
    else
      if v is not null and (v->>'theory')::int = truek then pt := pt + (cfg->>'ptTheory')::int; end if;
      if v is not null and (v->>'sleeper')::uuid = sl then pt := pt + (cfg->>'ptSleeperFound')::int; end if;
      select count(*) into nf from o_posts where room_id = p_room and kind = 'check' and user_id = pl.user_id and (body->>'fake')::boolean;
      pt := pt + nf * (cfg->>'ptFake')::int;
      select count(*) into np from o_posts where room_id = p_room and kind = 'clue' and user_id = pl.user_id and not coalesce((sec->'toks'->>(body->>'tok'))::boolean, false);
      pt := pt + least(np, (cfg->>'ptPinMax')::int) * (cfg->>'ptPin')::int;
    end if;
    update o_players set score = score + pt, bw = bw + pt where room_id = p_room and user_id = pl.user_id;
    pts := pts || jsonb_build_object(pl.user_id::text, pt);
  end loop;
  update o_rooms set phase = 'reveal', deadline = now() + make_interval(secs => (cfg->>'revealSec')::int), updated_at = now(),
    reveal = jsonb_build_object('truth', (c.truths->t) - 'clues', 'truthK', truek, 'decoy', c.truths->((sec->>'decoy')::int)->>'titel', 'cons', cons, 'correct', correct,
      'sleeper', sl, 'sleeperName', o_name(p_room, sl), 'caught', caught,
      'fakes', (select coalesce(jsonb_agg(x.id), '[]') from o_posts x where x.room_id = p_room and x.kind = 'clue' and coalesce((sec->'toks'->>(x.body->>'tok'))::boolean, false)),
      'votes', (select coalesce(jsonb_agg(jsonb_build_object('name', o_name(p_room, user_id), 'theory', (data->>'theory')::int, 'sleeper', o_name(p_room, (data->>'sleeper')::uuid))), '[]') from o_votes where room_id = p_room and round = 0),
      'pts', pts)
  where id = p_room;
end $$;

-- ---------- Ende: Bewusstsein ins Profil, Fragment-Fund ----------
create or replace function public.o_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; cfg jsonb; mx int; nw int; pl record; st jsonb := '[]'; rk int := 0; bonus int; win boolean; f int;
begin
  select * into r from o_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  cfg := o_cfg(r.mode);
  select max(score) into mx from o_players where room_id = r.id;
  select count(*) into nw from o_players where room_id = r.id and score = mx and mx > 0;
  for pl in select * from o_players where room_id = r.id order by score desc, joined_at loop
    rk := rk + 1; win := mx > 0 and pl.score = mx;
    bonus := case when win then (cfg->>'ptWin')::int else 0 end;
    perform o_add(pl.user_id, pl.bw + bonus, r.mode);
    f := o_drop(pl.user_id, (g_orden()->'drop'->>r.mode)::float);
    update o_profile set games = games + 1, wins = wins + (case when win then 1 else 0 end) where user_id = pl.user_id;
    st := st || jsonb_build_object('id', pl.user_id, 'name', pl.name, 'rank', rk, 'score', pl.score, 'win', win, 'bw', pl.bw + bonus, 'frag', f);
    insert into history (user_id, kind, data) values (pl.user_id, 'orden_ende', jsonb_build_object('code', r.code, 'mode', r.mode, 'punkte', pl.score, 'sieg', win, 'bw', pl.bw + bonus, 'frag', f));
  end loop;
  update o_rooms set status = 'ended', phase = null, deadline = null, ended_at = now(), updated_at = now(),
    final = jsonb_build_object('standings', st, 'tie', nw > 1) where id = r.id;
end $$;

create or replace function public.o_advance(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; on_ int;
begin
  select * into r from o_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'reveal' then return; end if;
  select count(*) into on_ from o_online_ids(p_room);
  if r.round + 1 >= r.rounds_total or on_ < 2 then perform o_end(p_room); return; end if;
  perform o_riss_round(p_room, r.round + 1);
end $$;

-- ---------- Zeitsteuerung (bei jeder Anfrage) ----------
create or replace function public.o_tick(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms; cfg jsonb; need int; done int; late boolean;
begin
  select * into r from o_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  cfg := o_cfg(r.mode);
  late := now() > r.deadline + make_interval(secs => (cfg->>'grace')::int);
  select count(*) into need from o_online_ids(p_room);
  if r.phase in ('h1','h2') then
    select count(distinct user_id) into done from o_posts where room_id = p_room and round = r.round and kind = 'hint' and sub = (case when r.phase = 'h1' then 1 else 2 end) and user_id in (select o_online_ids(p_room));
    if late or (need > 0 and done >= need) then
      update o_rooms set phase = case when r.phase = 'h1' then 'h2' else 'vote' end,
        deadline = now() + make_interval(secs => (cfg->>(case when r.phase = 'h1' then 'hintSec' else 'voteSec' end))::int), updated_at = now() where id = p_room;
    end if;
  elsif r.phase = 'ermitteln' then
    if late then update o_rooms set phase = 'vote', deadline = now() + make_interval(secs => (cfg->>'voteSec')::int), updated_at = now() where id = p_room; end if;
  elsif r.phase = 'vote' then
    select count(*) into done from o_votes where room_id = p_room and round = r.round and user_id in (select o_online_ids(p_room));
    if late or (need > 0 and done >= need) then
      if r.mode = 'riss' then perform o_riss_reveal(p_room); else perform o_kb_reveal(p_room); end if;
    end if;
  elsif r.phase = 'reveal' and now() > r.deadline then
    perform o_advance(p_room);
  end if;
end $$;

create or replace function public.api_o_state(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Nicht angemeldet'; end if;
  if not exists (select 1 from o_players where room_id = r.id and user_id = uid) then raise exception 'Du bist nicht in diesem Raum'; end if;
  update o_players set last_seen = now() where room_id = r.id and user_id = uid;
  perform o_tick(r.id);
  select * into r from o_rooms where id = r.id;
  return o_state(r, uid);
end $$;

-- Spielleiter: Ermittlung früher beenden oder nach der Auflösung weiter
create or replace function public.api_o_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row();
begin
  if r.status = 'playing' and (a->>'round')::int = r.round and r.host = p.id then
    if r.phase = 'reveal' then perform o_advance(r.id);
    elsif r.phase = 'ermitteln' and a->>'phase' = 'ermitteln' then
      update o_rooms set phase = 'vote', deadline = now() + make_interval(secs => (o_cfg('kb')->>'voteSec')::int), updated_at = now() where id = r.id;
    end if;
  end if;
  select * into r from o_rooms where id = r.id;
  return o_state(r, p.id);
end $$;

-- ---------- Echos ----------
create or replace function public.e_week() returns date language sql stable as $$ select date_trunc('week', now())::date $$;
-- Richtige Tür eines Ortes: wechselt jede Woche
create or replace function public.e_door(p_place int, p_week date) returns int language sql immutable as $$ select abs(hashtext('echo-' || p_place || '-' || p_week::text)) % 3 $$;
create or replace function public.e_text(e public.e_echos) returns text language sql stable security definer set search_path = public as $$
  select (case when e.verb = 'nimm' then 'Nimm ' else 'Meide ' end) || (select doors->>e.door from e_places where id = e.place_id) || '.' || case when e.extra <> '' then ' ' || e.extra else '' end $$;
create or replace function public.e_place_at(p_zone int, p_pos int) returns public.e_places language sql stable security definer set search_path = public as $$ select * from e_places where zone = p_zone and ord = p_pos $$;

-- Echos für einen Ort auswählen: bis zu 3 frische von anderen, dazu 1 verblasstes aus früheren Wochen
create or replace function public.e_pick(p_place int, p_uid uuid) returns bigint[] language sql volatile security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from (
    (select id from e_echos where place_id = p_place and week = e_week() and user_id <> p_uid order by random() limit (g_orden()->'echo'->>'show')::int)
    union all
    (select id from e_echos where place_id = p_place and week < e_week() and user_id <> p_uid order by created_at desc limit 1)) q $$;

create or replace function public.e_view(j public.e_journeys) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pl e_places; total int; o o_profile;
begin
  select * into o from o_profile where user_id = j.user_id;
  select count(*) into total from e_places where zone = j.zone;
  pl := e_place_at(j.zone, j.pos);
  return jsonb_build_object('id', j.id, 'zone', j.zone, 'side', j.side, 'pos', j.pos, 'total', total, 'status', j.status, 'res', j.last_res,
    'place', case when j.status = 'active' then jsonb_build_object('id', pl.id, 'name', pl.name, 'text', pl.text, 'doors', pl.doors) end,
    'echos', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'text', e_text(e), 'faded', e.week < e_week()) order by e.week desc, e.id), '[]') from e_echos e where e.id = any(j.shown)),
    'canEcho', case when j.last_passed is not null and not exists (select 1 from e_echos where place_id = j.last_passed and user_id = j.user_id and week = e_week())
      then (select jsonb_build_object('place', id, 'name', name, 'doors', doors) from e_places where id = j.last_passed) end,
    'extras', (g_orden()->'echo'->'extras') || case when coalesce(o.rang, 0) >= 3 then g_orden()->'echo'->'extrasHueter' else '[]' end);
end $$;

create or replace function public.api_e_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); z int := coalesce((a->>'zone')::int, 1); j e_journeys; pl e_places;
begin
  if not exists (select 1 from e_places where zone = z) then raise exception 'Diese Zone gibt es nicht'; end if;
  if z = 2 and o.rang < 2 then raise exception 'Das Innere öffnet sich erst ab dem Rang Seher'; end if;
  if (select count(*) from e_journeys where user_id = o.user_id and started_at > now() - interval '1 minute') >= 6 then raise exception 'Atme kurz durch. Gleich geht es weiter.'; end if;
  update e_journeys set status = 'aborted', updated_at = now() where user_id = o.user_id and status = 'active';
  pl := e_place_at(z, 1);
  insert into e_journeys (user_id, zone, side, week, shown) values (o.user_id, z,
    case when random() < (g_orden()->'echo'->>'lichtShare')::float then 'licht' else 'schatten' end, e_week(), e_pick(pl.id, o.user_id)) returning * into j;
  return e_view(j);
end $$;

create or replace function public.api_e_state(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); j e_journeys;
begin
  select * into j from e_journeys where user_id = o.user_id order by id desc limit 1;
  if not found then return jsonb_build_object('none', true); end if;
  return e_view(j);
end $$;

-- Tür wählen. Vorher markierte Echos = „Ich glaube, das ist eine Lüge“.
create or replace function public.api_e_choose(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); j e_journeys; pl e_places; door int := (a->>'door')::int; ok int; cfg jsonb := g_orden()->'echo'; e e_echos; flagged boolean; truth boolean; followed boolean;
  res jsonb := '[]'; gain int := 0; total int; first boolean := false; nxt e_places; f int; zdone boolean := false;
begin
  select * into j from e_journeys where id = (a->>'id')::bigint and user_id = o.user_id for update;
  if not found then raise exception 'Reise nicht gefunden'; end if;
  if j.status <> 'active' or (a->>'pos')::int is distinct from j.pos then return e_view(j) || '{"dup":true}'; end if;
  if door is null or door not between 0 and 2 then raise exception 'Bitte eine Tür wählen'; end if;
  pl := e_place_at(j.zone, j.pos);
  ok := e_door(pl.id, e_week());
  -- Echos auswerten: Wahrheit gilt für die Tür DIESER Woche
  for e in select * from e_echos where id = any(j.shown) for update loop
    flagged := coalesce(a->'flags', '[]') @> to_jsonb(e.id);
    truth := (e.verb = 'nimm' and e.door = ok) or (e.verb = 'meide' and e.door <> ok);
    followed := (e.verb = 'nimm' and door = e.door) or (e.verb = 'meide' and door <> e.door);
    insert into e_reads (echo_id, journey_id, user_id, flagged) values (e.id, j.id, o.user_id, flagged) on conflict do nothing;
    if flagged and not truth then gain := gain + (cfg->>'ptFlag')::int; end if;
    update e_echos set reads = reads + 1 where id = e.id;
    if not flagged and followed and e.earned < (cfg->>'authorCap')::int and e.week = e_week() and ((truth and e.side = 'licht') or (not truth and e.side = 'schatten')) then
      update e_echos set earned = earned + (cfg->>'ptAuthor')::int where id = e.id;
      perform o_add(e.user_id, (cfg->>'ptAuthor')::int, 'echo');
    end if;
    res := res || jsonb_build_object('id', e.id, 'truth', truth, 'side', e.side, 'flagged', flagged, 'faded', e.week < e_week());
  end loop;
  select count(*) into total from e_places where zone = j.zone;
  if door = ok then
    insert into e_passes (user_id, place_id, week) values (o.user_id, pl.id, e_week()) on conflict do nothing returning true into first;
    if first then gain := gain + (cfg->>'ptPass')::int; end if;
    if j.pos >= total then
      insert into e_done (user_id, zone, week) values (o.user_id, j.zone, e_week()) on conflict do nothing returning true into zdone;
      if zdone then gain := gain + (cfg->>'ptZone')::int; f := o_drop(o.user_id, (g_orden()->'drop'->>'zone')::float); end if;
      update e_journeys set status = 'done', last_passed = pl.id, shown = '{}', updated_at = now(),
        last_res = jsonb_build_object('ok', true, 'door', door, 'right', ok, 'place', pl.name, 'echos', res, 'gain', gain, 'zone', true, 'frag', f) where id = j.id returning * into j;
    else
      nxt := e_place_at(j.zone, j.pos + 1);
      update e_journeys set pos = pos + 1, last_passed = pl.id, shown = e_pick(nxt.id, o.user_id), updated_at = now(),
        last_res = jsonb_build_object('ok', true, 'door', door, 'right', ok, 'place', pl.name, 'echos', res, 'gain', gain) where id = j.id returning * into j;
    end if;
  else
    update e_journeys set status = 'fallen', last_passed = null, shown = '{}', updated_at = now(),
      last_res = jsonb_build_object('ok', false, 'door', door, 'place', pl.name, 'echos', res, 'gain', gain) where id = j.id returning * into j;
  end if;
  perform o_add(o.user_id, gain, 'echo');
  return e_view(j);
end $$;

-- Eigenes Echo hinterlassen (nur am gerade geschafften Ort, einmal pro Ort und Woche, nur aus Bausteinen)
create or replace function public.api_e_echo(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); j e_journeys; ex text := coalesce(a->>'extra', ''); allowed jsonb;
begin
  select * into j from e_journeys where id = (a->>'id')::bigint and user_id = o.user_id for update;
  if not found then raise exception 'Reise nicht gefunden'; end if;
  if j.last_passed is null then raise exception 'Du kannst nur an einem Ort ein Echo hinterlassen, den du gerade geschafft hast'; end if;
  if a->>'verb' not in ('nimm','meide') then raise exception 'Ungültiges Echo'; end if;
  if (a->>'door')::int is null or (a->>'door')::int not between 0 and 2 then raise exception 'Ungültige Tür'; end if;
  allowed := (g_orden()->'echo'->'extras') || case when o.rang >= 3 then g_orden()->'echo'->'extrasHueter' else '[]' end;
  if not allowed @> to_jsonb(ex) then raise exception 'Diesen Baustein kennst du noch nicht'; end if;
  insert into e_echos (place_id, user_id, week, side, verb, door, extra) values (j.last_passed, o.user_id, e_week(), j.side, a->>'verb', (a->>'door')::int, ex)
    on conflict (place_id, user_id, week) do nothing;
  return e_view(j) || jsonb_build_object('left', true);
end $$;

-- RLS-Hilfsfunktion freigeben (admin_secure gibt sonst nur api_* frei)
create or replace function public.admin_secure() returns void language plpgsql as $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname like 'api\_%' or f.proname in ('is_room_member', 's_is_member', 'o_is_member') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

-- ---------- Rätsel-Lösungen (nur Hash) ----------
insert into public.o_riddles (nr, hash) values
 (1, md5('SEHEN')), (2, md5('SPIEGEL')), (3, md5('SCHATTEN')), (4, md5('333'))
on conflict (nr) do update set hash = excluded.hash;

-- ---------- Inhalte: Riss-Szenen ----------
insert into public.r_scenes (title, tpl, slots) values
 ('Das Café am Abend', 'Ein kleines Café kurz vor Ladenschluss. Eine Frau im {0} Mantel liest ein Buch über {1}. Die Uhr über der Theke zeigt {2}. Im Fenster hängt ein Schild: „{3}“. Unter dem Tisch am Fenster schläft {4}. Draußen {5}.',
  '[["roten","blauen","grünen"],["Pilze","Sterne","Träume"],["21:40","19:15","23:05"],["Geschlossen","Gleich zurück","Heute Ruhetag"],["ein Hund","eine Katze","ein Fuchs"],["regnet es","schneit es","ist es neblig"]]'),
 ('Der Bahnsteig', 'Gleis {0}, kurz nach Mitternacht. Auf der Anzeigetafel steht als Ziel „{1}“. Ein Mann mit {2} wartet allein. Neben ihm steht ein {3} Koffer. Aus dem Lautsprecher kommt {4}. Am Ende des Bahnsteigs flackert {5}.',
  '[["7","3","12"],["Nirgendwo","Endstation","Unbekannt"],["Hut","Kapuze","Sonnenbrille"],["gelber","schwarzer","silberner"],["leise Klaviermusik","ein Rauschen","eine Durchsage ohne Worte"],["eine Laterne","ein Automat","ein Notausgang-Schild"]]'),
 ('Das Kinderzimmer', 'Ein Kinderzimmer, aufgeräumt wie nie. Auf dem Bett sitzt ein {0}. An der Wand hängt ein Poster mit {1}. Auf dem Schreibtisch liegt {2}. Die Nachttischlampe leuchtet {3}. Das Fenster ist {4}. Auf dem Boden liegt {5}.',
  '[["Teddybär","Stoffhase","Plüschdrache"],["einem Astronauten","einem Leuchtturm","einem Dinosaurier"],["ein Kompass","eine Taschenlampe","ein Kartenspiel"],["grün","orange","violett"],["einen Spalt offen","verriegelt","beschlagen"],["ein einzelner Schuh","eine Murmel","ein zerknülltes Foto"]]'),
 ('Der Supermarkt in der Nacht', 'Ein Supermarkt mitten in der Nacht, alle Lichter an, niemand da. Im Gang {0} rollt ein Einkaufswagen von allein. Aus den Lautsprechern spielt {1}. An der Kasse liegt {2}. Das Angebot des Tages: {3}. Die Kühltruhen {4}. Über dem Ausgang hängt {5}.',
  '[["mit den Konserven","mit dem Brot","mit den Getränken"],["Weihnachtsmusik","ein Wiegenlied","Meeresrauschen"],["ein leerer Kassenbon","ein Schlüsselbund","eine Postkarte"],["Kerzen","Regenschirme","Spiegel"],["summen","sind abgetaut","sind leer"],["eine Uhr ohne Zeiger","ein alter Kalender","ein Vogelkäfig"]]'),
 ('Das Hallenbad', 'Ein Hallenbad bei Nacht. Das Wasser ist {0} und völlig still. Auf dem Sprungturm liegt {1}. Am Beckenrand liegt {2}. Die Wanduhr zeigt {3}. Durch die Glasdecke sieht man {4}. Irgendwo tropft {5}.',
  '[["glasklar","trüb","leuchtend"],["ein Handtuch","eine Taucherbrille","eine Trillerpfeife"],["ein Schwimmring","eine Badekappe","ein nasses Buch"],["4:44","2:22","5:55"],["den Vollmond","Sterne","nur Schwärze"],["ein Wasserhahn","die Decke","eine Dusche"]]'),
 ('Die Bibliothek', 'Eine alte Bibliothek. Auf dem Lesetisch liegt ein aufgeschlagenes Buch mit dem Titel „{0}“. Daneben steht eine Tasse {1}. Die Leselampe hat einen {2} Schirm. Im Regal fehlt {3}. Auf der Fensterbank sitzt {4}. An der Tür hängt {5}.',
  '[["Die Rückkehr","Das Schweigen","Der Riss"],["Tee","Kakao","Kaffee"],["grünen","goldenen","roten"],["ein einziges Buch","eine ganze Reihe","der Atlas"],["eine Eule","eine Krähe","eine Taube"],["ein Mantel","ein Schlüssel","ein Zettel"]]'),
 ('Die Tankstelle', 'Eine Tankstelle an der Landstraße, kurz vor Sonnenaufgang. An Zapfsäule {0} steht ein {1}. Im Shop läuft im Radio {2}. Auf dem Tresen steht {3}. Super kostet {4} Euro. Am Himmel {5}.',
  '[["2","4","6"],["Wohnmobil","Traktor","Taxi"],["ein Wetterbericht","ein Schlager","eine Nachrichtensendung"],["ein Glas Gummibärchen","eine Spendendose","ein Kaktus"],["1,79","1,99","2,49"],["zieht ein Flugzeug vorbei","kreisen Vögel","steht noch der Mond"]]'),
 ('Der Wald im Nebel', 'Ein Wald im Morgennebel. Auf einem Baumstumpf liegt {0}. Zwischen den Bäumen steht {1}. Ein Pfad führt zu {2}. In der Ferne ruft {3}. Der Boden ist bedeckt mit {4}. An einem Ast hängt {5}.',
  '[["ein Fernglas","ein Brief","ein Apfel"],["ein Hirsch","ein Reh","ein Wildschwein"],["einer Hütte","einem See","einer Lichtung"],["ein Kuckuck","eine Eule","ein Specht"],["Moos","Laub","Schnee"],["eine Laterne","ein Windspiel","ein Schal"]]'),
 ('Das Treppenhaus', 'Ein Treppenhaus in einem Altbau. Auf der Fußmatte im {0} Stock steht „{1}“. Vor der Tür stehen {2}. Das Licht {3}. An der Wand klebt {4}. Von oben hört man {5}.',
  '[["ersten","dritten","fünften"],["Willkommen","Geh weg","Zuhause"],["Gummistiefel","Pantoffeln","Turnschuhe"],["flackert","ist aus","brennt hell"],["ein Zettel über eine vermisste Katze","ein Kaugummi","ein Aufkleber mit einem Auge"],["Klaviermusik","Schritte","ein Baby"]]'),
 ('Der Strand bei Ebbe', 'Ein leerer Strand bei Ebbe. Im Sand steht {0}. Ein Drachen in Form {1} hängt am Himmel. Am Wasser liegt {2}. Ein Schild warnt vor {3}. Der Himmel ist {4}. In der Ferne sieht man {5}.',
  '[["eine Sandburg","ein Liegestuhl","ein Sonnenschirm"],["eines Fisches","eines Vogels","eines Sterns"],["eine Flaschenpost","ein Seestern","ein Turnschuh"],["Quallen","Strömung","Möwen"],["wolkenlos","bedeckt","glutrot"],["einen Leuchtturm","ein Schiff","eine Insel"]]'),
 ('Das Büro am Sonntag', 'Ein Großraumbüro am Sonntag. Auf Platz {0} läuft noch ein Bildschirm. Darauf steht „{1}“. Neben der Tastatur liegt {2}. Die Pflanze in der Ecke ist {3}. Der Wasserspender {4}. Am Whiteboard steht „{5}“.',
  '[["14","27","3"],["Bitte warten","Fehler","Hallo?"],["eine Brille","ein halbes Sandwich","ein Stressball"],["vertrocknet","aus Plastik","riesig"],["blubbert","ist leer","tropft"],["Montag fällt aus","Wer bist du?","Nicht vergessen"]]'),
 ('Die Kirmes nach Feierabend', 'Ein Rummelplatz nach Feierabend. Das Riesenrad steht still, eine Gondel ist {0}. Am Losstand gibt es als Hauptgewinn {1}. Es riecht nach {2}. Ein Clown-Schild zeigt {3}. Das Karussell hat {4}. Aus dem Geisterhaus kommt {5}.',
  '[["beleuchtet","offen","verschwunden"],["einen Riesenteddy","ein Goldfischglas","ein Fahrrad"],["gebrannten Mandeln","Zuckerwatte","Popcorn"],["nach links","nach oben","auf dich"],["Pferde","Schwäne","Drachen"],["Lachen","Musik","Licht"]]')
on conflict (title) do update set tpl = excluded.tpl, slots = excluded.slots;

-- ---------- Inhalte: Kaninchenbau-Fälle (je drei mögliche Wahrheiten mit eigenen Spuren) ----------
insert into public.kb_cases (title, text, truths) values
 ('Die Uhren von Tübingen', 'Seit drei Nächten bleiben in der Tübinger Altstadt alle Uhren um 3:33 stehen – Kirchturm, Küchenuhren, sogar Handys zeigen kurz die falsche Zeit. Am Morgen laufen sie weiter, als wäre nichts gewesen.', '[
  {"kat":"Natürlich","titel":"Schwankung im Stromnetz","story":"Ein beschädigtes Umspannwerk schaltet jede Nacht um 3:33 für Sekunden ab, wenn die Stadtwerke automatisch umschalten. Uhren am Strom setzen aus, Handys zeigen dabei die Zeit eines neu startenden Funkmasts. Langweilig – aber wahr.",
   "clues":["Ein Nachtbäcker erzählt: Kurz nach halb vier flackert jedes Mal das Licht in der Backstube.","Im Wartungsplan der Stadtwerke steht ein nächtlicher Umschalttest – die Uhrzeit ist geschwärzt.","Mechanische Uhren mit Feder laufen normal weiter. Nur Uhren am Strom bleiben stehen.","Ein Elektriker hat im Umspannwerk an der Neckarhalde Brandspuren gesehen.","Am Stadtrand, wo ein anderes Netz anliegt, passiert nichts.","Handys zeigen kurz die Zeit eines Funkmasts, der gerade neu startet."]},
  {"kat":"Menschlich","titel":"Ein heimliches Experiment","story":"Studierende eines Elektrotechnik-Labors testen nachts einen selbstgebauten Sender, der Funkuhren überschreibt. Sie wollten nur sehen, ob es geht – und haben die halbe Altstadt erwischt.",
   "clues":["Auf dem Dach eines Uni-Gebäudes steht seit einer Woche eine seltsame Antenne.","Ein Student wurde nachts mit Laptop und Kabeln auf der Neckarbrücke gesehen.","In einem Forum fragt jemand, wie stark ein Signal sein muss, um Funkuhren zu überschreiben.","Die Störung reicht genau so weit wie ein Sender mit 500 Metern Reichweite.","Am Wochenende, wenn das Labor zu ist, blieben die Uhren nicht stehen.","Ein Zettel im Müll: „Versuch 3 – hat geklappt!!“"]},
  {"kat":"Unerklärlich","titel":"Ein Riss in der Zeit","story":"Niemand findet eine Ursache. Messgeräte zeigen um 3:33 für genau 33 Sekunden gar keine Zeit an – als würde die Altstadt kurz aus der Zeit fallen. Ob es aufhört, weiß keiner.",
   "clues":["Eine Kerze, die um halb vier brannte, war am Morgen kürzer, als es möglich wäre.","Mehrere Menschen träumten in derselben Nacht denselben Traum von einem stillen Fluss.","Auch eine Sanduhr auf einem Fensterbrett stand still – der Sand hing in der Luft.","Die Hunde in der Altstadt bellen jede Nacht genau eine Minute vorher.","Ein Foto aus dieser Minute zeigt die Stiftskirche doppelt, leicht verschoben.","Die Störung hat keine feste Grenze, sie wandert jede Nacht ein Stück."]}]'),
 ('Die Krähen vom Marktplatz', 'Jeden Abend landen Hunderte Krähen auf dem Marktplatz, sitzen fünf Minuten völlig still und fliegen dann alle gleichzeitig in dieselbe Richtung davon.', '[
  {"kat":"Natürlich","titel":"Neuer Schlafplatz","story":"Die Krähen sammeln sich vor dem Flug zu ihrem Winterschlafplatz – bei Rabenvögeln ganz normal. Mitten in der Stadt passiert es nur, weil ihr alter Schlafplatz gerodet wurde.",
   "clues":["Am Stadtrand wurde letzten Monat ein großes Wäldchen gerodet.","Ein Vogelkundler sagt: Krähen sammeln sich im Winter oft gemeinsam vor dem Schlafen.","Die Richtung, in die sie fliegen, zeigt genau auf ein neues Waldstück.","Es beginnt immer etwa 20 Minuten nach Sonnenuntergang – und verschiebt sich mit ihm.","Aus anderen Städten gibt es Videos vom gleichen Verhalten.","Zwischen den Krähen sitzen Dohlen, die das sonst auch machen."]},
  {"kat":"Menschlich","titel":"Ein Trick für Klicks","story":"Ein Café-Besitzer streut seit Wochen heimlich Futter mit Lockstoff, damit Touristen ein Spektakel filmen. Die Stille ist nur das Warten aufs Futter.",
   "clues":["Unter den Bänken liegen kleine Körner, die nicht von hier stammen.","Ein Café am Markt hat seine Follower in einem Monat verdreifacht.","Jemand sah nachts einen Mann mit einem großen Sack über den Platz gehen.","Die Krähen schauen immer zur selben Hauswand.","An der Café-Tür hängt ein Zettel: „Abendspektakel – Plätze reservieren!“","Nach einem Regen, als die Körner weggespült waren, kamen sie einen Abend nicht."]},
  {"kat":"Unerklärlich","titel":"Eine Botschaft","story":"Von oben ergibt die Formation der Krähen jeden Abend ein Zeichen, und sie fliegen jeden Abend ein Stück weiter. Wer es gesehen hat, vergisst es nicht. Was es bedeutet, weiß niemand.",
   "clues":["Eine Drohnenaufnahme zeigt die Krähen in Form eines Auges.","Jeden Abend zeigt ihre Flugrichtung genau auf einen anderen Kirchturm.","Eine alte Stadtchronik berichtet schon 1666 von „stillen Vögeln“.","Wer die fünf Minuten zusieht, verliert danach das Zeitgefühl.","Keine der Krähen hinterlässt Federn oder Spuren auf dem Platz.","Die Krähen landen exakt, als würden sie Plätze auf einem Raster einnehmen."]}]'),
 ('Das Licht über dem Schönbuch', 'Seit einer Woche sehen Menschen über dem Schönbuch-Wald nachts ein langsames, oranges Licht. Es steht minutenlang still, teilt sich manchmal in drei und verschwindet ohne Geräusch.', '[
  {"kat":"Natürlich","titel":"Venus und Himmelslaternen","story":"Ein Teil der Sichtungen ist die helle Venus, die diese Woche tief steht. Der Rest sind Himmelslaternen einer Hochzeit, die drei Abende lang gefeiert wurde. Kein Geheimnis, nur ein schöner Zufall.",
   "clues":["Ein Astronom sagt: Venus steht diese Woche ungewöhnlich hell am Westhimmel.","Auf einem Feld am Waldrand liegen verbrannte Reste von Papierlaternen.","In einem Gasthof im Schönbuch wurde eine dreitägige Hochzeit gefeiert.","Die Lichter bewegten sich immer mit dem Wind.","An bewölkten Abenden sah niemand etwas.","Ein Video zeigt, wie ein Licht flackert und ausgeht – wie eine Flamme."]},
  {"kat":"Menschlich","titel":"Geheime Drohnentests","story":"Auf einem abgelegenen Gelände werden nachts neue Drohnen getestet, die sich in Formation teilen können. Die Behörden schweigen, weil der Test geheim ist.",
   "clues":["Ein Wanderer fand im Wald ein Absperrband ohne Aufschrift.","Die Flugsicherung zeigt für diese Nächte ein Sperrgebiet über dem Wald.","Ein Zeuge hörte ein leises, sehr hohes Summen.","Die drei Lichter hielten exakt denselben Abstand – wie programmiert.","Auf einem Parkplatz standen nachts Transporter mit verdeckten Kennzeichen.","Die Webseite einer Drohnenfirma aus der Region ist seit dieser Woche offline."]},
  {"kat":"Unerklärlich","titel":"Ein Besuch","story":"Das Licht reagiert auf Menschen: Es kommt näher, wenn man still ist, und verschwindet, wenn man filmt. Alle Zeugen erzählen dasselbe – und niemand kann es erklären.",
   "clues":["Mehrere Zeugen sagen, das Licht sei näher gekommen, als sie still wurden.","Alle Handys, die filmten, zeigen danach nur Rauschen.","Ein Förster fand eine kreisrunde Stelle, an der der Schnee geschmolzen war.","Kompassnadeln drehten sich unter dem Licht im Kreis.","Ein Kind malte das Licht, bevor es zum ersten Mal gesichtet wurde.","Die Tiere im Wald waren in diesen Nächten völlig still."]}]')
on conflict (title) do update set text = excluded.text, truths = excluded.truths;

-- ---------- Inhalte: Orte der Echos ----------
insert into public.e_places (id, zone, ord, name, text, doors) values
 (101, 1, 1, 'Die Schwelle', 'Ein endloser, gelblicher Flur. Teppich, Neonlicht, ein leises Summen. Vor dir teilt sich der Weg dreimal.', '["den linken Durchgang","den mittleren Durchgang","den rechten Durchgang"]'),
 (102, 1, 2, 'Das Wartezimmer', 'Stühle, eine Topfpflanze, eine Nummer auf der Anzeige, die nie aufgerufen wird. Drei Türen ohne Schild.', '["die Tür neben der Pflanze","die Tür hinter dem Empfang","die Tür mit dem Fenster"]'),
 (103, 1, 3, 'Die Treppe ohne Ende', 'Eine Treppe, die nach oben und nach unten gleich aussieht. Auf jedem Absatz dieselbe Nummer.', '["den Weg nach oben","den Weg nach unten","die Tür am Absatz"]'),
 (104, 1, 4, 'Das Schwimmbad bei Nacht', 'Gekachelte Hallen, stilles Wasser. Das Echo deiner Schritte kommt zu spät zurück.', '["den Sprungturm","die Umkleide","den Tunnel unter Wasser"]'),
 (105, 1, 5, 'Die Bibliothek der ungelesenen Bücher', 'Regale bis zur Decke. Jedes Buch trägt deinen Namen auf dem Rücken.', '["das rote Regal","die Wendeltreppe","den Leseraum"]'),
 (106, 1, 6, 'Der Bahnsteig', 'Ein Zug steht mit offenen Türen. Die Anzeigetafel zeigt drei Ziele, die es nicht gibt.', '["den Zug nach Gestern","den Zug nach Nirgendwo","den Ausgang"]'),
 (107, 1, 7, 'Der Spielplatz im Nebel', 'Eine Schaukel bewegt sich leise. Niemand ist da.', '["die Rutsche","das Klettergerüst","das Tor im Zaun"]'),
 (108, 1, 8, 'Der Spiegelsaal', 'Hunderte Spiegel, und in keinem bist du ganz gleich. In den Boden ist ein Wort geritzt: LEGEIPS.', '["den ersten Spiegel","den zerbrochenen Spiegel","den blinden Spiegel"]'),
 (201, 2, 1, 'Der Garten der Erinnerung', 'Blumen, die nach Orten aus deiner Kindheit riechen.', '["den Weg aus Kies","die Hecke","das Gewächshaus"]'),
 (202, 2, 2, 'Die Halle der Stimmen', 'Jede Wand flüstert etwas, das du einmal gesagt hast.', '["die leise Wand","die laute Wand","die stumme Wand"]'),
 (203, 2, 3, 'Der Raum ohne Schatten', 'Licht von überall. Du wirfst keinen Schatten mehr.', '["die Lichtquelle","die dunkle Ecke","den Boden"]'),
 (204, 2, 4, 'Das Observatorium', 'Ein Teleskop zeigt nicht den Himmel, sondern dich – von oben.', '["das Teleskop","die Kuppel","die Sternkarte"]'),
 (205, 2, 5, 'Die Brücke aus Klang', 'Jeder Schritt ist ein Ton. Falsche Töne tragen nicht.', '["den tiefen Ton","den hellen Ton","die Stille"]'),
 (206, 2, 6, 'Das Herz', 'Ein pulsierendes Licht. Drei Wege führen hinein.', '["den Weg des Zweifels","den Weg des Vertrauens","den Weg der Stille"]')
on conflict (id) do update set name = excluded.name, text = excluded.text, doors = excluded.doors;

select public.admin_secure();
