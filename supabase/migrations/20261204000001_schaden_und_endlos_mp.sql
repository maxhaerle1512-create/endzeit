-- =====================================================================
-- Migration 4: Zerstörbare Gegenstände, Krisen-Anfälligkeit,
--              Endlos-Mehrspieler mit Rotation, Rundensieger-Bonus,
--              eindeutige Schadensereignisse.
-- Bestehende Daten bleiben erhalten: neue Felder haben Standardwerte,
-- fehlende Gegenstands-HP gelten als 100 (intakt).
-- =====================================================================

-- ---------- Zentrale Definitionen (Erweiterung: hier neue Einträge ergänzen) ----------

-- Zerstörbare Gegenstände: Gadgets (Funktion) und sichtbare Deko (nur Optik).
-- tags bestimmen die Anfälligkeit, rep = Vorräte pro fehlendem Zustandspunkt (0–100).
create or replace function public.g_items() returns jsonb language sql immutable as $$ select '{
 "sensor":  {"kind":"gad", "n":"Frühwarn-Sensor",  "tags":["elektro","vernetzt"],          "rep":6},
 "funk":    {"kind":"gad", "n":"Funkgerät",        "tags":["elektro","vernetzt"],          "rep":5},
 "abc":     {"kind":"gad", "n":"ABC-Filter",       "tags":["mechanisch","filter"],         "rep":7},
 "wasser":  {"kind":"gad", "n":"Wasseraufbereitung","tags":["mechanisch","tank"],          "rep":6},
 "blei":    {"kind":"gad", "n":"Bleipanzerung",    "tags":["massiv","hitzefest"],          "rep":8},
 "faraday": {"kind":"gad", "n":"Faraday-Käfig",    "tags":["massiv","abgeschirmt"],        "rep":8},
 "akku":    {"kind":"gad", "n":"Akkubank",         "tags":["elektro"],                     "rep":4},
 "notstrom":{"kind":"gad", "n":"Notstrom-Diesel",  "tags":["mechanisch","elektro"],        "rep":5},
 "repbot":  {"kind":"gad", "n":"Reparatur-Bot",    "tags":["elektro","vernetzt","mechanisch"], "rep":10},
 "schild":  {"kind":"gad", "n":"Schildgenerator",  "tags":["elektro"],                     "rep":14},
 "tesla":   {"kind":"gad", "n":"Tesla-Turm",       "tags":["elektro","massiv"],            "rep":12},
 "lichter": {"kind":"deko","n":"Lichterkette",     "tags":["elektro","fragil"],            "rep":3},
 "flagge":  {"kind":"deko","n":"Flagge",           "tags":["fragil"],                      "rep":2}
}'::jsonb $$;

-- Anfälligkeit je Gefahrenart und Eigenschaft (0 = unempfindlich, 1 = sehr anfällig).
-- Ein Gegenstand nimmt den höchsten Wert seiner Eigenschaften, mindestens 0,1.
create or replace function public.g_hazards() returns jsonb language sql immutable as $$ select '{
 "flut":     {"n":"Überflutung",      "v":{"elektro":1.0,"mechanisch":0.5,"fragil":0.4,"tank":0.3,"filter":0.6,"massiv":0.15}},
 "hitze":    {"n":"Extreme Hitze",    "v":{"elektro":0.8,"tank":0.9,"fragil":0.6,"mechanisch":0.4,"filter":0.5,"massiv":0.2,"hitzefest":0.05}},
 "sturm":    {"n":"Sturm",            "v":{"fragil":1.0,"elektro":0.4,"mechanisch":0.4,"tank":0.3,"massiv":0.15}},
 "beben":    {"n":"Erdbeben",         "v":{"fragil":1.0,"tank":0.7,"mechanisch":0.6,"elektro":0.5,"massiv":0.25}},
 "explosion":{"n":"Explosion",        "v":{"fragil":0.9,"mechanisch":0.7,"elektro":0.7,"tank":0.7,"filter":0.6,"massiv":0.35}},
 "strahlung":{"n":"Strahlung",        "v":{"tank":0.8,"filter":0.8,"elektro":0.6,"vernetzt":0.5,"massiv":0.1}},
 "strom":    {"n":"Stromstoß",        "v":{"elektro":1.0,"vernetzt":1.0,"mechanisch":0.1,"abgeschirmt":0.05}},
 "cyber":    {"n":"Cyberangriff",     "v":{"vernetzt":1.0,"elektro":0.3,"abgeschirmt":0.05}},
 "ki":       {"n":"KI-Übernahme",     "v":{"vernetzt":0.9,"elektro":0.4,"mechanisch":0.2}},
 "seuche":   {"n":"Verseuchung",      "v":{"tank":1.0,"filter":0.8,"mechanisch":0.3}},
 "einschlag":{"n":"Einschlag",        "v":{"fragil":0.9,"mechanisch":0.7,"elektro":0.7,"tank":0.7,"massiv":0.4}},
 "unruhen":  {"n":"Unruhen",          "v":{"fragil":0.8,"elektro":0.5,"mechanisch":0.5,"tank":0.4,"massiv":0.2}},
 "mythos":   {"n":"Panik",            "v":{"fragil":0.6,"elektro":0.3}}
}'::jsonb $$;

-- Gefahrenart einer Akte. Einzelne Akten sind fest zugeordnet, sonst gilt die Kategorie.
-- Neue Akten ohne Eintrag erben automatisch die Gefahrenart ihrer Kategorie.
create or replace function public.card_hz(p_id text, p_ty text) returns text language sql immutable as $$
  select coalesce('{
   "atom":"explosion","ww3":"explosion","drohnen":"explosion","emp":"strom",
   "klima":"hitze","hitze":"hitze","brand":"hitze","methan":"hitze","wasser":"hitze","amoc":"sturm","meer":"flut",
   "food":"unruhen","insekten":"seuche","plastik":"seuche","ozon":"strahlung",
   "ki":"ki","eye":"ki","deepfake":"ki","jobs":"unruhen",
   "sonne":"strom","pol":"strom","gamma":"strahlung","asteroid":"einschlag","schwarzloch":"einschlag","vulkan":"beben","tsunami":"flut",
   "pandemie":"seuche","bio":"seuche","spiegel":"seuche","resist":"seuche","zvirus":"seuche",
   "cyber":"cyber","dead":"cyber","kabel":"cyber","qday":"cyber","y2038":"cyber",
   "crash":"unruhen","demo":"unruhen","geburt":"unruhen","lieferkette":"unruhen","brain":"mythos"
  }'::jsonb->>p_id,
  '{"atom":"explosion","klima":"hitze","ki":"ki","bio":"seuche","cyber":"cyber","kosmos":"einschlag","sozial":"unruhen","mythos":"mythos"}'::jsonb->>p_ty,
  'einschlag') $$;

-- ---------- Zustand von Gegenständen ----------
create or replace function public.bk_ihp(bk jsonb, i text) returns numeric language sql immutable as $$
  select public.clampn(coalesce((bk->'ihp'->>i)::numeric, 100), 0, 100) $$;
-- Stufe: 0 intakt, 1 beschädigt, 2 stark beschädigt, 3 zerstört
create or replace function public.item_stage(h numeric) returns int language sql immutable as $$
  select case when h <= 0 then 3 when h < 40 then 2 when h < 80 then 1 else 0 end $$;
-- Wirkungsfaktor eines Gegenstands je Stufe
create or replace function public.item_fac(h numeric) returns numeric language sql immutable as $$
  select (array[1, .6, .3, 0])[public.item_stage(h) + 1] $$;
-- Wirksame Gadget-Stufe = gekaufte Stufe × Zustand (Besitz bleibt immer erhalten)
create or replace function public.bk_ge(bk jsonb, g text) returns numeric language sql immutable as $$
  select public.bk_gl(bk, g) * public.item_fac(public.bk_ihp(bk, g)) $$;
-- Anfälligkeit = höchster Wert der normalen Eigenschaften. Schutz-Eigenschaften (hitzefest, abgeschirmt,
-- wasserdicht) deckeln den Wert, wenn sie für diese Gefahr eingetragen sind. Untergrenze 0,1.
create or replace function public.item_vuln(i text, hz text) returns numeric language sql immutable as $$
  select greatest(.1, least(
    coalesce(max((public.g_hazards()->hz->'v'->>t)::numeric) filter (where t not in ('hitzefest','abgeschirmt','wasserdicht')), .1),
    coalesce(min((public.g_hazards()->hz->'v'->>t)::numeric) filter (where t in ('hitzefest','abgeschirmt','wasserdicht')), 1)))
  from jsonb_array_elements_text(public.g_items()->i->'tags') t $$;

-- ---------- Bestehende Wirkungen nutzen jetzt die wirksame Stufe ----------
create or replace function public.bk_epro(bk jsonb) returns numeric language sql immutable as $$
  select round(public.bk_lv(bk,'gen') * 10 * (1 + .1 * (public.bk_lv(bk,'gen') - 1))
         * (case when public.bk_rfr(bk,'gen') > 0 then .35 + .65 * public.bk_rfr(bk,'gen') else 0 end)) + public.bk_ge(bk,'akku') * 8 $$;
create or replace function public.bk_euse(bk jsonb) returns numeric language sql immutable as $$
  select coalesce(sum(public.bk_ge(bk, k) * (v->>'use')::int), 0) from jsonb_each(public.g_gads()) as e(k, v) $$;
create or replace function public.bk_eff(bk jsonb) returns numeric language plpgsql immutable as $$
declare u numeric := public.bk_euse(bk); e numeric;
begin
  e := case when u = 0 then 1 else least(1, public.bk_epro(bk) / u) end;
  if public.bk_ge(bk,'notstrom') > 0 then e := greatest(e, .4 + .1 * public.bk_ge(bk,'notstrom')); end if;
  if public.bk_rfr(bk,'cmd') <= 0 then e := e * .6; end if;
  return e;
end $$;
create or replace function public.bk_prot(bk jsonb, ty text) returns numeric language sql immutable as $$
  select least(.75, coalesce(sum(public.bk_ge(bk, k) * .14 * public.bk_eff(bk)), 0))
  from jsonb_each(public.g_gads()) as e(k, v) where v ? 'ty' and (v->'ty') ? ty $$;
create or replace function public.bk_shield(bk jsonb) returns numeric language sql immutable as $$ select public.bk_ge(bk,'schild') * .08 * public.bk_eff(bk) $$;

-- ---------- Gegenstandsschaden (eigener Topf, wird NICHT von den Bunker-HP abgezogen) ----------
-- d: bereits durch Schutz-Gadgets reduzierter Schaden, hz: Gefahrenart, deko: sichtbar platzierte Deko.
-- Auswahl per gewichtetem Zufall auf dem Server; das Ergebnis wird im Ereignis gespeichert.
create or replace function public.items_hit(bk jsonb, d numeric, hz text, deko jsonb) returns jsonb language plpgsql volatile as $$
declare it record; n int; out_ jsonb := '[]'; v numeric; fp numeric; dmg int; was numeric; nw numeric;
begin
  if d <= 0 then return jsonb_build_object('bk', bk, 'items', out_); end if;
  n := case when d >= 30 then 2 else 1 end;
  for it in
    select k, public.item_vuln(k, hz) as w from jsonb_each(public.g_items()) e(k, val)
    where public.bk_ihp(bk, k) > 0
      and ((val->>'kind' = 'gad' and public.bk_gl(bk, k) > 0) or (val->>'kind' = 'deko' and coalesce(deko, '[]'::jsonb) ? k))
    order by -ln(greatest(random(), 1e-9)) / public.item_vuln(k, hz) limit n
  loop
    v := it.w;
    -- Faraday-Käfig schirmt Elektronik zusätzlich gegen Strom, Cyber und KI ab
    fp := case when hz in ('strom','cyber','ki') and k_has_tag(it.k, array['elektro','vernetzt']) and it.k <> 'faraday'
               then least(.5, public.bk_ge(bk,'faraday') * .17) else 0 end;
    dmg := round(least(100, d * 1.6 * v) * (1 - fp));
    if v >= .15 then dmg := greatest(1, dmg); end if;
    if dmg <= 0 then continue; end if;
    was := public.bk_ihp(bk, it.k); nw := greatest(0, was - dmg);
    bk := jsonb_set(case when jsonb_typeof(bk->'ihp') = 'object' then bk else jsonb_set(bk, '{ihp}', '{}') end, array['ihp', it.k], to_jsonb(nw));
    out_ := out_ || jsonb_build_object('id', it.k, 'd', was - nw, 'hp', nw, 'st', public.item_stage(nw), 'was', public.item_stage(was), 'prot', round(fp, 2));
  end loop;
  return jsonb_build_object('bk', bk, 'items', out_);
end $$;
create or replace function public.k_has_tag(i text, tags text[]) returns boolean language sql immutable as $$
  select exists (select 1 from jsonb_array_elements_text(public.g_items()->i->'tags') t where t = any(tags)) $$;

-- Treffer auf einen Bunker (echter Bunker im Einzelspieler, Match-Bunker im Mehrspieler).
-- Gibt Gesamtschaden, betroffene Räume und beschädigte Gegenstände zurück.
create or replace function public.bk_hit2(bk jsonb, base int, ty text, hz text, deko jsonb) returns jsonb language plpgsql volatile as $$
declare e numeric := public.bk_eff(bk); prot numeric; d numeric; hp numeric; r text; rd int; was numeric; nw numeric; rooms jsonb := '[]'; n int; ih jsonb;
begin
  if base <= 0 then return jsonb_build_object('bk', bk, 'dmg', 0, 'rooms', '[]'::jsonb, 'items', '[]'::jsonb, 'blocked', false, 'prot', 0, 'hz', hz); end if;
  if public.bk_ge(bk,'tesla') > 0 and random() < public.bk_ge(bk,'tesla') * .08 * e then
    return jsonb_build_object('bk', bk, 'dmg', 0, 'rooms', '[]'::jsonb, 'items', '[]'::jsonb, 'blocked', true, 'prot', 0, 'hz', hz); end if;
  prot := coalesce(public.bk_prot(bk, ty), 0);
  d := base * (1 - prot) * (1 - public.bk_shield(bk));
  if public.bk_lv(bk,'cmd') >= 4 and public.bk_hp(bk) / public.bk_maxhp(bk) < .25 then d := d * .85; end if;
  d := greatest(1, round(d));
  hp := greatest(0, public.bk_hp(bk) - d);
  bk := jsonb_set(bk, '{hp}', to_jsonb(hp));
  n := case when d >= 30 then 2 else 1 end;
  for r in select x from unnest(array['gen','cmd','lager','werk']) x order by random() limit n loop
    rd := round(d * .45); was := public.bk_rhp(bk, r); nw := greatest(0, was - rd);
    bk := jsonb_set(bk, array['rhp', r], to_jsonb(nw));
    rooms := rooms || jsonb_build_object('id', r, 'd', rd, 'dead', nw <= 0 and was > 0);
  end loop;
  ih := public.items_hit(bk, d, hz, deko); bk := ih->'bk';
  return jsonb_build_object('bk', bk, 'dmg', d, 'rooms', rooms, 'items', ih->'items', 'blocked', false, 'prot', round(prot, 3), 'hz', hz);
end $$;
-- alte Schnittstelle bleibt erhalten
create or replace function public.bk_hit(bk jsonb, base int, ty text) returns jsonb language sql volatile as $$
  select public.bk_hit2(bk, base, ty, public.card_hz('', ty), '[]'::jsonb) $$;

-- Sichtbar platzierte Deko eines Spielers (nur eingeschaltete, zerstörbare Deko)
create or replace function public.deko_of(eq jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(k), '[]') from unnest(array['lichter','flagge']) k where coalesce((eq->'tog'->>k)::int, 0) = 1 $$;

-- ---------- Zusammenbruch: Gadgets werden zerstört statt entfernt (Besitz bleibt) ----------
create or replace function public.bk_collapse(bk jsonb) returns jsonb language plpgsql volatile as $$
declare r text; g text; down jsonb := '[]'; gone jsonb := '[]';
begin
  foreach r in array array['gen','cmd','lager','werk'] loop
    if public.bk_lv(bk, r) > 1 then bk := jsonb_set(bk, array['lv', r], to_jsonb(public.bk_lv(bk, r) - 1)); down := down || to_jsonb(r); end if;
    bk := jsonb_set(bk, array['rhp', r], to_jsonb(round(public.bk_rmax(bk, r) * .5)));
  end loop;
  if jsonb_typeof(bk->'ihp') is distinct from 'object' then bk := jsonb_set(bk, '{ihp}', '{}'); end if;
  for g in select jsonb_object_keys(public.g_gads()) loop
    if public.bk_gl(bk, g) > 0 and public.bk_ihp(bk, g) > 0 then bk := jsonb_set(bk, array['ihp', g], '0'); gone := gone || to_jsonb(g); end if;
  end loop;
  bk := jsonb_set(bk - 'rep', '{hp}', to_jsonb(round(public.bk_maxhp(bk) * .4)));
  bk := jsonb_set(bk, '{fell}', 'true');
  return jsonb_build_object('bk', bk, 'down', down, 'gone', gone, 'broken', true);
end $$;

-- ---------- Reparatur von Gegenständen (eigener Auftrag neben der Bunker-/Raum-Reparatur) ----------
create or replace function public.bk_norm(bk jsonb) returns jsonb language plpgsql stable as $$
declare j jsonb; r text; i text;
begin
  bk := coalesce(bk, '{}'::jsonb);
  if jsonb_typeof(bk->'lv') is distinct from 'object' then bk := jsonb_set(bk, '{lv}', '{"gen":1,"cmd":1,"lager":1,"werk":1}'); end if;
  if jsonb_typeof(bk->'rhp') is distinct from 'object' then bk := jsonb_set(bk, '{rhp}', '{}'); end if;
  if jsonb_typeof(bk->'gad') is distinct from 'object' then bk := jsonb_set(bk, '{gad}', '{}'); end if;
  if jsonb_typeof(bk->'ihp') is distinct from 'object' then bk := jsonb_set(bk, '{ihp}', '{}'); end if;
  foreach r in array array['gen','cmd','lager','werk'] loop
    bk := jsonb_set(bk, array['lv', r], to_jsonb(public.bk_lv(bk, r)));
    bk := jsonb_set(bk, array['rhp', r], to_jsonb(public.bk_rhp(bk, r)));
  end loop;
  bk := jsonb_set(bk, '{hp}', to_jsonb(public.bk_hp(bk)));
  j := bk->'rep';
  if j is not null and jsonb_typeof(j) = 'object' and (j->>'end')::bigint <= public.now_ms() then
    if j->>'id' = 'bunker' then bk := jsonb_set(bk, '{hp}', to_jsonb(least(public.bk_maxhp(bk), public.bk_hp(bk) + (j->>'amt')::numeric)));
    else bk := jsonb_set(bk, array['rhp', j->>'id'], to_jsonb(public.bk_rmax(bk, j->>'id'))); end if;
    bk := (bk - 'rep') || jsonb_build_object('repDone', j);
  end if;
  j := bk->'irep';
  if j is not null and jsonb_typeof(j) = 'object' and (j->>'end')::bigint <= public.now_ms() then
    for i in select jsonb_array_elements_text(j->'ids') loop bk := jsonb_set(bk, array['ihp', i], '100'); end loop;
    bk := (bk - 'irep') || jsonb_build_object('irepDone', j);
  end if;
  return bk;
end $$;

create or replace function public.me_row() returns public.players language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); p players;
begin
  if uid is null then raise exception 'Nicht angemeldet' using errcode = '28000'; end if;
  -- "no key update" statt "update": blockiert keine Fremdschlüssel-Prüfungen (z. B. Stimmen anderer Spieler) → keine Deadlocks
  select * into p from players where id = uid for no key update;
  if not found then
    insert into players (id, bk) values (uid, '{"lv":{"gen":1,"cmd":1,"lager":1,"werk":1},"rhp":{"gen":40,"cmd":40,"lager":40,"werk":40},"hp":150,"gad":{}}') returning * into p;
    insert into history (user_id, kind) values (uid, 'konto_erstellt');
  end if;
  p.bk := bk_norm(p.bk);
  if p.bk ? 'repDone' then
    if (p.bk->>'fell')::boolean is true and bk_hp(p.bk) >= bk_maxhp(p.bk) then p.badges := add_badge(p.badges, 'phoenix'); p.bk := p.bk - 'fell'; end if;
    insert into history (user_id, kind, data) values (uid, 'reparatur_fertig', p.bk->'repDone');
    p.bk := p.bk - 'repDone';
  end if;
  if p.bk ? 'irepDone' then
    insert into history (user_id, kind, data) values (uid, 'gegenstaende_repariert', p.bk->'irepDone');
    p.bk := p.bk - 'irepDone';
  end if;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = uid;
  return p;
end $$;

-- Kosten und Dauer einer Gegenstands-Reparatur
create or replace function public.item_rep_quote(bk jsonb, ids text[]) returns jsonb language sql stable as $$
  select jsonb_build_object('cost', coalesce(sum(ceil((100 - public.bk_ihp(bk, i)) * (public.g_items()->i->>'rep')::numeric)), 0)::int,
    'miss', coalesce(sum(100 - public.bk_ihp(bk, i)), 0), 'ids', coalesce(jsonb_agg(i), '[]'))
  from unnest(ids) i where public.g_items() ? i and public.bk_ihp(bk, i) < 100 $$;

-- target: Gegenstands-ID oder 'alle'
create or replace function public.api_item_repair(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); t text := a->>'target'; ids text[]; q jsonb; s int;
begin
  if p.bk ? 'irep' then raise exception 'Es läuft schon eine Gegenstands-Reparatur'; end if;
  if t = 'alle' then
    select array_agg(k) into ids from jsonb_each(g_items()) e(k, v)
      where bk_ihp(p.bk, k) < 100 and ((v->>'kind' = 'gad' and bk_gl(p.bk, k) > 0) or (v->>'kind' = 'deko' and p.own ? ('d_' || k)));
  elsif g_items() ? t then ids := array[t];
  else raise exception 'Unbekannter Gegenstand'; end if;
  q := item_rep_quote(p.bk, coalesce(ids, '{}'));
  if (q->>'miss')::numeric <= 0 then raise exception 'Nichts zu reparieren'; end if;
  if a ? 'expect' and (a->>'expect')::int <> (q->>'cost')::int then return state_of(p) || '{"dup":true}'; end if;
  if p.vor < (q->>'cost')::int then raise exception 'Nicht genug Vorräte'; end if;
  s := rep_secs(p.bk, (q->>'miss')::numeric * .25);
  p.vor := p.vor - (q->>'cost')::int;
  p.bk := jsonb_set(p.bk, '{irep}', jsonb_build_object('ids', q->'ids', 'end', now_ms() + s * 1000, 'dur', s, 'cost', (q->>'cost')::int));
  update players set vor = p.vor, bk = p.bk, updated_at = now() where id = p.id;
  insert into history (user_id, kind, data) values (p.id, 'gegenstaende_reparatur', jsonb_build_object('ziele', q->'ids', 'kosten', (q->>'cost')::int, 'sekunden', s));
  return state_of(p);
end $$;

-- ---------- Einzelspieler: gleiche Regeln, zusätzlich Gegenstandsschaden ----------
create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; kind text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb; hz text;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev, 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i <> run.idx then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  base := (g_base())[et + 1] * (case when pts >= 100 then 0 when pts >= 40 then .5 else 1 end);
  if et >= 4 and t <= 1 then base := 25; ty := 'mythos'; hz := 'mythos'; panic := true; end if;
  threat := (g_base())[et + 1] > 0 or panic;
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
    'prot', hit->'prot', 'heal', heal, 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'fell', bk_hp(p.bk) <= 0);
  run.results := run.results || res; run.idx := run.idx + 1; run.fell := bk_hp(p.bk) <= 0;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  return jsonb_build_object('result', res, 'state', state_of(p));
end $$;

-- =====================================================================
-- Mehrspieler: Endlos bis eine Basis übrig ist
-- =====================================================================
alter table public.room_players add column if not exists mbk jsonb;              -- Match-Bunker (Räume, Gegenstände, Deko)
alter table public.room_players add column if not exists bonus_idx integer not null default -1;  -- Runde, in der der Siegerbonus gilt
alter table public.room_players add column if not exists wins integer not null default 0;        -- gewonnene Runden

-- Jedes Aufdecken = genau ein Ereignis mit eindeutiger ID. Der Unique-Schlüssel verhindert doppelte Verbuchung.
create table if not exists public.room_events (
  id         bigserial primary key,
  room_id    bigint not null references public.rooms(id) on delete cascade,
  idx        integer not null,
  eid        text not null unique,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, idx)
);
alter table public.room_events enable row level security;
drop policy if exists ev_member on public.room_events;
create policy ev_member on public.room_events for select to authenticated using (public.is_room_member(room_id));
grant select on public.room_events to authenticated;

-- Spielregeln des Mehrspielers an einer Stelle
create or replace function public.g_mp() returns jsonb language sql immutable as $$ select '{
  "pressureFrom": 9, "pressureStep": 2, "pressureMax": 25,
  "bonusCut": 0.25, "bonusMaxLead": 40,
  "protMax": 0.4, "noRepeat": 20, "maxRounds": 200
}'::jsonb $$;

-- Akten-Stapel: alle Akten gemischt; die zuletzt gespielten kommen ans Ende (keine direkte Wiederholung)
create or replace function public.mp_batch(recent text[]) returns text[] language sql volatile security definer set search_path = public as $$
  select coalesce(array_agg(id order by grp, rnd), '{}') from (
    select id, case when id = any(coalesce(recent, '{}')) then 1 else 0 end grp, random() rnd from cards) x $$;

-- Match-Bunker: Kopie des echten Bunkers zum Start (Räume, Gadgets inkl. Zustand, sichtbare Deko)
create or replace function public.mbk_of(p public.players) returns jsonb language sql stable as $$
  select (public.bk_norm(p.bk) - 'rep' - 'irep' - 'fell') || jsonb_build_object(
    'ihp0', coalesce(public.bk_norm(p.bk)->'ihp', '{}'::jsonb), 'deko', public.deko_of(p.eq),
    'tog', jsonb_build_object('hund', coalesce((p.eq->'tog'->>'hund')::int,0), 'crew', coalesce((p.eq->'tog'->>'crew')::int,0)),
    'world', coalesce(p.eq->>'sky', 'wald')) $$;

-- öffentliche Ansicht eines Match-Bunkers (für die Anzeige beim Gegner)
create or replace function public.mbk_view(b jsonb) returns jsonb language sql immutable as $$
  select case when b is null then null else jsonb_build_object('lv', b->'lv', 'gad', b->'gad', 'ihp', coalesce(b->'ihp','{}'::jsonb),
    'rfr', jsonb_build_object('gen', public.bk_rfr(b,'gen'), 'cmd', public.bk_rfr(b,'cmd'), 'lager', public.bk_rfr(b,'lager'), 'werk', public.bk_rfr(b,'werk')),
    'deko', coalesce(b->'deko','[]'::jsonb), 'tog', coalesce(b->'tog','{}'::jsonb), 'world', coalesce(b->>'world','wald')) end $$;

create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(), 'endless', true,
    'pressure', case when r.idx >= (public.g_mp()->>'pressureFrom')::int then least((public.g_mp()->>'pressureMax')::int, (public.g_mp()->>'pressureStep')::int * (r.idx - (public.g_mp()->>'pressureFrom')::int + 1)) else 0 end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', rp.user_id, 'name', rp.name, 'hp', rp.hp, 'out', rp.out, 'score', rp.score,
        'online', public.room_online(rp.last_seen), 'voted', rp.vote_idx = r.idx, 'host', rp.user_id = r.host, 'me', rp.user_id = uid,
        'bonus', rp.bonus_idx = r.idx, 'wins', rp.wins, 'bk', public.mbk_view(rp.mbk)) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig'; end if;
  update room_players rp set hp = 100, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null, bonus_idx = -1, wins = 0,
    mbk = (select mbk_of(pl) from players pl where pl.id = rp.user_id) where room_id = r.id;
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(), deck = mp_batch('{}') where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code) from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken: Server rechnet Punkte, Schaden, Räume, Gegenstände, Bonus und Ausscheiden für alle gleichzeitig
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; ty text; hz text; best int; nbest int; rp record; mine int; raw numeric; dmg int; mb jsonb; blocked boolean;
  res jsonb := '[]'; act int; nplayers int; decided boolean; mp jsonb := g_mp(); pres int; prot numeric; bon numeric; hit jsonb; allbest boolean; nact int;
  att uuid; winner uuid; newhp int; lead int; bonus_ok boolean; eid text; tmp jsonb := '[]'; x jsonb; alive int; mindmg int;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  eid := r.id || ':' || r.idx;
  card := r.deck[r.idx + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  pres := case when r.idx >= (mp->>'pressureFrom')::int then least((mp->>'pressureMax')::int, (mp->>'pressureStep')::int * (r.idx - (mp->>'pressureFrom')::int + 1)) else 0 end;
  select coalesce(max(raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es)), 0), count(*) into best, nact from room_players where room_id = r.id and not out;
  select count(*) into nbest from room_players where room_id = r.id and not out and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
  allbest := nbest = nact;
  -- Angreifer für die Darstellung: der erste Spieler mit dem besten Ergebnis
  select user_id into att from room_players where room_id = r.id and not out and best > 0
    and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best order by joined_at limit 1;
  -- 1. Durchgang: Schaden berechnen
  for rp in select * from room_players where room_id = r.id order by joined_at for update loop
    if rp.out then
      tmp := tmp || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'out', true, 'hp', 0, 'p', 0, 'dmg', 0, 'voted', false, 'was', 0);
      continue;
    end if;
    mine := raw_score(case when rp.vote_idx = r.idx then rp.vote_t end, rp.vote_s, et, es);
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    raw := greatest(0, best - mine) * .32 + case when mine = 0 then 10 else 0 end + case when mine < best or allbest then pres else 0 end;
    prot := least((mp->>'protMax')::numeric, bk_prot(mb, ty));
    bon := case when rp.bonus_idx = r.idx then (mp->>'bonusCut')::numeric else 0 end;
    dmg := round(raw * (1 - prot) * (1 - bk_shield(mb)) * (1 - bon));
    blocked := dmg > 0 and bk_ge(mb,'tesla') > 0 and random() < bk_ge(mb,'tesla') * .08 * bk_eff(mb);
    if blocked then dmg := 0; end if;
    tmp := tmp || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'voted', rp.vote_idx = r.idx, 't', case when rp.vote_idx = r.idx then rp.vote_t end,
      's', case when rp.vote_idx = r.idx then rp.vote_s end, 'p', mine, 'dmg', dmg, 'blocked', blocked, 'was', rp.hp, 'out', false, 'best', mine = best and best > 0,
      'bonusUsed', bon > 0, 'prot', round(prot, 2), 'by', case when mine < best and att is not null and att <> rp.user_id then to_jsonb(att) else to_jsonb('krise'::text) end);
  end loop;
  -- Letzte Basis gewinnt: Würden alle verbleibenden Basen gleichzeitig fallen, überlebt, wer am wenigsten Schaden nimmt (mit 1 HP).
  select count(*) into alive from jsonb_array_elements(tmp) e where not (e->>'out')::boolean and (e->>'was')::int - (e->>'dmg')::int > 0;
  if alive = 0 and nact > 1 then
    select min((e->>'dmg')::int - (e->>'was')::int) into mindmg from jsonb_array_elements(tmp) e where not (e->>'out')::boolean;
    if (select count(*) from jsonb_array_elements(tmp) e where not (e->>'out')::boolean and (e->>'dmg')::int - (e->>'was')::int = mindmg) = 1 then
      select jsonb_agg(case when not (e->>'out')::boolean and (e->>'dmg')::int - (e->>'was')::int = mindmg
        then e || jsonb_build_object('dmg', (e->>'was')::int - 1, 'lastStand', true) else e end) into tmp from jsonb_array_elements(tmp) e;
    end if;
  end if;
  -- 2. Durchgang: anwenden (Match-HP, Match-Räume, Match-Gegenstände)
  for x in select e from jsonb_array_elements(tmp) e loop
    if (x->>'out')::boolean then res := res || x; continue; end if;
    select * into rp from room_players where room_id = r.id and user_id = (x->>'id')::uuid;
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    dmg := (x->>'dmg')::int; hit := jsonb_build_object('rooms', '[]'::jsonb, 'items', '[]'::jsonb);
    if dmg > 0 then hit := mp_hit(mb, dmg, hz); mb := hit->'bk'; end if;
    newhp := greatest(0, rp.hp - dmg);
    update room_players set hp = newhp, out = newhp <= 0, score = score + (x->>'p')::int, mbk = mb where room_id = r.id and user_id = rp.user_id;
    if (x->>'voted')::boolean then
      insert into votes (card_id, user_id, t, s) values (card, rp.user_id, rp.vote_t, rp.vote_s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
    end if;
    res := res || (x || jsonb_build_object('hp', newhp, 'out', newhp <= 0, 'rooms', hit->'rooms', 'items', hit->'items'));
  end loop;
  -- Rundensieger: genau ein bester Spieler mit Punkten. Bonus nur für die nächste Runde, nicht stapelbar,
  -- und nicht, wenn der Sieger schon deutlich vorne liegt (verhindert unfairen Vorsprung).
  winner := null; bonus_ok := false;
  if nbest = 1 and best > 0 then
    select user_id into winner from room_players where room_id = r.id and not out and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
    if winner is not null then
      -- Vorsprung VOR dieser Runde zählt (wer schon klar führt, bekommt keinen Bonus)
      select max((e->>'was')::int) filter (where (e->>'id')::uuid = winner) - max((e->>'was')::int) filter (where (e->>'id')::uuid <> winner and not (e->>'out')::boolean)
        into lead from jsonb_array_elements(tmp) e;
      bonus_ok := coalesce(lead, 0) <= (mp->>'bonusMaxLead')::int;
      update room_players set wins = wins + 1, bonus_idx = case when bonus_ok then r.idx + 1 else bonus_idx end where room_id = r.id and user_id = winner;
    end if;
  end if;
  select count(*) filter (where not out), count(*) into act, nplayers from room_players where room_id = r.id;
  decided := (nplayers > 1 and act <= 1) or r.idx >= (mp->>'maxRounds')::int - 1;
  -- Ereignis genau einmal festschreiben (Unique-Schlüssel auf room_id+idx und eid)
  insert into room_events (room_id, idx, eid, data) values (r.id, r.idx, eid,
    jsonb_build_object('card', card, 'hz', hz, 'results', res, 'winner', winner, 'bonus', bonus_ok, 'pressure', pres));
  update rooms set phase = 'reveal', updated_at = now(),
    reveal = jsonb_build_object('eid', eid, 'idx', r.idx, 'card', card, 't', et, 's', es, 'ty', ty, 'hz', hz, 'flip', tg->'flip', 'tier', tg->'tier',
      'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided, 'attacker', att, 'winner', winner, 'bonus', bonus_ok,
      'pressure', pres, 'allHit', allbest and pres > 0)
  where id = r.id;
end $$;

-- Treffer auf einen Match-Bunker: Räume und Gegenstände nehmen sichtbar Schaden (Match-HP regelt room_do_reveal)
create or replace function public.mp_hit(mb jsonb, dmg int, hz text) returns jsonb language plpgsql volatile as $$
declare r text; rd int; was numeric; nw numeric; rooms jsonb := '[]'; n int; ih jsonb;
begin
  n := case when dmg >= 15 then 2 else 1 end;
  for r in select x from unnest(array['gen','cmd','lager','werk']) x order by random() limit n loop
    rd := greatest(1, round(public.bk_rmax(mb, r) * dmg / 100.0 * 1.2)); was := public.bk_rhp(mb, r); nw := greatest(0, was - rd);
    mb := jsonb_set(mb, array['rhp', r], to_jsonb(nw));
    rooms := rooms || jsonb_build_object('id', r, 'd', round(was - nw), 'dead', nw <= 0 and was > 0, 'fr', round(nw / public.bk_rmax(mb, r), 2));
  end loop;
  ih := public.items_hit(mb, dmg * 1.4, hz, mb->'deko');
  return jsonb_build_object('bk', ih->'bk', 'rooms', rooms, 'items', ih->'items');
end $$;

-- Sperr-Reihenfolge in allen Raum-Funktionen: zuerst der Raum, dann der Spieler (verhindert Deadlocks)
create or replace function public.api_room_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); k int := (g_mp()->>'noRepeat')::int;
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter geht weiter'; end if;
  if r.status <> 'playing' or r.phase <> 'reveal' or (a ? 'idx' and (a->>'idx')::int <> r.idx) then return room_state(r, p.id) || '{"dup":true}'; end if;
  if (r.reveal->>'decided')::boolean then perform room_end(r.id);
  else
    -- Stapel aufgebraucht: neuen gemischten Stapel anhängen, die letzten k Akten kommen darin ans Ende
    if r.idx + 1 >= array_length(r.deck, 1) then
      k := least(k, (select count(*)::int / 2 from cards));
      update rooms set deck = deck || mp_batch(deck[greatest(1, array_length(deck, 1) - k + 1):array_length(deck, 1)]) where id = r.id;
    end if;
    update rooms set idx = idx + 1, phase = 'vote', updated_at = now() where id = r.id;
  end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Partie beenden: Belohnungen/Strafen wie bisher; Gegenstandsschäden aus dem Match gehen in den echten Bunker
-- (Verlierer voll, alle anderen zur Hälfte). Besitz bleibt immer erhalten.
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; rp record; mx int; mn int; anyout boolean; n int; win boolean; lose boolean; pl players; earn int; va int[]; loss int; defs jsonb; rr text; standings jsonb := '[]'; rank int := 0; bonus int;
  i text; dlt numeric; f numeric; broke jsonb;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  select max(hp), min(hp), bool_or(out), count(*) into mx, mn, anyout, n from room_players where room_id = r.id;
  for rp in select * from room_players where room_id = r.id order by out, hp desc, wins desc, score desc, joined_at loop
    rank := rank + 1;
    select * into pl from players where id = rp.user_id for no key update;
    pl.bk := bk_norm(pl.bk);
    win := n > 1 and not rp.out and rp.hp = mx and (anyout or mn < mx);
    lose := n > 1 and (rp.out or (not anyout and rp.hp = mn and mn < mx));
    earn := round(rp.score * .35 * (case when bk_lv(pl.bk,'cmd') >= 5 then 1.1 else 1 end));
    va := add_vor(pl.vor, pl.bk, earn); pl.vor := va[1]; bonus := 0; loss := 0; defs := '[]'; broke := '[]';
    if win then va := add_vor(pl.vor, pl.bk, 250); bonus := va[1] - pl.vor; pl.vor := va[1]; end if;
    if lose then
      loss := least(pl.vor, 250); pl.vor := pl.vor - loss;
      for rr in select x from unnest(array['gen','cmd','lager','werk']) x order by random() limit 2 loop
        pl.bk := jsonb_set(pl.bk, array['rhp', rr], to_jsonb(greatest(1, round(bk_rhp(pl.bk, rr) * .5)))); defs := defs || to_jsonb(rr);
      end loop;
      pl.bk := jsonb_set(pl.bk, '{hp}', to_jsonb(greatest(1, round(bk_hp(pl.bk) * .8))));
    end if;
    -- Gegenstandsschäden übernehmen (Differenz Match-Start → Match-Ende)
    if rp.mbk is not null then
      f := case when lose then 1 else .5 end;
      for i in select jsonb_object_keys(g_items()) loop
        dlt := coalesce((rp.mbk->'ihp0'->>i)::numeric, 100) - bk_ihp(rp.mbk, i);
        if dlt > 0 then
          pl.bk := jsonb_set(pl.bk, array['ihp', i], to_jsonb(greatest(0, bk_ihp(pl.bk, i) - round(dlt * f))));
          broke := broke || jsonb_build_object('id', i, 'd', round(dlt * f), 'st', item_stage(bk_ihp(pl.bk, i)));
        end if;
      end loop;
    end if;
    update players set vor = pl.vor, pts = pts + rp.score, games = games + 1, bk = pl.bk, updated_at = now() where id = pl.id;
    standings := standings || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'rank', rank, 'hp', rp.hp, 'out', rp.out, 'score', rp.score, 'wins', rp.wins,
      'win', win, 'lose', lose, 'gain', earn + bonus, 'loss', loss, 'defects', defs, 'items', broke);
    insert into history (user_id, kind, data) values (rp.user_id, 'partie_ende', jsonb_build_object('code', r.code, 'rang', rank, 'sieg', win, 'niederlage', lose, 'punkte', rp.score, 'gewinn', earn + bonus, 'verlust', loss, 'runden', r.idx + 1));
  end loop;
  update rooms set status = 'ended', ended_at = now(), updated_at = now(), final = jsonb_build_object('standings', standings, 'rounds', r.idx + 1) where id = r.id;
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
  update room_players set vote_idx = r.idx, vote_t = t, vote_s = s where room_id = r.id and user_id = p.id;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

create or replace function public.api_room_reveal(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter kann aufdecken'; end if;
  if r.status = 'playing' and r.phase = 'vote' and exists (select 1 from room_players where room_id = r.id and vote_idx = r.idx) then perform room_do_reveal(r.id); end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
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
    perform room_maybe_reveal(r.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.api_room_join(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row(); mem boolean;
begin
  mem := exists (select 1 from room_players where room_id = r.id and user_id = p.id);
  if not mem then
    if r.status <> 'lobby' then raise exception 'Die Partie läuft schon. Nur Mitspieler können zurück.'; end if;
    if (select count(*) from room_players where room_id = r.id) >= 6 then raise exception 'Raum ist voll (6 Spieler)'; end if;
    insert into room_players (room_id, user_id, name) values (r.id, p.id, p.name);
  else
    update room_players set last_seen = now(), name = p.name where room_id = r.id and user_id = p.id;
  end if;
  update rooms set updated_at = now() where id = r.id;
  return room_state(r, p.id);
end $$;

select public.admin_secure();
