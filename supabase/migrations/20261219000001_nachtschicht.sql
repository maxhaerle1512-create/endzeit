-- 1.0 „Nachtschicht“ (Teil 1): der Freundesabend im Mehrspieler
--  * Gleiche Startwerte für alle: 200 HP, 16 Energie. Der eigene Bunker ist nur noch Aussehen (keine Schutzwerte).
--  * Energie und drei Reaktionen wie im Einzelspieler (0.9). Schaden nach wahrer Stufe und Reaktion,
--    nicht mehr danach, wer besser lag. Kein Endzeit-Druck, kein Siegerbonus pro Runde.
--  * 25 Sekunden pro Meldung; sobald alle eingeordnet haben, wird sofort aufgedeckt.
--  * Notfunk: Wer auf 0 HP fällt, ordnet weiter ein und darf einmal pro Partie eine Hilfslieferung schicken
--    (20 HP oder 2 Energie an einen anderen Bunker).
--  * Auszeichnungen und neue Belohnung in Vorräten.
-- Hardcore-Regel bleibt wie in 0.8.

create or replace function public.g_ns() returns jsonb language sql immutable as $$ select '{
  "hp": 200, "energy": 16, "max": 16, "cost": [0,2,4], "dmg": [1,0.5,0.1], "len": 12, "secs": 25, "grace": 1,
  "survBonus": 200, "help": {"hp": 20, "en": 2},
  "rew": {"done": 200, "perf": 250, "surv": 100, "win": 150, "award": 50}, "maxPerCard": 130
}'::jsonb $$;

alter table public.rooms add column if not exists hp_max int not null default 100;      -- alte Partien behalten 100
alter table public.rooms add column if not exists vote_until timestamptz;               -- null = kein Zeitlimit (alte Partien)
alter table public.room_players add column if not exists energy int not null default 16;
alter table public.room_players add column if not exists vote_r int;                      -- Reaktion, erst beim Aufdecken übernommen
alter table public.room_players add column if not exists waste int not null default 0;    -- unnötiger Vollalarm
alter table public.room_players add column if not exists help_used boolean not null default false;
alter table public.room_players add column if not exists help_eff int not null default 0; -- wirksame Hilfe (HP, Energie × 10)
alter table public.room_votes add column if not exists r int not null default 0;

create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'endless', false, 'hardcore', r.hardcore, 'pressure', 0,
    'hpMax', case when r.status = 'lobby' then (public.g_ns()->>'hp')::int else r.hp_max end,
    'enMax', (public.g_ns()->>'max')::int,
    'myReact', (select v.r from room_votes v where v.room_id = r.id and v.user_id = uid and v.idx = r.idx and r.phase = 'vote'),
    'voteUntil', case when r.status = 'playing' and r.phase = 'vote' and r.vote_until is not null then (extract(epoch from r.vote_until) * 1000)::bigint end,
    'len', case when r.status = 'lobby' then (public.g_ns()->>'len')::int else coalesce(array_length(r.deck, 1), 0) end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', rp.user_id, 'name', rp.name, 'hp', rp.hp, 'out', false, 'notfunk', r.status <> 'lobby' and rp.hp <= 0, 'score', rp.score,
        'online', public.room_online(rp.last_seen), 'voted', rp.vote_idx = r.idx, 'host', rp.user_id = r.host, 'me', rp.user_id = uid,
        'bonus', false, 'wins', rp.wins, 'en', rp.energy, 'helped', rp.help_used, 'bk', public.mbk_view(rp.mbk)) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

-- Start: gleiche Startwerte, 12 Akten, Uhr läuft
create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); ns jsonb := g_ns();
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  delete from room_players where room_id = r.id and user_id <> p.id and not room_online(last_seen);
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig, die gerade online sind'; end if;
  delete from room_votes where room_id = r.id;
  update room_players rp set hp = (ns->>'hp')::int, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null, vote_r = null, bonus_idx = -1, wins = 0,
    energy = (ns->>'energy')::int, waste = 0, help_used = false, help_eff = 0,
    mbk = (select mbk_of(pl) from players pl where pl.id = rp.user_id) where room_id = r.id;
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(), hp_max = (ns->>'hp')::int,
    vote_until = clock_timestamp() + make_interval(secs => (ns->>'secs')::int),
    deck = (mp_batch('{}'))[1:(ns->>'len')::int] where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code, 'hardcore', r.hardcore, 'modus', 'nachtschicht') from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken, sobald alle eingeordnet haben oder die Zeit (plus kurze Kulanz) abgelaufen ist
create or replace function public.room_maybe_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; pending int; voted int; late boolean;
begin
  select * into r from rooms where id = p_room;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  late := r.vote_until is not null and clock_timestamp() >= r.vote_until + make_interval(secs => (g_ns()->>'grace')::int);
  select count(*) filter (where not out and vote_idx <> r.idx and room_online(last_seen)), count(*) filter (where not out and vote_idx = r.idx)
    into pending, voted from room_players where room_id = r.id;
  if (pending = 0 and voted > 0) or late then perform room_open_votes(r.id); perform room_do_reveal(r.id); end if;
end $$;

create or replace function public.room_open_votes(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update room_players rp set vote_t = v.t, vote_s = v.s, vote_r = v.r
    from room_votes v, rooms r
    where r.id = p_room and rp.room_id = p_room and v.room_id = p_room and v.user_id = rp.user_id
      and v.idx = r.idx and rp.vote_idx = r.idx;
end $$;

-- Einordnen + Reaktion (verdeckt bis zum Aufdecken)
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
  if (ns->'cost'->>rea)::int > rp.energy then raise exception 'Nicht genug Energie'; end if;
  update room_players set vote_idx = r.idx, vote_t = null, vote_s = null, vote_r = null where room_id = r.id and user_id = p.id;
  insert into room_votes (room_id, user_id, idx, t, s, r) values (r.id, p.id, r.idx, t, s, rea)
    on conflict (room_id, user_id) do update set idx = excluded.idx, t = excluded.t, s = excluded.s, r = excluded.r;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken: Schaden nach wahrer Stufe und eigener Reaktion. Gleiche Regeln für alle.
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; ty text; hz text; best int; nbest int; rp record; mine int; dmg int; mb jsonb;
  res jsonb := '[]'; decided boolean; ns jsonb := g_ns(); hit jsonb; winner uuid; newhp int; eid text;
  rea int; cost int; back int; en int; base numeric; threat boolean; wst boolean; voted boolean;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  eid := r.id || ':' || r.idx;
  card := r.deck[r.idx + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  base := (g_base())[et + 1]; threat := base > 0;
  select coalesce(max(raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es)), 0) into best from room_players where room_id = r.id;
  select count(*) into nbest from room_players where room_id = r.id and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
  for rp in select * from room_players where room_id = r.id order by joined_at for update loop
    voted := rp.vote_idx = r.idx;
    mine := raw_score(case when voted then rp.vote_t end, rp.vote_s, et, es);
    rea := case when voted and rp.hp > 0 then coalesce(rp.vote_r, 0) else 0 end;
    cost := (ns->'cost'->>rea)::int;
    if cost > rp.energy then rea := 0; cost := 0; end if;  -- Sicherheitsnetz, eigentlich schon beim Einordnen geprüft
    dmg := case when rp.hp <= 0 then 0 else least(rp.hp, round(base * (ns->'dmg'->>rea)::numeric)::int) end;  -- nur, was wirklich abgezogen wird
    back := case when voted and rp.hp > 0 then (case when rp.vote_t = et and rea > 0 then 1 else 0 end) + (case when rp.vote_s = es then 1 else 0 end) else 0 end;
    back := greatest(0, least(back, (ns->>'max')::int - (rp.energy - cost)));
    en := rp.energy - cost + back;
    wst := rea = 2 and not threat;
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    hit := jsonb_build_object('rooms', '[]'::jsonb, 'items', '[]'::jsonb);
    -- Aussehen des Match-Bunkers: Schaden auf 100er-Skala umrechnen
    if dmg > 0 then hit := mp_hit(mb, greatest(1, round(dmg * 100.0 / greatest(1, r.hp_max)))::int, hz); mb := hit->'bk'; end if;
    newhp := greatest(0, rp.hp - dmg);
    update room_players set hp = newhp, out = false, score = score + mine, energy = en, mbk = mb, waste = waste + case when wst then 1 else 0 end, vote_r = null
      where room_id = r.id and user_id = rp.user_id;
    if voted then
      insert into votes (card_id, user_id, t, s) values (card, rp.user_id, rp.vote_t, rp.vote_s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
    end if;
    res := res || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'voted', voted, 't', case when voted then rp.vote_t end,
      's', case when voted then rp.vote_s end, 'p', mine, 'dmg', dmg, 'blocked', false, 'was', rp.hp, 'out', false, 'best', mine = best and best > 0,
      'bonusUsed', false, 'prot', 0, 'by', 'krise', 'r', rea, 'cost', cost, 'back', back, 'energy', en, 'waste', wst,
      'hp', newhp, 'notfunk', newhp <= 0, 'fell', newhp <= 0 and rp.hp > 0, 'rooms', hit->'rooms', 'items', hit->'items');
  end loop;
  winner := null;
  if nbest = 1 and best > 0 then
    select user_id into winner from room_players where room_id = r.id and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
    update room_players set wins = wins + 1 where room_id = r.id and user_id = winner;
  end if;
  decided := r.idx >= coalesce(array_length(r.deck, 1), 1) - 1;
  insert into room_events (room_id, idx, eid, data) values (r.id, r.idx, eid,
    jsonb_build_object('card', card, 'hz', hz, 'results', res, 'winner', winner, 'bonus', false, 'pressure', 0));
  update rooms set phase = 'reveal', updated_at = now(), vote_until = null,
    reveal = jsonb_build_object('eid', eid, 'idx', r.idx, 'card', card, 't', et, 's', es, 'ty', ty, 'hz', hz, 'flip', tg->'flip', 'tier', tg->'tier',
      'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided, 'attacker', null, 'winner', winner, 'bonus', false,
      'pressure', 0, 'allHit', false, 'threat', threat, 'base', base, 'hpMax', r.hp_max, 'len', array_length(r.deck, 1)) || card_info(card)
  where id = r.id;
end $$;

-- Weiter: nächste Akte, Uhr läuft neu
create or replace function public.api_room_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter geht weiter'; end if;
  if r.status <> 'playing' or r.phase <> 'reveal' or (a ? 'idx' and (a->>'idx')::int is distinct from r.idx) then return room_state(r, p.id) || '{"dup":true}'; end if;
  if (r.reveal->>'decided')::boolean or r.idx + 1 >= coalesce(array_length(r.deck, 1), 0) then perform room_end(r.id);
  else
    update rooms set idx = idx + 1, phase = 'vote', updated_at = now(),
      vote_until = case when hp_max = (g_ns()->>'hp')::int then clock_timestamp() + make_interval(secs => (g_ns()->>'secs')::int) end where id = r.id;
  end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Hilfslieferung aus dem Notfunk: einmal pro Partie, 20 HP oder 2 Energie an einen anderen Bunker
create or replace function public.api_room_help(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); rp room_players; tp room_players; k text := coalesce(a->>'kind', '');
  to_id uuid; ns jsonb := g_ns(); gain int; txt text;
begin
  begin to_id := (a->>'to')::uuid; exception when others then raise exception 'Unbekannter Empfänger'; end;
  select * into rp from room_players where room_id = r.id and user_id = p.id for update;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  if r.status <> 'playing' then raise exception 'Die Partie läuft nicht'; end if;
  if r.phase = 'reveal' and coalesce((r.reveal->>'decided')::boolean, false) then raise exception 'Die Partie ist schon entschieden'; end if;
  -- Uhr abgelaufen: erst aufdecken, dann zählt die Lieferung nicht mehr für diese Meldung
  if r.phase = 'vote' and r.vote_until is not null and clock_timestamp() >= r.vote_until + make_interval(secs => (ns->>'grace')::int) then
    perform room_maybe_reveal(r.id); select * into r from rooms where id = r.id;
    return room_state(r, p.id) || '{"late":true}';
  end if;
  if rp.hp > 0 then raise exception 'Hilfslieferungen gibt es nur aus dem Notfunk'; end if;
  if rp.help_used then raise exception 'Deine Hilfslieferung ist schon unterwegs gewesen'; end if;
  if k not in ('hp', 'en') then raise exception 'Ungültige Lieferung'; end if;
  select * into tp from room_players where room_id = r.id and user_id = to_id for update;
  if not found or to_id = p.id then raise exception 'Unbekannter Empfänger'; end if;
  if tp.hp <= 0 then raise exception 'Dieser Bunker ist schon am Boden'; end if;
  if k = 'hp' then
    gain := least((ns->'help'->>'hp')::int, r.hp_max - tp.hp);
    update room_players set hp = hp + gain where room_id = r.id and user_id = to_id;
    txt := '📦 Hilfslieferung an ' || tp.name || ': +' || gain || ' HP';
  else
    gain := least((ns->'help'->>'en')::int, (ns->>'max')::int - tp.energy);
    update room_players set energy = energy + gain where room_id = r.id and user_id = to_id;
    txt := '📦 Hilfslieferung an ' || tp.name || ': +' || gain || ' Energie';
  end if;
  if gain <= 0 then raise exception 'Dieser Bunker ist schon voll versorgt'; end if;
  update room_players set help_used = true, help_eff = case when k = 'hp' then gain else gain * 10 end, last_seen = now() where room_id = r.id and user_id = p.id;
  insert into room_messages (room_id, user_id, name, msg) values (r.id, p.id, p.name, left(txt, 140));
  insert into history (user_id, kind, data) values (p.id, 'hilfslieferung', jsonb_build_object('code', r.code, 'an', to_id, 'art', k, 'wert', gain));
  return room_state(r, p.id) || jsonb_build_object('help', jsonb_build_object('kind', k, 'gain', gain, 'to', to_id));
end $$;

-- Partie-Ende: Rangliste nach Punkten (+200 fürs Überleben), Auszeichnungen, Belohnung in Vorräten:
-- zu Ende gespielt 200 (anteilig), eigene Leistung 0–250, überlebt 100, Gesamtsieg 150, je Auszeichnung 50.
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; rp record; n int; mx int; win boolean; pl players; earn int; va int[]; standings jsonb := '[]'; rnk int := 0; pos int := 0; prevtot int;
  ns jsonb := g_ns(); rw jsonb := g_ns()->'rew'; sb int := (g_ns()->>'survBonus')::int; vor0 int; lost int; i text; rr text; dlt numeric; broke jsonb; rdmg jsonb; hpl int; runden int;
  played int; frac numeric; answered int; hpTop int; hpLow int; scTop int; scLow int; wLow int; wTop int; hTop int; aw text[]; rew jsonb; vdone int; vperf int; vsurv int; vwin int; vaw int;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  played := r.idx + 1; frac := least(1, played::numeric / greatest(1, coalesce(array_length(r.deck, 1), (ns->>'len')::int)));
  select count(*), max(q.score + case when q.hp > 0 then sb else 0 end),
         max(hp) filter (where hp > 0), min(hp), max(score), min(score), min(waste), max(waste), max(help_eff)
    into n, mx, hpTop, hpLow, scTop, scLow, wLow, wTop, hTop from room_players q where q.room_id = r.id;
  for rp in select q.*, q.score + case when q.hp > 0 then sb else 0 end as total from room_players q where q.room_id = r.id
            order by total desc, q.hp desc, q.wins desc, q.joined_at loop
    pos := pos + 1; if rp.total is distinct from prevtot then rnk := pos; prevtot := rp.total; end if;
    select count(*) into answered from room_events e, jsonb_array_elements(e.data->'results') x
      where e.room_id = r.id and x->>'id' = rp.user_id::text and coalesce((x->>'voted')::boolean, false);
    select * into pl from players where id = rp.user_id for no key update;
    pl.bk := bk_norm(pl.bk); vor0 := pl.vor;
    win := n > 1 and rp.total = mx;
    -- Auszeichnungen: nur, wenn sich jemand abhebt (nicht, wenn alle gleich sind)
    aw := '{}';
    if n > 1 and rp.hp > 0 and rp.hp = hpTop and hpLow < hpTop then aw := aw || 'bunker'::text; end if;
    if n > 1 and rp.score = scTop and scLow < scTop then aw := aw || 'analyst'::text; end if;
    if n > 1 and rp.waste = wLow and wTop > wLow and answered * 2 >= played then aw := aw || 'kopf'::text; end if;
    if n > 1 and hTop > 0 and rp.help_eff = hTop then aw := aw || 'retter'::text; end if;
    vdone := round((rw->>'done')::int * least(frac, answered::numeric / greatest(1, coalesce(array_length(r.deck, 1), (ns->>'len')::int))));  -- nur, wer wirklich mitgespielt hat
    vperf := round((rw->>'perf')::int * least(1, rp.score::numeric / greatest(1, played * (ns->>'maxPerCard')::int)));
    vsurv := case when rp.hp > 0 then (rw->>'surv')::int else 0 end;
    vwin := case when win then (rw->>'win')::int else 0 end;
    vaw := (rw->>'award')::int * coalesce(array_length(aw, 1), 0);
    earn := round((vdone + vperf + vsurv + vwin + vaw) * (case when bk_lv(pl.bk,'cmd') >= 5 then 1.1 else 1 end));
    rew := jsonb_build_object('done', vdone, 'perf', vperf, 'surv', vsurv, 'win', vwin, 'awards', vaw, 'cmd', earn - (vdone + vperf + vsurv + vwin + vaw));
    va := add_vor(pl.vor, pl.bk, earn); pl.vor := va[1]; lost := va[2];
    broke := '[]'; rdmg := '[]'; hpl := 0;
    if r.hardcore and rp.mbk is not null then
      for i in select jsonb_object_keys(g_items()) loop
        dlt := coalesce((rp.mbk->'ihp0'->>i)::numeric, 100) - bk_ihp(rp.mbk, i);
        dlt := least(round(dlt), bk_ihp(pl.bk, i));
        if dlt > 0 then
          pl.bk := jsonb_set(pl.bk, array['ihp', i], to_jsonb(bk_ihp(pl.bk, i) - dlt));
          broke := broke || jsonb_build_object('id', i, 'd', dlt, 'st', item_stage(bk_ihp(pl.bk, i)));
        end if;
      end loop;
      if jsonb_typeof(rp.mbk->'rhp0') = 'object' then
        foreach rr in array array['gen','cmd','lager','werk'] loop
          dlt := coalesce((rp.mbk->'rhp0'->>rr)::numeric, bk_rmax(rp.mbk, rr)) - bk_rhp(rp.mbk, rr);
          dlt := least(round(dlt), bk_rhp(pl.bk, rr) - 1);
          if dlt > 0 then
            pl.bk := jsonb_set(pl.bk, array['rhp', rr], to_jsonb(bk_rhp(pl.bk, rr) - dlt));
            rdmg := rdmg || jsonb_build_object('id', rr, 'd', dlt);
          end if;
        end loop;
      end if;
      hpl := greatest(0, least(round(bk_maxhp(pl.bk) * (r.hp_max - greatest(0, least(r.hp_max, rp.hp))) / greatest(1, r.hp_max)::numeric), bk_hp(pl.bk) - 1));
      if hpl > 0 then pl.bk := jsonb_set(pl.bk, '{hp}', to_jsonb(bk_hp(pl.bk) - hpl)); end if;
    end if;
    select count(*) into runden from room_events e, jsonb_array_elements(e.data->'results') x
      where e.room_id = r.id and x->>'id' = rp.user_id::text and coalesce((x->>'hp')::int, 0) > 0;
    update players set vor = pl.vor, pts = pts + rp.total, games = games + 1, bk = pl.bk, updated_at = now() where id = pl.id;
    standings := standings || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'rank', rnk, 'hp', rp.hp, 'hpMax', r.hp_max, 'out', false, 'notfunk', rp.hp <= 0,
      'score', rp.score, 'survBonus', case when rp.hp > 0 then sb else 0 end, 'total', rp.total, 'wins', rp.wins, 'waste', rp.waste, 'helpEff', rp.help_eff,
      'win', win, 'lose', false, 'earn', earn, 'bonus', 0, 'rew', rew, 'awards', to_jsonb(aw), 'lostCap', lost, 'gain', pl.vor - vor0, 'loss', 0,
      'defects', '[]'::jsonb, 'rooms', rdmg, 'items', broke, 'hpLoss', hpl);
    insert into history (user_id, kind, data) values (rp.user_id, 'partie_ende', jsonb_build_object('code', r.code, 'rang', rnk, 'sieg', win, 'niederlage', false,
      'punkte', rp.total, 'gewinn', pl.vor - vor0, 'verlust', 0, 'runden', runden, 'hardcore', r.hardcore, 'auszeichnungen', to_jsonb(aw)));
  end loop;
  update rooms set status = 'ended', ended_at = now(), updated_at = now(), vote_until = null,
    final = jsonb_build_object('standings', standings, 'rounds', played, 'hardcore', r.hardcore, 'hpMax', r.hp_max) where id = r.id;
end $$;

-- Laufende Partien beim Einspielen: auf die neuen Regeln umstellen (doppelte HP-Skala, volle Energie, Uhr läuft)
update public.room_players rp set hp = least(200, rp.hp * 2), out = false, energy = 16
  from public.rooms r where r.id = rp.room_id and r.status = 'playing' and r.hp_max = 100;
update public.rooms set hp_max = 200, vote_until = case when phase = 'vote' then clock_timestamp() + interval '25 seconds' end
  where status = 'playing' and hp_max = 100;

select public.admin_secure();
