-- 1.1 „Krisenjahr“ (Teil 2, Einzelspieler): aktive Geräte
--  * Vor der Partie wählst du bis zu 3 deiner Geräte. Jedes wirkt einmal pro Partie, auf Stufe 3 zweimal.
--  * Sofort: Sensor (echte Gefahr?), Funkgerät (wie haben andere eingeschätzt?), Wasseraufbereitung (Versorgung +1),
--    Akkubank (+3 Energie), Reparatur-Bot (heilt 30 HP).
--  * Für die aktuelle Meldung scharf schalten: Schild (halber Treffer), ABC-Filter (halber Bio-/Atom-Treffer),
--    Tesla-Turm (Vollalarm ohne Energie).
--  * Wirken, solange gewählt: Faraday-Käfig (Strom fällt nicht unter 1), Notstrom-Diesel (Geräte laufen auch bei Strom 0).
--  * Strom 0 sperrt aktive Geräte, außer mit Notstrom-Diesel. Bleipanzerung hat keine aktive Fähigkeit (mehr HP wie bisher).
--  * Nur in Krisenverläufen. Der bisherige Schutz der Geräte gegen Gefahrenarten bleibt.

create or replace function public.g_gear() returns jsonb language sql immutable as $$ select '{
  "sensor":   {"n": "Sensor",             "a": "now",  "d": "Zeigt, ob die Meldung eine echte Gefahr ist."},
  "funk":     {"n": "Funkgerät",          "a": "now",  "d": "Zeigt, wie die anderen Spieler eingeschätzt haben."},
  "wasser":   {"n": "Wasseraufbereitung", "a": "now",  "d": "Versorgung +1."},
  "akku":     {"n": "Akkubank",           "a": "now",  "d": "+3 Energie."},
  "repbot":   {"n": "Reparatur-Bot",      "a": "now",  "d": "Heilt 30 HP."},
  "schild":   {"n": "Schild",             "a": "arm",  "d": "Fängt bei dieser Meldung die Hälfte des Treffers ab."},
  "abc":      {"n": "ABC-Filter",         "a": "arm",  "d": "Halbiert bei dieser Meldung einen Bio- oder Atom-Treffer."},
  "tesla":    {"n": "Tesla-Turm",         "a": "arm",  "d": "Vollalarm kostet bei dieser Meldung keine Energie."},
  "faraday":  {"n": "Faraday-Käfig",      "a": "pass", "d": "Strom fällt in dieser Partie nicht unter 1."},
  "notstrom": {"n": "Notstrom-Diesel",    "a": "pass", "d": "Geräte laufen auch bei Strom 0."}
}'::jsonb $$;

alter table public.solo_runs add column if not exists gear text[] not null default '{}';
alter table public.solo_runs add column if not exists gear_uses jsonb not null default '{}';
alter table public.solo_runs add column if not exists gear_armed jsonb not null default '{}';   -- {"idx": ["schild", ...]}
alter table public.solo_runs add column if not exists gear_log jsonb not null default '[]';

-- Faraday-Käfig: Strom bleibt mindestens 1
create or replace function public.world_guard(run public.solo_runs, w jsonb) returns jsonb language sql immutable as $$
  select case when 'faraday' = any(run.gear) and coalesce((w->>'s')::int, 2) < 1 then jsonb_set(w, '{s}', '1') else w end $$;

-- Geräte der Runde für den Browser
create or replace function public.solo_gear(run public.solo_runs) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g, 'n', g_gear()->g->>'n', 'a', g_gear()->g->>'a', 'd', g_gear()->g->>'d',
    'left', coalesce((run.gear_uses->>g)::int, 0),
    'armed', coalesce(run.gear_armed->(run.idx::text), '[]'::jsonb) ? g,
    'here', exists (select 1 from jsonb_array_elements(run.gear_log) l where l->>'g' = g and (l->>'idx')::int = run.idx)) order by ord), '[]'::jsonb)
  from unnest(run.gear) with ordinality as x(g, ord) $$;

-- Gerät einsetzen (für die aktuelle Meldung)
create or replace function public.api_solo_gear(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; g text := a->>'g'; i int := (a->>'idx')::int; def jsonb; tg jsonb; out jsonb := '{}'; h int; cnt jsonb; n int; w jsonb;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  if run.status <> 'active' or run.fell then raise exception 'Runde ist beendet'; end if;
  if run.path_id is null then raise exception 'Geräte gibt es nur im Krisenjahr'; end if;
  if i is null or i <> run.idx or i >= coalesce(array_length(run.deck, 1), 0) then raise exception 'Falsche Akte'; end if;
  if run.dec_after is not null then raise exception 'Erst die Lageentscheidung treffen'; end if;
  -- schon für diese Meldung eingesetzt: nichts doppelt verbrauchen
  if exists (select 1 from jsonb_array_elements(run.gear_log) l where l->>'g' = g and (l->>'idx')::int = i) then
    return (select l->'out' from jsonb_array_elements(run.gear_log) l where l->>'g' = g and (l->>'idx')::int = i limit 1)
      || jsonb_build_object('gear', solo_gear(run), 'energy', run.energy, 'world', run.world, 'state', state_of(p), 'dup', true);
  end if;
  if not (g = any(run.gear)) then raise exception 'Gerät nicht gewählt'; end if;
  def := g_gear()->g;
  if def->>'a' = 'pass' then raise exception 'Dieses Gerät wirkt von selbst'; end if;
  if coalesce((run.gear_uses->>g)::int, 0) < 1 then raise exception 'Gerät schon verbraucht'; end if;
  if coalesce((run.world->>'s')::int, 2) <= 0 and not ('notstrom' = any(run.gear)) then raise exception 'Kein Strom: Geräte sind gesperrt'; end if;
  if bk_ge(p.bk, g) <= 0 then raise exception 'Gerät ist zerstört'; end if;
  tg := card_target(run.deck[i + 1]);
  if g = 'sensor' then out := jsonb_build_object('threat', (tg->>'t')::int <= 3);
  elsif g = 'funk' then
    cnt := tg->'cnt'; n := (select coalesce(sum(x::int), 0) from jsonb_array_elements_text(cnt) x);
    out := jsonb_build_object('n', n, 'cnt', cnt);
  elsif g = 'wasser' then
    w := world_add(run.world, 'v', 1); out := jsonb_build_object('v', (w->>'v')::int - (run.world->>'v')::int); run.world := w;
  elsif g = 'akku' then
    h := least((g_alarm()->>'max')::int, run.energy + 3) - run.energy; run.energy := run.energy + h; out := jsonb_build_object('energyGain', h);
  elsif g = 'repbot' then
    -- nur Schaden aus dieser Partie (sonst gäbe es über Neustarts freie Reparaturen)
    h := (select coalesce(sum((x->>'dmg')::numeric - coalesce((x->>'heal')::numeric, 0)), 0) from jsonb_array_elements(run.results) x)
       - (select coalesce(sum((l->'out'->>'heal')::numeric), 0) from jsonb_array_elements(run.gear_log) l where l->>'g' = 'repbot');
    if h <= 0 then raise exception 'In dieser Partie gibt es noch nichts zu reparieren'; end if;
    h := least(30, h, bk_maxhp(p.bk) - bk_hp(p.bk)); p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(bk_hp(p.bk) + h));
    update players set bk = p.bk, updated_at = now() where id = p.id; out := jsonb_build_object('heal', h);
  else
    run.gear_armed := jsonb_set(run.gear_armed, array[i::text], coalesce(run.gear_armed->(i::text), '[]'::jsonb) || to_jsonb(g));
    out := jsonb_build_object('armed', true);
  end if;
  out := out || jsonb_build_object('g', g, 'n', def->>'n');
  run.gear_uses := jsonb_set(run.gear_uses, array[g], to_jsonb((run.gear_uses->>g)::int - 1));
  run.gear_log := run.gear_log || jsonb_build_object('g', g, 'idx', i, 'out', out);
  update solo_runs set gear_uses = run.gear_uses, gear_armed = run.gear_armed, world = run.world, energy = run.energy,
    gear_log = run.gear_log where id = run.id;
  return out || jsonb_build_object('gear', solo_gear(run), 'energy', run.energy, 'world', run.world, 'state', state_of(p));
end $$;

-- Start mit Gerätewahl
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; prev_run solo_runs; late jsonb; recent text[]; res jsonb; done boolean := false; pid text; dk text[];
  gear text[] := '{}'; uses jsonb := '{}'; g text;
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
  -- Geräte: bis zu 3 eigene, nicht zerstörte; Stufe 3 darf zweimal
  if jsonb_typeof(a->'gear') = 'array' then
    for g in select x from jsonb_array_elements_text(a->'gear') with ordinality as e(x, o) group by x order by min(o) loop
      if not (g_gear() ? g) then raise exception 'Unbekanntes Gerät'; end if;
      if bk_gl(p.bk, g) < 1 or bk_ge(p.bk, g) <= 0 then raise exception 'Gerät nicht einsatzbereit'; end if;
      gear := gear || g; uses := uses || jsonb_build_object(g, case when bk_gl(p.bk, g) >= 3 and g_gear()->g->>'a' <> 'pass' then 2 else 1 end);
    end loop;
    if cardinality(gear) > 3 then raise exception 'Höchstens 3 Geräte'; end if;
  end if;
  insert into solo_runs (user_id, deck, energy, path_id, world, gear, gear_uses) values (p.id, dk,
    least((g_alarm()->>'start')::int, (g_alarm()->>'max')::int), pid, g_world()->'start', gear, uses) returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'energy', run.energy, 'energyMax', (g_alarm()->>'max')::int,
    'world', run.world, 'path', solo_path_info(run), 'gear', solo_gear(run), 'state', state_of(p))
    || case when late is null then '{}'::jsonb else jsonb_build_object('nachgeholt', late) end;
end $$;

-- Lageentscheidung (Faraday-Käfig)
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
  w := world_guard(run, w);
  update solo_runs set world = w, dec_after = null,
    decisions = decisions || jsonb_build_object('after', run.dec_after, 'yes', yes, 'before', run.world, 'after_world', w) where id = run.id;
  return jsonb_build_object('world', w, 'yes', yes, 'dec', null);
end $$;

-- Antwort mit scharf geschalteten Geräten
create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb; hz text;
  rea int := coalesce((a->>'r')::int, 0); al jsonb := g_alarm(); cost int; back int := 0;
  gw jsonb := g_world(); w jsonb; w0 jsonb; fk text; folge jsonb := null; calm boolean := false; arm text[]; used text[] := '{}';
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev || jsonb_build_object('world', case when run.path_id is not null then run.world end, 'energy', run.energy, 'gear', solo_gear(run), 'dec', case when (prev->>'idx')::int = run.idx - 1 then solo_dec(run) end), 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i is null or i <> run.idx or i >= coalesce(array_length(run.deck, 1), 0) then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if run.dec_after is not null then raise exception 'Erst die Lageentscheidung treffen'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  if rea not between 0 and 2 then raise exception 'Ungültige Reaktion'; end if;
  w := coalesce(run.world, gw->'start'); w0 := w;
  cost := case when run.path_id is null then (al->'cost'->>rea)::int else world_cost(w, rea) end;
  arm := coalesce(array(select jsonb_array_elements_text(run.gear_armed->(i::text))), '{}');
  if 'tesla' = any(arm) and rea = 2 then cost := 0; used := array_append(used, 'tesla'); end if;
  if cost > run.energy then raise exception 'Nicht genug Energie'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  base := (g_base())[et + 1] * (al->'dmg'->>rea)::numeric;
  if 'schild' = any(arm) and base > 0 then base := base * .5; used := array_append(used, 'schild'); end if;
  if 'abc' = any(arm) and ty in ('bio', 'atom') and base > 0 then base := base * .5; used := array_append(used, 'abc'); end if;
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
  w := world_guard(run, w);
  if folge is not null and (w->>fk)::int >= (w0->>fk)::int then folge := null; end if;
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
    'world', case when run.path_id is not null then w end, 'folge', folge, 'calm', calm, 'gearUsed', to_jsonb(used)) || card_info(card);
  run.results := run.results || res;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell, energy = run.energy,
    world = w, dec_after = run.dec_after, gear_armed = gear_armed - (i::text) where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  run.gear_armed := run.gear_armed - (i::text);
  return jsonb_build_object('result', res || jsonb_build_object('dec', solo_dec(run), 'gear', solo_gear(run)), 'state', state_of(p));
end $$;

select public.admin_secure();
