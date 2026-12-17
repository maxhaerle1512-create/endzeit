-- Endzeit 0.9 „Alarmstufe“ (Einzelspieler): Energie, drei Reaktionen, Energie-Rückgabe,
-- Schaden nach Reaktion statt nach Punkten, 12 Akten pro Partie. Der Mehrspieler bleibt wie in 0.8.
-- Nur neue Funktionen/Spalten; alte Spielstände bleiben erhalten.

-- Werte (erste Testwerte laut Konzept, werden in Testpartien nachgestellt)
--   start/max: Energie zu Beginn und höchstens
--   cost:      Normalbetrieb 0, Vorsorge 2, Vollalarm 4
--   dmg:       Anteil des Grundschadens: 100 %, 50 %, 10 % (S 60/30/6, A 42/21/4, B 30/15/3, C 24/12/2, D 12/6/1)
--   energyPts: Punkte je übriger Energie am Ende (nur wenn der Bunker hält)
create or replace function public.g_alarm() returns jsonb language sql immutable as $$
  select '{"start":16,"max":16,"cost":[0,2,4],"dmg":[1,0.5,0.1],"energyPts":10,"cards":12}'::jsonb $$;

-- Laufende Runden bekommen 16 Energie und spielen nach den neuen Regeln weiter.
alter table public.solo_runs add column if not exists energy int not null default 16;

-- Start: 12 Akten, Energie 16
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; prev_run solo_runs; late jsonb; recent text[]; res jsonb; done boolean := false;
begin
  -- Offene Runden, die schon entschieden sind (zusammengebrochen oder alle Akten beantwortet), werden
  -- vor dem Neustart abgerechnet, damit weder eine Strafe noch eine verdiente Belohnung verloren geht.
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
  insert into solo_runs (user_id, deck, energy) values (p.id, (select array_agg(id) from (select id from cards order by (id = any(recent)), random() limit (g_alarm()->>'cards')::int) x),
    least((g_alarm()->>'start')::int, (g_alarm()->>'max')::int)) returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'energy', run.energy, 'energyMax', (g_alarm()->>'max')::int, 'state', state_of(p))
    || case when late is null then '{}'::jsonb else jsonb_build_object('nachgeholt', late) end;
end $$;

-- Antwort mit Reaktion
create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb; hz text;
  rea int := coalesce((a->>'r')::int, 0); al jsonb := g_alarm(); cost int; back int := 0;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev, 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i is null or i <> run.idx or i >= coalesce(array_length(run.deck, 1), 0) then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  if rea not between 0 and 2 then raise exception 'Ungültige Reaktion'; end if;
  cost := (al->'cost'->>rea)::int;
  if cost > run.energy then raise exception 'Nicht genug Energie'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  -- Schaden hängt nur an der wahren Stufe und der Reaktion (Normalbetrieb / Vorsorge / Vollalarm); keine Panikstrafe mehr
  base := (g_base())[et + 1] * (al->'dmg'->>rea)::numeric;
  threat := (g_base())[et + 1] > 0;
  -- Energie: Kosten der Reaktion, zurück gibt es +1 für die richtige Stufe (wenn vorbereitet) und +1 für den richtigen Zeitpunkt
  back := (case when ex and rea > 0 then 1 else 0 end) + (case when ds = 0 then 1 else 0 end);
  back := greatest(0, least(back, (al->>'max')::int - (run.energy - cost)));  -- nur melden, was wirklich gutgeschrieben wird
  run.energy := run.energy - cost + back;
  hit := jsonb_build_object('dmg', 0, 'rooms', '[]'::jsonb, 'items', '[]'::jsonb, 'blocked', false, 'prot', 0);
  if threat then
    hit := bk_hit2(p.bk, round(base)::int, ty, hz, deko_of(p.eq)); p.bk := hit->'bk';
    h := round(bk_ge(p.bk,'repbot') * 6 * bk_eff(p.bk));
    if h > 0 and bk_hp(p.bk) > 0 and bk_hp(p.bk) < bk_maxhp(p.bk) then heal := least(bk_maxhp(p.bk), bk_hp(p.bk) + h) - bk_hp(p.bk); p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(bk_hp(p.bk) + heal)); end if;
  end if;
  insert into votes (card_id, user_id, t, s) values (card, p.id, t, s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
  res := jsonb_build_object('idx', i, 'id', card, 'p', pts, 't', t, 's', s, 'et', et, 'es', es, 'flip', tg->'flip', 'tier', tg->'tier',
    'cls', case when ex then 'ok' when nr then 'near' else 'off' end, 'scls', case when ds = 0 then 'ok' when ds = 1 then 'near' else 'off' end,
    'tp', tp, 'zp', zp, 'mult', mult, 'threat', threat, 'base', round(base), 'panic', panic, 'dmg', hit->'dmg', 'rooms', hit->'rooms', 'items', coalesce(hit->'items', '[]'), 'hz', hz, 'blocked', hit->'blocked',
    'prot', hit->'prot', 'heal', heal, 'r', rea, 'cost', cost, 'back', back, 'energy', run.energy, 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'fell', bk_hp(p.bk) <= 0) || card_info(card);
  run.results := run.results || res; run.idx := run.idx + 1; run.fell := bk_hp(p.bk) <= 0;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell, energy = run.energy where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  return jsonb_build_object('result', res, 'state', state_of(p));
end $$;

-- Abrechnung mit Restenergie
create or replace function public.api_solo_finish(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; tot int; earn int; bonus int := 0; pen int := 0; surv boolean; va int[]; col jsonb; before jsonb; vor0 int; m numeric; summ jsonb;
  nmyth int; nmythf int; nodmg boolean; ep int := 0;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  if run.status = 'done' then return run.summary || jsonb_build_object('state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if coalesce(array_length(run.deck, 1), 0) = 0 then raise exception 'Ungültiges Deck'; end if;
  if run.idx < array_length(run.deck, 1) and not run.fell then raise exception 'Runde noch nicht fertig'; end if;
  before := p.badges; vor0 := p.vor;
  select coalesce(sum((x->>'p')::int), 0) into tot from jsonb_array_elements(run.results) x;
  surv := not run.fell;
  -- Restenergie zählt nur, wenn der Bunker durchgehalten hat
  if surv then ep := run.energy * (g_alarm()->>'energyPts')::int; tot := tot + ep; end if;
  earn := round(tot * .35 * (case when bk_lv(p.bk,'cmd') >= 5 then 1.1 else 1 end));
  if surv then bonus := round(earn * .25); else pen := floor(earn * .5)::int; end if;
  p.pts := p.pts + tot; va := add_vor(p.vor, p.bk, earn + bonus - pen); p.vor := va[1]; p.games := p.games + 1;
  if not surv then
    col := bk_collapse(p.bk); p.bk := col->'bk'; col := col - 'bk'; p.falls := p.falls + 1;
  end if;
  select count(*), count(*) filter (where (x->>'t')::int = 5) into nmyth, nmythf from jsonb_array_elements(run.results) x join cards c on c.id = x->>'id' where c.ty = 'mythos';
  if nmyth > 0 and nmyth = nmythf then p.badges := add_badge(p.badges, 'myth'); end if;
  if run.zhits >= 5 then p.badges := add_badge(p.badges, 'zeit'); end if;
  if surv and bk_hp(p.bk) / bk_maxhp(p.bk) >= .5 then p.badges := add_badge(p.badges, 'surv'); end if;
  select bool_and(coalesce((x->>'dmg')::int, 0) = 0) into nodmg from jsonb_array_elements(run.results) x;
  if surv and nodmg then p.badges := add_badge(p.badges, 'iron'); end if;
  select avg((array[5,4,2,3,1,0])[(x->>'t')::int + 1] - (array[5,4,2,3,1,0])[(x->>'et')::int + 1]) into m from jsonb_array_elements(run.results) x;
  if m > .8 then p.badges := add_badge(p.badges, 'kass'); end if;
  if tot > 1000 then p.badges := add_badge(p.badges, 'orakel'); end if;
  summ := jsonb_build_object('tot', tot, 'energy', run.energy, 'energyPts', ep, 'earn', earn, 'bonus', bonus, 'penalty', pen, 'lostCap', va[2], 'gain', p.vor - vor0,
    'vorBefore', vor0, 'vorAfter', p.vor, 'surv', surv, 'col', col,
    'newBadges', (select coalesce(jsonb_agg(b), '[]') from jsonb_array_elements_text(p.badges) b where not before ? b), 'results', run.results);
  update players set pts = p.pts, vor = p.vor, games = p.games, falls = p.falls, bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  update solo_runs set status = 'done', finished_at = now(), summary = summ - 'results' where id = run.id;
  insert into history (user_id, kind, data) values (p.id, 'solo_runde', summ - 'results');
  return summ || jsonb_build_object('state', state_of(p));
end $$;

select public.admin_secure();
