-- =====================================================================
-- Migration 6: Spirituelles Erwachen – Basen der Mitspieler sichtbar,
--              Fragen nach Themen, 80 neue tiefgründige Fragen.
-- =====================================================================

alter table public.s_questions add column if not exists theme text not null default 'gemischt';
alter table public.s_questions add column if not exists depth smallint not null default 2;  -- 1 leicht, 2 mittel, 3 tief

-- Fortschritt der spirituellen Basis in Prozent („Erleuchtung“): Ausbaustufen + Musik + Effekte
create or replace function public.s_erl(s public.s_profile) returns int language sql stable as $$
  select round(100.0 * (
    coalesce((select sum(least(coalesce((s.lvl->>k)::int, 0), jsonb_array_length(v->'p')))
      from jsonb_each(public.g_sshop()->'gad') e(k, v)), 0)
    + coalesce(jsonb_array_length(s.own), 0)) /
    ((select sum(jsonb_array_length(v->'p')) from jsonb_each(public.g_sshop()->'gad') e(k, v))
     + (select count(*) from jsonb_object_keys(public.g_sshop()->'mus')) + (select count(*) from jsonb_object_keys(public.g_sshop()->'fx'))))::int $$;

-- Zustand: jetzt mit der öffentlichen Ansicht jeder spirituellen Basis (nur Ausbau und Effekte, keine Währung)
create or replace function public.s_state(r public.s_rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'round', r.round, 'rounds', r.rounds_total,
    'host', r.host = uid, 'me', uid, 'now', now_ms(), 'judge', r.judges[r.round + 1], 'isJudge', r.judges[r.round + 1] = uid,
    'deadline', case when r.deadline is null then null else (extract(epoch from r.deadline) * 1000)::bigint end,
    'q', (select text from s_questions where id = r.qdeck[r.round + 1]),
    'theme', (select theme from s_questions where id = r.qdeck[r.round + 1]),
    'nextJudge', r.judges[r.round + 2],
    'written', (select count(*) from s_answers a where a.room_id = r.id and a.round = r.round),
    'need', (select count(*) from s_writers(r)),
    'mine', (select body from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = uid),
    'answers', case when r.phase = 'judge' then (select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'mine', a.user_id = uid) order by a.sortkey), '[]')
                    from s_answers a where a.room_id = r.id and a.round = r.round) end,
    'reveal', r.reveal, 'final', r.final,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'score', p.score, 'licht', p.licht, 'online', s_online(p.last_seen),
        'host', p.user_id = r.host, 'me', p.user_id = uid, 'judge', p.user_id = r.judges[r.round + 1],
        'done', exists (select 1 from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = p.user_id),
        'base', (select jsonb_build_object('lvl', sp.lvl, 'fx', coalesce(sp.eq->'fx', '{}'::jsonb), 'erl', s_erl(sp), 'wins', sp.wins)
                 from s_profile sp where sp.user_id = p.user_id)) order by p.joined_at), '[]')
      from s_players p where p.room_id = r.id)) $$;

-- Fragen-Auswahl: tiefe Fragen bevorzugt, Themen gemischt (höchstens 2 pro Thema in Folge vermeiden: zufällig über Themen verteilt)
create or replace function public.api_sp_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms := s_lock(a->>'code'); p players := me_row(); seat uuid[]; n int; j uuid[] := '{}'; k int; cfg jsonb := g_sp(); q int[];
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return s_state(r, p.id) || '{"dup":true}'; end if;
  select array_agg(user_id order by random()), count(*) into seat, n from s_players where room_id = r.id and s_online(last_seen);
  if n < (cfg->>'minPlayers')::int then raise exception 'Mindestens % Spieler nötig (gerade online: %)', cfg->>'minPlayers', n; end if;
  delete from s_players where room_id = r.id and not (user_id = any(seat));
  for k in 1..(cfg->>'passes')::int loop j := j || seat; end loop;
  -- pro Thema zufällig nummerieren und reihum ziehen → abwechslungsreiche Themenfolge; tiefe Fragen zuerst im Topf
  select array_agg(id order by rn, random()) into q from (
    select id, row_number() over (partition by theme order by depth desc, random()) rn from s_questions where active) x
    where rn <= 3 limit array_length(j, 1);
  if coalesce(array_length(q, 1), 0) < array_length(j, 1) then
    select array_agg(id order by random()) into q from (select id from s_questions where active order by random() limit array_length(j, 1)) y;
  end if;
  if coalesce(array_length(q, 1), 0) < array_length(j, 1) then raise exception 'Zu wenige Fragen in der Datenbank'; end if;
  update s_players set score = 0, licht = 0 where room_id = r.id;
  update s_rooms set status = 'playing', phase = 'write', round = 0, rounds_total = array_length(j, 1), judges = j, qdeck = q,
    deadline = now() + make_interval(secs => (cfg->>'writeSec')::int), reveal = null, final = null, updated_at = now() where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'erwachen_start', jsonb_build_object('code', r.code) from s_players where room_id = r.id;
  return s_state(r, p.id);
end $$;

-- Etwas leichtere Fragen aus Migration 5 nicht mehr verwenden (bleiben gespeichert, aktiv = false)
update public.s_questions set active = false where text in (
 'Was würde eine Maschinenelfe über die Menschheit sagen?', 'Welches Wort beschreibt deine Seele heute?', 'Was macht einen Moment unvergesslich?',
 'Was ist dein persönliches Ritual für einen Neuanfang?', 'Wie würdest du Erleuchtung einem Kind erklären?');

-- 80 tiefgründige Fragen, nach Themen
insert into public.s_questions (text, theme, depth) values
 -- Bewusstsein
 ('Wenn Gedanken einfach auftauchen: Wer denkt sie eigentlich?', 'Bewusstsein', 3),
 ('Ist Bewusstsein etwas, das du hast – oder etwas, das du bist?', 'Bewusstsein', 3),
 ('Was nimmt wahr, dass du gerade wahrnimmst?', 'Bewusstsein', 3),
 ('Könnte eine Maschine jemals wirklich etwas fühlen? Woran würdest du es erkennen?', 'Bewusstsein', 3),
 ('Wo bist du, wenn du traumlos schläfst?', 'Bewusstsein', 3),
 ('Was verändert sich in dir, wenn du ganz still wirst?', 'Bewusstsein', 2),
 ('Ist die Welt, die du siehst, die Welt – oder nur dein Bild von ihr?', 'Bewusstsein', 3),
 ('Welcher Teil von dir war schon da, als du ein Kind warst, und ist immer noch gleich?', 'Bewusstsein', 3),
 -- Identität
 ('Wer wärst du ohne deine Erinnerungen?', 'Identität', 3),
 ('Welche Geschichte über dich selbst glaubst du, die vielleicht gar nicht stimmt?', 'Identität', 3),
 ('Bist du derselbe Mensch wie vor zehn Jahren? Was macht dich zu „dir“?', 'Identität', 3),
 ('Welche Rolle spielst du so lange, dass du vergessen hast, dass es eine Rolle ist?', 'Identität', 3),
 ('Was an dir würde niemand vermuten – und warum zeigst du es nicht?', 'Identität', 2),
 ('Wenn dein Name, dein Körper und deine Herkunft wegfielen: Was bliebe übrig?', 'Identität', 3),
 ('Welche deiner Überzeugungen hast du nie selbst gewählt?', 'Identität', 3),
 ('Was wäre anders, wenn du dich selbst so behandeln würdest wie deinen besten Freund?', 'Identität', 2),
 -- Sinn
 ('Braucht ein Leben einen Sinn, um wertvoll zu sein?', 'Sinn', 3),
 ('Woran würdest du am Ende deines Lebens merken, dass es sich gelohnt hat?', 'Sinn', 3),
 ('Findet man Sinn – oder erschafft man ihn?', 'Sinn', 3),
 ('Wofür würdest du alles aufgeben, was du gerade hast?', 'Sinn', 3),
 ('Was tust du, das keinen Nutzen hat, aber trotzdem wichtig ist?', 'Sinn', 2),
 ('Wenn niemand je von deinen guten Taten erfahren würde: Würdest du sie trotzdem tun?', 'Sinn', 3),
 ('Welche Frage beschäftigt dich seit Jahren, ohne dass du eine Antwort gefunden hast?', 'Sinn', 3),
 ('Ist Glück das Ziel – oder nur ein Nebeneffekt von etwas anderem?', 'Sinn', 3),
 -- Tod und Vergänglichkeit
 ('Wenn du morgen sterben würdest: Was hättest du heute noch gesagt?', 'Tod', 3),
 ('Macht die Endlichkeit das Leben wertvoller oder bedeutungsloser?', 'Tod', 3),
 ('Was soll von dir bleiben, wenn du nicht mehr da bist?', 'Tod', 3),
 ('Wovor hast du beim Sterben mehr Angst: vor dem Ende oder vor dem Ungelebten?', 'Tod', 3),
 ('Ist Loslassen eine Art kleines Sterben – und was wird dabei geboren?', 'Tod', 3),
 ('Wie würdest du leben, wenn du wüsstest, dass du in hundert Jahren vollständig vergessen bist?', 'Tod', 3),
 ('Was hat dir ein Abschied beigebracht, das dir sonst niemand hätte beibringen können?', 'Tod', 2),
 ('Wenn du Ewigkeit haben könntest: Würdest du sie wollen?', 'Tod', 3),
 -- Zeit
 ('Gibt es Vergangenheit und Zukunft wirklich – oder nur dieses Jetzt?', 'Zeit', 3),
 ('Warum vergeht Zeit manchmal wie im Flug und manchmal gar nicht?', 'Zeit', 2),
 ('Welchen Moment deines Lebens würdest du für immer anhalten?', 'Zeit', 2),
 ('Lebst du gerade dein Leben – oder wartest du darauf, dass es beginnt?', 'Zeit', 3),
 ('Was schiebst du auf, als hättest du unendlich viel Zeit?', 'Zeit', 3),
 ('Wenn du deinem Ich in zwanzig Jahren eine Frage stellen könntest: welche?', 'Zeit', 2),
 ('Ist Geduld eine Fähigkeit oder eine Haltung zur Zeit?', 'Zeit', 2),
 ('Was in deinem Leben ist nur ein Kapitel – und du hältst es für das ganze Buch?', 'Zeit', 3),
 -- Liebe
 ('Kann man jemanden lieben, ohne ihn zu brauchen?', 'Liebe', 3),
 ('Was ist der Unterschied zwischen Liebe und Bindung?', 'Liebe', 3),
 ('Wann hast du dich zuletzt wirklich gesehen gefühlt?', 'Liebe', 2),
 ('Ist Liebe ein Gefühl oder eine Entscheidung?', 'Liebe', 3),
 ('Wen liebst du, ohne es ihm je gesagt zu haben?', 'Liebe', 2),
 ('Kann man Fremde lieben? Wie würde das aussehen?', 'Liebe', 3),
 ('Was in dir ist schwer zu lieben – und was würde passieren, wenn du es trotzdem tust?', 'Liebe', 3),
 ('Ist Vergebung ein Geschenk an den anderen oder an dich selbst?', 'Liebe', 3),
 -- Wahrheit
 ('Woher weißt du, dass etwas wahr ist?', 'Wahrheit', 3),
 ('Welche unbequeme Wahrheit über die Welt verdrängen die meisten Menschen?', 'Wahrheit', 3),
 ('Ist eine schöne Lüge manchmal besser als eine harte Wahrheit?', 'Wahrheit', 3),
 ('Was hältst du für wahr, das du nie überprüft hast?', 'Wahrheit', 3),
 ('Kann es mehrere Wahrheiten gleichzeitig geben?', 'Wahrheit', 3),
 ('Was würdest du sagen, wenn du wüsstest, dass dir alle glauben?', 'Wahrheit', 2),
 ('Wann hast du zuletzt deine Meinung über etwas Wichtiges geändert?', 'Wahrheit', 2),
 ('Was ist ehrlicher: dein Kopf, dein Herz oder dein Bauch?', 'Wahrheit', 2),
 -- Freiheit
 ('Bist du frei – oder nur frei, zwischen vorgegebenen Möglichkeiten zu wählen?', 'Freiheit', 3),
 ('Was hält dich gefangen, obwohl die Tür offen steht?', 'Freiheit', 3),
 ('Gibt es einen freien Willen, wenn jeder Gedanke eine Ursache hat?', 'Freiheit', 3),
 ('Wovon müsstest du dich befreien, um wirklich du selbst zu sein?', 'Freiheit', 3),
 ('Ist Verantwortung das Gegenteil von Freiheit – oder ihre Voraussetzung?', 'Freiheit', 3),
 ('Was würdest du tun, wenn du keine Angst vor dem Urteil anderer hättest?', 'Freiheit', 2),
 ('Kann man im Gefängnis frei sein und in Freiheit gefangen?', 'Freiheit', 3),
 ('Welche Grenze in dir möchtest du überschreiten?', 'Freiheit', 2),
 -- Verbundenheit und Natur
 ('Wo endest du – und wo fängt die Welt an?', 'Verbundenheit', 3),
 ('Fühlst du dich als Teil der Natur oder als ihr Beobachter?', 'Verbundenheit', 3),
 ('Was schulden wir den Menschen, die nach uns kommen?', 'Verbundenheit', 3),
 ('Wann hast du zuletzt gespürt, dass alles zusammenhängt?', 'Verbundenheit', 2),
 ('Ist Einsamkeit ein Mangel an Menschen oder ein Mangel an Verbindung zu dir selbst?', 'Verbundenheit', 3),
 ('Was kann ein Baum, das ein Mensch verlernt hat?', 'Verbundenheit', 2),
 ('Wenn alle Menschen eins wären: Wem würdest du dann wehtun, wenn du jemandem wehtust?', 'Verbundenheit', 3),
 ('Was verbindet dich mit einem Menschen, den du nie treffen wirst?', 'Verbundenheit', 3),
 -- Leid und Wachstum
 ('Hat dich dein größter Schmerz zu jemand Besserem gemacht – oder nur zu jemand anderem?', 'Wachstum', 3),
 ('Was müsstest du verlieren, um zu finden, was du suchst?', 'Wachstum', 3),
 ('Welche Angst hat dich am meisten über dich selbst gelehrt?', 'Wachstum', 3),
 ('Ist innerer Frieden das Ende aller Wünsche – oder der Anfang?', 'Wachstum', 3),
 ('Was erkennst du heute, das du vor einem Jahr noch nicht sehen konntest?', 'Wachstum', 2),
 ('Wann bist du gewachsen, ohne es zu merken?', 'Wachstum', 2),
 ('Was trägst du noch mit dir herum, das du längst ablegen dürftest?', 'Wachstum', 3),
 ('Wenn Erwachen ein Prozess ist: Wo stehst du gerade darin?', 'Wachstum', 3)
on conflict (text) do update set theme = excluded.theme, depth = excluded.depth, active = true;

-- bestehende Fragen grob einsortieren
update public.s_questions set theme = 'Bewusstsein' where theme = 'gemischt' and text ~* '(bewusst|gedanken|wach|still)';
update public.s_questions set theme = 'Sinn' where theme = 'gemischt' and text ~* '(sinn|leben|wertvoll|glück)';
update public.s_questions set theme = 'Tod' where theme = 'gemischt' and text ~* '(tod|sterben)';

select public.admin_secure();
