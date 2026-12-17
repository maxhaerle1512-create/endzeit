-- 1.0 „Nachtschicht“ (Teil 3): Erinnerungsstücke und Vitrine
-- Besondere Momente im Mehrspieler speichert das Spiel automatisch als Erinnerungsstück: mit Datum, Mitspielern und einem Satz.
-- Kaufen kann man sie nicht. Erste Sorten:
--  * knapp   – Partie zu Ende gespielt und mit höchstens 5 HP überlebt
--  * riss    – eine veränderte Fassung als Erster richtig verdächtigt (auch die eigene)
--  * kopf    – ganze Partie mitgespielt, mindestens einmal Vollalarm und nie unnötig
--  * retter  – ein Freund hielt bis zum Ende nur dank deiner HP-Hilfslieferung durch
-- „Krise der Woche gewonnen“ kommt mit Version 1.1.

create table if not exists public.keepsakes (
  id         bigserial primary key,
  user_id    uuid not null references public.players(id) on delete cascade,
  kind       text not null check (kind in ('knapp', 'riss', 'kopf', 'retter', 'woche')),
  room_id    bigint,
  title      text not null,
  line       text not null,
  mates      text[] not null default '{}',
  ev         bigint not null default 0,   -- Riss: Meldung, Retter: Lieferung; so zählen mehrere Momente einer Partie einzeln
  created_at timestamptz not null default now(),
  unique (user_id, kind, room_id, ev)
);
create index if not exists keepsakes_user on public.keepsakes(user_id, id desc);
alter table public.keepsakes enable row level security;
revoke all on public.keepsakes from anon, authenticated;

-- Zeitpunkt des Verdachts merken (für „als Erster erkannt“)
alter table public.room_riss_acts add column if not exists sus_at timestamptz;
create or replace function public.riss_sus_at() returns trigger language plpgsql as $$
begin
  if new.sus is not null and (tg_op = 'INSERT' or old.sus is null) then new.sus_at := clock_timestamp(); end if;
  return new;
end $$;
drop trigger if exists riss_sus_at on public.room_riss_acts;
create trigger riss_sus_at before insert or update on public.room_riss_acts for each row execute function public.riss_sus_at();

-- Erinnerungsstücke einer beendeten Partie vergeben und in die Rangliste schreiben
create or replace function public.room_keepsakes(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; len int; played int; rp record; mates text[]; i int; u uuid; ttl text; h record; tp room_players; st jsonb; k jsonb := '{}';
  alarms int; answered int;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'ended' or r.hp_max <> (g_ns()->>'hp')::int then return; end if;  -- nur Nachtschicht-Partien
  len := coalesce(array_length(r.deck, 1), 0); played := coalesce((r.final->>'rounds')::int, r.idx + 1);
  for rp in select * from room_players where room_id = r.id loop
    select coalesce(array_agg(name order by joined_at), '{}') into mates from room_players where room_id = r.id and user_id <> rp.user_id;
    -- knapp überlebt
    if played >= len and rp.hp between 1 and 5 then
      insert into keepsakes (user_id, kind, room_id, title, line, mates) values (rp.user_id, 'knapp', r.id, 'Mit ' || rp.hp || ' HP durch die Nacht',
        'Der Bunker hielt mit ' || rp.hp || ' HP. Der Generator hat gebetet.', mates) on conflict do nothing;
    end if;
    -- kühler Kopf über die ganze Partie
    select count(*) filter (where coalesce((x->>'voted')::boolean, false)), count(*) filter (where (x->>'r')::int = 2)
      into answered, alarms from room_events e, jsonb_array_elements(e.data->'results') x where e.room_id = r.id and x->>'id' = rp.user_id::text;
    if played >= len and answered >= len and alarms > 0 and rp.waste = 0 then
      insert into keepsakes (user_id, kind, room_id, title, line, mates) values (rp.user_id, 'kopf', r.id, 'Kühler Kopf',
        len || ' Meldungen, ' || alarms || '× Vollalarm, kein einziger umsonst. Die Sirene ist beleidigt.', mates) on conflict do nothing;
    end if;
  end loop;
  -- Riss als Erster erkannt: je Riss-Meldung der früheste richtige Verdacht
  foreach i in array r.riss_idx loop
    select a.user_id into u from room_riss_acts a where a.room_id = r.id and a.idx = i and a.sus is not null and a.sus_at is not null
      and room_riss_v(r.id, i, a.sus) > 0 and i <= r.idx order by a.sus_at, a.user_id limit 1;
    if u is not null then
      select coalesce(array_agg(name order by joined_at), '{}') into mates from room_players where room_id = r.id and user_id <> u;
      select title into ttl from cards where id = r.deck[i + 1];
      insert into keepsakes (user_id, kind, room_id, ev, title, line, mates) values (u, 'riss', r.id, i, 'Riss erkannt: ' || coalesce(ttl, 'Akte'),
        'Als Erster gemerkt, dass bei „' || coalesce(ttl, 'Akte') || '“ etwas faul war. Der Funk schwieg ehrfürchtig.', mates) on conflict do nothing;
    end if;
  end loop;
  -- Retter: HP-Hilfslieferung in dieser Partie, Empfänger überlebt nur wegen ihr
  for h in select hi.id, hi.user_id, (hi.data->>'an')::uuid an, (hi.data->>'wert')::int wert from history hi
           where hi.kind = 'hilfslieferung' and hi.data->>'code' = r.code and hi.data->>'art' = 'hp' and hi.created_at >= r.created_at
             and exists (select 1 from room_players q where q.room_id = r.id and q.user_id = hi.user_id) order by hi.id loop
    select * into tp from room_players where room_id = r.id and user_id = h.an;
    if found and tp.hp > 0 and tp.hp <= h.wert then
      select coalesce(array_agg(name order by joined_at), '{}') into mates from room_players where room_id = r.id and user_id <> h.user_id;
      insert into keepsakes (user_id, kind, room_id, ev, title, line, mates) values (h.user_id, 'retter', r.id, h.id, 'Retter von ' || tp.name,
        tp.name || ' hielt nur dank deiner Hilfslieferung durch. Schlecht verpackt, aber pünktlich.', mates) on conflict do nothing;
    end if;
  end loop;
  -- in die Rangliste: neue Erinnerungsstücke je Spieler
  select coalesce(jsonb_object_agg(user_id::text, ks), '{}') into k from (
    select user_id, jsonb_agg(jsonb_build_object('kind', kind, 'title', title, 'line', line) order by id) ks from keepsakes where room_id = r.id group by user_id) q;
  select jsonb_agg(s || jsonb_build_object('keep', coalesce(k->(s->>'id'), '[]'::jsonb))) into st from jsonb_array_elements(r.final->'standings') s;
  if st is not null then update rooms set final = jsonb_set(final, '{standings}', st) where id = r.id; end if;
end $$;

-- Partie-Ende wie bisher, danach Erinnerungsstücke
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'room_end_base' and pronamespace = 'public'::regnamespace) then
    alter function public.room_end(bigint) rename to room_end_base;
  end if;
end $$;
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare st text;
begin
  select status into st from rooms where id = p_room for update;
  if st is distinct from 'playing' then return; end if;  -- nur der eine Übergang playing → ended vergibt
  perform room_end_base(p_room);
  -- Ein Fehler bei den Erinnerungsstücken darf das Partie-Ende nie verhindern
  begin
    perform room_keepsakes(p_room);
  exception when others then
    raise warning 'Erinnerungsstücke für Raum % nicht vergeben: %', p_room, sqlerrm;
  end;
end $$;

-- Vitrine: die eigenen Erinnerungsstücke, neueste zuerst
create or replace function public.api_keepsakes(a jsonb) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', k.kind, 'title', k.title, 'line', k.line, 'mates', to_jsonb(k.mates),
    't', (extract(epoch from k.created_at) * 1000)::bigint) order by k.id desc), '[]')
  from (select * from keepsakes where user_id = auth.uid() order by id desc limit 200) k $$;

select public.admin_secure();
