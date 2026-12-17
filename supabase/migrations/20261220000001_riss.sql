-- 1.0 „Nachtschicht“ (Teil 2): Der Riss
--  * In 2 bis 3 der 12 Meldungen einer Partie bekommt mindestens ein Spieler eine veränderte Fassung.
--    Der Server verteilt die Fassungen; jeder Browser bekommt nur den Text seiner eigenen Fassung.
--  * Erste Einordnung ist verbindlich. Danach Funkphase (30 s, nur schreiben) und Entscheidung (10 s):
--    Antwort ändern, Faktencheck (2 pro Partie) oder jemanden verdächtigen (auch sich selbst).
--  * Punkte: passend zur eigenen Fassung (wie gewohnt bis 130), eigene veränderte Fassung erkannt +50,
--    veränderte Fassung eines anderen erkannt +30, Antwort richtig korrigiert +20, falscher Verdacht −15.
--  * Der Schaden richtet sich immer nach der echten Fassung.

create or replace function public.g_ns() returns jsonb language sql immutable as $$ select '{
  "hp": 200, "energy": 16, "max": 16, "cost": [0,2,4], "dmg": [1,0.5,0.1], "len": 12, "secs": 25, "grace": 1,
  "survBonus": 200, "help": {"hp": 20, "en": 2},
  "rew": {"done": 200, "perf": 250, "surv": 100, "win": 150, "award": 50}, "maxPerCard": 130,
  "riss": {"min": 2, "max": 3, "funk": 30, "decide": 10, "checks": 2, "own": 50, "other": 30, "fix": 20, "false": -15}
}'::jsonb $$;

-- Veränderte Fassungen: nur für den Server lesbar
create table if not exists public.riss_variants (
  card_id text not null references public.cards(id) on delete cascade,
  v int not null check (v in (0, 1, 2)),   -- 0 = echte Fassung (Text liegt auch hier, damit alle gleich beliefert werden)
  body text not null,
  tier int not null check (tier between 0 and 5),
  s int not null check (s between 0 and 6),   -- Zeitpunkt direkt als Haltestelle 0–6
  why text not null,
  primary key (card_id, v)
);
alter table public.riss_variants enable row level security;
revoke all on public.riss_variants from anon, authenticated;

-- Wer in welcher Meldung welche Fassung hat (nur veränderte Fassungen stehen hier)
create table if not exists public.room_riss (
  room_id bigint not null references public.rooms(id) on delete cascade,
  idx int not null,
  user_id uuid not null,
  v int not null check (v in (1, 2)),
  primary key (room_id, idx, user_id)
);
alter table public.room_riss enable row level security;
revoke all on public.room_riss from anon, authenticated;

-- Entscheidungen in der Funkphase (geheim bis zum Aufdecken)
create table if not exists public.room_riss_acts (
  room_id bigint not null references public.rooms(id) on delete cascade,
  idx int not null,
  user_id uuid not null,
  checked boolean not null default false,
  sus uuid,
  t2 int, s2 int,
  done boolean not null default false,
  primary key (room_id, idx, user_id)
);
alter table public.room_riss_acts enable row level security;
revoke all on public.room_riss_acts from anon, authenticated;

alter table public.rooms drop constraint if exists rooms_phase_check;
alter table public.rooms add constraint rooms_phase_check check (phase in ('vote', 'funk', 'reveal'));
alter table public.rooms add column if not exists riss_idx int[] not null default '{}';
alter table public.room_players add column if not exists checks int not null default 2;

-- Die 24 freigegebenen Fassungen (s: 0 jetzt, 1 ~5 Jahre, 3 bis 2100, 4 Jahrhunderte, 6 nie)
insert into public.riss_variants (card_id, v, body, tier, s, why) values
('sonne', 1, 'Ein gewaltiger Sonnensturm wie das Carrington-Ereignis 1859 trifft die Erde. Damals verbrannten ganze Städte, heute würde die Strahlung alles Leben an der Oberfläche töten.', 0, 3, 'Städte brannten nicht, und die Atmosphäre schützt uns vor der Strahlung.'),
('sonne', 2, 'Ein gewaltiger Sonnensturm wie das Carrington-Ereignis 1859 trifft die Erde. Damals gab es schöne Polarlichter, heute würde man davon kaum etwas merken.', 4, 3, 'Stromnetze und Satelliten wären ernsthaft gefährdet.'),
('resist', 1, 'Bakterien werden gegen Antibiotika immun. Schon heute sterben jährlich über 500 Millionen Menschen an resistenten Keimen.', 0, 0, 'Die Zahl ist um das 500-Fache aufgeblasen. Echt: über eine Million.'),
('resist', 2, 'Bakterien werden gegen Antibiotika immun. Seit 2020 gibt es ein neues Mittel, gegen das kein Keim immun werden kann.', 4, 6, 'Ein solches Wundermittel gibt es nicht.'),
('plastik', 1, 'Plastikteilchen stecken im Blut, in der Muttermilch und sogar im Gehirn. Eine Studie zeigt: Wer Mikroplastik im Blut hat, wird nach spätestens 10 Jahren unfruchtbar.', 0, 1, 'Diese Studie gibt es nicht.'),
('plastik', 2, 'Plastikteilchen stecken im Blut, in der Muttermilch und sogar im Gehirn. Neue Messungen zeigen: Der Körper scheidet alles vollständig innerhalb eines Tages aus.', 5, 6, 'Teile bleiben im Körper, die Folgen sind noch unklar.'),
('asteroid', 1, 'Ein großer Asteroid trifft die Erde, wie vor 66 Millionen Jahren bei den Dinosauriern. Die NASA hat einen solchen Asteroiden entdeckt, er schlägt 2031 ein.', 0, 1, 'Kein bekannter großer Asteroid ist auf Kollisionskurs.'),
('asteroid', 2, 'Ein großer Asteroid trifft die Erde, wie vor 66 Millionen Jahren bei den Dinosauriern. Seit dem DART-Test kann die NASA jeden Asteroiden problemlos ablenken.', 5, 6, 'DART war ein einzelner Test an einem kleinen Asteroiden.'),
('vulkan', 1, 'Ein Supervulkan wie Yellowstone bricht aus. Asche verdunkelt den Himmel und lässt weltweit Ernten ausfallen. Messungen zeigen: Yellowstone bricht in den nächsten 5 Jahren aus.', 0, 1, 'Es gibt keine solche Vorhersage.'),
('vulkan', 2, 'Ein Supervulkan wie Yellowstone bricht aus. Der letzte Ausbruch war erst vor 300 Jahren, ohne nennenswerte Folgen.', 4, 4, 'Der letzte große Ausbruch war vor etwa 640.000 Jahren.'),
('kabel', 1, 'Über 95 % des weltweiten Datenverkehrs laufen durch Seekabel am Meeresgrund. Alle Kabel laufen durch einen einzigen Knoten vor Ägypten. Ein Anschlag dort legt alles lahm.', 1, 1, 'Es gibt hunderte Kabel auf vielen Wegen.'),
('kabel', 2, 'Seit es Satelliten-Internet gibt, laufen nur noch 5 % des weltweiten Datenverkehrs über Seekabel am Meeresgrund. Was, wenn sie gleichzeitig zerstört werden?', 4, 6, 'Seekabel tragen weiterhin fast alles.'),
('y2038', 1, 'Viele Computer speichern die Zeit als Zahl, die am 19. Januar 2038 überläuft. Dann springen alle Computer der Welt gleichzeitig auf 1901, auch moderne Handys.', 1, 1, 'Moderne Systeme sind längst umgestellt.'),
('y2038', 2, 'Viele ältere Computer speichern die Zeit als Zahl, die am 19. Januar 2038 überläuft. Das Problem wurde 2020 weltweit endgültig gelöst.', 5, 6, 'Alte Geräte und Steuerungen sind noch betroffen.'),
('zvirus', 1, 'Im tauenden Permafrost schlummern uralte Viren. Forscher haben 48.500 Jahre alte Viren wiederbelebt, die Menschen infizieren.', 1, 1, 'Die wiederbelebten Viren befallen nur Amöben.'),
('zvirus', 2, 'Im tauenden Permafrost schlummern uralte Viren. Alle Viren sterben nach spätestens 100 Jahren im Eis ab.', 5, 6, 'Manche überdauern sehr lange.'),
('tsunami', 1, 'Ein Vulkanhang auf La Palma soll ins Meer rutschen und eine riesige Welle über den Atlantik schicken. Seit dem Ausbruch 2021 ist der Hang bereits 40 Meter abgerutscht.', 0, 1, 'Der Hang gilt als stabil.'),
('tsunami', 2, 'Ein Vulkanhang auf La Palma soll ins Meer rutschen. Die Welle wäre an der US-Küste höchstens knöchelhoch.', 5, 6, 'Eine solche Berechnung gibt es nicht.'),
('cyber', 1, 'Hacker, zunehmend mit KI, legen Stromnetze, Wasserwerke oder Banken lahm. Das BSI meldet: Ganz Europa war 2026 schon drei Wochen ohne Strom.', 0, 0, 'Einen solchen Ausfall gab es nicht.'),
('cyber', 2, 'Hacker, zunehmend mit KI, legen Stromnetze, Wasserwerke oder Banken lahm. Das BSI stuft die Lage 2026 als „entspannt, keine Angriffe bekannt“ ein.', 5, 6, 'Angriffe gibt es täglich.'),
('insekten', 1, 'Weltweit sind 99 % aller Insekten schon verschwunden. Ab nächstem Jahr wächst kein Obst mehr.', 0, 1, 'Weltweite Zahlen sind viel niedriger, und Obst wächst weiter.'),
('insekten', 2, 'In manchen Regionen ist die Masse der Insekten zuletzt um über 75 % gewachsen. An Bestäubern fehlt es nicht.', 5, 6, 'Umgedreht: Sie ist um über 75 % geschrumpft.'),
('ozon', 1, 'In den 1980ern riss die Ozonschicht über der Antarktis auf. Das Loch wächst jedes Jahr und erreicht 2030 Europa.', 1, 1, 'Dank des Verbots der FCKW erholt sich die Schicht.'),
('ozon', 2, 'Ein Ozonloch hat es nie gegeben, das war eine Erfindung.', 5, 6, 'Das Loch war real und ist gut gemessen.')
on conflict (card_id, v) do update set body = excluded.body, tier = excluded.tier, s = excluded.s, why = excluded.why;
-- echte Texte der 12 Akten (Stufe/Zeit hier ohne Bedeutung, die echte Wertung kommt aus card_target)
insert into public.riss_variants (card_id, v, body, tier, s, why) values
('sonne', 0, 'Ein gewaltiger Sonnensturm wie das Carrington-Ereignis 1859 trifft die Erde. Damals sprühten Telegrafen Funken, heute wären Stromnetze und Satelliten betroffen.', 0, 0, ''),
('resist', 0, 'Bakterien werden gegen Antibiotika immun. Schon heute sterben jährlich über eine Million Menschen direkt an resistenten Keimen.', 0, 0, ''),
('plastik', 0, 'Plastikteilchen stecken im Blut, in der Muttermilch und sogar im Gehirn. Online kursiert die Angst vor einer schleichenden Vergiftung der Menschheit.', 0, 0, ''),
('asteroid', 0, 'Ein großer Asteroid trifft die Erde, wie vor 66 Millionen Jahren bei den Dinosauriern.', 0, 0, ''),
('vulkan', 0, 'Ein Supervulkan wie Yellowstone bricht aus. Asche verdunkelt den Himmel und lässt weltweit Ernten ausfallen.', 0, 0, ''),
('kabel', 0, 'Über 95 % des weltweiten Datenverkehrs laufen durch Seekabel am Meeresgrund. Was, wenn sie gleichzeitig zerstört werden?', 0, 0, ''),
('y2038', 0, 'Viele ältere Computer speichern die Zeit als Zahl, die am 19. Januar 2038 überläuft. Dann springt ihr Datum auf 1901.', 0, 0, ''),
('zvirus', 0, 'Im tauenden Permafrost schlummern uralte Viren. Forscher haben 48.500 Jahre alte Viren wiederbelebt.', 0, 0, ''),
('tsunami', 0, 'Ein Vulkanhang auf La Palma soll ins Meer rutschen und eine riesige Welle über den Atlantik schicken.', 0, 0, ''),
('cyber', 0, 'Hacker, zunehmend mit KI, legen Stromnetze, Wasserwerke oder Banken lahm. Das BSI stuft die Lage 2026 als „angespannt bis kritisch" ein.', 0, 0, ''),
('insekten', 0, 'In manchen Regionen ist die Masse der Insekten um über 75 % geschrumpft. Ohne Bestäuber fehlen Obst und Gemüse.', 0, 0, ''),
('ozon', 0, 'In den 1980ern riss die Ozonschicht über der Antarktis auf. Viele denken, das Problem sei immer noch akut.', 0, 0, '')
on conflict (card_id, v) do update set body = excluded.body;

-- Ziel einer Fassung: echte Fassung (v = 0) wie gewohnt, veränderte fest aus der Tabelle
create or replace function public.riss_target(p_card text, p_v int) returns jsonb language sql stable security definer set search_path = public as $$
  select case when coalesce(p_v, 0) = 0 then (select jsonb_build_object('t', (x->>'t')::int, 's', (x->>'s')::int) from (select card_target(p_card) x) q)
    else (select jsonb_build_object('t', tier, 's', s) from riss_variants where card_id = p_card and v = p_v) end $$;

create or replace function public.room_riss_v(p_room bigint, p_idx int, p_uid uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select v from room_riss where room_id = p_room and idx = p_idx and user_id = p_uid), 0) $$;

create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'endless', false, 'hardcore', r.hardcore, 'pressure', 0,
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

-- Riss-Meldungen festlegen: 2 bis 3 Stellen (nie die erste Akte), dort Akten mit Fassungen; Fassungen verteilen
create or replace function public.room_riss_setup(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; ns jsonb := g_ns()->'riss'; k int; n int; m int; pos int[] := '{}'; cand int[]; i int; c text; d text[]; u uuid;
begin
  select * into r from rooms where id = p_room for update;
  d := r.deck;
  k := (ns->>'min')::int + floor(random() * ((ns->>'max')::int - (ns->>'min')::int + 1))::int;
  k := least(k, coalesce(array_length(d, 1), 0) - 1);
  if k <= 0 then return; end if;
  -- erst Stellen, an denen schon eine Riss-Akte liegt
  select coalesce(array_agg(g order by random()), '{}') into cand from generate_series(2, array_length(d, 1)) g
    where exists (select 1 from riss_variants where card_id = d[g]);
  pos := cand[1:k];
  -- fehlende Stellen mit Riss-Akten auffüllen, die noch nicht im Stapel sind
  while coalesce(array_length(pos, 1), 0) < k loop
    select g into i from generate_series(2, array_length(d, 1)) g where not (g = any(pos)) and not exists (select 1 from riss_variants where card_id = d[g]) order by random() limit 1;
    select card_id into c from (select distinct card_id from riss_variants) x where not (card_id = any(d)) order by random() limit 1;
    exit when i is null or c is null;
    d[i] := c; pos := pos || i;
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

create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); ns jsonb := g_ns();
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
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(), hp_max = (ns->>'hp')::int,
    vote_until = clock_timestamp() + make_interval(secs => (ns->>'secs')::int), riss_idx = '{}',
    deck = (mp_batch('{}'))[1:(ns->>'len')::int] where id = r.id;
  perform room_riss_setup(r.id);
  select * into r from rooms where id = r.id;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code, 'hardcore', r.hardcore, 'modus', 'nachtschicht') from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Nach dem Einordnen: Riss-Meldung → Funkphase, sonst sofort aufdecken
create or replace function public.room_after_vote(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; ns jsonb := g_ns()->'riss';
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  if r.idx = any(r.riss_idx) then
    update rooms set phase = 'funk', updated_at = now(),
      vote_until = clock_timestamp() + make_interval(secs => (ns->>'funk')::int + (ns->>'decide')::int) where id = r.id;
    insert into room_messages (room_id, user_id, name, msg) values (r.id, r.host, '📡 Funk', 'Riss in der Leitung! Mindestens eine Fassung ist verändert. Beschreibt eure Akte in einem Satz, ohne sie vorzulesen.');
  else
    perform room_open_votes(r.id); perform room_do_reveal(r.id);
  end if;
end $$;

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
  end if;
end $$;

-- Spielleiter deckt auf: in der Einordnung (nur wenn jemand eingeordnet hat) oder in der Funkphase
create or replace function public.api_room_reveal(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter kann aufdecken'; end if;
  if (a ? 'idx' and (a->>'idx')::int is distinct from r.idx) or (a ? 'phase' and a->>'phase' is distinct from r.phase) then return room_state(r, p.id) || '{"dup":true}'; end if;
  if r.status = 'playing' and r.phase = 'vote' and exists (select 1 from room_players where room_id = r.id and vote_idx = r.idx) then perform room_after_vote(r.id);
  elsif r.status = 'playing' and r.phase = 'funk' then
    if clock_timestamp() < r.vote_until - make_interval(secs => (g_ns()->'riss'->>'decide')::int) then raise exception 'Erst nach der Funkphase aufdecken'; end if;
    perform room_open_votes(r.id); perform room_do_reveal(r.id);
  end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Funkphase: Faktencheck, Verdacht, Antwort ändern, Fertig. Die ersten 30 Sekunden sind nur zum Schreiben.
create or replace function public.api_room_riss(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); rp room_players; ns jsonb := g_ns(); act text := coalesce(a->>'act', '');
  i int := (a->>'idx')::int; acts room_riss_acts; t int; s int; to_id uuid; res jsonb := '{}';
begin
  select * into rp from room_players where room_id = r.id and user_id = p.id for update;
  if not found then raise exception 'Du bist nicht in diesem Raum'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  if r.status <> 'playing' or r.phase <> 'funk' or i is distinct from r.idx then return room_state(r, p.id) || '{"dup":true}'; end if;
  if clock_timestamp() >= r.vote_until + make_interval(secs => (ns->>'grace')::int) then
    perform room_maybe_reveal(r.id); select * into r from rooms where id = r.id;
    return room_state(r, p.id) || '{"dup":true,"late":true}';
  end if;
  if act not in ('check', 'suspect', 'change', 'done') then raise exception 'Ungültige Aktion'; end if;
  if clock_timestamp() < r.vote_until - make_interval(secs => (ns->'riss'->>'decide')::int) then
    raise exception 'Noch Funkphase: erst schreiben, gleich entscheiden';
  end if;
  insert into room_riss_acts (room_id, idx, user_id) values (r.id, r.idx, p.id) on conflict do nothing;
  select * into acts from room_riss_acts where room_id = r.id and idx = r.idx and user_id = p.id for update;
  if acts.done then return room_state(r, p.id) || '{"dup":true}'; end if;  -- nach „Fertig“ steht die Entscheidung
  if act = 'check' then
    if acts.checked then raise exception 'Diese Akte hast du schon geprüft'; end if;
    if rp.checks <= 0 then raise exception 'Keine Faktenchecks mehr übrig'; end if;
    update room_players set checks = checks - 1 where room_id = r.id and user_id = p.id;
    update room_riss_acts set checked = true where room_id = r.id and idx = r.idx and user_id = p.id;
    res := jsonb_build_object('check', jsonb_build_object('real', room_riss_v(r.id, r.idx, p.id) = 0));
  elsif act = 'suspect' then
    if acts.sus is not null then raise exception 'Du hast schon jemanden verdächtigt'; end if;
    begin to_id := (a->>'to')::uuid; exception when others then raise exception 'Unbekannter Spieler'; end;
    if not exists (select 1 from room_players where room_id = r.id and user_id = to_id) then raise exception 'Unbekannter Spieler'; end if;
    update room_riss_acts set sus = to_id where room_id = r.id and idx = r.idx and user_id = p.id;
  elsif act = 'change' then
    if rp.vote_idx <> r.idx then raise exception 'Du hast diese Akte nicht eingeordnet'; end if;
    t := (a->>'t')::int; s := (a->>'s')::int;
    if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
    update room_riss_acts set t2 = t, s2 = s where room_id = r.id and idx = r.idx and user_id = p.id;
  else
    update room_riss_acts set done = true where room_id = r.id and idx = r.idx and user_id = p.id;
    perform room_maybe_reveal(r.id);
  end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id) || res;
end $$;

-- Aufdecken: wie in Teil 1, dazu Riss-Wertung. Punkte für die Einordnung richten sich nach der eigenen Fassung,
-- der Schaden und die Energie-Rückgabe nach der echten.
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; ty text; hz text; best int; nbest int; rp record; mine int; dmg int; mb jsonb;
  res jsonb := '[]'; decided boolean; ns jsonb := g_ns(); rs jsonb := g_ns()->'riss'; hit jsonb; winner uuid; newhp int; eid text;
  rea int; cost int; back int; en int; base numeric; threat boolean; wst boolean; voted boolean;
  isr boolean; v int; ot jsonb; ac room_riss_acts; rpts int; susv int; fix boolean; rinfo jsonb := null; scores jsonb := '{}';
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
    cost := (ns->'cost'->>rea)::int;
    if cost > rp.energy then rea := 0; cost := 0; end if;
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
    jsonb_build_object('card', card, 'hz', hz, 'results', res, 'winner', winner, 'bonus', false, 'pressure', 0, 'riss', rinfo));
  update rooms set phase = 'reveal', updated_at = now(), vote_until = null,
    reveal = jsonb_build_object('eid', eid, 'idx', r.idx, 'card', card, 't', et, 's', es, 'ty', ty, 'hz', hz, 'flip', tg->'flip', 'tier', tg->'tier',
      'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided, 'attacker', null, 'winner', winner, 'bonus', false,
      'pressure', 0, 'allHit', false, 'threat', threat, 'base', base, 'hpMax', r.hp_max, 'len', array_length(r.deck, 1), 'riss', rinfo) || card_info(card)
  where id = r.id;
end $$;

select public.admin_secure();
