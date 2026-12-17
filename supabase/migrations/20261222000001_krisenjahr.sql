-- 1.1 „Krisenjahr“ (Teil 1, Einzelspieler): Krisenverläufe, Weltlage, Lageentscheidungen
--  * Eine Partie ist ein Krisenverlauf mit 12 Meldungen in vier Abschnitten. Jeder Platz hat 2 bis 3 austauschbare Akten.
--  * Drei Weltwerte von 0 bis 3, Start 2: Versorgung (v), Strom (s), Ruhe (r).
--    Folge: Eine echte Gefahr (Stufe S bis C) senkt im Normalbetrieb einen Wert um 1, je nach Art der Akte.
--    Vollalarm bei einer D- oder F-Akte senkt die Ruhe um 1.
--    Versorgung 0: Vorsorge kostet 3 statt 2. Ruhe 0: Vollalarm kostet 5 statt 4. Strom 0 sperrt später die aktiven Geräte.
--  * Nach Meldung 3, 7 und 10 eine Lageentscheidung (Ja/Nein). Ja ändert Werte, Nein ändert nichts.

create table if not exists public.crisis_paths (
  id    text primary key,
  name  text not null,
  intro text not null
);
create table if not exists public.crisis_slots (
  path_id text not null references public.crisis_paths(id) on delete cascade,
  pos     int not null check (pos between 1 and 12),
  phase   text not null,
  card_id text not null references public.cards(id) on delete cascade,
  primary key (path_id, pos, card_id)
);
create table if not exists public.crisis_decisions (
  path_id text not null references public.crisis_paths(id) on delete cascade,
  after   int not null check (after in (3, 7, 10)),
  q       text not null,
  yes     jsonb not null,        -- z. B. {"v":1,"r":-1}
  yes_txt text not null,
  primary key (path_id, after)
);
-- Verläufe und Entscheidungen sind kein Geheimnis, werden aber nur über die Partie ausgeliefert
alter table public.crisis_paths enable row level security;
alter table public.crisis_slots enable row level security;
alter table public.crisis_decisions enable row level security;
revoke all on public.crisis_paths, public.crisis_slots, public.crisis_decisions from anon, authenticated;

alter table public.solo_runs add column if not exists path_id text;
alter table public.solo_runs add column if not exists world jsonb not null default '{"v":2,"s":2,"r":2}';
alter table public.solo_runs add column if not exists dec_after int;          -- offene Lageentscheidung (3, 7, 10) oder null
alter table public.solo_runs add column if not exists decisions jsonb not null default '[]';

create or replace function public.g_world() returns jsonb language sql immutable as $$ select '{
  "start": {"v": 2, "s": 2, "r": 2}, "min": 0, "max": 3,
  "folge": {"klima": "v", "bio": "v", "sozial": "r", "ki": "r", "atom": "r", "cyber": "s", "kosmos": "s"},
  "costAt0": {"v": [1, 3], "r": [2, 5]},
  "after": [3, 7, 10],
  "names": {"v": "Versorgung", "s": "Strom", "r": "Ruhe"}
}'::jsonb $$;

-- Kosten einer Reaktion bei der aktuellen Weltlage
create or replace function public.world_cost(w jsonb, rea int) returns int language sql immutable as $$
  select case when rea = 1 and coalesce((w->>'v')::int, 2) <= 0 then 3
              when rea = 2 and coalesce((w->>'r')::int, 2) <= 0 then 5
              else ((g_alarm()->'cost')->>rea)::int end $$;

create or replace function public.world_add(w jsonb, k text, d int) returns jsonb language sql immutable as $$
  select jsonb_set(w, array[k], to_jsonb(greatest(0, least(3, coalesce((w->>k)::int, 2) + d)))) $$;

-- ---------- Inhalte: 3 Verläufe (Entwurf, vom Nutzer freizugeben) ----------
insert into public.crisis_paths (id, name, intro) values
('winter', 'Schwarzer Winter', 'Winter 2042. Die Netze sind überlastet, die Lager halb leer. Jede Meldung kann das Licht kosten.'),
('fieber', 'Fieberjahr', 'Frühjahr 2031. In drei Ländern füllen sich die Kliniken. Gerüchte verbreiten sich schneller als das Virus.'),
('netz', 'Lautes Netz', 'Herbst 2029. Niemand weiß mehr, welche Meldung echt ist. Die Maschinen reden lauter als die Menschen.')
on conflict (id) do update set name = excluded.name, intro = excluded.intro;

delete from public.crisis_slots where path_id in ('winter', 'fieber', 'netz');
insert into public.crisis_slots (path_id, pos, phase, card_id)
select p, pos, case when pos <= 3 then 'Frühwarnung' when pos <= 7 then 'Eskalation' when pos <= 10 then 'Kettenreaktion' else 'Finale' end, c
from (values
  ('winter', 1, array['wasser','meer','brand']), ('winter', 2, array['chemtrail','g5']), ('winter', 3, array['lieferkette','crash']),
  ('winter', 4, array['cyber','drohnen']), ('winter', 5, array['y2038','dead']), ('winter', 6, array['hitze','food','klima']),
  ('winter', 7, array['kabel','emp']), ('winter', 8, array['sonne','ww3']), ('winter', 9, array['stillstand','pol','tsunami']),
  ('winter', 10, array['demo','jobs']), ('winter', 11, array['amoc','resist']), ('winter', 12, array['atom','ki']),
  ('fieber', 1, array['resist','insekten']), ('fieber', 2, array['zvirus','plastik']), ('fieber', 3, array['food','wasser']),
  ('fieber', 4, array['pandemie','hitze']), ('fieber', 5, array['zombie','g5','chemtrail']), ('fieber', 6, array['lieferkette','crash']),
  ('fieber', 7, array['demo','geburt']), ('fieber', 8, array['spiegel','gamma']), ('fieber', 9, array['brain','deepfake']),
  ('fieber', 10, array['eye','jobs']), ('fieber', 11, array['klima','amoc']), ('fieber', 12, array['bio','atom']),
  ('netz', 1, array['eye','jobs']), ('netz', 2, array['dead','deepfake']), ('netz', 3, array['cyber','drohnen']),
  ('netz', 4, array['crash','demo']), ('netz', 5, array['sim','ufo','nibiru']), ('netz', 6, array['qday','lieferkette']),
  ('netz', 7, array['kabel','emp']), ('netz', 8, array['brain','y2038']), ('netz', 9, array['sonne','ww3']),
  ('netz', 10, array['rapture','zeit','goo']), ('netz', 11, array['ki','bio']), ('netz', 12, array['atom','asteroid'])
) v(p, pos, cs), unnest(cs) c
where exists (select 1 from public.cards where id = c);

insert into public.crisis_decisions (path_id, after, q, yes, yes_txt) values
('winter', 3, 'Rationierst du das Wasser?', '{"v":1,"r":-1}', 'Versorgung +1, Ruhe −1'),
('winter', 7, 'Warnst du die Bevölkerung vor dem Stromausfall?', '{"s":1,"r":-1}', 'Strom +1, Ruhe −1'),
('winter', 10, 'Öffnest du den Bunker für Nachbarn ohne Heizung?', '{"r":1,"v":-1}', 'Ruhe +1, Versorgung −1'),
('fieber', 3, 'Hamsterst du Medikamente?', '{"v":1,"r":-1}', 'Versorgung +1, Ruhe −1'),
('fieber', 7, 'Verriegelst du die Bunkertür für zwei Wochen?', '{"r":1,"v":-1}', 'Ruhe +1, Versorgung −1'),
('fieber', 10, 'Leitest du Strom an das Feldlazarett um?', '{"r":1,"s":-1}', 'Ruhe +1, Strom −1'),
('netz', 3, 'Kappst du die Verbindung zu den sozialen Netzen?', '{"r":1,"s":-1}', 'Ruhe +1, Strom −1'),
('netz', 7, 'Kaufst du Diesel auf dem Schwarzmarkt?', '{"s":1,"v":-1}', 'Strom +1, Versorgung −1'),
('netz', 10, 'Sendest du eine Beruhigungsdurchsage über alle Kanäle?', '{"r":1,"s":-1}', 'Ruhe +1, Strom −1')
on conflict (path_id, after) do update set q = excluded.q, yes = excluded.yes, yes_txt = excluded.yes_txt;

-- Jeder Verlauf muss 12 Plätze mit je 2 bis 3 Akten und alle drei Lageentscheidungen haben, sonst bricht die Migration ab
do $$ declare bad text; begin
  select string_agg(id, ', ') into bad from crisis_paths p where
    (select count(distinct pos) from crisis_slots where path_id = p.id) <> 12
    or exists (select 1 from crisis_slots where path_id = p.id group by pos having count(*) not between 2 and 3)
    or (select count(*) from crisis_decisions where path_id = p.id and after in (3, 7, 10)) <> 3;
  if bad is not null then raise exception 'Krisenverlauf unvollständig: %', bad; end if;
end $$;

-- Text für Ja: nur die Änderungen, die bei der aktuellen Weltlage wirklich möglich sind
create or replace function public.world_yes_txt(w jsonb, yes jsonb) returns text language sql immutable as $$
  select coalesce(string_agg(
    (g_world()->'names'->>k) || ' ' || case when n = o then 'bleibt ' || o when n > o then '+' || (n - o) else '−' || (o - n) end, ', ' order by (yes->>k)::int desc, ord), 'keine Änderung')
  from (select k, ord, coalesce((w->>k)::int, 2) o, greatest(0, least(3, coalesce((w->>k)::int, 2) + (yes->>k)::int)) n
        from jsonb_object_keys(yes) with ordinality as x(k, ord)) z $$;

-- offene Lageentscheidung als Objekt für den Browser
create or replace function public.solo_dec(run public.solo_runs) returns jsonb language sql stable security definer set search_path = public as $$
  select case when run.dec_after is null then null else
    (select jsonb_build_object('after', d.after, 'q', d.q, 'yesTxt', world_yes_txt(run.world, d.yes)) from crisis_decisions d where d.path_id = run.path_id and d.after = run.dec_after) end $$;

create or replace function public.solo_path_info(run public.solo_runs) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', p.id, 'name', p.name, 'intro', p.intro,
    'phases', (select jsonb_agg(ph order by pos) from (select distinct on (pos) pos, phase ph from crisis_slots where path_id = p.id order by pos) x))
    from crisis_paths p where p.id = run.path_id), 'null'::jsonb) $$;

-- Start: Verlauf wählen (oder zufällig), je Platz eine der austauschbaren Akten
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; prev_run solo_runs; late jsonb; recent text[]; res jsonb; done boolean := false; pid text; dk text[];
begin
  for prev_run in select * from solo_runs where user_id = p.id and status = 'active'
      and (fell or idx >= coalesce(array_length(deck, 1), 0)) order by id for update loop
    res := api_solo_finish(jsonb_build_object('run', prev_run.id)) - 'state' - 'results'; done := true;
    if prev_run.fell then late := res; end if;
  end loop;
  if done then select * into p from players where id = p.id; end if;
  update solo_runs set status = 'abandoned', finished_at = now() where user_id = p.id and status = 'active';
  select coalesce(array_agg(x), '{}') into recent from (
    select unnest(q.deck[1:least(q.idx + 1, array_length(q.deck, 1))]) x
    from (select deck, idx from solo_runs where user_id = p.id order by id desc limit 2) q) z;
  pid := a->>'path';
  if pid is null or not exists (select 1 from crisis_paths where id = pid) then
    -- freies Krisenjahr: zufälliger Verlauf, möglichst nicht der zuletzt gespielte
    -- bevorzugt einen Verlauf, bei dem jeder Platz noch eine Akte hat, die zuletzt nicht dran war
    select id into pid from crisis_paths cp order by
      (select count(*) from (select pos from crisis_slots where path_id = cp.id group by pos having bool_and(card_id = any(recent))) z),
      (id = (select path_id from solo_runs where user_id = p.id order by id desc limit 1)) is true, random() limit 1;
  end if;
  select array_agg(c order by pos) into dk from (
    select distinct on (pos) pos, card_id c from crisis_slots where path_id = pid order by pos, (card_id = any(recent)), random()) x;
  insert into solo_runs (user_id, deck, energy, path_id, world) values (p.id, dk,
    least((g_alarm()->>'start')::int, (g_alarm()->>'max')::int), pid, g_world()->'start') returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'energy', run.energy, 'energyMax', (g_alarm()->>'max')::int,
    'world', run.world, 'path', solo_path_info(run), 'state', state_of(p))
    || case when late is null then '{}'::jsonb else jsonb_build_object('nachgeholt', late) end;
end $$;

-- Lageentscheidung beantworten
create or replace function public.api_solo_decide(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; d crisis_decisions; yes boolean := coalesce((a->>'yes')::boolean, false); k text; w jsonb;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if not (a ? 'yes') or jsonb_typeof(a->'yes') <> 'boolean' then raise exception 'Ungültige Entscheidung'; end if;
  -- schon beantwortet oder für eine andere Meldung: nichts ändern, aktuellen Stand zurückgeben
  if run.dec_after is null or (a->>'after')::int is distinct from run.dec_after then
    return jsonb_build_object('world', run.world, 'dec', solo_dec(run), 'dup', true); end if;
  select * into d from crisis_decisions where path_id = run.path_id and after = run.dec_after;
  if not found then raise exception 'Lageentscheidung fehlt'; end if;
  w := run.world;
  if yes and d.yes is not null then
    for k in select jsonb_object_keys(d.yes) loop w := world_add(w, k, (d.yes->>k)::int); end loop;
  end if;
  update solo_runs set world = w, dec_after = null,
    decisions = decisions || jsonb_build_object('after', run.dec_after, 'yes', yes, 'before', run.world, 'after_world', w) where id = run.id;
  return jsonb_build_object('world', w, 'yes', yes, 'dec', null);
end $$;

-- Antwort mit Reaktion, Weltlage und Folgen
create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb; hz text;
  rea int := coalesce((a->>'r')::int, 0); al jsonb := g_alarm(); cost int; back int := 0;
  gw jsonb := g_world(); w jsonb; w0 jsonb; fk text; folge jsonb := null; calm boolean := false;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev || jsonb_build_object('world', case when run.path_id is not null then run.world end, 'energy', run.energy, 'dec', case when (prev->>'idx')::int = run.idx - 1 then solo_dec(run) end), 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i is null or i <> run.idx or i >= coalesce(array_length(run.deck, 1), 0) then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if run.dec_after is not null then raise exception 'Erst die Lageentscheidung treffen'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  if rea not between 0 and 2 then raise exception 'Ungültige Reaktion'; end if;
  w := coalesce(run.world, gw->'start'); w0 := w;
  cost := case when run.path_id is null then (al->'cost'->>rea)::int else world_cost(w, rea) end;
  if cost > run.energy then raise exception 'Nicht genug Energie'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  base := (g_base())[et + 1] * (al->'dmg'->>rea)::numeric;
  threat := (g_base())[et + 1] > 0;
  back := (case when ex and rea > 0 then 1 else 0 end) + (case when ds = 0 then 1 else 0 end);
  back := greatest(0, least(back, (al->>'max')::int - (run.energy - cost)));
  run.energy := run.energy - cost + back;
  -- Weltlage: Folge einer echten Gefahr (S bis C) im Normalbetrieb; Vollalarm bei D/F senkt die Ruhe
  fk := gw->'folge'->>ty;
  if run.path_id is not null and et <= 3 and rea = 0 and fk is not null then
    w := world_add(w, fk, -1);
    if (w->>fk)::int < (w0->>fk)::int then folge := jsonb_build_object('k', fk, 'name', gw->'names'->>fk, 'd', -1, 'to', (w->>fk)::int); end if;
  end if;
  if run.path_id is not null and et >= 4 and rea = 2 then
    w := world_add(w, 'r', -1); calm := (w->>'r')::int < (w0->>'r')::int;
  end if;
  hit := jsonb_build_object('dmg', 0, 'rooms', '[]'::jsonb, 'items', '[]'::jsonb, 'blocked', false, 'prot', 0);
  if threat then
    hit := bk_hit2(p.bk, round(base)::int, ty, hz, deko_of(p.eq)); p.bk := hit->'bk';
    h := round(bk_ge(p.bk,'repbot') * 6 * bk_eff(p.bk));
    if h > 0 and bk_hp(p.bk) > 0 and bk_hp(p.bk) < bk_maxhp(p.bk) then heal := least(bk_maxhp(p.bk), bk_hp(p.bk) + h) - bk_hp(p.bk); p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(bk_hp(p.bk) + heal)); end if;
  end if;
  insert into votes (card_id, user_id, t, s) values (card, p.id, t, s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
  run.idx := run.idx + 1; run.fell := bk_hp(p.bk) <= 0;
  -- Lageentscheidung nach Meldung 3, 7 und 10 (nicht, wenn der Bunker gefallen ist)
  run.dec_after := case when run.path_id is not null and not run.fell and run.idx = any(array(select jsonb_array_elements_text(gw->'after')::int))
                          and exists (select 1 from crisis_decisions where path_id = run.path_id and after = run.idx) then run.idx end;
  res := jsonb_build_object('idx', i, 'id', card, 'p', pts, 't', t, 's', s, 'et', et, 'es', es, 'flip', tg->'flip', 'tier', tg->'tier',
    'cls', case when ex then 'ok' when nr then 'near' else 'off' end, 'scls', case when ds = 0 then 'ok' when ds = 1 then 'near' else 'off' end,
    'tp', tp, 'zp', zp, 'mult', mult, 'threat', threat, 'base', round(base), 'panic', panic, 'dmg', hit->'dmg', 'rooms', hit->'rooms', 'items', coalesce(hit->'items', '[]'), 'hz', hz, 'blocked', hit->'blocked',
    'prot', hit->'prot', 'heal', heal, 'r', rea, 'cost', cost, 'back', back, 'energy', run.energy, 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'fell', bk_hp(p.bk) <= 0,
    'world', case when run.path_id is not null then w end, 'folge', folge, 'calm', calm) || card_info(card);
  run.results := run.results || res;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell, energy = run.energy,
    world = w, dec_after = run.dec_after where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  return jsonb_build_object('result', res || jsonb_build_object('dec', solo_dec(run)), 'state', state_of(p));
end $$;

select public.admin_secure();
