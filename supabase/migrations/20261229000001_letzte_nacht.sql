-- 1.2 „Ein Bunker“ (Teil 6): Abschlussprüfung „Die letzte Nacht“ (Inhalt vom Nutzer freigegeben).
-- Öffnet sich, wenn alle drei Säulen des Ordens erfüllt sind. Ein eigener, versteckter Krisenverlauf:
-- Weltwerte starten bei 1, Energie bei 12. Bestanden, wenn der Bunker am Ende noch steht.
-- Höchstens ein Versuch pro Tag. Elite gibt es erst nach bestandener Prüfung; wer schon Elite ist, bleibt es.

alter table public.crisis_paths add column if not exists hidden boolean not null default false;
alter table public.o_profile add column if not exists nacht_at timestamptz;

insert into public.crisis_paths (id, name, intro, hidden) values
('nacht', 'Die letzte Nacht', 'Die letzte Nacht. Alle Warnungen sind gleichzeitig wahr geworden. Draußen fällt der Strom, drinnen fällt die Ruhe. Der Orden sieht zu.', true)
on conflict (id) do update set name = excluded.name, intro = excluded.intro, hidden = true;

insert into public.crisis_slots (path_id, pos, phase, card_id)
select 'nacht', pos, case when pos <= 3 then 'Frühwarnung' when pos <= 7 then 'Eskalation' when pos <= 10 then 'Kettenreaktion' else 'Finale' end, c
from (values
 (1, 'cyber'), (1, 'qday'),
 (2, 'lieferkette'), (2, 'crash'),
 (3, 'chemtrail'), (3, 'g5'),
 (4, 'pandemie'), (4, 'resist'),
 (5, 'food'), (5, 'wasser'),
 (6, 'drohnen'), (6, 'eye'),
 (7, 'demo'), (7, 'jobs'),
 (8, 'sonne'), (8, 'amoc'),
 (9, 'pol'), (9, 'tsunami'),
 (10, 'ww3'), (10, 'hitze'),
 (11, 'bio'), (11, 'klima'),
 (12, 'atom'), (12, 'ki')
) v(pos, c) on conflict do nothing;

insert into public.crisis_decisions (path_id, after, q, yes, yes_txt) values
('nacht', 3, 'Schaltest du alle Geräte bis auf das Nötigste ab?', '{"s":1,"r":-1}', 'Strom +1, Ruhe −1'),
('nacht', 7, 'Teilst du deine Vorräte mit dem Nachbarbunker?', '{"r":1,"v":-1}', 'Ruhe +1, Versorgung −1'),
('nacht', 10, 'Versiegelst du den Bunker für den Rest der Nacht?', '{"v":1,"s":-1}', 'Versorgung +1, Strom −1')
on conflict (path_id, after) do update set q = excluded.q, yes = excluded.yes, yes_txt = excluded.yes_txt;

-- Krise der Woche nimmt nur die normalen Verläufe (bereits gespeicherte Wochen bleiben, wie sie sind)
create or replace function public.week_path(w text) returns text language sql stable as $$
  select id from public.crisis_paths where not hidden order by id
  offset (public.week_num(w) % (select count(*) from public.crisis_paths where not hidden)) limit 1 $$;

-- Freies Krisenjahr: nie den versteckten Verlauf ziehen
create or replace function public.solo_start_base(a jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$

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

    select id into pid from crisis_paths cp where not cp.hidden order by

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

end $function$;

revoke all on function public.solo_start_base(jsonb) from public, anon, authenticated;

-- Stand der Abschlussprüfung
create or replace function public.nacht_info(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', (select bool_and(coalesce((x->>'pts')::int >= (x->>'max')::int, false)) from jsonb_array_elements(jsonb_build_array(
              o_pillar(u, 'endzeit'), o_pillar(u, 'erwachen'), o_pillar(u, 'auge'))) x),
    'passed', (select nacht_at is not null from o_profile where user_id = u),
    'today', exists (select 1 from solo_runs where user_id = u and path_id = 'nacht' and (created_at at time zone 'Europe/Berlin')::date = d_today()),
    'tries', (select count(*) from solo_runs where user_id = u and path_id = 'nacht')) $$;
revoke all on function public.nacht_info(uuid) from public, anon, authenticated;

create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); w text := week_id(); res jsonb; first boolean; wk weeks; ni jsonb; nw jsonb := '{"v":1,"s":1,"r":1}';
begin
  if coalesce(a->>'mode', '') = 'nacht' then
    perform o_me();
    ni := nacht_info(p.id);
    if not coalesce((ni->>'open')::boolean, false) then raise exception 'Die letzte Nacht öffnet sich erst, wenn alle drei Säulen erfüllt sind.'; end if;
    if (ni->>'today')::boolean then raise exception 'Heute hast du die letzte Nacht schon versucht. Morgen wieder.'; end if;
    res := solo_start_base((a - 'mode' - 'week' - 'path') || jsonb_build_object('path', 'nacht'));
    update solo_runs set world = nw, energy = 12 where id = (res->>'run')::bigint;
    return res || jsonb_build_object('energy', 12, 'world', nw, 'nacht', true);
  end if;
  if coalesce(a->>'mode', '') <> 'woche' then   -- versteckte Verläufe nie über „path“
    return solo_start_base(a - 'mode' - 'week' - case when exists (select 1 from crisis_paths where id = a->>'path' and hidden) then 'path' else '' end);
  end if;
  -- Seite zeigt noch die alte Woche: nicht still einen Versuch der neuen Woche verbrauchen
  if a ? 'week' and a->>'week' is distinct from w then raise exception 'Eine neue Woche hat begonnen. Bitte die Seite neu laden.'; end if;
  wk := week_get(w);
  res := solo_start_base((a - 'mode' - 'week' - 'path') || jsonb_build_object('path', wk.path_id));
  insert into week_results (week, user_id, run_id) values (w, p.id, (res->>'run')::bigint) on conflict (week, user_id) do nothing;
  first := found;
  update solo_runs set deck = wk.deck, week = w, counts = first where id = (res->>'run')::bigint;
  return res || jsonb_build_object('deck', to_jsonb(wk.deck), 'week', jsonb_build_object('id', w, 'counts', first));
end $$;

-- Bestanden: die Prüfungsrunde ist abgerechnet und der Bunker steht noch
create or replace function public.nacht_on_done() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.path_id = 'nacht' and new.status = 'done' and old.status is distinct from 'done' and not new.fell then
    insert into o_profile (user_id) values (new.user_id) on conflict (user_id) do nothing;
    update o_profile set nacht_at = coalesce(nacht_at, now()), updated_at = now() where user_id = new.user_id;
    insert into history (user_id, kind, data) values (new.user_id, 'letzte_nacht', jsonb_build_object('run', new.id));
  end if;
  return new;
end $$;
drop trigger if exists solo_runs_nacht on public.solo_runs;
create trigger solo_runs_nacht after update on public.solo_runs for each row execute function public.nacht_on_done();

-- Orden: Elite erst nach bestandener letzter Nacht
create or replace function public.api_o_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); pl jsonb; full_ boolean; total int; elite int; neu jsonb;
begin
  if o.elite_at is null then
  with ins as (insert into o_trials (user_id, id) select o.user_id, x from unnest(o_trials_calc(o.user_id)) x on conflict do nothing returning id)
  select coalesce(jsonb_agg(id), '[]') into neu from ins;
  if jsonb_array_length(neu) > 0 then insert into history (user_id, kind, data) values (o.user_id, 'orden_pruefung', jsonb_build_object('ids', neu)); end if;
  else neu := '[]'; end if;
  pl := jsonb_build_array(o_pillar(o.user_id, 'endzeit'), o_pillar(o.user_id, 'erwachen'), o_pillar(o.user_id, 'auge'));
  full_ := (select bool_and(coalesce((x->>'pts')::int >= (x->>'max')::int, false)) from jsonb_array_elements(pl) x);
  if full_ and o.elite_at is null and o.nacht_at is not null then
    perform pg_advisory_xact_lock(hashtext('orden_elite_nr'));
    update o_profile set elite_at = now(), elite_nr = coalesce((select max(elite_nr) from o_profile), 0) + 1, updated_at = now()
      where user_id = o.user_id and elite_at is null returning * into o;
    if found then insert into history (user_id, kind, data) values (o.user_id, 'elite', jsonb_build_object('nr', o.elite_nr)); end if;
    select * into o from o_profile where user_id = o.user_id;
  end if;
  select count(*) into total from players;
  select count(*) into elite from o_profile where elite_at is not null;
  return jsonb_build_object('pillars', pl, 'neu', neu, 'elite', o.elite_at is not null, 'eliteNr', o.elite_nr, 'eliteAt', o.elite_at, 'newElite', o.elite_at is not null and not o.elite_seen,
    'exam', nacht_info(o.user_id),
    'charge', round((select avg(least(1.0, (x->>'pts')::numeric / (x->>'max')::numeric)) from jsonb_array_elements(pl) x) * 100),
    'players', total, 'eliteCount', elite, 'elitePct', case when total > 0 then round(elite * 100.0 / total, 1) else 0 end);
end $$;

select public.admin_secure();
