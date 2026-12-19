-- 1.4 „Gemeinsame Weltlage“ (Teil 1, Mehrspieler): Krisenverlauf und gemeinsame Weltlage
--  * Eine Partie ist ein zufälliger Krisenverlauf (nie die letzte Nacht), möglichst nicht der, den der Spielleiter zuletzt gespielt hat.
--    Je Platz eine der austauschbaren Akten, bevorzugt eine, die die Mitspieler zuletzt nicht hatten.
--  * Eine Weltlage für den ganzen Raum (wie im Einzelspieler: Versorgung, Strom, Ruhe, 0 bis 3, Start 2).
--    Echte Gefahr (S bis C): Bleibt die Hälfte oder mehr im Normalbetrieb, sinkt der Wert der Art um 1.
--    Harmlose Akte (D, F): Gibt die Hälfte oder mehr Vollalarm, sinkt die Ruhe um 1.
--    Es zählen alle, die eingeordnet haben und vor der Meldung noch HP hatten (nicht im Notfunk).
--    Versorgung 0: Vorsorge kostet 3. Ruhe 0: Vollalarm kostet 5. Das gilt für alle.
--  * 30 Sekunden pro Meldung (vorher 25).
--  * Riss nur an Plätzen des Verlaufs, deren Akten Fassungen haben (Fieberjahr: 1 Riss, sonst 2 bis 3).
--  * Partien, die beim Einspielen schon laufen, spielen ohne Weltlage zu Ende (world = null).

create or replace function public.g_ns() returns jsonb language sql immutable as $$ select '{
  "hp": 200, "energy": 16, "max": 16, "cost": [0,2,4], "dmg": [1,0.5,0.1], "len": 12, "secs": 30, "grace": 1,
  "survBonus": 200, "help": {"hp": 20, "en": 2},
  "rew": {"done": 200, "perf": 250, "surv": 100, "win": 150, "award": 50}, "maxPerCard": 130,
  "riss": {"min": 2, "max": 3, "funk": 30, "decide": 10, "checks": 2, "own": 50, "other": 30, "fix": 20, "false": -15}
}'::jsonb $$;

alter table public.rooms add column if not exists path_id text;
alter table public.rooms add column if not exists world jsonb;   -- null = Partie ohne Weltlage (vor 1.4)

-- Kosten einer Reaktion im Raum (ohne Weltlage wie bisher)
create or replace function public.room_cost(w jsonb, rea int) returns int language sql immutable as $$
  select case when w is null then ((g_ns()->'cost')->>rea)::int else world_cost(w, rea) end $$;

-- Name, Einleitung und Abschnitte eines Verlaufs für den Browser
create or replace function public.path_info(pid text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', p.id, 'name', p.name, 'intro', p.intro,
    'phases', (select jsonb_agg(ph order by pos) from (select distinct on (pos) pos, phase ph from crisis_slots where path_id = p.id order by pos) x))
    from crisis_paths p where p.id = pid), 'null'::jsonb) $$;

-- Zustand für den Browser: wie in 1.0 (Riss), dazu Weltlage und Verlauf
create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'endless', false, 'hardcore', r.hardcore, 'pressure', 0,
    'world', case when r.status <> 'lobby' then r.world end,
    'path', case when r.status <> 'lobby' and r.path_id is not null then public.path_info(r.path_id) end,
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
        'done', r.phase = 'funk' and exists (select 1 from room_riss_acts a where a.room_id = r.id and a.idx = r.idx and a.user_id = rp.user_id and a.done)) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

-- Riss im Krisenverlauf: nur an Plätzen (ab der zweiten Meldung), für die der Verlauf eine Akte mit Fassungen hat.
-- Liegt dort gerade eine andere Akte des Platzes, wird sie gegen eine mit Fassungen getauscht. Partien ohne Verlauf wie bisher.
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'room_riss_setup_base' and pronamespace = 'public'::regnamespace) then
    alter function public.room_riss_setup(bigint) rename to room_riss_setup_base;
  end if;
end $$;
create or replace function public.room_riss_setup(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; ns jsonb := g_ns()->'riss'; k int; pos int[] := '{}'; cand int[]; i int; c text; d text[]; u uuid;
begin
  select * into r from rooms where id = p_room for update;
  if r.path_id is null then perform room_riss_setup_base(p_room); return; end if;
  d := r.deck;
  k := (ns->>'min')::int + floor(random() * ((ns->>'max')::int - (ns->>'min')::int + 1))::int;
  k := least(k, coalesce(array_length(d, 1), 0) - 1);
  if k <= 0 then return; end if;
  -- erst Plätze, an denen schon eine Akte mit Fassungen liegt
  select coalesce(array_agg(g order by exists (select 1 from riss_variants where card_id = d[g]) desc, random()), '{}') into cand
    from generate_series(2, array_length(d, 1)) g
    where exists (select 1 from crisis_slots cs where cs.path_id = r.path_id and cs.pos = g and exists (select 1 from riss_variants rv where rv.card_id = cs.card_id));
  pos := cand[1:k];
  foreach i in array pos loop
    if not exists (select 1 from riss_variants where card_id = d[i]) then
      select cs.card_id into c from crisis_slots cs where cs.path_id = r.path_id and cs.pos = i and not (cs.card_id = any(d))
        and exists (select 1 from riss_variants rv where rv.card_id = cs.card_id) order by random() limit 1;
      if c is null then pos := array_remove(pos, i); else d[i] := c; end if;
    end if;
  end loop;
  -- jeder bekommt mit 50 % eine veränderte Fassung, mindestens einer; so verrät die eigene Fassung nicht sicher die der anderen
  foreach i in array pos loop
    for u in select user_id from room_players where room_id = r.id order by random() loop
      if random() < 0.5 or not exists (select 1 from room_riss where room_id = r.id and idx = i - 1) then
        insert into room_riss (room_id, idx, user_id, v) values (r.id, i - 1, u, 1 + floor(random() * 2)::int) on conflict do nothing;
      end if;
    end loop;
  end loop;
  update rooms set deck = d, riss_idx = (select coalesce(array_agg(x - 1 order by x), '{}') from unnest(pos) x) where id = r.id;
end $$;

-- Start: gleiche Startwerte, Krisenverlauf, Weltlage, Uhr läuft
create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); ns jsonb := g_ns(); recent text[]; last_pid text; pid text; dk text[]; w jsonb := g_world()->'start';
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  delete from room_players where room_id = r.id and user_id <> p.id and not room_online(last_seen);
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig, die gerade online sind'; end if;
  delete from room_votes where room_id = r.id;
  delete from room_riss where room_id = r.id;
  delete from room_riss_acts where room_id = r.id;
  update room_players rp set hp = (ns->>'hp')::int, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null, vote_r = null, bonus_idx = -1, wins = 0,
    energy = (ns->>'energy')::int, waste = 0, help_used = false, help_eff = 0, checks = (ns->'riss'->>'checks')::int,
    mbk = (select mbk_of(pl) from players pl where pl.id = rp.user_id) where room_id = r.id;
  -- Akten, die die Mitspieler in ihren letzten Partien hatten (je Mitspieler die letzten 2)
  select coalesce(array_agg(c), '{}') into recent from (
    select unnest(o.deck) c from rooms o where o.id in (
      select l.room_id from room_players m cross join lateral (
        select q.room_id from room_players q where q.user_id = m.user_id and q.room_id <> r.id order by q.room_id desc limit 2) l
      where m.room_id = r.id)) z;
  -- Verlauf: möglichst nicht der, den der Spielleiter zuletzt gespielt hat
  select o.path_id into last_pid from room_players q join rooms o on o.id = q.room_id
    where q.user_id = r.host and o.id <> r.id and o.path_id is not null order by o.id desc limit 1;
  select cp.id into pid from crisis_paths cp where not cp.hidden order by (cp.id = last_pid) is true,
    (select count(*) from (select pos from crisis_slots where path_id = cp.id group by pos having bool_and(card_id = any(recent))) z), random() limit 1;
  select array_agg(c order by pos) into dk from (
    select distinct on (pos) pos, card_id c from crisis_slots where path_id = pid order by pos, (card_id = any(recent)), random()) z;
  if pid is null or dk is null then pid := null; w := null; dk := (mp_batch('{}'))[1:(ns->>'len')::int]; end if;  -- Sicherheitsnetz
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(), hp_max = (ns->>'hp')::int,
    vote_until = clock_timestamp() + make_interval(secs => (ns->>'secs')::int), riss_idx = '{}',
    path_id = pid, world = w, deck = dk where id = r.id;
  perform room_riss_setup(r.id);
  select * into r from rooms where id = r.id;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code, 'hardcore', r.hardcore, 'modus', 'nachtschicht', 'verlauf', pid)
    from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Einordnen + Reaktion: Kosten nach der Weltlage
create or replace function public.api_room_vote(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  rea int := coalesce((a->>'r')::int, 0); rp room_players; ns jsonb := g_ns();
begin
  select * into rp from room_players where room_id = r.id and user_id = p.id for update;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'vote' or i is distinct from r.idx then return room_state(r, p.id) || '{"dup":true}'; end if;
  if r.vote_until is not null and clock_timestamp() >= r.vote_until + make_interval(secs => (ns->>'grace')::int) then
    perform room_maybe_reveal(r.id); select * into r from rooms where id = r.id;
    return room_state(r, p.id) || '{"dup":true,"late":true}';
  end if;
  if rp.out then raise exception 'Deine Basis ist zerstört'; end if;
  if rp.vote_idx = r.idx then return room_state(r, p.id) || '{"dup":true}'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  if rea not between 0 and 2 then raise exception 'Ungültige Reaktion'; end if;
  if rp.hp <= 0 then rea := 0; end if;  -- im Notfunk gibt es nichts mehr zu schützen
  if room_cost(r.world, rea) > rp.energy then raise exception 'Nicht genug Energie'; end if;
  update room_players set vote_idx = r.idx, vote_t = null, vote_s = null, vote_r = null where room_id = r.id and user_id = p.id;
  insert into room_votes (room_id, user_id, idx, t, s, r) values (r.id, p.id, r.idx, t, s, rea)
    on conflict (room_id, user_id) do update set idx = excluded.idx, t = excluded.t, s = excluded.s, r = excluded.r;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken: wie in 1.0 (Riss), dazu Kosten nach der Weltlage und die gemeinsame Folge
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; ty text; hz text; best int; nbest int; rp record; mine int; dmg int; mb jsonb;
  res jsonb := '[]'; decided boolean; ns jsonb := g_ns(); rs jsonb := g_ns()->'riss'; hit jsonb; winner uuid; newhp int; eid text;
  rea int; cost int; back int; en int; base numeric; threat boolean; wst boolean; voted boolean;
  isr boolean; v int; ot jsonb; ac room_riss_acts; rpts int; susv int; fix boolean; rinfo jsonb := null; scores jsonb := '{}';
  gw jsonb := g_world(); w jsonb; fk text; nc int := 0; n0 int := 0; n2 int := 0; wl jsonb := null;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase not in ('vote', 'funk') then return; end if;
  eid := r.id || ':' || r.idx;
  card := r.deck[r.idx + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  base := (g_base())[et + 1]; threat := base > 0;
  isr := r.phase = 'funk';
  -- Einordnungspunkte je Spieler (nach eigener Fassung)
  for rp in select * from room_players where room_id = r.id loop
    v := case when isr then room_riss_v(r.id, r.idx, rp.user_id) else 0 end;
    ot := case when v > 0 then riss_target(card, v) else jsonb_build_object('t', et, 's', es) end;
    scores := scores || jsonb_build_object(rp.user_id::text, raw_score(case when rp.vote_idx = r.idx then rp.vote_t end, rp.vote_s, (ot->>'t')::int, (ot->>'s')::int));
  end loop;
  select coalesce(max(x.value::int), 0) into best from jsonb_each_text(scores) x;
  select count(*) into nbest from jsonb_each_text(scores) x where x.value::int = best;
  for rp in select * from room_players where room_id = r.id order by joined_at for update loop
    voted := rp.vote_idx = r.idx;
    mine := (scores->>rp.user_id::text)::int;
    v := 0; rpts := 0; fix := false; susv := null; ac := null;
    if isr then
      v := room_riss_v(r.id, r.idx, rp.user_id);
      select * into ac from room_riss_acts where room_id = r.id and idx = r.idx and user_id = rp.user_id;
      if ac.sus is not null then
        susv := room_riss_v(r.id, r.idx, ac.sus);
        rpts := rpts + case when susv > 0 then (case when ac.sus = rp.user_id then (rs->>'own')::int else (rs->>'other')::int end) else (rs->>'false')::int end;
      end if;
      if voted and ac.t2 = et and ac.s2 = es and (rp.vote_t, rp.vote_s) is distinct from (et, es) then fix := true; rpts := rpts + (rs->>'fix')::int; end if;
    end if;
    rea := case when voted and rp.hp > 0 then coalesce(rp.vote_r, 0) else 0 end;
    cost := room_cost(r.world, rea);
    if cost > rp.energy then rea := 0; cost := 0; end if;
    -- Weltlage: Es zählt, wer eingeordnet hat und nicht im Notfunk ist
    if voted and rp.hp > 0 then
      nc := nc + 1; n0 := n0 + case when rea = 0 then 1 else 0 end; n2 := n2 + case when rea = 2 then 1 else 0 end;
    end if;
    dmg := case when rp.hp <= 0 then 0 else least(rp.hp, round(base * (ns->'dmg'->>rea)::numeric)::int) end;
    back := case when voted and rp.hp > 0 then (case when rp.vote_t = et and rea > 0 then 1 else 0 end) + (case when rp.vote_s = es then 1 else 0 end) else 0 end;
    back := greatest(0, least(back, (ns->>'max')::int - (rp.energy - cost)));
    en := rp.energy - cost + back;
    wst := rea = 2 and not threat;
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    hit := jsonb_build_object('rooms', '[]'::jsonb, 'items', '[]'::jsonb);
    if dmg > 0 then hit := mp_hit(mb, greatest(1, round(dmg * 100.0 / greatest(1, r.hp_max)))::int, hz); mb := hit->'bk'; end if;
    newhp := greatest(0, rp.hp - dmg);
    update room_players set hp = newhp, out = false, score = greatest(0, score + mine + rpts), energy = en, mbk = mb,
      waste = waste + case when wst then 1 else 0 end, vote_r = null
      where room_id = r.id and user_id = rp.user_id;
    if voted and v = 0 then  -- nur Einordnungen der echten Fassung zählen für die Community
      insert into votes (card_id, user_id, t, s) values (card, rp.user_id, rp.vote_t, rp.vote_s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
    end if;
    res := res || (jsonb_build_object('id', rp.user_id, 'name', rp.name, 'voted', voted, 't', case when voted then rp.vote_t end,
      's', case when voted then rp.vote_s end, 'p', mine, 'dmg', dmg, 'blocked', false, 'was', rp.hp, 'out', false, 'best', mine = best and best > 0,
      'bonusUsed', false, 'prot', 0, 'by', 'krise', 'r', rea, 'cost', cost, 'back', back, 'energy', en, 'waste', wst,
      'hp', newhp, 'notfunk', newhp <= 0, 'fell', newhp <= 0 and rp.hp > 0, 'rooms', hit->'rooms', 'items', hit->'items')
      || case when isr then jsonb_build_object('v', v, 'rp', rpts, 'sus', ac.sus, 'susOk', case when ac.sus is not null then susv > 0 end,
           'fix', fix, 'checked', coalesce(ac.checked, false), 't2', ac.t2, 's2', ac.s2) else '{}'::jsonb end);
  end loop;
  -- Gemeinsame Weltlage: Folge einer echten Gefahr (S bis C), wenn die Hälfte oder mehr im Normalbetrieb blieb;
  -- unnötiger Vollalarm bei D/F senkt die Ruhe, wenn die Hälfte oder mehr ihn gab
  w := r.world;
  if w is not null and nc > 0 then
    fk := gw->'folge'->>ty;
    if et <= 3 and fk is not null then
      if n0 * 2 >= nc then
        w := world_add(w, fk, -1);
        if (w->>fk)::int < (r.world->>fk)::int then
          wl := jsonb_build_object('folge', jsonb_build_object('k', fk, 'name', gw->'names'->>fk, 'd', -1, 'to', (w->>fk)::int, 'n', n0, 'of', nc));
        end if;
      else
        wl := jsonb_build_object('hold', jsonb_build_object('k', fk, 'name', gw->'names'->>fk, 'n', nc - n0, 'of', nc));
      end if;
    elsif et >= 4 and n2 * 2 >= nc then
      w := world_add(w, 'r', -1);
      if (w->>'r')::int < (r.world->>'r')::int then
        wl := jsonb_build_object('calm', jsonb_build_object('k', 'r', 'name', gw->'names'->>'r', 'd', -1, 'to', (w->>'r')::int, 'n', n2, 'of', nc));
      end if;
    end if;
  end if;
  if isr then
    select jsonb_build_object('variants', coalesce(jsonb_agg(jsonb_build_object('v', rv.v, 'body', rv.body, 'why', rv.why, 't', rv.tier, 's', rv.s) order by rv.v), '[]'))
      into rinfo from riss_variants rv where rv.card_id = card and rv.v in (select x.v from room_riss x where x.room_id = r.id and x.idx = r.idx);
  end if;
  winner := null;
  if nbest = 1 and best > 0 then
    select x.key::uuid into winner from jsonb_each_text(scores) x where x.value::int = best;
    update room_players set wins = wins + 1 where room_id = r.id and user_id = winner;
  end if;
  decided := r.idx >= coalesce(array_length(r.deck, 1), 1) - 1;
  insert into room_events (room_id, idx, eid, data) values (r.id, r.idx, eid,
    jsonb_build_object('card', card, 'hz', hz, 'results', res, 'winner', winner, 'bonus', false, 'pressure', 0, 'riss', rinfo, 'world', w, 'wl', wl));
  update rooms set phase = 'reveal', updated_at = now(), vote_until = null, world = w,
    reveal = jsonb_build_object('eid', eid, 'idx', r.idx, 'card', card, 't', et, 's', es, 'ty', ty, 'hz', hz, 'flip', tg->'flip', 'tier', tg->'tier',
      'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided, 'attacker', null, 'winner', winner, 'bonus', false,
      'pressure', 0, 'allHit', false, 'threat', threat, 'base', base, 'hpMax', r.hp_max, 'len', array_length(r.deck, 1), 'riss', rinfo,
      'world', w, 'wl', wl) || card_info(card)
  where id = r.id;
end $$;

-- Partie-Ende: wie bisher, dazu Weltlage und Verlauf im Endstand
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare st text;
begin
  select status into st from rooms where id = p_room for update;
  if st is distinct from 'playing' then return; end if;  -- nur der eine Übergang playing → ended vergibt
  perform room_end_base(p_room);
  update rooms set final = final || jsonb_build_object('world', world, 'path', path_info(path_id)->'name')
    where id = p_room and world is not null and final is not null;
  -- Ein Fehler bei den Erinnerungsstücken darf das Partie-Ende nie verhindern
  begin
    perform room_keepsakes(p_room);
  exception when others then
    raise warning 'Erinnerungsstücke für Raum % nicht vergeben: %', p_room, sqlerrm;
  end;
end $$;

select public.admin_secure();
