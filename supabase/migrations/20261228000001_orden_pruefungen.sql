-- 1.2 „Ein Bunker“ (Teil 5): Orden mit Prüfungen.
-- Drei Säulen (Endzeit, Funkraum, Archiv) mit je 6 Prüfungen; 3 pro Säule sind nötig.
-- Prüfungen werden aus den vorhandenen Spieldaten erkannt und beim Öffnen des Ordens dauerhaft gespeichert.
-- Bisheriger Fortschritt: je 400 Säulenpunkte zählen einmalig als eine erfüllte Prüfung (höchstens 3 pro Säule).
-- Wer schon Elite ist, bleibt Elite. Die Abschlussprüfung „Die letzte Nacht“ folgt in einem eigenen Teil;
-- bis dahin wird man wie bisher Elite, sobald alle drei Säulen erfüllt sind.

alter table public.o_profile add column if not exists credit jsonb not null default '{}';
create table if not exists public.o_trials (
  user_id uuid not null references public.players(id) on delete cascade,
  id text not null,
  at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.o_trials enable row level security;
revoke all on public.o_trials from anon, authenticated;

-- ---------- Einmalige Umrechnung mit den alten Säulenpunkten (alte Berechnung bleibt als o_pillar_v1 erhalten) ----------
create or replace function public.o_pillar_v1(p_uid uuid, p_key text) returns jsonb language sql stable security definer set search_path = public as $$
  with cfg as (select g_elite() c, g_elite()->'pillars'->p_key p),
  m as (
    select h.created_at, h.data,
      (h.created_at at time zone 'Europe/Berlin')::date as day,
      (select count(*) from history h2 where h2.kind = h.kind and h2.data->>'code' = h.data->>'code') as n
    from history h, cfg where h.user_id = p_uid and h.kind = cfg.p->>'kind'),
  ok as (
    select m.*, row_number() over (partition by day order by created_at) rn,
      (cfg.p->>'base')::int
      + (case when (data->>'sieg')::boolean then (cfg.p->>'win')::int else 0 end)
      + least((cfg.p->>'cap')::int, case when p_key = 'endzeit' then coalesce((data->>'runden')::int, 0) else coalesce((data->>'punkte')::int, 0) end) * (cfg.p->>'per')::int as pts
    from m, cfg where n >= (cfg.p->>'minPlayers')::int)
  select jsonb_build_object('key', p_key, 'n', (select p->>'n' from cfg), 'max', (select (c->>'max')::int from cfg),
    'pts', least((select (c->>'max')::int from cfg), coalesce((select sum(pts) from ok, cfg where rn <= (c->>'perDay')::int), 0)),
    'games', (select count(*) from ok),
    'today', (select count(*) from ok where day = (now() at time zone 'Europe/Berlin')::date),
    'perDay', (select (c->>'perDay')::int from cfg)) $$;
revoke all on function public.o_pillar_v1(uuid, text) from public, anon, authenticated;

do $umrechnung$
declare u uuid; c jsonb;
begin
  for u in select distinct user_id from public.history where kind in ('partie_ende', 'erwachen_ende', 'auge_ende') loop
    insert into public.o_profile (user_id) values (u) on conflict (user_id) do nothing;
    if exists (select 1 from public.o_profile where user_id = u and credit <> '{}') then continue; end if;   -- nie doppelt
    c := jsonb_build_object(
      'endzeit',  least(3, (public.o_pillar_v1(u, 'endzeit')->>'pts')::int / 400),
      'erwachen', least(3, (public.o_pillar_v1(u, 'erwachen')->>'pts')::int / 400),
      'auge',     least(3, (public.o_pillar_v1(u, 'auge')->>'pts')::int / 400));
    update public.o_profile set credit = c, updated_at = now() where user_id = u;   -- auch {0,0,0}: markiert als umgerechnet
    if (c->>'endzeit')::int + (c->>'erwachen')::int + (c->>'auge')::int > 0 then
      insert into public.history (user_id, kind, data) values (u, 'orden_umrechnung', c);
    end if;
  end loop;
end $umrechnung$;

-- ---------- Die 18 Prüfungen ----------
create or replace function public.g_trials() returns jsonb language sql immutable as $$ select '[
 {"id":"e_hp10",      "p":"endzeit",  "n":"Eine Partie mit höchstens 10 HP überleben", "solo":false},
 {"id":"e_serie",     "p":"endzeit",  "n":"5 perfekte Einschätzungen in Folge", "solo":true},
 {"id":"e_ruhe",      "p":"endzeit",  "n":"Eine ganze Partie ohne unnötigen Vollalarm überstehen", "solo":true},
 {"id":"e_verlauf",   "p":"endzeit",  "n":"3 verschiedene Krisenverläufe überstehen", "solo":true},
 {"id":"e_orden",     "p":"endzeit",  "n":"Eine Auszeichnung in einer Nachtschicht bekommen", "solo":false},
 {"id":"e_riss",      "p":"endzeit",  "n":"3 veränderte Fassungen (Riss) erkennen", "solo":false},
 {"id":"f_antworten", "p":"erwachen", "n":"10 eigene Antworten im Erwachen schreiben", "solo":false},
 {"id":"f_sieg",      "p":"erwachen", "n":"Eine anonyme Abstimmung im Erwachen gewinnen", "solo":false},
 {"id":"f_richter",   "p":"erwachen", "n":"5-mal Beurteiler sein", "solo":false},
 {"id":"f_tage",      "p":"erwachen", "n":"5 Tagesfragen beantworten", "solo":true},
 {"id":"f_hilfe",     "p":"erwachen", "n":"Eine Hilfslieferung schicken", "solo":true},
 {"id":"f_woche",     "p":"erwachen", "n":"Mit einem Freund dieselbe Krise der Woche spielen", "solo":true},
 {"id":"a_zehn",      "p":"auge",     "n":"10 Theorien untersuchen", "solo":true},
 {"id":"a_gegen",     "p":"auge",     "n":"Eine Theorie richtig einordnen, bei der die Gruppe falsch lag", "solo":true},
 {"id":"a_begr",      "p":"auge",     "n":"Die beste Begründung gewinnen", "solo":false},
 {"id":"a_treff",     "p":"auge",     "n":"Die treffendste Einordnung gewinnen", "solo":false},
 {"id":"a_belegt",    "p":"auge",     "n":"3 überraschend belegte Behauptungen erkennen", "solo":true},
 {"id":"a_fehler",    "p":"auge",     "n":"Einen Durchgang ohne Fehler schaffen", "solo":true}
]'::jsonb $$;

-- Welche Prüfungen erfüllen die vorhandenen Spieldaten?
create or replace function public.o_trials_calc(u uuid) returns text[] language sql stable security definer set search_path = public as $$
  select array_remove(array[
    case when exists (select 1 from room_players rp join rooms r on r.id = rp.room_id, jsonb_array_elements(coalesce(r.final->'standings', '[]')) x
      where rp.user_id = u and r.final is not null and x->>'id' = u::text and coalesce((x->>'hp')::int, 0) between 1 and 10) then 'e_hp10' end,
    case when exists (
      with x as (select s.id, t.o, (t.e->>'cls' = 'ok' and t.e->>'scls' = 'ok') good
                 from solo_runs s, jsonb_array_elements(coalesce(s.results, '[]')) with ordinality t(e, o) where s.user_id = u),
      g as (select id, good, o - row_number() over (partition by id, good order by o) grp from x)
      select 1 from g where good group by id, grp having count(*) >= 5) then 'e_serie' end,
    case when exists (select 1 from solo_runs s where s.user_id = u and s.status = 'done' and not s.fell and jsonb_array_length(coalesce(s.results, '[]')) >= 12
      and not exists (select 1 from jsonb_array_elements(s.results) e where coalesce((e->>'r')::int, 0) = 2 and coalesce((e->>'et')::int, 0) >= 4)) then 'e_ruhe' end,
    case when (select count(distinct path_id) from solo_runs where user_id = u and status = 'done' and not fell and path_id is not null) >= 3 then 'e_verlauf' end,
    case when exists (select 1 from history where user_id = u and kind = 'partie_ende' and jsonb_array_length(coalesce(data->'auszeichnungen', '[]')) > 0) then 'e_orden' end,
    case when (select count(*) from room_riss_acts a where a.user_id = u and a.sus is not null
      and exists (select 1 from room_riss rr where rr.room_id = a.room_id and rr.idx = a.idx and rr.user_id = a.sus)) >= 3 then 'e_riss' end,
    case when (select count(*) from s_answers a join s_rooms r on r.id = a.room_id where a.user_id = u and r.mode = 'erwachen') >= 10 then 'f_antworten' end,
    case when exists (select 1 from s_players sp join s_rooms r on r.id = sp.room_id join s_events e on e.room_id = r.id
      where sp.user_id = u and r.mode = 'erwachen' and e.data->>'winner' = u::text) then 'f_sieg' end,
    case when (select count(*) from s_rooms r join s_events e on e.room_id = r.id where r.mode = 'erwachen' and u = any(r.judges) and r.judges[e.round + 1] = u) >= 5 then 'f_richter' end,
    case when (select count(distinct day) from d_answers where user_id = u) >= 5 then 'f_tage' end,
    case when exists (select 1 from history where user_id = u and kind = 'hilfslieferung') then 'f_hilfe' end,
    case when exists (select 1 from week_results w1 join week_results w2 on w2.week = w1.week and w2.user_id <> u
      where w1.user_id = u and exists (select 1 from room_players a join room_players b on b.room_id = a.room_id
        where a.user_id = u and b.user_id = w2.user_id)) then 'f_woche' end,
    case when (select count(*) from c_votes where user_id = u) >= 10 then 'a_zehn' end,
    case when exists (select 1 from c_votes v join c_theories t on t.id = v.theory_id where v.user_id = u and v.tier = t.expert
      and (select count(*) from c_votes o where o.theory_id = v.theory_id and o.user_id <> u) >= 3
      and (select o.tier from c_votes o where o.theory_id = v.theory_id and o.user_id <> u group by o.tier order by count(*) desc, abs(o.tier - t.expert) limit 1) <> t.expert) then 'a_gegen' end,
    case when exists (select 1 from s_players sp join s_rooms r on r.id = sp.room_id join s_events e on e.room_id = r.id
      where sp.user_id = u and r.mode = 'auge' and e.data->>'winner' = u::text) then 'a_begr' end,
    case when exists (select 1 from s_players sp join s_rooms r on r.id = sp.room_id join s_events e on e.room_id = r.id, jsonb_array_elements(coalesce(e.data->'answers', '[]')) x
      where sp.user_id = u and r.mode = 'auge' and x->>'id' = u::text and coalesce((x->>'aim')::boolean, false)) then 'a_treff' end,
    case when (select count(*) from c_votes v join c_theories t on t.id = v.theory_id where v.user_id = u and t.expert <= 1 and v.tier <= 1) >= 3 then 'a_belegt' end,
    case when exists (select 1 from c_solo c where c.user_id = u and c.status = 'ended' and jsonb_array_length(coalesce(c.log, '[]')) >= 10
      and not exists (select 1 from jsonb_array_elements(c.log) e where coalesce((e->>'base')::int, 0) < 60)) then 'a_fehler' end
  ], null) $$;
revoke all on function public.o_trials_calc(uuid) from public, anon, authenticated;

-- Säule: Gutschrift + erfüllte Prüfungen, 3 sind nötig. pts/max bleiben für die Anzeige (400 je Prüfung).
create or replace function public.o_pillar(p_uid uuid, p_key text) returns jsonb language sql stable security definer set search_path = public as $$
  with t as (select x, x->>'id' id from jsonb_array_elements(public.g_trials()) x where x->>'p' = p_key),
  c as (select coalesce((select (credit->>p_key)::int from o_profile where user_id = p_uid), 0) credit),
  d as (select count(*)::int n from t join o_trials o on o.user_id = p_uid and o.id = t.id)
  select jsonb_build_object('key', p_key,
    'n', case p_key when 'endzeit' then 'Säule der Endzeit' when 'erwachen' then 'Säule des Funkraums' else 'Säule des Archivs' end,
    'max', 1200, 'need', 3, 'credit', c.credit, 'done', least(3, c.credit + d.n), 'pts', least(3, c.credit + d.n) * 400,
    'trials', (select jsonb_agg(t.x || jsonb_build_object('ok', exists (select 1 from o_trials o where o.user_id = p_uid and o.id = t.id))) from t),
    'games', 0, 'today', 0, 'perDay', 0)
  from c, d $$;

-- Orden öffnen: neu erfüllte Prüfungen speichern, dann wie bisher (Elite, sobald alle drei Säulen erfüllt sind)
create or replace function public.api_o_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); pl jsonb; full_ boolean; total int; elite int; neu jsonb;
begin
  if o.elite_at is null then
  with ins as (insert into o_trials (user_id, id) select o.user_id, x from unnest(o_trials_calc(o.user_id)) x on conflict do nothing returning id)
  select coalesce(jsonb_agg(id), '[]') into neu from ins;
  if jsonb_array_length(neu) > 0 then insert into history (user_id, kind, data) values (o.user_id, 'orden_pruefung', jsonb_build_object('ids', neu)); end if;
  else neu := '[]'; end if;
  pl := jsonb_build_array(o_pillar(o.user_id, 'endzeit'), o_pillar(o.user_id, 'erwachen'), o_pillar(o.user_id, 'auge'));
  full_ := (select bool_and((x->>'pts')::int >= (x->>'max')::int) from jsonb_array_elements(pl) x);
  if full_ and o.elite_at is null then
    perform pg_advisory_xact_lock(hashtext('orden_elite_nr'));   -- fortlaufende Nummer, ohne die ganze Tabelle zu sperren
    update o_profile set elite_at = now(), elite_nr = coalesce((select max(elite_nr) from o_profile), 0) + 1, updated_at = now()
      where user_id = o.user_id and elite_at is null returning * into o;
    if found then insert into history (user_id, kind, data) values (o.user_id, 'elite', jsonb_build_object('nr', o.elite_nr)); end if;
    select * into o from o_profile where user_id = o.user_id;
  end if;
  select count(*) into total from players;
  select count(*) into elite from o_profile where elite_at is not null;
  return jsonb_build_object('pillars', pl, 'neu', neu, 'elite', o.elite_at is not null, 'eliteNr', o.elite_nr, 'eliteAt', o.elite_at, 'newElite', o.elite_at is not null and not o.elite_seen,
    'charge', round((select avg(least(1.0, (x->>'pts')::numeric / (x->>'max')::numeric)) from jsonb_array_elements(pl) x) * 100),
    'players', total, 'eliteCount', elite, 'elitePct', case when total > 0 then round(elite * 100.0 / total, 1) else 0 end);
end $$;

select public.admin_secure();
