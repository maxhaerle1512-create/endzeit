-- 1.2 „Ein Bunker“ (Teil 3): kurzes Erwachen und eine Tagesfrage.
-- Spirituelles Erwachen: Standard ist ein Durchgang (jeder einmal Beurteiler), „lang“ sind zwei Durchgänge.
-- Tagesfrage: statt drei Fragen (je Modus) gibt es eine für alle, das Thema wechselt täglich (Endzeit → Erwachen → Auge).
-- Alle Tagesfrage-Funktionen nehmen weiter einen Modus an, d_mode() liefert aber immer das Thema des Tages.

create or replace function public.api_sp_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); seat uuid[]; n int; j uuid[] := '{}'; k int; cfg jsonb := s_cfg(r.mode); q int[]; cd text[]; tg int := 0; lng boolean := coalesce(a->>'long', '') = 'true';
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
    for k in 1..(case when lng then 2 else 1 end) loop j := j || seat; end loop;   -- Standard: jeder einmal Beurteiler; lang: zweimal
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

create or replace function public.d_theme(p_day date) returns text language sql immutable as $$
  select (array['endzeit','erwachen','auge'])[((p_day - date '2026-01-01') % 3 + 3) % 3 + 1] $$;

-- Jedes Thema kommt nur jeden dritten Tag dran: dann die nächste Frage dieses Themas (keine wird übersprungen).
create or replace function public.d_question(p_mode text, p_day date) returns public.d_questions language sql stable security definer set search_path = public as $$
  select q.* from d_questions q where q.mode = p_mode and q.active order by q.id
  offset (select (((floor((p_day - date '2026-01-01') / 3.0))::int % greatest(1, count(*))::int) + greatest(1, count(*))::int) % greatest(1, count(*))::int
          from d_questions where mode = p_mode and active) limit 1 $$;

create or replace function public.d_mode(m text) returns text language plpgsql stable as $$
begin
  if m is null or m not in ('endzeit','erwachen','auge') then raise exception 'Unbekannter Modus'; end if;
  return d_theme(d_today());
end $$;

create or replace function public.api_d_today(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); m text := d_mode(a->>'mode'); q d_questions := d_question(m, d_today()); ym text := d_theme(d_today() - 1); y d_questions := d_question(d_theme(d_today() - 1), d_today() - 1); mine d_answers;
begin
  select * into mine from d_answers where mode = m and day = d_today() and user_id = p.id;
  return jsonb_build_object('mode', m, 'day', d_today(), 'q', q.text,
    'mine', case when mine.id is not null then jsonb_build_object('id', mine.id, 'text', mine.body, 'likes', mine.likes) end,
    'count', (select count(*) from d_answers where mode = m and day = d_today() and reports < 3),
    -- Antwort des Tages von gestern (meiste Likes)
    'best', (select jsonb_build_object('q', (select text from d_questions where id = d.qid), 'text', d.body, 'name', pl.name, 'likes', d.likes) from d_answers d join players pl on pl.id = d.user_id
             where d.mode = ym and d.day = d_today() - 1 and d.reports < 3 and d.likes > 0 order by d.likes desc, d.created_at limit 1));
end $$;

select public.admin_secure();
