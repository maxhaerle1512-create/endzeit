-- Endzeit-Einschätzung · Migration 2: Spielregeln auf dem Server
-- Alle Spielaktionen laufen über diese Funktionen. Sie prüfen jede Aktion, sperren die
-- betroffenen Zeilen (keine Doppelbuchungen bei gleichzeitigen Klicks) und schreiben Historie.

-- ---------- Konstanten ----------
create or replace function public.g_rooms() returns jsonb language sql immutable as $$
  select '{"gen":[600,1500,3500,8000],"cmd":[800,2000,4500,10000],"lager":[500,1200,3000,7000],"werk":[700,1800,4000,9000]}'::jsonb $$;
create or replace function public.g_caps() returns int[] language sql immutable as $$ select array[1500,3000,6000,12000,25000] $$;
create or replace function public.g_base() returns int[] language sql immutable as $$ select array[60,42,24,33,12,0] $$;
create or replace function public.g_gads() returns jsonb language sql immutable as $$ select '{
 "sensor":{"pr":[1500,3500,7000],"use":3,"ty":["ki","cyber"]},
 "funk":{"pr":[1200,3000,6000],"use":2,"ty":["mythos","sozial"]},
 "abc":{"pr":[1800,4000,8000],"use":3,"ty":["bio","atom"]},
 "wasser":{"pr":[1500,3500,7000],"use":3,"ty":["klima","bio"]},
 "blei":{"pr":[2200,4800,9000],"use":1,"ty":["atom","kosmos"]},
 "faraday":{"pr":[2000,4500,8500],"use":2,"ty":["cyber","kosmos"]},
 "akku":{"pr":[1000,2500,5000],"use":0},
 "notstrom":{"pr":[1200,3000,6000],"use":0},
 "repbot":{"pr":[2500,6000,12000],"use":4,"need":["werk",2]},
 "schild":{"pr":[4000,9000,18000],"use":6,"need":["cmd",2]},
 "tesla":{"pr":[3500,8000,16000],"use":5,"need":["werk",3]}}'::jsonb $$;

-- ---------- Hilfsfunktionen: Bunker-Werte (bk = jsonb des Spielers) ----------
create or replace function public.clampn(v numeric, lo numeric, hi numeric) returns numeric language sql immutable as $$ select greatest(lo, least(hi, v)) $$;
create or replace function public.bk_lv(bk jsonb, r text) returns int language sql immutable as $$ select least(5, greatest(1, coalesce((bk->'lv'->>r)::int, 1))) $$;
create or replace function public.bk_rmax(bk jsonb, r text) returns int language sql immutable as $$ select 40 * public.bk_lv(bk, r) $$;
create or replace function public.bk_rhp(bk jsonb, r text) returns numeric language sql immutable as $$ select public.clampn(coalesce((bk->'rhp'->>r)::numeric, public.bk_rmax(bk, r)), 0, public.bk_rmax(bk, r)) $$;
create or replace function public.bk_rfr(bk jsonb, r text) returns numeric language sql immutable as $$ select public.bk_rhp(bk, r) / public.bk_rmax(bk, r) $$;
create or replace function public.bk_gl(bk jsonb, g text) returns int language sql immutable as $$ select least(3, greatest(0, coalesce((bk->'gad'->>g)::int, 0))) $$;
create or replace function public.bk_lvsum(bk jsonb) returns int language sql immutable as $$
  select public.bk_lv(bk,'gen') + public.bk_lv(bk,'cmd') + public.bk_lv(bk,'lager') + public.bk_lv(bk,'werk') $$;
create or replace function public.bk_maxhp(bk jsonb) returns int language sql immutable as $$
  select 150 + 40 * (public.bk_lvsum(bk) - 4) + public.bk_gl(bk,'blei') * 15 $$;
create or replace function public.bk_hp(bk jsonb) returns numeric language sql immutable as $$
  select public.clampn(coalesce((bk->>'hp')::numeric, public.bk_maxhp(bk)), 0, public.bk_maxhp(bk)) $$;
create or replace function public.bk_epro(bk jsonb) returns numeric language sql immutable as $$
  select round(public.bk_lv(bk,'gen') * 10 * (1 + .1 * (public.bk_lv(bk,'gen') - 1))
         * (case when public.bk_rfr(bk,'gen') > 0 then .35 + .65 * public.bk_rfr(bk,'gen') else 0 end)) + public.bk_gl(bk,'akku') * 8 $$;
create or replace function public.bk_euse(bk jsonb) returns numeric language sql immutable as $$
  select coalesce(sum(public.bk_gl(bk, k) * (v->>'use')::int), 0) from jsonb_each(public.g_gads()) as e(k, v) $$;
create or replace function public.bk_eff(bk jsonb) returns numeric language plpgsql immutable as $$
declare u numeric := public.bk_euse(bk); e numeric;
begin
  e := case when u = 0 then 1 else least(1, public.bk_epro(bk) / u) end;
  if public.bk_gl(bk,'notstrom') > 0 then e := greatest(e, .4 + .1 * public.bk_gl(bk,'notstrom')); end if;
  if public.bk_rfr(bk,'cmd') <= 0 then e := e * .6; end if;
  return e;
end $$;
create or replace function public.bk_cap(bk jsonb) returns int language sql immutable as $$
  select round((public.g_caps())[public.bk_lv(bk,'lager')] * (case when public.bk_rfr(bk,'lager') > 0 then 1 else .5 end))::int $$;
create or replace function public.bk_slots(bk jsonb) returns int language sql immutable as $$ select 1 + 2 * public.bk_lv(bk,'cmd') $$;
create or replace function public.bk_used(bk jsonb) returns int language sql immutable as $$
  select count(*)::int from jsonb_object_keys(public.g_gads()) k where public.bk_gl(bk, k) > 0 $$;
create or replace function public.bk_prot(bk jsonb, ty text) returns numeric language sql immutable as $$
  select least(.75, coalesce(sum(public.bk_gl(bk, k) * .14 * public.bk_eff(bk)), 0))
  from jsonb_each(public.g_gads()) as e(k, v) where v ? 'ty' and (v->'ty') ? ty $$;
create or replace function public.bk_shield(bk jsonb) returns numeric language sql immutable as $$ select public.bk_gl(bk,'schild') * .08 * public.bk_eff(bk) $$;
create or replace function public.now_ms() returns bigint language sql stable as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;
create or replace function public.rep_secs(bk jsonb, miss numeric) returns int language sql immutable as $$
  select greatest(8, round((20 + miss * 1.4) * (1 - .12 * (public.bk_lv(bk,'werk') - 1)) * (case when public.bk_rfr(bk,'werk') > 0 then 1 else 1.6 end)))::int $$;

-- Struktur absichern, fällige Reparatur anwenden
create or replace function public.bk_norm(bk jsonb) returns jsonb language plpgsql stable as $$
declare j jsonb; r text;
begin
  bk := coalesce(bk, '{}'::jsonb);
  if jsonb_typeof(bk->'lv') is distinct from 'object' then bk := jsonb_set(bk, '{lv}', '{"gen":1,"cmd":1,"lager":1,"werk":1}'); end if;
  if jsonb_typeof(bk->'rhp') is distinct from 'object' then bk := jsonb_set(bk, '{rhp}', '{}'); end if;
  if jsonb_typeof(bk->'gad') is distinct from 'object' then bk := jsonb_set(bk, '{gad}', '{}'); end if;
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
  return bk;
end $$;

create or replace function public.zstop(z int) returns int language sql immutable as $$ select (array[0,1,1,2,3,3,4,5,5,6])[greatest(1, least(10, z))] $$;
create or replace function public.is_near(a int, b int) returns boolean language sql immutable as $$
  select (least(a,b) || '-' || greatest(a,b)) = any(array['0-1','1-2','1-3','0-3','2-4','4-5','3-5']) $$;
create or replace function public.raw_score(t int, s int, et int, es int) returns int language sql immutable as $$
  select case when t is null or t < 0 then 0 else
    (case when t = et then 100 when public.is_near(t, et) then 40 else 0 end) +
    (case when abs(s - es) = 0 then 30 when abs(s - es) = 1 then 15 else 0 end) end $$;

-- Ziel einer Akte: Experten-Wertung, ab 20 Stimmen von der Community beeinflusst
create or replace function public.card_target(p_card text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record; n int; cnt int[] := array[0,0,0,0,0,0]; ms numeric; es int; ew numeric; best int := 0; bs numeric := -1; sc numeric; w numeric; k int;
begin
  select * into c from cards where id = p_card;
  if not found then raise exception 'Unbekannte Akte'; end if;
  es := zstop(c.z);
  select count(*), coalesce(avg(s), 0) into n, ms from votes where card_id = p_card;
  for k in 0..5 loop cnt[k+1] := (select count(*) from votes where card_id = p_card and t = k); end loop;
  if n < 20 then return jsonb_build_object('t', c.tier, 's', es, 'flip', false, 'n', n, 'cnt', to_jsonb(cnt), 'tier', c.tier, 'ty', c.ty); end if;
  ew := greatest(20, n * .5);
  for k in 0..5 loop sc := cnt[k+1] + (case when k = c.tier then ew else 0 end); if sc > bs then bs := sc; best := k; end if; end loop;
  w := least(.5, n / 200.0);
  return jsonb_build_object('t', best, 's', round(es * (1 - w) + ms * w)::int, 'flip', best <> c.tier, 'n', n, 'cnt', to_jsonb(cnt), 'tier', c.tier, 'ty', c.ty);
end $$;

-- Treffer auf den echten Bunker (Einzelspieler)
create or replace function public.bk_hit(bk jsonb, base int, ty text) returns jsonb language plpgsql volatile as $$
declare e numeric := public.bk_eff(bk); prot numeric; d numeric; hp numeric; r text; rd int; was numeric; nw numeric; rooms jsonb := '[]'; n int;
begin
  if base <= 0 then return jsonb_build_object('bk', bk, 'dmg', 0, 'rooms', '[]'::jsonb, 'blocked', false, 'prot', 0); end if;
  if public.bk_gl(bk,'tesla') > 0 and random() < public.bk_gl(bk,'tesla') * .08 * e then
    return jsonb_build_object('bk', bk, 'dmg', 0, 'rooms', '[]'::jsonb, 'blocked', true, 'prot', 0); end if;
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
  return jsonb_build_object('bk', bk, 'dmg', d, 'rooms', rooms, 'blocked', false, 'prot', round(prot, 3));
end $$;

-- Vorräte gutschreiben, aber nur bis zur Lagerkapazität
create or replace function public.add_vor(p_vor int, bk jsonb, n int) returns int[] language sql immutable as $$
  select array[p_vor + least(greatest(n,0), greatest(0, public.bk_cap(bk) - p_vor)), greatest(n,0) - least(greatest(n,0), greatest(0, public.bk_cap(bk) - p_vor))] $$;

create or replace function public.add_badge(b jsonb, id text) returns jsonb language sql immutable as $$
  select case when b ? id then b else b || to_jsonb(id) end $$;

-- Zusammenbruch: Bunker fällt auf 0 HP
create or replace function public.bk_collapse(bk jsonb) returns jsonb language plpgsql volatile as $$
declare r text; g text; down jsonb := '[]'; gone jsonb := '[]'; l int;
begin
  foreach r in array array['gen','cmd','lager','werk'] loop
    if public.bk_lv(bk, r) > 1 then bk := jsonb_set(bk, array['lv', r], to_jsonb(public.bk_lv(bk, r) - 1)); down := down || to_jsonb(r); end if;
    bk := jsonb_set(bk, array['rhp', r], to_jsonb(round(public.bk_rmax(bk, r) * .5)));
  end loop;
  for g in select jsonb_object_keys(public.g_gads()) loop
    l := public.bk_gl(bk, g);
    if l = 1 then bk := jsonb_set(bk, '{gad}', (bk->'gad') - g); gone := gone || to_jsonb(g);
    elsif l > 1 then bk := jsonb_set(bk, array['gad', g], to_jsonb(l - 1)); end if;
  end loop;
  bk := jsonb_set(bk - 'rep', '{hp}', to_jsonb(round(public.bk_maxhp(bk) * .4)));
  bk := jsonb_set(bk, '{fell}', 'true');
  return jsonb_build_object('bk', bk, 'down', down, 'gone', gone);
end $$;

-- ---------- Spieler laden ----------
create or replace function public.me_row() returns public.players language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); p players;
begin
  if uid is null then raise exception 'Nicht angemeldet' using errcode = '28000'; end if;
  select * into p from players where id = uid for update;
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
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = uid;
  return p;
end $$;

create or replace function public.state_of(p public.players) returns jsonb language sql stable as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'vor', p.vor, 'pts', p.pts, 'games', p.games, 'falls', p.falls,
    'badges', p.badges, 'own', p.own, 'eq', p.eq, 'bk', p.bk, 'now', public.now_ms(),
    'activeRooms', (select coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'status', r.status)), '[]') from public.room_players rp join public.rooms r on r.id = rp.room_id where rp.user_id = p.id and r.status <> 'ended'))
$$;

create or replace function public.api_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row();
begin return state_of(p); end $$;

create or replace function public.api_set_name(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); n text := btrim(regexp_replace(coalesce(a->>'name',''), '[[:cntrl:]<>]', '', 'g'));
begin
  if char_length(n) < 2 or char_length(n) > 20 then raise exception 'Name muss 2 bis 20 Zeichen haben'; end if;
  update players set name = n, updated_at = now() where id = p.id returning * into p;
  update room_players set name = n where user_id = p.id;
  return state_of(p);
end $$;

-- ---------- Bunker-Aktionen ----------
create or replace function public.api_room_upgrade(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r text := a->>'room'; l int; c int;
begin
  if r not in ('gen','cmd','lager','werk') then raise exception 'Unbekannter Raum'; end if;
  l := bk_lv(p.bk, r);
  if a ? 'expect' and (a->>'expect')::int <> l then return state_of(p) || '{"dup":true}'; end if;
  if l >= 5 then raise exception 'Maximales Level erreicht'; end if;
  c := (g_rooms()->r->>(l-1))::int;
  if p.vor < c then raise exception 'Nicht genug Vorräte'; end if;
  p.vor := p.vor - c;
  p.bk := jsonb_set(p.bk, array['lv', r], to_jsonb(l + 1));
  p.bk := jsonb_set(p.bk, array['rhp', r], to_jsonb(bk_rhp(p.bk, r) + 40));
  p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(least(bk_maxhp(p.bk), bk_hp(p.bk) + 40)));
  if bk_lv(p.bk,'gen') = 5 and bk_lv(p.bk,'cmd') = 5 and bk_lv(p.bk,'lager') = 5 and bk_lv(p.bk,'werk') = 5 then p.badges := add_badge(p.badges, 'king'); end if;
  update players set vor = p.vor, bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  insert into history (user_id, kind, data) values (p.id, 'raum_ausbau', jsonb_build_object('raum', r, 'level', l + 1, 'kosten', c));
  return state_of(p);
end $$;

create or replace function public.api_gadget_buy(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); g text := a->>'id'; d jsonb := g_gads()->(a->>'id'); l int; c int;
begin
  if d is null then raise exception 'Unbekanntes Gadget'; end if;
  l := bk_gl(p.bk, g);
  if a ? 'expect' and (a->>'expect')::int <> l then return state_of(p) || '{"dup":true}'; end if;
  if l >= 3 then raise exception 'Maximal ausgebaut'; end if;
  if d ? 'need' and bk_lv(p.bk, d->'need'->>0) < (d->'need'->>1)::int then raise exception 'Voraussetzung fehlt'; end if;
  if l = 0 and bk_used(p.bk) >= bk_slots(p.bk) then raise exception 'Kein freier Gadget-Platz'; end if;
  if l >= least(3, bk_lv(p.bk,'werk')) then raise exception 'Werkstatt-Level zu niedrig'; end if;
  c := (d->'pr'->>l)::int;
  if p.vor < c then raise exception 'Nicht genug Vorräte'; end if;
  p.vor := p.vor - c;
  p.bk := jsonb_set(p.bk, array['gad', g], to_jsonb(l + 1));
  if g = 'blei' then p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(least(bk_maxhp(p.bk), bk_hp(p.bk) + 15))); end if;
  update players set vor = p.vor, bk = p.bk, updated_at = now() where id = p.id;
  insert into history (user_id, kind, data) values (p.id, 'gadget', jsonb_build_object('id', g, 'stufe', l + 1, 'kosten', c));
  return state_of(p);
end $$;

create or replace function public.api_repair(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); t text := a->>'target'; miss numeric; c int; s int;
begin
  if p.bk ? 'rep' then raise exception 'Es läuft schon eine Reparatur'; end if;
  if t = 'bunker' then miss := bk_maxhp(p.bk) - bk_hp(p.bk); c := ceil(miss * 6);
  elsif t in ('gen','cmd','lager','werk') then miss := bk_rmax(p.bk, t) - bk_rhp(p.bk, t); c := ceil(miss * 5);
  else raise exception 'Unbekanntes Ziel'; end if;
  if miss <= 0 then raise exception 'Nichts zu reparieren'; end if;
  if p.vor < c then raise exception 'Nicht genug Vorräte'; end if;
  s := rep_secs(p.bk, miss);
  p.vor := p.vor - c;
  p.bk := jsonb_set(p.bk, '{rep}', jsonb_build_object('id', t, 'end', now_ms() + s * 1000, 'dur', s, 'amt', miss));
  update players set vor = p.vor, bk = p.bk, updated_at = now() where id = p.id;
  insert into history (user_id, kind, data) values (p.id, 'reparatur_start', jsonb_build_object('ziel', t, 'kosten', c, 'sekunden', s));
  return state_of(p);
end $$;

-- ---------- Shop ----------
create or replace function public.g_shop() returns jsonb language sql immutable as $$ select '{"m_drone":{"pr":0,"eq":["music","drone"]},"m_none":{"pr":0,"eq":["music","none"]},"m_heart":{"pr":1800,"eq":["music","heart"]},"m_choir":{"pr":2600,"eq":["music","choir"]},"m_march":{"pr":3200,"eq":["music","march"]},"m_synth":{"pr":4200,"eq":["music","synth"]},"m_geiger":{"pr":5500,"eq":["music","geiger"]},"s_std":{"pr":0,"eq":["sfx","std"]},"s_retro":{"pr":1500,"eq":["sfx","retro"]},"s_heavy":{"pr":2800,"eq":["sfx","heavy"]},"s_scifi":{"pr":3600,"eq":["sfx","scifi"]},"p_glut":{"pr":0,"eq":["part","glut"]},"p_asche":{"pr":1200,"eq":["part","asche"]},"p_schnee":{"pr":2200,"eq":["part","schnee"]},"p_radio":{"pr":3000,"eq":["part","radio"]},"p_funken":{"pr":3800,"eq":["part","funken"]},"p_matrix":{"pr":5200,"eq":["part","matrix"]},"t_std":{"pr":0,"eq":["theme","std"]},"t_toxic":{"pr":2000,"eq":["theme","toxic"]},"t_eis":{"pr":2000,"eq":["theme","eis"]},"t_neon":{"pr":3000,"eq":["theme","neon"]},"t_gold":{"pr":7500,"eq":["theme","gold"]},"f_crt":{"pr":0,"tog":"crt"},"f_blitz":{"pr":1800,"tog":"blitz"},"f_glitch":{"pr":2600,"tog":"glitch"},"f_beben":{"pr":2200,"tog":"beben"},"w_wald":{"pr":0,"eq":["sky","wald"]},"w_stadt":{"pr":2500,"eq":["sky","stadt"]},"w_wueste":{"pr":3500,"eq":["sky","wueste"]},"w_eis":{"pr":4500,"eq":["sky","eis"]},"w_gift":{"pr":5500,"eq":["sky","gift"]},"w_mond":{"pr":9000,"eq":["sky","mond"]},"d_lichter":{"pr":1600,"tog":"lichter"},"d_flagge":{"pr":1400,"tog":"flagge"},"d_hund":{"pr":3000,"tog":"hund"},"d_crew":{"pr":4000,"tog":"crew"}}'::jsonb $$;

create or replace function public.api_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); iid text := a->>'id'; act text := a->>'action'; it jsonb := g_shop()->(a->>'id'); owned boolean; k text;
begin
  if it is null then raise exception 'Unbekannter Artikel'; end if;
  owned := (it->>'pr')::int = 0 or p.own ? iid;
  if act = 'buy' then
    if owned then return state_of(p) || '{"dup":true}'; end if;
    if p.vor < (it->>'pr')::int then raise exception 'Nicht genug Vorräte'; end if;
    p.vor := p.vor - (it->>'pr')::int; p.own := p.own || to_jsonb(iid);
    insert into history (user_id, kind, data) values (p.id, 'shop_kauf', jsonb_build_object('id', iid, 'kosten', (it->>'pr')::int));
    act := 'equip'; owned := true;
  end if;
  if not owned then raise exception 'Noch nicht gekauft'; end if;
  if it ? 'eq' then p.eq := jsonb_set(p.eq, array[it->'eq'->>0], it->'eq'->1);
  elsif it ? 'tog' then
    k := it->>'tog';
    if act = 'toggle' then p.eq := jsonb_set(p.eq, array['tog'], coalesce(p.eq->'tog','{}') || jsonb_build_object(k, case when coalesce((p.eq->'tog'->>k)::int,0) = 1 then 0 else 1 end));
    else p.eq := jsonb_set(p.eq, array['tog'], coalesce(p.eq->'tog','{}') || jsonb_build_object(k, 1)); end if;
  end if;
  update players set vor = p.vor, own = p.own, eq = p.eq, updated_at = now() where id = p.id;
  return state_of(p);
end $$;

-- ---------- Einzelspieler ----------
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs;
begin
  update solo_runs set status = 'abandoned', finished_at = now() where user_id = p.id and status = 'active';
  insert into solo_runs (user_id, deck) values (p.id, (select array_agg(id) from (select id from cards order by random() limit 10) x)) returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'state', state_of(p));
end $$;

create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; kind text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev, 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i <> run.idx then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty';
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  base := (g_base())[et + 1] * (case when pts >= 100 then 0 when pts >= 40 then .5 else 1 end);
  if et >= 4 and t <= 1 then base := 25; ty := 'mythos'; panic := true; end if;
  threat := (g_base())[et + 1] > 0 or panic;
  hit := jsonb_build_object('dmg', 0, 'rooms', '[]'::jsonb, 'blocked', false, 'prot', 0);
  if threat then
    hit := bk_hit(p.bk, round(base)::int, ty); p.bk := hit->'bk';
    h := round(bk_gl(p.bk,'repbot') * 6 * bk_eff(p.bk));
    if h > 0 and bk_hp(p.bk) > 0 and bk_hp(p.bk) < bk_maxhp(p.bk) then heal := least(bk_maxhp(p.bk), bk_hp(p.bk) + h) - bk_hp(p.bk); p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(bk_hp(p.bk) + heal)); end if;
  end if;
  insert into votes (card_id, user_id, t, s) values (card, p.id, t, s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
  res := jsonb_build_object('idx', i, 'id', card, 'p', pts, 't', t, 's', s, 'et', et, 'es', es, 'flip', tg->'flip', 'tier', tg->'tier',
    'cls', case when ex then 'ok' when nr then 'near' else 'off' end, 'scls', case when ds = 0 then 'ok' when ds = 1 then 'near' else 'off' end,
    'tp', tp, 'zp', zp, 'mult', mult, 'threat', threat, 'base', round(base), 'panic', panic, 'dmg', hit->'dmg', 'rooms', hit->'rooms', 'blocked', hit->'blocked',
    'prot', hit->'prot', 'heal', heal, 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'fell', bk_hp(p.bk) <= 0);
  run.results := run.results || res; run.idx := run.idx + 1; run.fell := bk_hp(p.bk) <= 0;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  return jsonb_build_object('result', res, 'state', state_of(p));
end $$;

create or replace function public.api_solo_finish(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; tot int; earn int; bonus int := 0; surv boolean; va int[]; col jsonb; before jsonb; m numeric; summ jsonb; r jsonb;
  nmyth int; nmythf int; nodmg boolean;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  if run.status = 'done' then return run.summary || jsonb_build_object('state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if run.idx < array_length(run.deck, 1) and not run.fell then raise exception 'Runde noch nicht fertig'; end if;
  before := p.badges;
  select coalesce(sum((x->>'p')::int), 0) into tot from jsonb_array_elements(run.results) x;
  surv := not run.fell;
  earn := round(tot * .35 * (case when bk_lv(p.bk,'cmd') >= 5 then 1.1 else 1 end));
  if surv then bonus := round(earn * .25); end if;
  p.pts := p.pts + tot; va := add_vor(p.vor, p.bk, earn + bonus); p.vor := va[1]; p.games := p.games + 1;
  if not surv then
    col := bk_collapse(p.bk); p.bk := col->'bk';
    col := col - 'bk' || jsonb_build_object('lost', floor(p.vor * .5)); p.vor := p.vor - floor(p.vor * .5)::int; p.falls := p.falls + 1;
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
  summ := jsonb_build_object('tot', tot, 'gain', (va[1] - (p.vor - case when surv then 0 else 0 end)), 'earn', earn, 'bonus', bonus, 'lostCap', va[2], 'surv', surv, 'col', col,
    'newBadges', (select coalesce(jsonb_agg(b), '[]') from jsonb_array_elements_text(p.badges) b where not before ? b), 'results', run.results);
  summ := jsonb_set(summ, '{gain}', to_jsonb(earn + bonus - va[2]));
  update players set pts = p.pts, vor = p.vor, games = p.games, falls = p.falls, bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  update solo_runs set status = 'done', finished_at = now(), summary = summ - 'results' where id = run.id;
  insert into history (user_id, kind, data) values (p.id, 'solo_runde', summ - 'results');
  return summ || jsonb_build_object('state', state_of(p));
end $$;

-- ---------- Mehrspieler: Basis gegen Basis ----------
create or replace function public.room_lock(p_code text) returns public.rooms language plpgsql volatile security definer set search_path = public as $$
declare r rooms;
begin
  select * into r from rooms where code = upper(btrim(coalesce(p_code,''))) for update;
  if not found then raise exception 'Raum nicht gefunden'; end if;
  return r;
end $$;

create or replace function public.room_online(ts timestamptz) returns boolean language sql stable as $$ select ts > now() - interval '40 seconds' $$;

create or replace function public.room_can_lead(r public.rooms, uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select r.host = uid or not exists (select 1 from room_players where room_id = r.id and user_id = r.host and last_seen > now() - interval '45 seconds')
$$;

create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx, 'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', rp.user_id, 'name', rp.name, 'hp', rp.hp, 'out', rp.out, 'score', rp.score,
        'online', public.room_online(rp.last_seen), 'voted', rp.vote_idx = r.idx, 'host', rp.user_id = r.host, 'me', rp.user_id = uid) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

create or replace function public.api_room_create(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); c text; r rooms; tries int := 0;
begin
  if (select count(*) from rooms where host = p.id and status = 'lobby' and created_at > now() - interval '1 minute') >= 3 then raise exception 'Bitte kurz warten'; end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    exit when not exists (select 1 from rooms where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'Kein freier Code'; end if;
  end loop;
  insert into rooms (code, host) values (c, p.id) returning * into r;
  insert into room_players (room_id, user_id, name) values (r.id, p.id, p.name);
  insert into history (user_id, kind, data) values (p.id, 'raum_erstellt', jsonb_build_object('code', c));
  return room_state(r, p.id);
end $$;

create or replace function public.api_room_join(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms := room_lock(a->>'code'); mem boolean;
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

create or replace function public.api_room_state(a jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); r rooms;
begin
  if uid is null then raise exception 'Nicht angemeldet'; end if;
  select * into r from rooms where code = upper(btrim(coalesce(a->>'code','')));
  if not found or not exists (select 1 from room_players where room_id = r.id and user_id = uid) then raise exception 'Kein Zugriff auf diesen Raum'; end if;
  return room_state(r, uid);
end $$;

create or replace function public.api_room_leave(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms := room_lock(a->>'code'); nh uuid;
begin
  if r.status = 'lobby' then
    delete from room_players where room_id = r.id and user_id = p.id;
    if r.host = p.id then
      select user_id into nh from room_players where room_id = r.id order by joined_at limit 1;
      if nh is null then delete from rooms where id = r.id; else update rooms set host = nh, updated_at = now() where id = r.id; end if;
    end if;
  else
    -- In einer laufenden Partie bleibt man Mitglied und kann jederzeit zurück. Nur als offline markieren.
    update room_players set last_seen = now() - interval '1 hour' where room_id = r.id and user_id = p.id;
    perform room_maybe_reveal(r.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms := room_lock(a->>'code');
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig'; end if;
  update room_players set hp = 100, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null where room_id = r.id;
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(),
    deck = (select array_agg(id) from (select id from cards order by random() limit 10) x) where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code) from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken: Server rechnet Punkte und Schaden für alle gleichzeitig
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; best int; rp record; mine int; dmg int; bk jsonb; blocked boolean; res jsonb := '[]'; act int; nplayers int; decided boolean;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  card := r.deck[r.idx + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int;
  select coalesce(max(raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es)), 0) into best from room_players where room_id = r.id and not out;
  for rp in select * from room_players where room_id = r.id order by joined_at for update loop
    if rp.out then
      res := res || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'out', true, 'hp', 0, 'p', 0, 'dmg', 0, 'voted', false);
      continue;
    end if;
    mine := raw_score(case when rp.vote_idx = r.idx then rp.vote_t end, rp.vote_s, et, es);
    select players.bk into bk from players where id = rp.user_id;
    dmg := round((greatest(0, best - mine) * .32 + case when mine = 0 then 10 else 0 end) * (1 - bk_shield(bk_norm(bk))));
    blocked := dmg > 0 and bk_gl(bk,'tesla') > 0 and random() < bk_gl(bk,'tesla') * .08 * bk_eff(bk_norm(bk));
    if blocked then dmg := 0; end if;
    update room_players set hp = greatest(0, hp - dmg), out = (hp - dmg) <= 0, score = score + mine where room_id = r.id and user_id = rp.user_id;
    if rp.vote_idx = r.idx then
      insert into votes (card_id, user_id, t, s) values (card, rp.user_id, rp.vote_t, rp.vote_s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
    end if;
    res := res || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'voted', rp.vote_idx = r.idx, 't', case when rp.vote_idx = r.idx then rp.vote_t end,
      's', case when rp.vote_idx = r.idx then rp.vote_s end, 'p', mine, 'dmg', dmg, 'blocked', blocked, 'hp', greatest(0, rp.hp - dmg), 'out', rp.hp - dmg <= 0, 'best', mine = best and best > 0);
  end loop;
  select count(*) filter (where not out), count(*) into act, nplayers from room_players where room_id = r.id;
  decided := (nplayers > 1 and act <= 1) or r.idx >= array_length(r.deck, 1) - 1;
  update rooms set phase = 'reveal', updated_at = now(),
    reveal = jsonb_build_object('idx', r.idx, 'card', card, 't', et, 's', es, 'flip', tg->'flip', 'tier', tg->'tier', 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided)
  where id = r.id;
end $$;

create or replace function public.room_maybe_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; pending int; voted int;
begin
  select * into r from rooms where id = p_room;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  select count(*) filter (where not out and vote_idx <> r.idx and room_online(last_seen)), count(*) filter (where not out and vote_idx = r.idx)
    into pending, voted from room_players where room_id = r.id;
  if pending = 0 and voted > 0 then perform room_do_reveal(r.id); end if;
end $$;

create or replace function public.api_room_vote(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms := room_lock(a->>'code'); i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int; rp room_players;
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
declare p players := me_row(); r rooms := room_lock(a->>'code');
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter kann aufdecken'; end if;
  if r.status = 'playing' and r.phase = 'vote' and exists (select 1 from room_players where room_id = r.id and vote_idx = r.idx) then perform room_do_reveal(r.id); end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

-- Partie beenden: Belohnungen und Strafen landen im echten Bunker (genau einmal)
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; rp record; mx int; mn int; anyout boolean; n int; win boolean; lose boolean; pl players; earn int; va int[]; loss int; defs jsonb; rr text; standings jsonb := '[]'; rank int := 0; bonus int;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  select max(hp), min(hp), bool_or(out), count(*) into mx, mn, anyout, n from room_players where room_id = r.id;
  for rp in select * from room_players where room_id = r.id order by out, hp desc, score desc, joined_at loop
    rank := rank + 1;
    select * into pl from players where id = rp.user_id for update;
    pl.bk := bk_norm(pl.bk);
    win := n > 1 and not rp.out and rp.hp = mx and (anyout or mn < mx);
    lose := n > 1 and (rp.out or (not anyout and rp.hp = mn and mn < mx));
    earn := round(rp.score * .35 * (case when bk_lv(pl.bk,'cmd') >= 5 then 1.1 else 1 end));
    va := add_vor(pl.vor, pl.bk, earn); pl.vor := va[1]; bonus := 0; loss := 0; defs := '[]';
    if win then va := add_vor(pl.vor, pl.bk, 250); bonus := va[1] - pl.vor; pl.vor := va[1]; end if;
    if lose then
      loss := least(pl.vor, 250); pl.vor := pl.vor - loss;
      for rr in select x from unnest(array['gen','cmd','lager','werk']) x order by random() limit 2 loop
        pl.bk := jsonb_set(pl.bk, array['rhp', rr], to_jsonb(greatest(1, round(bk_rhp(pl.bk, rr) * .5)))); defs := defs || to_jsonb(rr);
      end loop;
      pl.bk := jsonb_set(pl.bk, '{hp}', to_jsonb(greatest(1, round(bk_hp(pl.bk) * .8))));
    end if;
    update players set vor = pl.vor, pts = pts + rp.score, games = games + 1, bk = pl.bk, updated_at = now() where id = pl.id;
    standings := standings || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'rank', rank, 'hp', rp.hp, 'out', rp.out, 'score', rp.score, 'win', win, 'lose', lose, 'gain', earn + bonus, 'loss', loss, 'defects', defs);
    insert into history (user_id, kind, data) values (rp.user_id, 'partie_ende', jsonb_build_object('code', r.code, 'rang', rank, 'sieg', win, 'niederlage', lose, 'punkte', rp.score, 'gewinn', earn + bonus, 'verlust', loss));
  end loop;
  update rooms set status = 'ended', ended_at = now(), updated_at = now(), final = jsonb_build_object('standings', standings) where id = r.id;
end $$;

create or replace function public.api_room_next(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms := room_lock(a->>'code');
begin
  if not room_can_lead(r, p.id) then raise exception 'Nur der Spielleiter geht weiter'; end if;
  if r.status <> 'playing' or r.phase <> 'reveal' or (a ? 'idx' and (a->>'idx')::int <> r.idx) then return room_state(r, p.id) || '{"dup":true}'; end if;
  if (r.reveal->>'decided')::boolean then perform room_end(r.id);
  else update rooms set idx = idx + 1, phase = 'vote', updated_at = now() where id = r.id; end if;
  select * into r from rooms where id = r.id;
  return room_state(r, p.id);
end $$;

create or replace function public.api_room_heartbeat(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); r rooms := room_lock(a->>'code');
begin
  update room_players set last_seen = now() where room_id = r.id and user_id = uid;
  if not found then raise exception 'Kein Zugriff auf diesen Raum'; end if;
  perform room_maybe_reveal(r.id);
  select * into r from rooms where id = r.id;
  return room_state(r, uid);
end $$;

create or replace function public.api_room_chat(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); r rooms; m text := btrim(regexp_replace(coalesce(a->>'msg',''), '[[:cntrl:]]', ' ', 'g'));
begin
  select * into r from rooms where code = upper(btrim(coalesce(a->>'code','')));
  if not found or not exists (select 1 from room_players where room_id = r.id and user_id = p.id) then raise exception 'Kein Zugriff auf diesen Raum'; end if;
  if char_length(m) < 1 then raise exception 'Leere Nachricht'; end if;
  if p.last_chat is not null and p.last_chat > now() - interval '1 second' then raise exception 'Nicht so schnell'; end if;
  insert into room_messages (room_id, user_id, name, msg) values (r.id, p.id, p.name, left(m, 140));
  update players set last_chat = now(), badges = add_badge(badges, 'funk') where id = p.id;
  return room_state(r, p.id);
end $$;

create or replace function public.api_history(a jsonb default '{}') returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'data', data, 't', (extract(epoch from created_at) * 1000)::bigint) order by id desc), '[]')
  from (select * from history where user_id = auth.uid() order by id desc limit 50) h
$$;

-- Rechte: Nur angemeldete Spieler dürfen die api_*-Funktionen aufrufen; interne Helfer sind gesperrt.
-- WICHTIG für künftige Migrationen: am Ende immer  select public.admin_secure();  aufrufen.
create or replace function public.admin_secure() returns void language plpgsql as $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname like 'api\_%' or f.proname = 'is_room_member' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
select public.admin_secure();
