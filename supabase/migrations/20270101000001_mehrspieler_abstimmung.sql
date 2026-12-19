-- 1.4 „Gemeinsame Weltlage“ (Teil 2, Mehrspieler): Lageentscheidung als Abstimmung
--  * Nach dem Aufdecken von Meldung 3, 7 und 10 kommt statt der nächsten Akte eine Abstimmung mit der Frage des Verlaufs
--    (crisis_decisions). Nur in Partien mit Weltlage; ist die Partie vorbei oder schon entschieden, gibt es keine.
--  * 15 Sekunden. Jeder stimmt Ja oder Nein, auch im Notfunk. Mehrheit der abgegebenen Stimmen Ja: Werte ändern sich
--    wie crisis_decisions.yes (0 bis 3). Gleichstand oder keine Stimme: Nein.
--  * Ausgewertet wird, sobald alle, die online sind, abgestimmt haben, oder wenn die Zeit um ist
--    (Lebenszeichen, Abstimmen und Verlassen lösen die Auswertung aus, wie beim Aufdecken).
--  * Danach geht es mit der nächsten Akte weiter, die Uhr von 30 s läuft neu. Das Ergebnis steht im Funkverkehr.
--  * rooms.vote_until ist in der Phase 'dec' die Frist der Abstimmung.

create or replace function public.g_ns() returns jsonb language sql immutable as $$ select '{
  "hp": 200, "energy": 16, "max": 16, "cost": [0,2,4], "dmg": [1,0.5,0.1], "len": 12, "secs": 30, "dec": 15, "grace": 1,
  "survBonus": 200, "help": {"hp": 20, "en": 2},
  "rew": {"done": 200, "perf": 250, "surv": 100, "win": 150, "award": 50}, "maxPerCard": 130,
  "riss": {"min": 2, "max": 3, "funk": 30, "decide": 10, "checks": 2, "own": 50, "other": 30, "fix": 20, "false": -15}
}'::jsonb $$;

alter table public.rooms drop constraint if exists rooms_phase_check;
alter table public.rooms add constraint rooms_phase_check check (phase in ('vote', 'funk', 'reveal', 'dec'));
alter table public.rooms add column if not exists dec_after int;                           -- offene Abstimmung (3, 7, 10) oder null
alter table public.rooms add column if not exists decisions jsonb not null default '[]';   -- Ergebnisse der Abstimmungen

-- Stimmen bleiben bis zur Auswertung geheim (nur die Zahl ist sichtbar)
create table if not exists public.room_dec_votes (
  room_id    bigint not null references public.rooms(id) on delete cascade,
  after      int not null,
  user_id    uuid not null references public.players(id) on delete cascade,
  yes        boolean not null,
  created_at timestamptz not null default now(),
  primary key (room_id, after, user_id)
);
alter table public.room_dec_votes enable row level security;
revoke all on public.room_dec_votes from anon, authenticated;

-- offene Abstimmung für den Browser: Frage, Ja-Text bei der aktuellen Weltlage, Frist, eigene Stimme, Zahl der Stimmen
create or replace function public.room_dec_view(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('after', d.after, 'q', d.q, 'yesTxt', world_yes_txt(r.world, d.yes),
    'until', (extract(epoch from r.vote_until) * 1000)::bigint, 'secs', (g_ns()->>'dec')::int,
    'n', (select count(*) from room_dec_votes v join room_players rp on rp.room_id = v.room_id and rp.user_id = v.user_id
          where v.room_id = r.id and v.after = r.dec_after),
    'of', (select count(*) from room_players where room_id = r.id),
    'mine', (select v.yes from room_dec_votes v where v.room_id = r.id and v.after = r.dec_after and v.user_id = uid))
  from crisis_decisions d where d.path_id = r.path_id and d.after = r.dec_after $$;

-- Zustand für den Browser: wie in Teil 1, dazu die offene Abstimmung ('dec', je Spieler 'dv') und das letzte Ergebnis ('decLast')
create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'endless', false, 'hardcore', r.hardcore, 'pressure', 0,
    'world', case when r.status <> 'lobby' then r.world end,
    'path', case when r.status <> 'lobby' and r.path_id is not null then public.path_info(r.path_id) end,
    'dec', case when r.status = 'playing' and r.phase = 'dec' then public.room_dec_view(r, uid) end,
    'decLast', case when r.status <> 'lobby' then r.decisions->-1 end,
    'hpMax', case when r.status = 'lobby' then (public.g_ns()->>'hp')::int else r.hp_max end,
    'enMax', (public.g_ns()->>'max')::int,
    'myReact', (select v.r from room_votes v where v.room_id = r.id and v.user_id = uid and v.idx = r.idx and r.phase in ('vote', 'funk')),
    'voteUntil', case when r.status = 'playing' and r.phase = 'vote' and r.vote_until is not null then (extract(epoch from r.vote_until) * 1000)::bigint end,
    -- Riss: nur der eigene Text; ob die Meldung ein Riss ist, sieht man erst in der Funkphase
    'myText', case when r.status = 'playing' and r.idx = any(r.riss_idx) then (select rv.body from riss_variants rv
        where rv.card_id = r.deck[r.idx + 1] and rv.v = public.room_riss_v(r.id, r.idx, uid)) end,
    'myVote', (select jsonb_build_object('t', v.t, 's', v.s) from room_votes v where v.room_id = r.id and v.user_id = uid and v.idx = r.idx and r.phase in ('vote', 'funk')),
    'riss', r.status = 'playing' and r.phase = 'funk',
    'funkUntil', case when r.status = 'playing' and r.phase = 'funk' then (extract(epoch from r.vote_until) * 1000)::bigint end,
    'decideSecs', (public.g_ns()->'riss'->>'decide')::int,
    'checks', (select rp.checks from room_players rp where rp.room_id = r.id and rp.user_id = uid),
    'myRiss', case when r.phase = 'funk' then (select jsonb_build_object('checked', a.checked, 'real', case when a.checked then public.room_riss_v(r.id, r.idx, uid) = 0 end,
        'sus', a.sus, 't2', a.t2, 's2', a.s2, 'done', a.done) from room_riss_acts a where a.room_id = r.id and a.idx = r.idx and a.user_id = uid) end,
    'len', case when r.status = 'lobby' then (public.g_ns()->>'len')::int else coalesce(array_length(r.deck, 1), 0) end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', rp.user_id, 'name', rp.name, 'hp', rp.hp, 'out', false, 'notfunk', r.status <> 'lobby' and rp.hp <= 0, 'score', rp.score,
        'online', public.room_online(rp.last_seen), 'voted', rp.vote_idx = r.idx, 'host', rp.user_id = r.host, 'me', rp.user_id = uid,
        'bonus', false, 'wins', rp.wins, 'en', rp.energy, 'helped', rp.help_used, 'bk', public.mbk_view(rp.mbk),
        'done', r.phase = 'funk' and exists (select 1 from room_riss_acts a where a.room_id = r.id and a.idx = r.idx and a.user_id = rp.user_id and a.done),
        'dv', r.phase = 'dec' and exists (select 1 from room_dec_votes v where v.room_id = r.id and v.after = r.dec_after and v.user_id = rp.user_id)) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

-- Weiter: nach Meldung 3, 7 und 10 erst die Abstimmung (nur mit Weltlage), sonst die nächste Akte; Uhr läuft neu
create or replace function public.api_room_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); nx int;
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter geht weiter'; end if;
  if r.status <> 'playing' or r.phase <> 'reveal' or (a ? 'idx' and (a->>'idx')::int is distinct from r.idx) then return room_state(r, p.id) || '{"dup":true}'; end if;
  nx := r.idx + 1;  -- so viele Meldungen sind aufgedeckt
  if (r.reveal->>'decided')::boolean or nx >= coalesce(array_length(r.deck, 1), 0) then perform room_end(r.id);
  elsif r.world is not null and nx = any(array(select jsonb_array_elements_text(g_world()->'after')::int))
      and exists (select 1 from crisis_decisions where path_id = r.path_id and after = nx) then
    delete from room_dec_votes where room_id = r.id;
    update rooms set phase = 'dec', dec_after = nx, updated_at = now(),
      vote_until = clock_timestamp() + make_interval(secs => (g_ns()->>'dec')::int) where id = r.id;
  else
    update rooms set idx = idx + 1, phase = 'vote', updated_at = now(),
      vote_until = case when hp_max = (g_ns()->>'hp')::int then clock_timestamp() + make_interval(secs => (g_ns()->>'secs')::int) end where id = r.id;
  end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Abstimmung auswerten: Mehrheit der abgegebenen Stimmen Ja ändert die Weltlage; danach die nächste Akte, Uhr läuft neu
create or replace function public.room_dec_close(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; d crisis_decisions; ny int; nn int; yes boolean; w jsonb; k text; txt text; m text;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'dec' then return; end if;
  select * into d from crisis_decisions where path_id = r.path_id and after = r.dec_after;
  select count(*) filter (where v.yes), count(*) filter (where not v.yes) into ny, nn
    from room_dec_votes v join room_players rp on rp.room_id = v.room_id and rp.user_id = v.user_id
    where v.room_id = r.id and v.after = r.dec_after;
  yes := d.yes is not null and r.world is not null and ny > nn;
  w := r.world;
  if yes then
    txt := world_yes_txt(w, d.yes);
    for k in select jsonb_object_keys(d.yes) loop w := world_add(w, k, (d.yes->>k)::int); end loop;
  end if;
  m := case when yes then 'Lageentscheidung: Ja (' || ny || ' von ' || (ny + nn) || case when ny + nn = 1 then ' Stimme). ' else ' Stimmen). ' end || txt || '.'
            when ny + nn = 0 then 'Lageentscheidung: Niemand hat abgestimmt, also Nein. Nichts ändert sich.'
            when ny = nn then 'Lageentscheidung: Gleichstand (' || ny || ' zu ' || nn || '), also Nein. Nichts ändert sich.'
            else 'Lageentscheidung: Nein (' || ny || ' von ' || (ny + nn) || case when ny + nn = 1 then ' Stimme' else ' Stimmen' end || ' für Ja). Nichts ändert sich.' end;
  insert into room_messages (room_id, user_id, name, msg) values (r.id, r.host, '🗳 Lage', left(m, 140));
  update rooms set world = w, phase = 'vote', idx = idx + 1, dec_after = null, updated_at = now(),
    vote_until = case when hp_max = (g_ns()->>'hp')::int then clock_timestamp() + make_interval(secs => (g_ns()->>'secs')::int) end,
    decisions = decisions || jsonb_build_object('after', r.dec_after, 'yes', yes, 'ny', ny, 'nn', nn, 'before', r.world, 'world', w, 'msg', m)
    where id = r.id;
end $$;

-- Auswertung anstoßen: wie in 1.0 (Einordnen, Funkphase), dazu die Abstimmung
create or replace function public.room_maybe_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; pending int; voted int; late boolean;
begin
  select * into r from rooms where id = p_room;
  if r.status <> 'playing' then return; end if;
  late := r.vote_until is not null and clock_timestamp() >= r.vote_until + make_interval(secs => (g_ns()->>'grace')::int);
  if r.phase = 'vote' then
    select count(*) filter (where not out and vote_idx <> r.idx and room_online(last_seen)), count(*) filter (where not out and vote_idx = r.idx)
      into pending, voted from room_players where room_id = r.id;
    if (pending = 0 and voted > 0) or late then perform room_after_vote(r.id); end if;
  elsif r.phase = 'funk' then
    -- alle, die online sind, haben „Fertig“ gedrückt, oder die Zeit ist um
    select count(*) filter (where room_online(rp.last_seen) and not exists (select 1 from room_riss_acts a where a.room_id = r.id and a.idx = r.idx and a.user_id = rp.user_id and a.done))
      into pending from room_players rp where rp.room_id = r.id;
    if pending = 0 or late then perform room_open_votes(r.id); perform room_do_reveal(r.id); end if;
  elsif r.phase = 'dec' then
    -- alle, die online sind, haben abgestimmt (mindestens eine Stimme), oder die Zeit ist um
    select count(*) filter (where room_online(rp.last_seen) and v.user_id is null), count(v.user_id)
      into pending, voted from room_players rp
      left join room_dec_votes v on v.room_id = rp.room_id and v.after = r.dec_after and v.user_id = rp.user_id
      where rp.room_id = r.id;
    if (pending = 0 and voted > 0) or late then perform room_dec_close(r.id); end if;
  end if;
end $$;

-- Abstimmen: Ja oder Nein, auch im Notfunk. Die erste Stimme zählt, doppelte Aufrufe bleiben ohne Wirkung.
create or replace function public.api_room_decide(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  if not (a ? 'yes') or jsonb_typeof(a->'yes') <> 'boolean' then raise exception 'Ungültige Entscheidung'; end if;
  if r.status <> 'playing' or r.phase <> 'dec' or (a->>'after') is distinct from r.dec_after::text then return room_state(r, p.id) || '{"dup":true}'; end if;
  -- Zeit um: erst auswerten, die Stimme zählt nicht mehr
  if r.vote_until is not null and clock_timestamp() >= r.vote_until + make_interval(secs => (g_ns()->>'grace')::int) then
    perform room_maybe_reveal(r.id); select * into r from rooms where id = r.id;
    return room_state(r, p.id) || '{"dup":true,"late":true}';
  end if;
  insert into room_dec_votes (room_id, after, user_id, yes) values (r.id, r.dec_after, p.id, (a->>'yes')::boolean) on conflict do nothing;
  if not found then return room_state(r, p.id) || '{"dup":true}'; end if;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

select public.admin_secure();
