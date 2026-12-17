-- 1.2 „Ein Bunker“ (Teil 2): Archiv mit getrennter Faktenlage.
-- Punkte im Auge zählen nur noch nach der Faktenlage. Die Meinung der anderen Spieler steht getrennt daneben (nur zum Vergleich).
-- In Gruppenpartien gibt es zwei Auszeichnungen: beste Begründung (wählt der Beurteiler, wie bisher) und treffendste Einordnung
-- (wer am nächsten an der Faktenlage liegt, höchstens eine Stufe daneben; bei Gleichstand alle).

create or replace function public.api_c_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); g c_solo; cfg jsonb := g_cp(); t text; tier int; cm jsonb; dist numeric; base int; mult numeric; pts int; ind int; res jsonb;
begin
  select * into g from c_solo where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Lauf nicht gefunden'; end if;
  if g.status <> 'playing' or coalesce((a->>'pos')::int, -1) <> g.pos then return c_solo_view(g) || '{"dup":true}'; end if;
  tier := (a->>'tier')::int;
  if tier is null or tier < 0 or tier > 5 then raise exception 'Ungültige Einordnung'; end if;
  t := g.deck[g.pos + 1];
  cm := c_comm(t, p.id);                                   -- Meinung der anderen, nur zum Vergleich
  dist := abs(tier - (select expert from c_theories where id = t));   -- Punkte zählen nur nach der Faktenlage
  base := case when dist <= 0.5 then 100 when dist <= 1.25 then 60 when dist <= 2 then 25 else 0 end;
  g.streak := case when base >= 60 then g.streak + 1 else 0 end;
  mult := 1 + least(greatest(g.streak - 1, 0), 5) * 0.1;
  pts := round(base * mult * (case when g.fresh[g.pos + 1] then 1 else 0.5 end));
  ind := round(pts / 10.0);
  insert into c_votes (theory_id, user_id, tier, src) values (t, p.id, tier, 'solo') on conflict do nothing;
  res := jsonb_build_object('pos', g.pos, 'tier', tier, 'dist', round(dist, 2), 'gdist', case when (cm->>'n')::int > 0 then round(abs(tier - (cm->>'mean')::numeric), 2) end, 'base', base, 'mult', mult, 'pts', pts, 'ind', ind, 'fresh', g.fresh[g.pos + 1],
                            'theory', c_theory_full(t, p.id));
  g.score := g.score + pts; g.indizien := g.indizien + ind; g.pos := g.pos + 1; g.log := g.log || res;
  update c_profile set indizien = indizien + ind, updated_at = now() where user_id = p.id;
  if g.pos >= array_length(g.deck, 1) then
    g.status := 'ended';
    update c_profile set solo_runs = solo_runs + 1, solo_best = greatest(solo_best, g.score) where user_id = p.id;
    insert into history (user_id, kind, data) values (p.id, 'auge_solo', jsonb_build_object('punkte', g.score, 'indizien', g.indizien));
  end if;
  update c_solo set pos = g.pos, score = g.score, streak = g.streak, indizien = g.indizien, status = g.status, log = g.log, updated_at = now() where id = g.id;
  return c_solo_view(g) || jsonb_build_object('result', res);
end $$;

create or replace function public.s_finish_round(p_room bigint, win_tok text, why text) returns void language plpgsql volatile security definer set search_path = public as $$
declare r s_rooms; cfg jsonb; w uuid; judge uuid; ans jsonb; th jsonb; e int; md int;
begin
  select * into r from s_rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase = 'reveal' then return; end if;
  cfg := s_cfg(r.mode);
  judge := r.judges[r.round + 1];
  if r.mode = 'auge' then
    e := (select expert from c_theories where id = r.cdeck[r.round + 1]);
    md := (select min(abs(a.tier - e)) from s_answers a where a.room_id = r.id and a.round = r.round and a.tier is not null);
    if md > 1 then md := null; end if;              -- mehr als eine Stufe daneben: keine Auszeichnung
  end if;
  if win_tok is not null then select user_id into w from s_answers where room_id = r.id and round = r.round and tok = win_tok; end if;
  select coalesce(jsonb_agg(jsonb_build_object('tok', a.tok, 'text', a.body, 'id', a.user_id, 'name', sp.name, 'win', coalesce(a.user_id = w, false))
           || case when r.mode = 'auge' then jsonb_build_object('tier', a.tier, 'aim', md is not null and a.tier is not null and abs(a.tier - e) = md) else '{}'::jsonb end order by a.sortkey), '[]') into ans
    from s_answers a join s_players sp on sp.room_id = a.room_id and sp.user_id = a.user_id where a.room_id = r.id and a.round = r.round;
  insert into s_events (room_id, round, data) values (r.id, r.round, jsonb_build_object('winner', w, 'why', why, 'answers', ans));
  update s_players sp set licht = licht + (cfg->>'lichtAnswer')::int from s_answers a where a.room_id = r.id and a.round = r.round and a.user_id = sp.user_id and sp.room_id = r.id;
  if w is not null then
    update s_players set score = score + 1, licht = licht + (cfg->>'lichtWin')::int where room_id = r.id and user_id = w;
    update s_players set licht = licht + (cfg->>'lichtJudge')::int where room_id = r.id and user_id = judge;
  end if;
  if md is not null then                          -- treffendste Einordnung: +1 Punkt wie die beste Begründung
    update s_players sp set score = score + 1, licht = licht + (cfg->>'lichtWin')::int from s_answers a
      where a.room_id = r.id and a.round = r.round and a.user_id = sp.user_id and sp.room_id = r.id and a.tier is not null and abs(a.tier - e) = md;
  end if;
  if r.mode = 'auge' then
    -- Einordnungen fließen in die Community-Wertung (erste Stimme pro Person zählt)
    insert into c_votes (theory_id, user_id, tier, src) select r.cdeck[r.round + 1], a.user_id, a.tier, 'mp' from s_answers a
      where a.room_id = r.id and a.round = r.round and a.tier is not null on conflict do nothing;
    th := c_theory_full(r.cdeck[r.round + 1]);
  end if;
  update s_rooms set phase = 'reveal', deadline = now() + make_interval(secs => (cfg->>'revealSec')::int), updated_at = now(),
    reveal = jsonb_build_object('round', r.round, 'winner', w, 'winName', (select name from s_players where room_id = r.id and user_id = w), 'why', why,
      'judge', judge, 'judgeName', (select name from s_players where room_id = r.id and user_id = judge),
      'aim', (select coalesce(jsonb_agg(sp.name order by a.sortkey), '[]') from s_answers a join s_players sp on sp.room_id = a.room_id and sp.user_id = a.user_id
        where md is not null and a.room_id = r.id and a.round = r.round and a.tier is not null and abs(a.tier - e) = md),
      'q', case when r.mode = 'auge' then th->>'title' else (select text from s_questions where id = r.qdeck[r.round + 1]) end, 'answers', ans)
      || case when r.mode = 'auge' then jsonb_build_object('theory', th) else '{}'::jsonb end
  where id = r.id;
end $$;

select public.admin_secure();
