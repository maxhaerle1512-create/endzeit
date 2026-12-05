-- =====================================================================
-- Migration 10: Der Orden wird zum Weg in die ELITE + Tagesfragen
--   · Drei Säulen (Endzeit, Erwachen, DAS AUGE) laden sich NUR durch Mehrspieler-Partien auf.
--   · Sind alle drei voll, wird man in die Elite aufgenommen (mit fortlaufender Nummer).
--   · Jeder der drei Modi hat eine Tagesfrage. Antworten der anderen sieht man erst nach der eigenen,
--     man kann liken und melden.
-- Riss, Kaninchenbau und Echos (Migration 9) werden in der Oberfläche nicht mehr gezeigt.
-- Ihre Tabellen bleiben bestehen (Grundregel: nichts löschen).
-- =====================================================================

alter table public.o_profile add column if not exists elite_at timestamptz;
alter table public.o_profile add column if not exists elite_nr integer;
alter table public.o_profile add column if not exists elite_seen boolean not null default false;  -- Aufnahme-Sequenz schon gesehen?
create unique index if not exists o_profile_elite_nr on public.o_profile(elite_nr) where elite_nr is not null;

-- ---------- Regeln der Säulen ----------
-- Ziel: rund 55–65 Mehrspieler-Partien pro Modus (2–3 Monate). Pro Modus und Tag zählen höchstens 3 Partien.
create or replace function public.g_elite() returns jsonb language sql immutable as $$ select '{
 "max": 1200, "perDay": 3,
 "pillars": {
  "endzeit":  {"n":"Säule der Endzeit",  "kind":"partie_ende",  "base":10, "win":15, "per":1, "cap":10, "minPlayers":2},
  "erwachen": {"n":"Säule des Erwachens","kind":"erwachen_ende","base":10, "win":15, "per":4, "cap":5,  "minPlayers":3},
  "auge":     {"n":"Säule des Auges",    "kind":"auge_ende",    "base":10, "win":15, "per":4, "cap":5,  "minPlayers":3}
 }
}'::jsonb $$;

-- Ladung einer Säule aus der (nur vom Server geschriebenen) Spielhistorie berechnen.
-- Endzeit: Bonus je überlebte Runde (max. 10). Erwachen/Auge: Bonus je gewonnene Runde (max. 5 × 4).
create or replace function public.o_pillar(p_uid uuid, p_key text) returns jsonb language sql stable security definer set search_path = public as $$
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

-- Tempel: Stand aller drei Säulen, Elite-Status, wie selten die Elite ist
create or replace function public.api_o_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare o o_profile := o_me(); pl jsonb; full_ boolean; total int; elite int;
begin
  pl := jsonb_build_array(o_pillar(o.user_id, 'endzeit'), o_pillar(o.user_id, 'erwachen'), o_pillar(o.user_id, 'auge'));
  full_ := (select bool_and((x->>'pts')::int >= (x->>'max')::int) from jsonb_array_elements(pl) x);
  if full_ and o.elite_at is null then
    lock table o_profile in share row exclusive mode;
    update o_profile set elite_at = now(), elite_nr = coalesce((select max(elite_nr) from o_profile), 0) + 1, updated_at = now()
      where user_id = o.user_id and elite_at is null returning * into o;
    if found then insert into history (user_id, kind, data) values (o.user_id, 'elite', jsonb_build_object('nr', o.elite_nr)); end if;
    select * into o from o_profile where user_id = o.user_id;
  end if;
  select count(*) into total from players;
  select count(*) into elite from o_profile where elite_at is not null;
  return jsonb_build_object('pillars', pl, 'elite', o.elite_at is not null, 'eliteNr', o.elite_nr, 'eliteAt', o.elite_at, 'newElite', o.elite_at is not null and not o.elite_seen,
    'charge', round((select avg(least(1.0, (x->>'pts')::numeric / (x->>'max')::numeric)) from jsonb_array_elements(pl) x) * 100),
    'players', total, 'eliteCount', elite, 'elitePct', case when total > 0 then round(elite * 100.0 / total, 1) else 0 end);
end $$;

-- Aufnahme-Sequenz wurde gezeigt (sie soll genau einmal kommen, egal wo die Aufnahme passiert)
create or replace function public.api_o_ack(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  update o_profile set elite_seen = true where user_id = auth.uid() and elite_at is not null;
  return jsonb_build_object('ok', true);
end $$;

-- Die Liste der Auserwählten (nur Name und Nummer)
create or replace function public.api_o_elite(a jsonb default '{}') returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nr', o.elite_nr, 'name', p.name, 'at', o.elite_at, 'me', o.user_id = auth.uid()) order by o.elite_nr), '[]')
  from o_profile o join players p on p.id = o.user_id where o.elite_at is not null and auth.uid() is not null $$;

-- ---------- Tagesfragen ----------
create table if not exists public.d_questions (
  id serial primary key, mode text not null check (mode in ('endzeit','erwachen','auge')), text text not null, active boolean not null default true, unique (mode, text));
create table if not exists public.d_answers (
  id         bigserial primary key,
  mode       text not null,
  day        date not null,
  qid        integer not null references public.d_questions(id),
  user_id    uuid not null references public.players(id) on delete cascade,
  body       text not null check (char_length(body) between 3 and 500),
  likes      integer not null default 0,
  reports    integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mode, day, user_id));
create index if not exists d_answers_day on public.d_answers(mode, day);
create table if not exists public.d_likes (answer_id bigint not null references public.d_answers(id) on delete cascade, user_id uuid not null references public.players(id) on delete cascade, primary key (answer_id, user_id));
create table if not exists public.d_reports (answer_id bigint not null references public.d_answers(id) on delete cascade, user_id uuid not null references public.players(id) on delete cascade, created_at timestamptz not null default now(), primary key (answer_id, user_id));
alter table public.d_questions enable row level security;
alter table public.d_answers   enable row level security;
alter table public.d_likes     enable row level security;
alter table public.d_reports   enable row level security;
revoke select, insert, update, delete on public.d_questions, public.d_answers, public.d_likes, public.d_reports from anon, authenticated;

create or replace function public.d_today() returns date language sql stable as $$ select (now() at time zone 'Europe/Berlin')::date $$;
-- Frage des Tages: feste Reihenfolge, jeden Tag die nächste (keine Wiederholung, bis alle dran waren)
create or replace function public.d_question(p_mode text, p_day date) returns public.d_questions language sql stable security definer set search_path = public as $$
  select q.* from d_questions q where q.mode = p_mode and q.active order by q.id
  offset (select ((p_day - date '2026-01-01') % greatest(1, count(*)))::int from d_questions where mode = p_mode and active) limit 1 $$;
create or replace function public.d_mode(m text) returns text language plpgsql immutable as $$
begin if m not in ('endzeit','erwachen','auge') then raise exception 'Unbekannter Modus'; end if; return m; end $$;

create or replace function public.api_d_today(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); m text := d_mode(a->>'mode'); q d_questions := d_question(m, d_today()); y d_questions := d_question(m, d_today() - 1); mine d_answers;
begin
  select * into mine from d_answers where mode = m and day = d_today() and user_id = p.id;
  return jsonb_build_object('mode', m, 'day', d_today(), 'q', q.text,
    'mine', case when mine.id is not null then jsonb_build_object('id', mine.id, 'text', mine.body, 'likes', mine.likes) end,
    'count', (select count(*) from d_answers where mode = m and day = d_today() and reports < 3),
    -- Antwort des Tages von gestern (meiste Likes)
    'best', (select jsonb_build_object('q', y.text, 'text', d.body, 'name', pl.name, 'likes', d.likes) from d_answers d join players pl on pl.id = d.user_id
             where d.mode = m and d.day = d_today() - 1 and d.reports < 3 and d.likes > 0 order by d.likes desc, d.created_at limit 1));
end $$;

create or replace function public.api_d_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); m text := d_mode(a->>'mode'); q d_questions := d_question(m, d_today()); t text;
begin
  t := regexp_replace(trim(coalesce(a->>'text', '')), '\s+', ' ', 'g');
  if char_length(t) < 3 then raise exception 'Bitte schreib mindestens ein paar Worte'; end if;
  if char_length(t) > 500 then raise exception 'Höchstens 500 Zeichen'; end if;
  if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links'; end if;
  if q.id is null then raise exception 'Heute gibt es keine Frage'; end if;
  insert into d_answers (mode, day, qid, user_id, body) values (m, d_today(), q.id, p.id, t)
    on conflict (mode, day, user_id) do update set body = excluded.body, updated_at = now();
  return api_d_today(a);
end $$;

-- Antworten zum Durchscrollen: erst nach der eigenen Antwort. Reihenfolge pro Person zufällig, aber stabil.
create or replace function public.api_d_feed(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); m text := d_mode(a->>'mode'); off int := greatest(0, coalesce((a->>'offset')::int, 0)); lim int := least(20, greatest(1, coalesce((a->>'limit')::int, 10)));
begin
  if not exists (select 1 from d_answers where mode = m and day = d_today() and user_id = p.id) then raise exception 'Erst antworten, dann die anderen sehen'; end if;
  return jsonb_build_object('items', (select coalesce(jsonb_agg(x order by x->>'k'), '[]') from (
      select jsonb_build_object('k', md5(d.id::text || p.id::text), 'id', d.id, 'text', d.body, 'name', pl.name, 'likes', d.likes,
        'liked', exists (select 1 from d_likes l where l.answer_id = d.id and l.user_id = p.id),
        'reported', exists (select 1 from d_reports r where r.answer_id = d.id and r.user_id = p.id), 'mine', d.user_id = p.id) x
      from d_answers d join players pl on pl.id = d.user_id
      where d.mode = m and d.day = d_today() and (d.reports < 3 or d.user_id = p.id)
      order by md5(d.id::text || p.id::text) offset off limit lim) q),
    'total', (select count(*) from d_answers where mode = m and day = d_today() and (reports < 3 or user_id = p.id)));
end $$;

create or replace function public.api_d_like(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); d d_answers; on_ boolean;
begin
  select * into d from d_answers where id = (a->>'id')::bigint for update;
  if not found then raise exception 'Antwort nicht gefunden'; end if;
  if d.user_id = p.id then raise exception 'Eigene Antworten kann man nicht liken'; end if;
  if not exists (select 1 from d_answers where mode = d.mode and day = d.day and user_id = p.id) then raise exception 'Erst antworten, dann liken'; end if;
  if exists (select 1 from d_likes where answer_id = d.id and user_id = p.id) then
    delete from d_likes where answer_id = d.id and user_id = p.id; update d_answers set likes = likes - 1 where id = d.id returning likes into d.likes; on_ := false;
  else
    insert into d_likes (answer_id, user_id) values (d.id, p.id); update d_answers set likes = likes + 1 where id = d.id returning likes into d.likes; on_ := true;
  end if;
  return jsonb_build_object('id', d.id, 'likes', d.likes, 'liked', on_);
end $$;

-- Melden: ab 3 Meldungen ist die Antwort für alle anderen verborgen
create or replace function public.api_d_report(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); d d_answers; n int;
begin
  select * into d from d_answers where id = (a->>'id')::bigint for update;
  if not found then raise exception 'Antwort nicht gefunden'; end if;
  if d.user_id = p.id then raise exception 'Eigene Antworten kann man nicht melden'; end if;
  if (select count(*) from d_reports where user_id = p.id and created_at > now() - interval '1 hour') >= 20 then raise exception 'Zu viele Meldungen. Bitte später wieder.'; end if;
  insert into d_reports (answer_id, user_id) values (d.id, p.id) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then update d_answers set reports = reports + 1 where id = d.id; end if;
  return jsonb_build_object('id', d.id, 'reported', true);
end $$;

-- ---------- Fragen (je 30, nicht wertend, ohne Hass gegen Gruppen) ----------
insert into public.d_questions (mode, text) values
 ('endzeit','Wie gefährlich ist künstliche Intelligenz für die Menschheit wirklich – und warum?'),
 ('endzeit','Wenn die Welt in 24 Stunden endet: Was machst du mit deinem letzten Tag?'),
 ('endzeit','Welche Katastrophe unterschätzen die meisten Menschen am stärksten?'),
 ('endzeit','Ein Asteroid kommt in 10 Jahren. Würde die Menschheit zusammenhalten oder zerbrechen?'),
 ('endzeit','Was ist gefährlicher: ein Atomkrieg oder der Klimawandel? Begründe.'),
 ('endzeit','Welche drei Dinge packst du in deinen Notfallrucksack – und warum genau die?'),
 ('endzeit','Glaubst du, die Menschheit gibt es in 500 Jahren noch?'),
 ('endzeit','Was würde dir nach einem Stromausfall von zwei Wochen am meisten fehlen?'),
 ('endzeit','Wer überlebt eine Zombie-Apokalypse eher: Städter oder Dorfmenschen?'),
 ('endzeit','Welche Erfindung könnte die Welt retten – oder zerstören?'),
 ('endzeit','Wie gefährlich ist die nächste Pandemie – sind wir besser vorbereitet als 2020?'),
 ('endzeit','Würdest du in einen Bunker gehen, wenn nur du und drei Menschen deiner Wahl hineindürfen? Wen nimmst du mit?'),
 ('endzeit','Was macht dir an den Nachrichten am meisten Angst – und was gibt dir Hoffnung?'),
 ('endzeit','Ist ein Sonnensturm wie 1859 heute eine echte Gefahr?'),
 ('endzeit','Welche Fähigkeit wäre nach dem Zusammenbruch der Zivilisation am wertvollsten?'),
 ('endzeit','Werden wir eines Tages vor der Erde fliehen müssen – Mars als Rettung oder Märchen?'),
 ('endzeit','Was ist schlimmer: das Ende der Welt oder das Ende des Internets?'),
 ('endzeit','Wie wahrscheinlich ist ein dritter Weltkrieg in den nächsten 10 Jahren?'),
 ('endzeit','Wenn du eine Weltgefahr sofort abschaffen könntest – welche?'),
 ('endzeit','Supervulkan, Asteroid oder KI: Was endet die Menschheit am ehesten?'),
 ('endzeit','Bist du ein Prepper-Typ oder lebst du lieber im Moment?'),
 ('endzeit','Was lernen wir aus alten Weltuntergangs-Prophezeiungen, die nicht eingetreten sind?'),
 ('endzeit','Würdest du die Wahrheit wissen wollen, wenn die Welt in einem Jahr endet?'),
 ('endzeit','Welche Katastrophe wäre die leiseste, die man fast nicht bemerkt?'),
 ('endzeit','Ist Panikmache gefährlicher als die Gefahr selbst?'),
 ('endzeit','Wie würde deine Stadt eine Woche ohne Wasser und Strom überstehen?'),
 ('endzeit','Welche Endzeit-Serie oder welcher Film ist am realistischsten?'),
 ('endzeit','Wer sollte bei einer weltweiten Krise die Entscheidungen treffen?'),
 ('endzeit','Was gibt der Menschheit die beste Chance zu überleben?'),
 ('endzeit','Wenn du eine Nachricht an die Menschen nach dem Weltuntergang hinterlassen könntest – was steht drin?'),
 ('erwachen','Was bedeutet „aufwachen“ für dich – jenseits vom Schlafen?'),
 ('erwachen','Gibt es Zufälle – oder hat alles einen Grund?'),
 ('erwachen','Wann hast du dich zuletzt wirklich lebendig gefühlt?'),
 ('erwachen','Was passiert mit dem Bewusstsein, wenn wir sterben?'),
 ('erwachen','Welche Erfahrung hat deinen Blick auf die Welt verändert?'),
 ('erwachen','Bist du deine Gedanken – oder der, der sie beobachtet?'),
 ('erwachen','Was würdest du tun, wenn du keine Angst hättest?'),
 ('erwachen','Sind Träume nur Gehirnrauschen oder Botschaften?'),
 ('erwachen','Was gibt deinem Leben Sinn, wenn alles andere wegfällt?'),
 ('erwachen','Glaubst du, wir leben in einer Simulation? Was würde das ändern?'),
 ('erwachen','Was ist für dich ein Zeichen – und hast du schon mal eins bekommen?'),
 ('erwachen','Kann man Glück finden oder nur bemerken?'),
 ('erwachen','Welches Muster in deinem Leben wiederholt sich immer wieder?'),
 ('erwachen','Was würdest du deinem Ich von vor fünf Jahren sagen?'),
 ('erwachen','Ist Stille unangenehm oder heilend für dich?'),
 ('erwachen','Was ist wichtiger: die Wahrheit kennen oder in Frieden leben?'),
 ('erwachen','Haben Orte eine Energie? Welcher Ort fühlt sich für dich besonders an?'),
 ('erwachen','Woran merkst du, dass du im Autopilot lebst?'),
 ('erwachen','Was hast du durch Schmerz gelernt, das du sonst nie gelernt hättest?'),
 ('erwachen','Sind wir alle miteinander verbunden – und wenn ja, wie?'),
 ('erwachen','Was ist das Mutigste, das ein Mensch tun kann?'),
 ('erwachen','Welche Frage würdest du dem Universum stellen, wenn es antworten müsste?'),
 ('erwachen','Was bleibt von dir in 100 Jahren?'),
 ('erwachen','Ist Intuition Wissen, das wir uns nicht erklären können?'),
 ('erwachen','Was musst du loslassen, um weiterzukommen?'),
 ('erwachen','Was ist Zeit für dich – eine Linie, ein Kreis oder eine Illusion?'),
 ('erwachen','Welche Gewohnheit macht dich wacher, welche macht dich müde im Kopf?'),
 ('erwachen','Was bedeutet Freiheit für dich wirklich?'),
 ('erwachen','Was würdest du tun, wenn du wüsstest, dass niemand dich bewertet?'),
 ('erwachen','Was ist der Unterschied zwischen Wissen und Weisheit?'),
 ('auge','Welche Verschwörungstheorie hältst du am ehesten für wahr – und warum?'),
 ('auge','Woran erkennst du, ob eine Information echt oder gefälscht ist?'),
 ('auge','Waren wir wirklich auf dem Mond? Was überzeugt dich?'),
 ('auge','Hört dein Handy mit, um dir Werbung zu zeigen? Deine Erfahrung?'),
 ('auge','Was verheimlichen Regierungen am ehesten – und was eher nicht?'),
 ('auge','Gibt es Aliens – und wissen manche Regierungen mehr?'),
 ('auge','Welche „Verschwörung“ von früher hat sich später als wahr herausgestellt?'),
 ('auge','Ist das Internet schon mehrheitlich von Bots bevölkert (Dead Internet Theory)?'),
 ('auge','Mandela-Effekt: Welche Erinnerung von dir stimmt nicht mit der Realität überein?'),
 ('auge','Warum glauben Menschen an Verschwörungen – und wann ist Misstrauen gesund?'),
 ('auge','Was würdest du tun, wenn du einen echten Beweis für eine Vertuschung hättest?'),
 ('auge','Steuert der Algorithmus, was wir denken?'),
 ('auge','Welche Firma weiß am meisten über dich – und stört dich das?'),
 ('auge','Wurde das Ende von Atlantis oder anderen alten Kulturen vertuscht – oder ist das Mythos?'),
 ('auge','Was ist die verrückteste Theorie, die du je gehört hast?'),
 ('auge','Sind Kondensstreifen nur Wasserdampf? Was ist deine Meinung?'),
 ('auge','Wie viel Überwachung ist okay für mehr Sicherheit?'),
 ('auge','Kann man heute noch einem Video glauben, seit es KI-Fälschungen gibt?'),
 ('auge','Was sollte jede Schule über Desinformation beibringen?'),
 ('auge','Gibt es geheime Erfindungen, die zurückgehalten werden?'),
 ('auge','Welche Quelle ist für dich am vertrauenswürdigsten – und warum?'),
 ('auge','Würdest du lieber die ganze Wahrheit über die Welt wissen oder nicht?'),
 ('auge','Ist das Bermuda-Dreieck ein Rätsel oder ein Mythos?'),
 ('auge','Was macht eine Theorie für dich glaubwürdig?'),
 ('auge','Wer profitiert am meisten davon, dass Menschen einander misstrauen?'),
 ('auge','Hast du schon mal etwas geglaubt, das sich als Fake herausgestellt hat?'),
 ('auge','Was ist gefährlicher: zu viel glauben oder zu wenig?'),
 ('auge','Sind UFO-Sichtungen heute ernster zu nehmen als früher?'),
 ('auge','Wenn du einen geheimen Raum der Welt öffnen dürftest – welcher wäre es?'),
 ('auge','Was würdest du sofort tun, wenn morgen bewiesen wird, dass wir in einer Simulation leben?')
on conflict (mode, text) do nothing;

select public.admin_secure();
