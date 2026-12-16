-- =====================================================================
-- Migration 11: Fairness und Zugriff
--   · Einordnungen im Mehrspieler bleiben bis zum Aufdecken geheim. Sie liegen bis dahin in
--     room_votes, einer Tabelle, die der Browser weder lesen noch abonnieren kann. Erst beim
--     Aufdecken werden sie nach room_players übernommen (dort waren sie bisher sofort lesbar).
--   · Nur Mitglieder eines Raums dürfen ihn steuern oder seinen Zustand abrufen
--     (Endzeit: aufdecken/weiter bei abwesendem Spielleiter; Erwachen, DAS AUGE, Orden: weiter/auswählen).
--   · Ein zusammengebrochener Einzelspieler-Lauf wird beim nächsten Start abgerechnet,
--     statt die Strafe durch einen Neustart zu umgehen.
--   · Wer beim Start einer Endzeit-Partie nicht mehr in der Lobby erreichbar ist (länger als 40 s weg),
--     wird nicht mitgestartet und kann so nicht ohne eigenes Zutun verlieren.
--   · Verlassen löst nur bei Mitgliedern ein fälliges Aufdecken aus.
-- =====================================================================

create table if not exists public.room_votes (
  room_id bigint not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.players(id) on delete cascade,
  idx integer not null,
  t integer not null,
  s integer not null,
  primary key (room_id, user_id)
);
alter table public.room_votes enable row level security;
revoke all on public.room_votes from anon, authenticated;

-- Stimmen, die beim Einspielen gerade offen sind, ebenfalls verstecken (sie werden beim Aufdecken zurückgeholt).
insert into public.room_votes (room_id, user_id, idx, t, s)
  select rp.room_id, rp.user_id, rp.vote_idx, rp.vote_t, rp.vote_s from public.room_players rp join public.rooms r on r.id = rp.room_id
  where r.status = 'playing' and r.phase = 'vote' and rp.vote_idx = r.idx and rp.vote_t is not null and rp.vote_s is not null
  on conflict (room_id, user_id) do nothing;
-- Nur leeren, was sicher kopiert wurde (eine Stimme, die genau jetzt noch auf altem Weg ankommt, bleibt erhalten).
update public.room_players rp set vote_t = null, vote_s = null from public.room_votes v
  where v.room_id = rp.room_id and v.user_id = rp.user_id and v.idx = rp.vote_idx and v.t = rp.vote_t and v.s = rp.vote_s;


-- Steuern darf nur, wer im Raum ist: der Spielleiter, oder bei abwesendem Spielleiter jedes Mitglied.
create or replace function public.room_can_lead(r public.rooms, uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_players where room_id = r.id and user_id = uid)
    and (r.host = uid or not exists (select 1 from room_players where room_id = r.id and user_id = r.host and last_seen > now() - interval '45 seconds'))
$$;

-- Übernimmt die geheimen Einordnungen der aktuellen Akte kurz vor dem Aufdecken.
create or replace function public.room_open_votes(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  update room_players rp set vote_t = v.t, vote_s = v.s
    from room_votes v, rooms r
    where r.id = p_room and rp.room_id = p_room and v.room_id = p_room and v.user_id = rp.user_id
      and v.idx = r.idx and rp.vote_idx = r.idx;
end $$;

create or replace function public.room_maybe_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; pending int; voted int;
begin
  select * into r from rooms where id = p_room;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  select count(*) filter (where not out and vote_idx <> r.idx and room_online(last_seen)), count(*) filter (where not out and vote_idx = r.idx)
    into pending, voted from room_players where room_id = r.id;
  if pending = 0 and voted > 0 then perform room_open_votes(r.id); perform room_do_reveal(r.id); end if;
end $$;

create or replace function public.api_room_reveal(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter kann aufdecken'; end if;
  if r.status = 'playing' and r.phase = 'vote' and exists (select 1 from room_players where room_id = r.id and vote_idx = r.idx) then perform room_open_votes(r.id); perform room_do_reveal(r.id); end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

create or replace function public.api_room_vote(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int; rp room_players;
begin
  select * into rp from room_players where room_id = r.id and user_id = p.id for update;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'vote' or i <> r.idx then return room_state(r, p.id) || '{"dup":true}'; end if;
  if rp.out then raise exception 'Deine Basis ist zerstört'; end if;
  if rp.vote_idx = r.idx then return room_state(r, p.id) || '{"dup":true}'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  update room_players set vote_idx = r.idx, vote_t = null, vote_s = null where room_id = r.id and user_id = p.id;
  insert into room_votes (room_id, user_id, idx, t, s) values (r.id, p.id, r.idx, t, s)
    on conflict (room_id, user_id) do update set idx = excluded.idx, t = excluded.t, s = excluded.s;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  -- Wer die Lobby verlassen hat (länger als 40 s nicht erreichbar), spielt nicht mit und verliert dadurch auch nichts.
  delete from room_players where room_id = r.id and user_id <> p.id and not room_online(last_seen);
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig, die gerade online sind'; end if;
  delete from room_votes where room_id = r.id;
  update room_players rp set hp = 100, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null, bonus_idx = -1, wins = 0,
    mbk = (select mbk_of(pl) from players pl where pl.id = rp.user_id) where room_id = r.id;
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(), deck = mp_batch('{}') where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code) from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Ein zusammengebrochener, noch nicht abgerechneter Lauf wird beim Neustart abgerechnet.
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; prev_run solo_runs; late jsonb;
begin
  for prev_run in select * from solo_runs where user_id = p.id and status = 'active' and fell for update loop
    late := api_solo_finish(jsonb_build_object('run', prev_run.id)) - 'state' - 'results';
  end loop;
  if late is not null then select * into p from players where id = p.id; end if;
  update solo_runs set status = 'abandoned', finished_at = now() where user_id = p.id and status = 'active';
  insert into solo_runs (user_id, deck) values (p.id, (select array_agg(id) from (select id from cards order by random() limit 10) x)) returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'state', state_of(p))
    || case when late is null then '{}'::jsonb else jsonb_build_object('nachgeholt', late) end;
end $$;

create or replace function public.api_room_leave(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); nh uuid;
begin
  if r.status = 'lobby' then
    delete from room_players where room_id = r.id and user_id = p.id;
    if r.host = p.id then
      select user_id into nh from room_players where room_id = r.id order by joined_at limit 1;
      if nh is null then delete from rooms where id = r.id; else update rooms set host = nh, updated_at = now() where id = r.id; end if;
    end if;
  else
    update room_players set last_seen = now() - interval '1 hour' where room_id = r.id and user_id = p.id;
    if found then perform room_maybe_reveal(r.id); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.api_sp_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  if not exists (select 1 from s_players where room_id = r.id and user_id = p.id) then raise exception 'Du bist nicht in diesem Raum'; end if;
  if r.status = 'playing' and r.phase = 'reveal' and (a->>'round')::int = r.round and (r.host = p.id or r.judges[r.round + 1] = p.id) then perform s_advance(r.id); end if;
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

create or replace function public.api_sp_pick(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row();
begin
  update s_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  if r.status <> 'playing' or r.phase <> 'judge' or (a->>'round')::int <> r.round then return s_state(r, p.id) || '{"dup":true}'; end if;
  if r.judges[r.round + 1] <> p.id then raise exception 'Nur der Beurteiler wählt'; end if;
  if not exists (select 1 from s_answers where room_id = r.id and round = r.round and tok = a->>'tok') then raise exception 'Antwort nicht gefunden'; end if;
  perform s_finish_round(r.id, a->>'tok', 'gewaehlt');
  select * into r from s_rooms where id = r.id;
  return s_state(r, p.id);
end $$;

create or replace function public.api_o_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r o_rooms := o_lock(a->>'code'); p players := me_row();
begin
  if not exists (select 1 from o_players where room_id = r.id and user_id = p.id) then raise exception 'Du bist nicht in diesem Raum'; end if;
  if r.status = 'playing' and (a->>'round')::int = r.round and r.host = p.id then
    if r.phase = 'reveal' then perform o_advance(r.id);
    elsif r.phase = 'ermitteln' and a->>'phase' = 'ermitteln' then
      update o_rooms set phase = 'vote', deadline = now() + make_interval(secs => (o_cfg('kb')->>'voteSec')::int), updated_at = now() where id = r.id;
    end if;
  end if;
  select * into r from o_rooms where id = r.id;
  return o_state(r, p.id);
end $$;

select public.admin_secure();
