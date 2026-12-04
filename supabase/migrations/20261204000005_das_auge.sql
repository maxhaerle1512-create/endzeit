-- =====================================================================
-- Migration 8: Modus „Verschwörungstheorien“ mit eigener Basis „DAS AUGE“
-- - Eigene Währung (Indizien), eigener Shop, eigene Basis. Teilt nichts mit Bunker oder Erwachen.
-- - Mehrspieler nutzt die Raum-Technik des Erwachen-Modus (s_rooms.mode = 'auge').
-- - Einzelspieler: Wertung gegen die Community-Einordnung (Bayes-Mischung mit Faktenlage).
-- =====================================================================

-- ---------- Theorien ----------
create table if not exists public.c_theories (
  id         text primary key,
  title      text not null,
  cat        text not null,
  expert     smallint not null check (expert between 0 and 5),   -- 0 = S (Fakt) … 5 = F (absurd)
  claim      text not null,                                        -- Ich-Stimme, im Spiel „Es wird behauptet:“
  check_text text not null,                                        -- „Was dran ist“
  image_url  text,                                                 -- optional: echtes Bild (sonst gezeichnete Akte)
  sort       int not null default 0,
  active     boolean not null default true
);
-- Community-Einordnungen: pro Person und Theorie zählt nur die erste Stimme
create table if not exists public.c_votes (
  theory_id  text not null references public.c_theories(id) on delete cascade,
  user_id    uuid not null references public.players(id) on delete cascade,
  tier       smallint not null check (tier between 0 and 5),
  src        text not null default 'solo',
  created_at timestamptz not null default now(),
  primary key (theory_id, user_id)
);
-- Basis „Das Auge“
create table if not exists public.c_profile (
  user_id    uuid primary key references public.players(id) on delete cascade,
  indizien   integer not null default 0 check (indizien >= 0),
  lvl        jsonb not null default '{}',
  own        jsonb not null default '[]',
  eq         jsonb not null default '{"mus":"","fx":{}}',
  games      integer not null default 0,
  wins       integer not null default 0,
  rounds_won integer not null default 0,
  solo_runs  integer not null default 0,
  solo_best  integer not null default 0,
  updated_at timestamptz not null default now()
);
-- Einzelspieler-Läufe (Stapel und Position liegen auf dem Server)
create table if not exists public.c_solo (
  id         bigserial primary key,
  user_id    uuid not null references public.players(id) on delete cascade,
  deck       text[] not null,
  fresh      boolean[] not null,          -- Theorie für diese Person neu? (Wiederholungen geben halbe Punkte)
  pos        int not null default 0,
  score      int not null default 0,
  streak     int not null default 0,
  indizien   int not null default 0,
  status     text not null default 'playing' check (status in ('playing','ended','aborted')),
  log        jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists c_solo_user on public.c_solo(user_id, created_at desc);
create index if not exists c_votes_user on public.c_votes(user_id);

alter table public.c_theories enable row level security;
alter table public.c_votes    enable row level security;
alter table public.c_profile  enable row level security;
alter table public.c_solo     enable row level security;
drop policy if exists cp_own on public.c_profile; create policy cp_own on public.c_profile for select to authenticated using (user_id = auth.uid());
grant select on public.c_profile to authenticated;
revoke insert, update, delete on public.c_theories, public.c_votes, public.c_profile, public.c_solo from anon, authenticated;

-- ---------- Mehrspieler: Erwachen-Räume um den Modus erweitern ----------
alter table public.s_rooms   add column if not exists mode   text not null default 'erwachen';
alter table public.s_rooms   add column if not exists target int  not null default 0;        -- Punkteziel (nur Auge)
alter table public.s_rooms   add column if not exists cdeck  text[] not null default '{}';   -- Theorien in Spielreihenfolge
do $$ begin
  alter table public.s_rooms add constraint s_rooms_mode check (mode in ('erwachen','auge'));
exception when duplicate_object then null; end $$;
alter table public.s_answers add column if not exists tier smallint check (tier between 0 and 5);

-- ---------- Regeln ----------
create or replace function public.g_cp() returns jsonb language sql immutable as $$ select '{
  "minPlayers": 3, "maxPlayers": 8, "target": 3, "targetMin": 2, "targetMax": 5, "maxCycles": 3,
  "writeSec": 75, "judgeSec": 60, "revealSec": 16, "grace": 3,
  "indAnswer": 10, "indWin": 25, "indJudge": 5, "indMatch": 40, "indTie": 20,
  "soloLen": 10, "k": 5, "minVotes": 8,
  "tiers": ["S","A","B","C","D","F"],
  "tierNames": ["Praktisch bewiesen","Sehr plausibel","Könnte sein","Unwahrscheinlich","Sehr unwahrscheinlich","Reine Erfindung"]
}'::jsonb $$;

create or replace function public.g_cshop() returns jsonb language sql immutable as $$ select '{
 "gad": {
  "monitor":     {"n":"Überwachungs-Bildschirme", "p":[30,200,900,3000,9000]},
  "faden":       {"n":"Rote-Faden-Netz",          "p":[45,500,2500]},
  "akten":       {"n":"Aktenschränke",            "p":[70,700,3500]},
  "pinnwand":    {"n":"Beweis-Pinnwand",          "p":[120,1200,6000]},
  "kamera":      {"n":"Kamera-Auge",              "p":[300,2500]},
  "enthuellung": {"n":"Die Große Enthüllung",     "p":[30000], "need":{"monitor":5,"faden":3,"pinnwand":3}},
  "allsehend":   {"n":"Das Allsehende Auge",      "p":[120000], "need":{"enthuellung":1,"akten":3,"kamera":2}}
 },
 "mus": {
  "c_paranoia": {"n":"Paranoia-Drone",    "p":30},
  "c_akten":    {"n":"Aktenkeller-Loop",  "p":400},
  "c_neon":     {"n":"Neon-Rot-Melodie",  "p":1200},
  "c_funk":     {"n":"Abgehörter Funk",   "p":2500},
  "c_lux":      {"n":"Symphonie der Akten","p":60000}
 },
 "fx": {
  "leucht":   {"n":"Leuchtende Fäden",     "p":50},
  "flackern": {"n":"Bildschirm-Flackern",  "p":600},
  "rauschen": {"n":"Bildrauschen",         "p":900},
  "zoom":     {"n":"Zoom-Effekt",          "p":1500},
  "lupe":     {"n":"Vergrößerungsglas-Puls","p":3000}
 }
}'::jsonb $$;

-- ---------- Profil ----------
create or replace function public.c_me() returns public.c_profile language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); s c_profile;
begin
  select * into s from c_profile where user_id = p.id for no key update;
  if not found then insert into c_profile (user_id) values (p.id) returning * into s; end if;
  return s;
end $$;
-- Ausbau in Prozent („Enthüllung“)
create or replace function public.c_erl(s public.c_profile) returns int language sql stable as $$
  select round(100.0 * (
    coalesce((select sum(least(coalesce((s.lvl->>k)::int, 0), jsonb_array_length(v->'p'))) from jsonb_each(public.g_cshop()->'gad') e(k, v)), 0)
    + coalesce(jsonb_array_length(s.own), 0)) /
    ((select sum(jsonb_array_length(v->'p')) from jsonb_each(public.g_cshop()->'gad') e(k, v))
     + (select count(*) from jsonb_object_keys(public.g_cshop()->'mus')) + (select count(*) from jsonb_object_keys(public.g_cshop()->'fx'))))::int $$;
create or replace function public.c_view(s public.c_profile) returns jsonb language sql stable as $$
  select jsonb_build_object('indizien', s.indizien, 'lvl', s.lvl, 'own', s.own, 'eq', s.eq, 'games', s.games, 'wins', s.wins, 'roundsWon', s.rounds_won,
    'soloRuns', s.solo_runs, 'soloBest', s.solo_best, 'erl', public.c_erl(s), 'shop', public.g_cshop(), 'rules', public.g_cp(),
    'theories', (select count(*) from c_theories where active),
    'rated', (select count(*) from c_votes where user_id = s.user_id)) $$;

create or replace function public.api_c_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s c_profile := c_me();
begin
  return c_view(s) || jsonb_build_object(
    'active', (select r.code from s_rooms r join s_players sp on sp.room_id = r.id
      where sp.user_id = s.user_id and r.mode = 'auge' and r.status in ('lobby','playing') and r.updated_at > now() - interval '2 hours' order by r.updated_at desc limit 1),
    'solo', (select id from c_solo where user_id = s.user_id and status = 'playing' and updated_at > now() - interval '2 hours' order by id desc limit 1));
end $$;

create or replace function public.api_c_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s c_profile := c_me(); sh jsonb := g_cshop(); id text := a->>'id'; act text := a->>'act'; cur int; price int; nd record;
begin
  if act = 'buy' then
    if sh->'gad' ? id then
      cur := coalesce((s.lvl->>id)::int, 0);
      if a ? 'expect' and (a->>'expect')::int <> cur then return c_view(s) || '{"dup":true}'; end if;
      if cur >= jsonb_array_length(sh->'gad'->id->'p') then raise exception 'Höchste Stufe erreicht'; end if;
      for nd in select key, value::int v from jsonb_each_text(coalesce(sh->'gad'->id->'need', '{}')) loop
        if coalesce((s.lvl->>nd.key)::int, 0) < nd.v then raise exception 'Voraussetzung fehlt: % Stufe %', sh->'gad'->nd.key->>'n', nd.v; end if;
      end loop;
      price := (sh->'gad'->id->'p'->>cur)::int;
      if s.indizien < price then raise exception 'Nicht genug Indizien'; end if;
      s.indizien := s.indizien - price; s.lvl := jsonb_set(s.lvl, array[id], to_jsonb(cur + 1));
    elsif sh->'mus' ? id or sh->'fx' ? id then
      if s.own ? id then return c_view(s) || '{"dup":true}'; end if;
      price := coalesce((sh->'mus'->id->>'p')::int, (sh->'fx'->id->>'p')::int);
      if s.indizien < price then raise exception 'Nicht genug Indizien'; end if;
      s.indizien := s.indizien - price; s.own := s.own || to_jsonb(id);
      if sh->'mus' ? id then s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(id)); else s.eq := jsonb_set(s.eq, array['fx', id], 'true'); end if;
    else raise exception 'Unbekannter Gegenstand'; end if;
    insert into history (user_id, kind, data) values (s.user_id, 'auge_kauf', jsonb_build_object('id', id, 'indizien', price));
  elsif act = 'music' then
    if coalesce(id, '') <> '' and not s.own ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(coalesce(id, '')));
  elsif act = 'fx' then
    if not s.own ? id or not sh->'fx' ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, array['fx', id], to_jsonb(not coalesce((s.eq->'fx'->>id)::boolean, false)));
  else raise exception 'Unbekannte Aktion'; end if;
  update c_profile set indizien = s.indizien, lvl = s.lvl, own = s.own, eq = s.eq, updated_at = now() where user_id = s.user_id;
  return c_view(s);
end $$;

-- ---------- Community-Wertung ----------
-- ref = (n·Mittelwert + k·Faktenlage) / (n + k). Wenig Stimmen → nah an der Faktenlage (Spaßmodus),
-- viele Stimmen → die Community entscheidet.
create or replace function public.c_comm(t text, ex uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', n, 'mean', case when n > 0 then round(m, 2) end,
    'ref', round((n * coalesce(m, 0) + (public.g_cp()->>'k')::numeric * e) / (n + (public.g_cp()->>'k')::numeric), 2),
    'dist', d, 'fun', n < (public.g_cp()->>'minVotes')::int)
  from (select count(v.tier)::int n, avg(v.tier)::numeric m, (select expert from c_theories where id = t) e,
          (select jsonb_agg(coalesce(c, 0) order by g) from generate_series(0, 5) g left join
             (select tier, count(*) c from c_votes where theory_id = t and user_id is distinct from ex group by tier) z on z.tier = g) d
        from c_votes v where v.theory_id = t and v.user_id is distinct from ex) x $$;

create or replace function public.c_theory_pub(t text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'title', title, 'cat', cat, 'claim', claim, 'img', image_url) from c_theories where id = t $$;
create or replace function public.c_theory_full(t text, ex uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  select c_theory_pub(t) || jsonb_build_object('expert', expert, 'check', check_text, 'comm', c_comm(t, ex)) from c_theories where id = t $$;

-- ---------- Einzelspieler ----------
create or replace function public.c_solo_view(g public.c_solo) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('run', g.id, 'pos', g.pos, 'len', array_length(g.deck, 1), 'score', g.score, 'streak', g.streak, 'indizien', g.indizien,
    'status', g.status, 'fresh', g.fresh[g.pos + 1],
    'theory', case when g.status = 'playing' then c_theory_pub(g.deck[g.pos + 1]) end,
    'log', case when g.status <> 'playing' then g.log end) $$;

create or replace function public.api_c_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s c_profile := c_me(); cfg jsonb := g_cp(); d text[]; f boolean[]; g c_solo;
begin
  if (select count(*) from c_solo where user_id = s.user_id and created_at > now() - interval '1 hour') >= 40 then raise exception 'Bitte eine Pause machen'; end if;
  update c_solo set status = 'aborted', updated_at = now() where user_id = s.user_id and status = 'playing';
  -- noch nicht bewertete Theorien zuerst, dann zufällig
  select array_agg(id order by o), array_agg(nf order by o) into d, f from (
    select t.id, not exists (select 1 from c_votes v where v.theory_id = t.id and v.user_id = s.user_id) nf,
      row_number() over (order by exists (select 1 from c_votes v where v.theory_id = t.id and v.user_id = s.user_id), random()) o
    from c_theories t where t.active) x where o <= (cfg->>'soloLen')::int;
  if coalesce(array_length(d, 1), 0) < 3 then raise exception 'Zu wenige Theorien in der Datenbank'; end if;
  insert into c_solo (user_id, deck, fresh) values (s.user_id, d, f) returning * into g;
  return c_solo_view(g);
end $$;

create or replace function public.api_c_solo_state(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); g c_solo;
begin
  select * into g from c_solo where id = (a->>'run')::bigint and user_id = p.id;
  if not found then raise exception 'Lauf nicht gefunden'; end if;
  return c_solo_view(g);
end $$;

-- Punkte nach Abstand zur Referenz: ≤0,5 → 100 · ≤1,25 → 60 · ≤2 → 25 · sonst 0. Serie: +10 % je Treffer in Folge (max +50 %).
create or replace function public.api_c_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); g c_solo; cfg jsonb := g_cp(); t text; tier int; cm jsonb; dist numeric; base int; mult numeric; pts int; ind int; res jsonb;
begin
  select * into g from c_solo where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Lauf nicht gefunden'; end if;
  if g.status <> 'playing' or (a->>'pos')::int <> g.pos then return c_solo_view(g) || '{"dup":true}'; end if;
  tier := (a->>'tier')::int;
  if tier is null or tier < 0 or tier > 5 then raise exception 'Ungültige Einordnung'; end if;
  t := g.deck[g.pos + 1];
  cm := c_comm(t, p.id);                                   -- Referenz OHNE eigene Stimme
  dist := abs(tier - (cm->>'ref')::numeric);
  base := case when dist <= 0.5 then 100 when dist <= 1.25 then 60 when dist <= 2 then 25 else 0 end;
  g.streak := case when base >= 60 then g.streak + 1 else 0 end;
  mult := 1 + least(greatest(g.streak - 1, 0), 5) * 0.1;
  pts := round(base * mult * (case when g.fresh[g.pos + 1] then 1 else 0.5 end));
  ind := round(pts / 10.0);
  insert into c_votes (theory_id, user_id, tier, src) values (t, p.id, tier, 'solo') on conflict do nothing;
  res := jsonb_build_object('pos', g.pos, 'tier', tier, 'dist', round(dist, 2), 'base', base, 'mult', mult, 'pts', pts, 'ind', ind, 'fresh', g.fresh[g.pos + 1],
                            'theory', c_theory_full(t, p.id));
  g.score := g.score + pts; g.indizien := g.indizien + ind; g.pos := g.pos + 1; g.log := g.log || res;
  update c_profile set indizien = indizien + ind, updated_at = now() where user_id = p.id;
  if g.pos >= array_length(g.deck, 1) then
    g.status := 'ended';
    update c_profile set solo_runs = solo_runs + 1, solo_best = greatest(solo_best, g.score) where user_id = p.id;
    insert into history (user_id, kind, data) values (p.id, 'auge_solo', jsonb_build_object('punkte', g.score, 'indizien', g.indizien));
  end if;
  update c_solo set pos = g.pos, score = g.score, streak = g.streak, indizien = g.indizien, status = g.status, log = g.log, updated_at = now() where id = g.id;
  return c_solo_view(g) || jsonb_build_object('result', res);
end $$;

-- ---------- Mehrspieler: Raumfunktionen modusfähig machen ----------
-- Regeln je Modus (gleiche Schlüssel für Zeiten, Belohnungen über lichtX/indX)
create or replace function public.s_cfg(m text) returns jsonb language sql immutable as $$
  select case when m = 'auge' then public.g_cp() || jsonb_build_object('lichtAnswer', public.g_cp()->'indAnswer', 'lichtWin', public.g_cp()->'indWin',
      'lichtJudge', public.g_cp()->'indJudge', 'lichtMatch', public.g_cp()->'indMatch', 'lichtTie', public.g_cp()->'indTie')
    else public.g_sp() end $$;

create or replace function public.s_state(r public.s_rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rid', r.id, 'code', r.code, 'mode', r.mode, 'target', r.target, 'status', r.status, 'phase', r.phase, 'round', r.round, 'rounds', r.rounds_total,
    'host', r.host = uid, 'me', uid, 'now', now_ms(), 'judge', r.judges[r.round + 1], 'isJudge', r.judges[r.round + 1] = uid,
    'deadline', case when r.deadline is null then null else (extract(epoch from r.deadline) * 1000)::bigint end,
    'q', case when r.mode = 'auge' then (select title from c_theories where id = r.cdeck[r.round + 1]) else (select text from s_questions where id = r.qdeck[r.round + 1]) end,
    'theme', case when r.mode = 'auge' then (select cat from c_theories where id = r.cdeck[r.round + 1]) else (select theme from s_questions where id = r.qdeck[r.round + 1]) end,
    'theory', case when r.mode = 'auge' and r.status = 'playing' then c_theory_pub(r.cdeck[r.round + 1]) end,
    'nextJudge', r.judges[r.round + 2],
    'written', (select count(*) from s_answers a where a.room_id = r.id and a.round = r.round),
    'need', (select count(*) from s_writers(r)),
    'mine', (select body from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = uid),
    'mineTier', (select tier from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = uid),
    'answers', case when r.phase = 'judge' then (select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'mine', a.user_id = uid)
                      || case when r.mode = 'auge' then jsonb_build_object('tier', a.tier) else '{}'::jsonb end order by a.sortkey), '[]')
                    from s_answers a where a.room_id = r.id and a.round = r.round) end,
    'reveal', r.reveal, 'final', r.final,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'score', p.score, 'licht', p.licht, 'online', s_online(p.last_seen),
        'host', p.user_id = r.host, 'me', p.user_id = uid, 'judge', p.user_id = r.judges[r.round + 1],
        'done', exists (select 1 from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = p.user_id),
        'base', case when r.mode = 'auge' then
                  (select jsonb_build_object('lvl', cp.lvl, 'fx', coalesce(cp.eq->'fx', '{}'::jsonb), 'erl', c_erl(cp), 'wins', cp.wins) from c_profile cp where cp.user_id = p.user_id)
                else (select jsonb_build_object('lvl', sp.lvl, 'fx', coalesce(sp.eq->'fx', '{}'::jsonb), 'erl', s_erl(sp), 'wins', sp.wins) from s_profile sp where sp.user_id = p.user_id) end
      ) order by p.joined_at), '[]')
      from s_players p where p.room_id = r.id)) $$;

-- Erwachen-Rückkehr nur für Erwachen-Räume
create or replace function public.api_sp_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s s_profile := s_me();
begin
  return s_view(s) || jsonb_build_object('active', (select r.code from s_rooms r join s_players sp on sp.room_id = r.id
    where sp.user_id = s.user_id and r.mode = 'erwachen' and r.status in ('lobby','playing') and r.updated_at > now() - interval '2 hours' order by r.updated_at desc limit 1));
end $$;

create or replace function public.api_sp_create(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); c text; r s_rooms; tries int := 0; m text := coalesce(nullif(a->>'mode', ''), 'erwachen');
begin
  if m not in ('erwachen', 'auge') then raise exception 'Unbekannter Modus'; end if;
  if m = 'auge' then perform c_me(); else perform s_me(); end if;
  if (select count(*) from s_rooms where host = p.id and created_at > now() - interval '1 minute') >= 3 then raise exception 'Bitte kurz warten'; end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    exit when not exists (select 1 from s_rooms where code = c) and not exists (select 1 from rooms where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'Kein freier Code'; end if;
  end loop;
  insert into s_rooms (code, host, mode) values (c, p.id, m) returning * into r;
  insert into s_players (room_id, user_id, name) values (r.id, p.id, p.name);
  return s_state(r, p.id);
end $$;

create or replace function public.api_sp_join(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  if r.mode = 'auge' then perform c_me(); else perform s_me(); end if;
  if exists (select 1 from s_players where room_id = r.id and user_id = p.id) then
    update s_players set last_seen = now(), name = p.name where room_id = r.id and user_id = p.id;
  else
    if r.status <> 'lobby' then raise exception 'Die Runde läuft schon. Nur Mitspieler können zurück.'; end if;
    if (select count(*) from s_players where room_id = r.id) >= (s_cfg(r.mode)->>'maxPlayers')::int then raise exception 'Raum ist voll'; end if;
    insert into s_players (room_id, user_id, name) values (r.id, p.id, p.name);
  end if;
  update s_rooms set updated_at = now() where id = r.id;
  perform s_tick(r.id);
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

-- Start. Erwachen: wie bisher. Auge: Beurteiler reihum (bis zu maxCycles Durchgänge), Ende sobald jemand das Punkteziel erreicht.
create or replace function public.api_sp_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); seat uuid[]; n int; j uuid[] := '{}'; k int; cfg jsonb := s_cfg(r.mode); q int[]; cd text[]; tg int := 0;
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return s_state(r, p.id) || '{"dup":true}'; end if;
  select array_agg(user_id order by random()), count(*) into seat, n from s_players where room_id = r.id and s_online(last_seen);
  if n < (cfg->>'minPlayers')::int then raise exception 'Mindestens % Spieler nötig (gerade online: %)', cfg->>'minPlayers', n; end if;
  delete from s_players where room_id = r.id and not (user_id = any(seat));
  if r.mode = 'auge' then
    tg := least(greatest(coalesce((a->>'target')::int, (cfg->>'target')::int), (cfg->>'targetMin')::int), (cfg->>'targetMax')::int);
    for k in 1..(cfg->>'maxCycles')::int loop j := j || seat; end loop;
    -- Kategorien gemischt: pro Kategorie zufällig nummerieren und reihum ziehen
    select array_agg(id order by rn, random()) into cd from (
      select id, row_number() over (partition by cat order by random()) rn from c_theories where active) x limit array_length(j, 1);
    if coalesce(array_length(cd, 1), 0) < array_length(j, 1) then
      j := j[1:coalesce(array_length(cd, 1), 0)];   -- weniger Theorien als Runden: Spiel wird kürzer
    end if;
    if coalesce(array_length(j, 1), 0) < n then raise exception 'Zu wenige Theorien in der Datenbank'; end if;
  else
    for k in 1..(cfg->>'passes')::int loop j := j || seat; end loop;
    select array_agg(id order by rn, random()) into q from (
      select id, row_number() over (partition by theme order by depth desc, random()) rn from s_questions where active) x
      where rn <= 3 limit array_length(j, 1);
    if coalesce(array_length(q, 1), 0) < array_length(j, 1) then
      select array_agg(id order by random()) into q from (select id from s_questions where active order by random() limit array_length(j, 1)) y;
    end if;
    if coalesce(array_length(q, 1), 0) < array_length(j, 1) then raise exception 'Zu wenige Fragen in der Datenbank'; end if;
  end if;
  update s_players set score = 0, licht = 0 where room_id = r.id;
  update s_rooms set status = 'playing', phase = 'write', round = 0, rounds_total = array_length(j, 1), judges = j, qdeck = coalesce(q, '{}'), cdeck = coalesce(cd, '{}'), target = tg,
    deadline = now() + make_interval(secs => (cfg->>'writeSec')::int), reveal = null, final = null, updated_at = now() where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, case when r.mode = 'auge' then 'auge_start' else 'erwachen_start' end, jsonb_build_object('code', r.code) from s_players where room_id = r.id;
  return s_state(r, p.id);
end $$;

-- Antwort. Auge: Einordnung (S–F) + kurze Begründung.
create or replace function public.api_sp_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); t text; cfg jsonb := s_cfg(r.mode); tr int; mx int := 280;
begin
  if not exists (select 1 from s_players where room_id = r.id and user_id = p.id) then raise exception 'Du bist nicht in diesem Raum'; end if;
  update s_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'write' or (a->>'round')::int <> r.round then return s_state(r, p.id) || '{"dup":true}'; end if;
  if r.judges[r.round + 1] = p.id then raise exception 'Du bist in dieser Runde Beurteiler'; end if;
  if now() > r.deadline + make_interval(secs => (cfg->>'grace')::int) then raise exception 'Die Zeit ist abgelaufen'; end if;
  if r.mode = 'auge' then
    tr := (a->>'tier')::int; mx := 160;
    if tr is null or tr < 0 or tr > 5 then raise exception 'Bitte wähle eine Stufe von S bis F'; end if;
  end if;
  t := regexp_replace(trim(coalesce(a->>'text', '')), '\s+', ' ', 'g');
  if char_length(t) < 2 then raise exception '%', case when r.mode = 'auge' then 'Bitte schreib eine kurze Begründung' else 'Bitte schreib eine Antwort' end; end if;
  if char_length(t) > mx then raise exception 'Höchstens % Zeichen', mx; end if;
  if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links'; end if;
  insert into s_answers (room_id, round, user_id, body, tier, tok, sortkey) values (r.id, r.round, p.id, t, tr, substr(md5(random()::text || clock_timestamp()::text), 1, 10), random())
    on conflict (room_id, round, user_id) do update set body = excluded.body, tier = excluded.tier, updated_at = now();
  perform s_tick(r.id);
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

create or replace function public.s_finish_round(p_room bigint, win_tok text, why text) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb; w uuid; judge uuid; ans jsonb; th jsonb;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase = 'reveal' then return; end if;
  cfg := s_cfg(r.mode);
  judge := r.judges[r.round + 1];
  if win_tok is not null then select user_id into w from s_answers where room_id = r.id and round = r.round and tok = win_tok; end if;
  select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'id', a.user_id, 'name', sp.name, 'win', a.user_id = w)
           || case when r.mode = 'auge' then jsonb_build_object('tier', a.tier) else '{}'::jsonb end order by a.sortkey), '[]') into ans
    from s_answers a join s_players sp on sp.room_id = a.room_id and sp.user_id = a.user_id where a.room_id = r.id and a.round = r.round;
  insert into s_events (room_id, round, data) values (r.id, r.round, jsonb_build_object('winner', w, 'why', why, 'answers', ans));
  update s_players sp set licht = licht + (cfg->>'lichtAnswer')::int from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = sp.user_id and sp.room_id = r.id;
  if w is not null then
    update s_players set score = score + 1, licht = licht + (cfg->>'lichtWin')::int where room_id = r.id and user_id = w;
    update s_players set licht = licht + (cfg->>'lichtJudge')::int where room_id = r.id and user_id = judge;
  end if;
  if r.mode = 'auge' then
    -- Einordnungen fließen in die Community-Wertung (erste Stimme pro Person zählt)
    insert into c_votes (theory_id, user_id, tier, src) select r.cdeck[r.round + 1], a.user_id, a.tier, 'mp' from s_answers a
      where a.room_id = r.id and a.round = r.round and a.tier is not null on conflict do nothing;
    th := c_theory_full(r.cdeck[r.round + 1]);
  end if;
  update s_rooms set phase = 'reveal', deadline = now() + make_interval(secs => (cfg->>'revealSec')::int), updated_at = now(),
    reveal = jsonb_build_object('round', r.round, 'winner', w, 'winName', (select name from s_players where room_id = r.id and user_id = w), 'why', why,
      'judge', judge, 'judgeName', (select name from s_players where room_id = r.id and user_id = judge),
      'q', case when r.mode = 'auge' then th->>'title' else (select text from s_questions where id = r.qdeck[r.round + 1]) end, 'answers', ans)
      || case when r.mode = 'auge' then jsonb_build_object('theory', th) else '{}'::jsonb end
  where id = r.id;
end $$;

create or replace function public.s_advance(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb; nxt int; on_ int;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'reveal' then return; end if;
  cfg := s_cfg(r.mode);
  select count(*) into on_ from s_players where room_id = r.id and s_online(last_seen);
  nxt := r.round + 1;
  if nxt >= r.rounds_total or on_ < 2
     or (r.mode = 'auge' and r.target > 0 and exists (select 1 from s_players where room_id = r.id and score >= r.target)) then
    perform s_end(r.id); return;
  end if;
  if not exists (select 1 from s_players where room_id = r.id and user_id = r.judges[nxt + 1] and s_online(last_seen)) then
    for k in nxt + 1 .. r.rounds_total - 1 loop
      if exists (select 1 from s_players where room_id = r.id and user_id = r.judges[k + 1] and s_online(last_seen)) then
        r.judges := r.judges[1:nxt] || r.judges[k + 1] || r.judges[nxt + 2:k] || r.judges[nxt + 1] || r.judges[k + 2:]; exit;
      end if;
    end loop;
  end if;
  update s_rooms set round = nxt, phase = 'write', judges = r.judges, reveal = null, deadline = now() + make_interval(secs => (cfg->>'writeSec')::int), updated_at = now() where id = r.id;
end $$;

create or replace function public.s_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb; mx int; nw int; sp record; st jsonb := '[]'; rk int := 0; bonus int; win boolean;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  cfg := s_cfg(r.mode);
  select max(score) into mx from s_players where room_id = r.id;
  select count(*) into nw from s_players where room_id = r.id and score = mx and mx > 0;
  for sp in select * from s_players where room_id = r.id order by score desc, licht desc, joined_at loop
    rk := rk + 1; win := mx > 0 and sp.score = mx;
    bonus := case when not win then 0 when nw = 1 then (cfg->>'lichtMatch')::int else (cfg->>'lichtTie')::int end;
    if r.mode = 'auge' then
      insert into c_profile (user_id) values (sp.user_id) on conflict do nothing;
      update c_profile set indizien = indizien + sp.licht + bonus, games = games + 1, wins = wins + (case when win then 1 else 0 end),
        rounds_won = rounds_won + sp.score, updated_at = now() where user_id = sp.user_id;
    else
      insert into s_profile (user_id) values (sp.user_id) on conflict do nothing;
      update s_profile set licht = licht + sp.licht + bonus, games = games + 1, wins = wins + (case when win then 1 else 0 end),
        rounds_won = rounds_won + sp.score, updated_at = now() where user_id = sp.user_id;
    end if;
    st := st || jsonb_build_object('id', sp.user_id, 'name', sp.name, 'rank', rk, 'score', sp.score, 'win', win, 'licht', sp.licht + bonus);
    insert into history (user_id, kind, data) values (sp.user_id, case when r.mode = 'auge' then 'auge_ende' else 'erwachen_ende' end,
      jsonb_build_object('code', r.code, 'punkte', sp.score, 'sieg', win, 'waehrung', sp.licht + bonus));
  end loop;
  update s_rooms set status = 'ended', phase = null, deadline = null, ended_at = now(), updated_at = now(),
    final = jsonb_build_object('standings', st, 'rounds', r.round + 1, 'tie', nw > 1, 'target', r.target) where id = r.id;
end $$;

create or replace function public.s_tick(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb; need int; done int;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  cfg := s_cfg(r.mode);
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

-- ---------- Theorien (erzeugt aus tools/theorien.py) ----------
insert into public.c_theories (id, title, cat, expert, claim, check_text, sort) values
 ('mkultra', 'MK-Ultra: Die CIA experimentierte mit Drogen an Menschen', 'Geheimdienste', 0, 'Ich sage euch: Die CIA hat jahrelang Menschen LSD verabreicht, ohne dass sie es wussten. Psychiatrische Patienten, Gefangene, sogar eigene Leute. Es ging um Gedankenkontrolle und Verhöre. Und als es rauskam, wurden die Akten einfach vernichtet.', 'Stimmt. MK-Ultra lief von 1953 bis in die 1970er. 1973 ließ der CIA-Chef die meisten Akten vernichten, ein Rest wurde 1977 gefunden. Der US-Senat (Church Committee) hat das Programm offiziell bestätigt. Gedankenkontrolle gelang nicht.', 0),
 ('tuskegee', 'Tuskegee: Kranke Männer wurden absichtlich nicht behandelt', 'Gesundheit', 0, 'Die US-Gesundheitsbehörde hat Hunderte schwarze Männer mit Syphilis jahrzehntelang beobachtet – und ihnen die Heilung verschwiegen. Penicillin gab es längst. Man wollte nur sehen, wie die Krankheit verläuft. Wer glaubt da noch blind jeder Studie?', 'Stimmt. Die Tuskegee-Studie lief von 1932 bis 1972. Rund 400 Männer mit Syphilis wurden nicht behandelt, obwohl Penicillin ab den 1940ern verfügbar war. 1997 entschuldigte sich der US-Präsident offiziell. Die Studie führte zu strengeren Regeln für medizinische Forschung.', 1),
 ('northwoods', 'Operation Northwoods: Das Militär plante Anschläge auf eigene Bürger', 'Geheimdienste', 0, 'Es gibt ein Dokument, in dem die obersten US-Militärs vorschlagen, Anschläge in den eigenen Städten zu inszenieren und Kuba die Schuld zu geben – um einen Krieg zu rechtfertigen. Wenn man so etwas schon einmal geplant hat, warum nicht wieder?', 'Stimmt – als Plan. 1962 schlugen die US-Generalstabschefs solche Aktionen unter falscher Flagge vor. Präsident Kennedy lehnte ab, nichts davon wurde umgesetzt. Das Dokument wurde 1997 freigegeben. Dass ein Plan existierte, beweist aber nicht, dass spätere Ereignisse inszeniert waren.', 2),
 ('nsa', 'Die NSA überwacht praktisch alle Menschen', 'Technik & Überwachung', 0, 'Jede Mail, jeder Anruf, jeder Klick – irgendwo wird alles gespeichert. Geheimdienste zapfen Internetkabel an und lassen sich von Tech-Firmen Daten geben. Wer sagt, er habe nichts zu verbergen, hat das Ausmaß nicht verstanden.', 'Im Kern belegt. Die Snowden-Enthüllungen 2013 zeigten Programme wie PRISM und das Anzapfen von Glasfaserkabeln, auch durch den britischen GCHQ. Gerichte erklärten Teile für rechtswidrig. „Alles von allen wird gelesen“ ist übertrieben – gesammelt wird aber sehr viel.', 3),
 ('tonkin', 'Der Tonkin-Zwischenfall war erfunden', 'Geschichte & Politik', 0, 'Der Vietnamkrieg wurde mit einem Angriff begründet, den es nie gab. Ein angeblicher zweiter Angriff auf US-Schiffe 1964 – und schon gab der Kongress dem Präsidenten freie Hand. Kriege brauchen einen Anlass, und wenn keiner da ist, wird einer erfunden.', 'Weitgehend belegt. Den ersten Zwischenfall am 2. August 1964 gab es. Den zweiten Angriff am 4. August gab es nach freigegebenen NSA-Unterlagen (2005) sehr wahrscheinlich nicht. Er diente trotzdem als Grundlage für die Tonkin-Resolution.', 4),
 ('tabak', 'Die Tabakindustrie vertuschte, wie gefährlich Rauchen ist', 'Gesundheit', 0, 'Die Konzerne wussten schon in den 1950ern, dass Zigaretten Krebs auslösen und süchtig machen. Statt es zu sagen, haben sie Forscher bezahlt, Zweifel gestreut und Werbung für Kinder gemacht. Das ist die Blaupause für jede Industrie.', 'Stimmt. Interne Dokumente, die durch Klagen öffentlich wurden, zeigen, dass die Hersteller Risiken kannten und gezielt Zweifel säten. 1998 mussten US-Tabakkonzerne im Master Settlement Agreement über 200 Milliarden Dollar zahlen.', 5),
 ('zucker', 'Die Zuckerindustrie schob die Schuld auf Fett', 'Gesundheit', 0, 'Warum haben uns alle jahrzehntelang vor Fett gewarnt, aber Zucker war okay? Weil die Zuckerlobby Wissenschaftler bezahlt hat, damit sie Fett zum Sündenbock machen. Unsere ganze Ernährung beruht auf gekaufter Forschung.', 'Belegt. 2016 zeigten Forscher in JAMA Internal Medicine, dass die Sugar Research Foundation 1967 Harvard-Wissenschaftler für eine Übersichtsstudie bezahlte, die Zucker verharmloste. Dass ganze Ernährungsempfehlungen allein darauf beruhen, ist aber zu einfach.', 6),
 ('diesel', 'Autokonzerne fälschen ihre Abgaswerte', 'Technik & Überwachung', 0, 'Die Werte auf dem Prüfstand sind Fantasie. Die Autos erkennen, wann sie getestet werden, und schalten dann die Reinigung voll an. Auf der Straße stoßen sie ein Vielfaches aus. Und die Behörden schauen weg.', 'Stimmt. Beim Dieselskandal (2015) setzte Volkswagen eine Software ein, die den Prüfstand erkannte. Auch andere Hersteller waren betroffen. Es folgten Milliardenstrafen und Verurteilungen. Die Messverfahren wurden danach verschärft.', 7),
 ('cointelpro', 'Das FBI bespitzelte und sabotierte Bürgerrechtler', 'Geheimdienste', 0, 'Das FBI hat Bürgerrechtsbewegungen unterwandert, Gerüchte gestreut und Anführer erpresst. Martin Luther King bekam sogar einen anonymen Brief, der ihn zum Selbstmord drängen sollte. Der Staat bekämpft die, die ihn kritisieren.', 'Stimmt. COINTELPRO lief von 1956 bis 1971 und richtete sich gegen Bürgerrechts-, Antikriegs- und andere Gruppen. Der Brief an King ist belegt. Bekannt wurde alles durch einen Einbruch in ein FBI-Büro 1971 und den Senatsbericht 1976.', 8),
 ('gladio', 'Geheime NATO-Armeen versteckten sich in Europa', 'Geheimdienste', 0, 'In ganz Europa gab es geheime Untergrund-Armeen mit Waffenlagern, von denen die Parlamente nichts wussten. Offiziell gegen eine sowjetische Invasion. Aber wer kontrolliert so eine Armee wirklich?', 'Im Kern belegt. Die Stay-behind-Netzwerke (in Italien „Gladio“) bestätigte Italiens Regierungschef Andreotti 1990. Auch in Deutschland gab es Depots. Ob einzelne Gruppen an Terroranschlägen beteiligt waren, ist umstritten und nicht allgemein bewiesen.', 9),
 ('phoebus', 'Ein Kartell sorgte dafür, dass Glühbirnen schneller kaputtgehen', 'Alltag & Wirtschaft', 0, 'Glühbirnen könnten ewig halten. Aber die großen Hersteller haben sich abgesprochen: maximal 1000 Stunden, sonst Strafe. Damit wir ständig neue kaufen. Und genau so läuft es heute bei Handys und Druckern.', 'Stimmt für Glühbirnen. Das Phoebus-Kartell (1924–1939) legte die Lebensdauer auf 1000 Stunden fest und bestrafte Mitglieder, deren Birnen länger hielten. Dass es heute bei allen Geräten so ist, ist nicht belegt – Einzelfälle gibt es aber.', 10),
 ('akustikkatze', 'Die CIA wollte Katzen als Wanzen einsetzen', 'Geheimdienste', 0, 'Klingt verrückt, oder? Die CIA hat einer Katze ein Mikrofon und eine Antenne eingebaut, um sowjetische Gespräche abzuhören. Wer so etwas versucht, versucht alles.', 'Stimmt. Das Projekt „Acoustic Kitty“ aus den 1960ern ist durch freigegebene CIA-Dokumente belegt. Es wurde eingestellt, weil sich die Katze nicht steuern ließ. Es kostete Berichten zufolge Millionen Dollar.', 11),
 ('ufostudie', 'Regierungen untersuchen UFOs heimlich', 'Kosmos & Aliens', 0, 'Jahrelang hieß es: UFOs gibt es nicht. Dann tauchen Pilotenvideos auf, und plötzlich gibt es geheime Untersuchungsprogramme im Pentagon. Die wissen mehr, als sie sagen.', 'Stimmt – mit Einschränkung. Das Pentagon-Programm AATIP (2007–2012) und die heutige Stelle AARO sind belegt, die Videos offiziell bestätigt. „UFO“ heißt aber nur „nicht identifiziert“. Belege für außerirdische Technik fanden diese Stellen bisher nicht.', 12),
 ('mockingbird', 'Die CIA beeinflusste Journalisten', 'Geheimdienste', 1, 'Die Nachrichten, die wir lesen, sind nicht immer unabhängig. Die CIA hatte Kontakte zu Hunderten Journalisten und hat Geschichten platziert. Warum sollte das heute anders sein?', 'Teilweise belegt. Der Church-Committee-Bericht (1976) dokumentierte Verbindungen der CIA zu zahlreichen Journalisten. Ein einheitliches Programm namens „Operation Mockingbird“ in dem oft behaupteten Umfang ist dagegen nicht sicher belegt.', 13),
 ('obsoleszenz', 'Geräte gehen absichtlich nach der Garantie kaputt', 'Alltag & Wirtschaft', 1, 'Ist dir aufgefallen, dass Drucker, Handys und Waschmaschinen oft genau nach der Garantie den Geist aufgeben? Das ist kein Zufall. Sollbruchstellen sind eingebaut, damit wir neu kaufen.', 'Teilweise belegt. Es gibt Fälle wie gedrosselte iPhones (Strafen 2020) oder Druckerpatronen-Sperren. Eine eingebaute „Zeitbombe“ in den meisten Geräten fanden Studien, etwa des Umweltbundesamts, aber nicht – oft sind billige Teile und kurze Produktzyklen der Grund.', 14),
 ('wolken', 'Staaten können künstlich Regen machen', 'Wissenschaft', 1, 'Wetter ist längst steuerbar. Flugzeuge streuen Chemikalien in Wolken, und dann regnet es dort, wo die Regierung will. Manche Länder machen das ganz offen.', 'Teilweise richtig. Wolkenimpfen mit Silberiodid wird z. B. in China und den Emiraten genutzt. Der Effekt ist aber begrenzt und funktioniert nur bei passenden Wolken. Wetter gezielt „steuern“ kann niemand.', 15),
 ('jfk', 'Kennedy wurde von mehr als einem Täter erschossen', 'Geschichte & Politik', 2, 'Ein einzelner Schütze, drei Schüsse in Sekunden, eine „magische Kugel“ – und der Täter wird zwei Tage später selbst erschossen. Das glaubt doch niemand. Dahinter steckte mehr.', 'Umstritten, aber unbelegt. Die Warren-Kommission sah Oswald als Einzeltäter. Ein Ausschuss des US-Kongresses hielt 1979 eine Verschwörung für „wahrscheinlich“, stützte sich aber auf eine Tonaufnahme, die später widerlegt wurde. Freigegebene Akten zeigen Pannen, aber keinen zweiten Schützen.', 16),
 ('handy', 'Unsere Handys hören mit, um uns Werbung zu zeigen', 'Technik & Überwachung', 3, 'Du sprichst mit Freunden über Turnschuhe – und eine Stunde später siehst du Werbung dafür. Das Mikrofon läuft heimlich mit. Anders ist das nicht zu erklären.', 'Unwahrscheinlich in dieser Form. Studien (z. B. Northeastern University 2018) fanden kein heimliches Mitschneiden. Die Erklärung ist oft unheimlicher: Standort, Kontakte, Suchverlauf und Daten anderer Leute reichen, um Interessen vorherzusagen.', 17),
 ('deadinternet', 'Das Internet besteht fast nur noch aus Bots', 'Technik & Überwachung', 3, 'Seit ein paar Jahren ist das Netz tot. Die meisten Kommentare, Accounts und Artikel stammen von Bots und KI. Echte Menschen sind die Minderheit, und das wird gesteuert.', 'Übertrieben. Bots verursachen tatsächlich einen großen Teil des Datenverkehrs, und KI-Texte nehmen zu. Dass fast alle Inhalte künstlich sind und zentral gesteuert werden, ist aber nicht belegt.', 18),
 ('simulation', 'Wir leben in einer Computersimulation', 'Wissenschaft', 3, 'Wenn Zivilisationen irgendwann Welten simulieren können, gibt es Milliarden Simulationen, aber nur eine echte Welt. Statistisch leben wir fast sicher in einer Simulation. Die Naturgesetze sind nur der Code.', 'Eine philosophische Hypothese (Nick Bostrom, 2003), keine belegte Theorie. Sie lässt sich bisher weder beweisen noch widerlegen. Viele Physiker halten sie für unprüfbar und deshalb wissenschaftlich wenig hilfreich.', 19),
 ('krebs', 'Die Pharmaindustrie versteckt ein Heilmittel gegen Krebs', 'Gesundheit', 4, 'An Kranken verdient man mehr als an Gesunden. Es gibt längst Mittel gegen Krebs, aber die werden unterdrückt, weil Chemotherapie das bessere Geschäft ist.', 'Sehr unwahrscheinlich. „Krebs“ sind Hunderte verschiedene Krankheiten. Forschung läuft weltweit an Unis, in Staaten und Konkurrenzfirmen – ein Heilmittel würde Milliarden einbringen, nicht kosten. Dass Pharmafirmen Fehlverhalten zeigen, ist aber belegt, etwa in der Opioid-Krise.', 20),
 ('911', 'Der 11. September war ein „Inside Job“', 'Geschichte & Politik', 4, 'Drei Türme stürzen ein, aber nur zwei wurden getroffen. Gebäude 7 fiel wie bei einer Sprengung. Die Regierung bekam danach Kriege und Überwachungsgesetze. Wem nützt es?', 'Sehr unwahrscheinlich. Untersuchungen (9/11-Kommission, NIST) zeigen: Al-Qaida plante die Anschläge. WTC 7 stürzte nach stundenlangen Bränden ein, Spuren einer Sprengung fanden sich nicht. Belegt sind dagegen schwere Versäumnisse der Geheimdienste.', 21),
 ('area51', 'In Area 51 werden Aliens versteckt', 'Kosmos & Aliens', 4, 'Eine Militärbasis, die es offiziell jahrzehntelang nicht gab, mitten in der Wüste, mit Schießbefehl. Dort lagern abgestürzte UFOs und ihre Piloten.', 'Die Basis gibt es; die CIA bestätigte sie 2013. Dort wurden Spionageflugzeuge wie die U-2 getestet, die viele UFO-Sichtungen erklären. Für Aliens gibt es keinen Beleg.', 22),
 ('roswell', 'In Roswell stürzte ein UFO ab', 'Kosmos & Aliens', 4, 'Das Militär meldete 1947 selbst eine „fliegende Scheibe“ – und widerrief einen Tag später. Zeugen berichteten von seltsamen Materialien und Körpern.', 'Sehr unwahrscheinlich. Laut US-Luftwaffe (Berichte 1994/1997) handelte es sich um einen Ballon des geheimen Projekts Mogul zur Überwachung sowjetischer Atomtests. Die „Körper“-Berichte entstanden Jahrzehnte später.', 23),
 ('shakespeare', 'Shakespeare schrieb seine Stücke nicht selbst', 'Geschichte & Politik', 4, 'Ein Handschuhmachersohn ohne Universität schreibt die größten Werke der Weltliteratur? Viel wahrscheinlicher steckt ein gebildeter Adliger dahinter, der anonym bleiben musste.', 'Sehr unwahrscheinlich. Zeitgenossen nannten Shakespeare als Autor, Kollegen widmeten ihm 1623 die Gesamtausgabe. Fachleute sind sich weitgehend einig. Mehrere Stücke schrieb er allerdings gemeinsam mit anderen Autoren.', 24),
 ('mondlandung', 'Die Mondlandung war gefälscht', 'Kosmos & Aliens', 5, 'Die Flagge weht, obwohl es dort keinen Wind gibt. Auf den Fotos fehlen die Sterne. Und durch den Strahlengürtel wäre niemand lebend gekommen. Das wurde in einem Studio gedreht.', 'Widerlegt. Die Flagge hatte eine Querstange, die Sterne sind wegen kurzer Belichtungszeit unsichtbar, und die Astronauten flogen schnell durch die Strahlungsgürtel. Belege: 382 kg Mondgestein, auch von der Sowjetunion verfolgte Flüge, bis heute genutzte Laser-Reflektoren und Satellitenfotos der Landeplätze.', 25),
 ('flacheerde', 'Die Erde ist flach', 'Wissenschaft', 5, 'Schau aus dem Fenster: Siehst du eine Krümmung? Wasser liegt immer flach. Die Bilder aus dem All sind bearbeitet. Wir werden seit Jahrhunderten belogen.', 'Widerlegt. Schon in der Antike wurde die Kugelform gemessen (Eratosthenes). Schiffe verschwinden „von unten nach oben“ hinter dem Horizont, Zeitzonen, Mondfinsternisse, Flugrouten und GPS funktionieren nur auf einer Kugel.', 26),
 ('chemtrails', 'Flugzeuge versprühen heimlich Chemikalien (Chemtrails)', 'Wissenschaft', 5, 'Früher waren die Streifen hinter Flugzeugen kurz, heute bleiben sie stundenlang. Da wird etwas versprüht – um das Wetter zu ändern oder uns krank zu machen.', 'Widerlegt. Kondensstreifen sind gefrorener Wasserdampf; wie lange sie bleiben, hängt von Feuchtigkeit und Temperatur ab. Eine Befragung von 77 Atmosphärenforschern (2016) fand keinen Hinweis auf ein Geheimprogramm.', 27),
 ('5g', '5G-Funkmasten machen krank oder verbreiten Viren', 'Gesundheit', 5, '5G kam – und kurz danach die Pandemie. Die Strahlung schwächt das Immunsystem. Darum werden die Masten überall ganz schnell aufgestellt.', 'Widerlegt. Viren verbreiten sich nicht über Funkwellen; COVID-19 grassierte auch in Regionen ohne 5G. Die Strahlung liegt deutlich unter Grenzwerten und ist nicht-ionisierend. In mehreren Ländern wurden wegen dieses Gerüchts Masten angezündet.', 28),
 ('impfchip', 'Impfungen enthalten Mikrochips', 'Gesundheit', 5, 'Durch Impfungen werden winzige Chips gespritzt, mit denen man uns orten und kontrollieren kann. Tech-Milliardäre haben doch offen über digitale Impfnachweise gesprochen.', 'Widerlegt. Ein funktionsfähiger Chip mit Energieversorgung und Antenne passt nicht durch eine Impfnadel. Inhaltsstoffe sind öffentlich und werden geprüft. Die Idee entstand u. a. aus missverstandenen Aussagen über digitale Impfnachweise.', 29),
 ('fluorid', 'Fluorid im Trinkwasser soll uns gefügig machen', 'Gesundheit', 5, 'In manchen Ländern wird Fluorid ins Wasser gemischt. Angeblich für die Zähne. In Wahrheit macht es die Menschen träge und leichter zu steuern.', 'Für die Gedankenkontrolle gibt es keinen Beleg. Fluorid in niedriger Dosis beugt nachweislich Karies vor. Ob sehr hohe Mengen Kindern schaden, wird ernsthaft erforscht – das ist aber eine Frage der Dosis, keine Verschwörung. In Deutschland wird Trinkwasser nicht fluoridiert.', 30),
 ('elvis', 'Elvis lebt', 'Promis & Popkultur', 5, 'Elvis hatte genug vom Ruhm und hat seinen Tod 1977 nur vorgetäuscht. Es gab danach Sichtungen, und auf dem Grabstein ist sein Name falsch geschrieben.', 'Widerlegt. Es gab eine Obduktion und eine öffentliche Beerdigung. Der Name „Aaron“ statt „Aron“ auf dem Grab war sein eigener Wunsch nach der biblischen Schreibweise. Elvis wäre heute über 90.', 31),
 ('paulisdead', 'Paul McCartney starb 1966 und wurde ersetzt', 'Promis & Popkultur', 5, 'Paul hatte 1966 einen tödlichen Unfall, und ein Doppelgänger übernahm. Die Beatles haben Hinweise versteckt: auf dem Abbey-Road-Cover ist Paul barfuß – wie eine Leiche.', 'Widerlegt. Das Gerücht verbreitete sich 1969 durch Radiosender und Studentenzeitungen. Paul McCartney lebt und tritt bis heute auf. Die „Hinweise“ sind nachträglich hineingedeutet.', 32),
 ('avril', 'Avril Lavigne wurde durch eine Doppelgängerin ersetzt', 'Promis & Popkultur', 5, 'Die echte Avril ist 2003 gestorben und wurde durch eine Frau namens Melissa ersetzt. Vergleich mal alte und neue Fotos – Gesicht und Stil haben sich komplett verändert.', 'Widerlegt. Die Theorie entstand 2011 auf einem brasilianischen Blog, der später selbst schrieb, er habe zeigen wollen, wie leicht sich so etwas verbreitet. Menschen verändern sich eben mit dem Alter.', 33),
 ('birds', 'Vögel sind in Wahrheit Überwachungsdrohnen', 'Technik & Überwachung', 5, 'Seit Jahrzehnten wurden echte Vögel ausgerottet und durch Drohnen ersetzt. Sie sitzen auf Stromleitungen, um sich aufzuladen. Warum sonst?', 'Satire. „Birds Aren’t Real“ wurde 2017 als Kunstprojekt gestartet, um Verschwörungsdenken zu parodieren. Der Gründer hat das 2021 offen erklärt. Vögel sitzen auf Leitungen, weil sie dort gute Sicht haben.', 34),
 ('bielefeld', 'Bielefeld gibt es nicht', 'Alltag & Wirtschaft', 5, 'Kennst du jemanden aus Bielefeld? Warst du je dort? Eben. Die Stadt existiert nur auf Karten und Schildern.', 'Satire von 1994 aus dem frühen Internet. Bielefeld hat rund 340.000 Einwohner. Die Stadt bot 2019 sogar eine Million Euro für einen Gegenbeweis – natürlich zahlte sie nie.', 35),
 ('phantomzeit', 'Das frühe Mittelalter wurde erfunden', 'Geschichte & Politik', 5, 'Fast 300 Jahre, von 614 bis 911, hat es nie gegeben. Kaiser Otto III. und der Papst haben die Zeitrechnung gefälscht, damit sie im Jahr 1000 regieren. Karl der Große ist eine Kunstfigur.', 'Widerlegt. Jahresringe von Bäumen, astronomisch datierte Sonnenfinsternisse und Quellen aus China und der arabischen Welt passen lückenlos zur üblichen Zeitrechnung. Die These stammt von Heribert Illig (1991).', 36),
 ('hohleerde', 'Die Erde ist innen hohl und bewohnt', 'Wissenschaft', 5, 'An den Polen gibt es Öffnungen ins Innere der Erde. Dort lebt eine fortgeschrittene Zivilisation mit einer eigenen Sonne. Deshalb darf niemand frei in die Antarktis.', 'Widerlegt. Erdbebenwellen zeigen einen festen inneren und einen flüssigen äußeren Kern. Die Pole wurden vielfach überflogen und begangen. Wäre die Erde hohl, wäre ihre Masse viel kleiner als gemessen.', 37),
 ('titanic', 'Die Titanic war eigentlich ihr Schwesterschiff', 'Geschichte & Politik', 5, 'Die beschädigte Olympic wurde heimlich als Titanic ausgegeben und absichtlich versenkt – für das Versicherungsgeld.', 'Widerlegt. Am Wrack wurde die Baunummer 401 der Titanic gefunden. Die Olympic fuhr noch über 20 Jahre. Die Versicherungssumme lag zudem unter dem Wert des Schiffes – ein Betrug hätte sich nicht gelohnt.', 38),
 ('pyramiden', 'Außerirdische bauten die Pyramiden', 'Kosmos & Aliens', 5, 'Tonnenschwere Steine, perfekt ausgerichtet nach den Sternen – mit Kupferwerkzeug? Das konnten Menschen damals nicht. Jemand hat ihnen geholfen.', 'Widerlegt. Man fand Arbeitersiedlungen, Werkzeuge, Rampenreste und das Logbuch eines Bootsführers (Papyri vom Roten Meer), der Steine transportierte. Die Ägypter waren hervorragend organisierte Baumeister.', 39),
 ('haarp', 'Die Forschungsanlage HAARP steuert das Wetter', 'Wissenschaft', 5, 'In Alaska steht ein Antennenfeld, das die obere Atmosphäre aufheizt. Damit kann man Stürme und Erdbeben auslösen – eine geheime Wetterwaffe.', 'Widerlegt. HAARP erforscht die Ionosphäre in über 80 km Höhe, wo kein Wetter stattfindet. Die Energie reicht nicht, um Stürme oder Beben zu erzeugen. Die Anlage hält sogar Tage der offenen Tür ab.', 40),
 ('nibiru', 'Der Planet Nibiru stößt bald mit der Erde zusammen', 'Kosmos & Aliens', 5, 'Ein riesiger Planet nähert sich auf einer langen Bahn. Die NASA weiß es und verschweigt es, damit keine Panik ausbricht.', 'Widerlegt. Ein so großer Planet in der Nähe wäre längst mit bloßem Auge sichtbar und würde die Bahnen anderer Planeten stören. Der angekündigte Weltuntergang ist schon mehrfach ausgeblieben (2003, 2012, 2017).', 41),
 ('mandela', 'Der Mandela-Effekt beweist Paralleluniversen', 'Wissenschaft', 5, 'Viele erinnern sich falsch – an Logos, Filmzitate, den Tod von Nelson Mandela in den 1980ern. Das sind keine Fehler: Wir sind zwischen Paralleluniversen gewechselt.', 'Widerlegt. Das Gedächtnis rekonstruiert Erinnerungen und füllt Lücken – das ist gut erforscht (falsche Erinnerungen). Gemeinsame Irrtümer entstehen, weil viele dieselben Muster und Erwartungen haben.', 42),
 ('dinos', 'Dinosaurier hat es nie gegeben', 'Wissenschaft', 5, 'Die Knochen sind aus Gips und von Museen erfunden, um die Evolution zu beweisen. Hat je jemand ein echtes komplettes Skelett ausgegraben?', 'Widerlegt. Weltweit wurden Millionen Fossilien gefunden, auch von Hobby-Sammlern. Sie lassen sich datieren, in Gesteinsschichten zuordnen, und manche enthalten sogar Reste von Proteinen.', 43),
 ('denver', 'Unter dem Flughafen Denver liegt ein Geheimbunker', 'Alltag & Wirtschaft', 5, 'Der Flughafen kostete Milliarden mehr als geplant, hat unterirdische Gänge und düstere Wandbilder. Darunter wartet ein Bunker für die Elite auf das Ende der Welt.', 'Sehr unwahrscheinlich. Die Tunnel gehören zu einem gescheiterten Gepäcksystem, die Mehrkosten sind dokumentiert. Der Flughafen spielt selbst mit der Legende und hat Ausstellungen dazu gemacht.', 44),
 ('smarttv', 'Geheimdienste können über Smart-TVs mithören', 'Technik & Überwachung', 1, 'Dein Fernseher hat ein Mikrofon und hängt am Internet. Geheimdienste haben Programme, die ihn scheinbar ausschalten – und dann läuft er als Wanze weiter.', 'Plausibel, mit Einschränkung. Von WikiLeaks 2017 veröffentlichte CIA-Unterlagen („Vault 7“) beschreiben das Werkzeug „Weeping Angel“ für bestimmte Samsung-Fernseher. Dafür war meist Zugriff auf das Gerät nötig. Massenhaftes Abhören über Fernseher ist nicht belegt.', 45),
 ('duft', 'Läden steuern unser Kaufverhalten mit Musik, Licht und Duft', 'Alltag & Wirtschaft', 1, 'Warum riecht es im Laden nach frischem Brot, warum läuft langsame Musik? Alles ist geplant, damit wir länger bleiben und mehr kaufen, ohne es zu merken.', 'Weitgehend belegt. Ladengestaltung („Atmospherics“) ist ein eigenes Forschungsfeld; Studien zeigen messbare Effekte von Musiktempo, Licht und Duft. „Gedankenkontrolle“ ist es nicht – die Effekte sind meist klein.', 46),
 ('bewertungen', 'Viele Online-Bewertungen sind gekauft', 'Alltag & Wirtschaft', 1, 'Fünf Sterne, begeisterte Texte – und das Produkt ist Schrott. Bewertungen werden in großem Stil gekauft und gefälscht.', 'Weitgehend belegt. Behörden wie die EU-Kommission (2022) fanden auf vielen geprüften Websites Hinweise auf unzuverlässige Bewertungen; es gibt Gerichtsverfahren gegen Bewertungs-Händler. Wie hoch der Anteil genau ist, schwankt je nach Studie stark.', 47),
 ('voynich', 'Das Voynich-Manuskript ist ein raffinierter Schwindel', 'Geschichte & Politik', 2, 'Ein Buch in einer Schrift, die niemand lesen kann, mit Pflanzen, die es nicht gibt. Seit hundert Jahren scheitern die besten Codeknacker. Weil es nichts zu knacken gibt: Es ist Unsinn, gemacht, um einen reichen Sammler zu täuschen.', 'Offen. Das Pergament stammt laut Radiokarbon-Datierung aus dem frühen 15. Jahrhundert, eine moderne Fälschung ist also ausgeschlossen. Ob der Text eine Sprache, ein Code oder sinnloser Schwindel aus jener Zeit ist, ist bis heute ungeklärt.', 48),
 ('napoleon', 'Napoleon wurde mit Arsen vergiftet', 'Geschichte & Politik', 3, 'Napoleon starb in der Verbannung, und in seinen Haaren fand man Arsen. Seine Feinde wollten sichergehen, dass er nie wieder zurückkommt.', 'Unwahrscheinlich. Spätere Analysen fanden ähnlich hohe Arsenwerte schon in Haarproben aus seiner Kindheit – Arsen war damals in Tapeten, Farben und Medizin verbreitet. Die meisten Fachleute halten Magenkrebs für die Todesursache.', 49),
 ('wow', 'Das „Wow!-Signal“ war eine Botschaft von Außerirdischen', 'Kosmos & Aliens', 4, '1977 fing ein Radioteleskop 72 Sekunden lang ein starkes Signal aus dem All auf – genau so, wie man es von einer fremden Zivilisation erwarten würde. Es kam nie wieder.', 'Sehr unwahrscheinlich, aber ungeklärt. Das Signal ist echt und wurde nie wiederholt. Ohne Wiederholung lässt sich nichts prüfen; diskutiert werden natürliche Ursachen, z. B. aufgehellter Wasserstoff. Belege für Aliens gibt es nicht.', 50),
 ('atlantis', 'Atlantis war eine reale Hochkultur', 'Geschichte & Politik', 5, 'Platon hat es genau beschrieben: ein mächtiges Inselreich, das an einem Tag im Meer versank. Die Spuren liegen auf dem Meeresgrund, aber niemand darf danach suchen.', 'Erfindung. Atlantis taucht nur bei Platon auf, als Lehrstück in einem philosophischen Dialog. Archäologische Belege gibt es nicht. Manche vermuten, die Geschichte sei vom Vulkanausbruch auf Thera inspiriert.', 51)
on conflict (id) do update set title = excluded.title, cat = excluded.cat, expert = excluded.expert, claim = excluded.claim, check_text = excluded.check_text;

select public.admin_secure();
