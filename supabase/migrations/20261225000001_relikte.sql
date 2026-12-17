-- 1.2 „Ein Bunker“ (Teil 1): Relikte statt Licht und Indizien.
-- Einmalige Umrechnung 1:1: Licht und Indizien werden zusammen zu Relikten. Alles Gekaufte bleibt.
-- Das gemeinsame Guthaben liegt in s_profile.licht; c_profile.indizien bleibt immer 0.
-- Alles, was bisher Indizien gutschrieb, landet über einen Trigger automatisch bei den Relikten.

-- ---------- Einmalige Umrechnung ----------
-- Beide Tabellen sperren, damit keine Gutschrift zwischendurch verloren geht; die Umrechnung selbst ist eine einzige Anweisung.
do $umrechnung$ begin
lock table public.c_profile, public.s_profile in share row exclusive mode;
with alt as (
  select c.user_id, c.indizien from public.c_profile c where c.indizien > 0 for update
), null_gesetzt as (
  update public.c_profile c set indizien = 0 from alt where c.user_id = alt.user_id returning c.user_id
), vorher as (
  select alt.user_id, alt.indizien, coalesce(s.licht, 0) licht from alt left join public.s_profile s on s.user_id = alt.user_id
), gutschrift as (
  insert into public.s_profile (user_id, licht) select user_id, indizien from vorher
    on conflict (user_id) do update set licht = public.s_profile.licht + excluded.licht, updated_at = now()
  returning user_id
)
insert into public.history (user_id, kind, data)
  select v.user_id, 'relikte_umrechnung', jsonb_build_object('licht', v.licht, 'indizien', v.indizien, 'relikte', v.licht + v.indizien)
  from vorher v where exists (select 1 from null_gesetzt n where n.user_id = v.user_id) and exists (select 1 from gutschrift g where g.user_id = v.user_id);
end $umrechnung$;

-- ---------- Indizien-Gutschriften werden Relikte ----------
create or replace function public.relikte_gut(u uuid, d int) returns void language sql security definer set search_path = public as $$
  insert into s_profile (user_id, licht) values (u, d)
    on conflict (user_id) do update set licht = s_profile.licht + excluded.licht, updated_at = now() $$;
revoke all on function public.relikte_gut(uuid, int) from public, anon, authenticated;

-- Änderung: Erhöhung wird gutgeschrieben, die Spalte bleibt 0.
create or replace function public.c_profile_relikte() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.indizien, 0) > coalesce(old.indizien, 0) then perform relikte_gut(new.user_id, new.indizien - coalesce(old.indizien, 0)); end if;
  new.indizien := 0;
  return new;
end $$;
-- Neues Profil: erst NACH dem Einfügen gutschreiben (ein verworfenes INSERT … ON CONFLICT schreibt so nichts gut).
create or replace function public.c_profile_relikte_neu() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.indizien, 0) > 0 then
    perform relikte_gut(new.user_id, new.indizien);
    update c_profile set indizien = 0 where user_id = new.user_id;
  end if;
  return null;
end $$;
revoke all on function public.c_profile_relikte() from public, anon, authenticated;
revoke all on function public.c_profile_relikte_neu() from public, anon, authenticated;
drop trigger if exists c_profile_relikte on public.c_profile;
create trigger c_profile_relikte before update of indizien on public.c_profile for each row execute function public.c_profile_relikte();
drop trigger if exists c_profile_relikte_neu on public.c_profile;
create trigger c_profile_relikte_neu after insert on public.c_profile for each row execute function public.c_profile_relikte_neu();

create or replace function public.relikte_of(u uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select licht from s_profile where user_id = u), 0) $$;
revoke all on function public.relikte_of(uuid) from public, anon, authenticated;

-- ---------- Ansichten: beide Kammern zeigen dasselbe Guthaben ----------
create or replace function public.s_view(s public.s_profile) returns jsonb language sql stable as $$
  select jsonb_build_object('licht', s.licht, 'relikte', s.licht, 'lvl', s.lvl, 'own', s.own, 'eq', s.eq, 'games', s.games, 'wins', s.wins, 'roundsWon', s.rounds_won,
    'shop', public.g_sshop(), 'rules', public.g_sp()) $$;

create or replace function public.c_view(s public.c_profile) returns jsonb language sql stable as $$
  select jsonb_build_object('indizien', public.relikte_of(s.user_id), 'relikte', public.relikte_of(s.user_id), 'lvl', s.lvl, 'own', s.own, 'eq', s.eq,
    'games', s.games, 'wins', s.wins, 'roundsWon', s.rounds_won,
    'soloRuns', s.solo_runs, 'soloBest', s.solo_best, 'erl', public.c_erl(s), 'shop', public.g_cshop(), 'rules', public.g_cp(),
    'theories', (select count(*) from c_theories where active),
    'rated', (select count(*) from c_votes where user_id = s.user_id)) $$;

-- ---------- Kammer des Erwachens: bezahlt mit Relikten ----------
create or replace function public.api_sp_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s s_profile := s_me(); sh jsonb := g_sshop(); id text := a->>'id'; act text := a->>'act'; cur int; price int; nd record;
begin
  if act = 'buy' then
    if sh->'gad' ? id then
      cur := coalesce((s.lvl->>id)::int, 0);
      if a ? 'expect' and (a->>'expect')::int <> cur then return s_view(s) || '{"dup":true}'; end if;
      if cur >= jsonb_array_length(sh->'gad'->id->'p') then raise exception 'Höchste Stufe erreicht'; end if;
      for nd in select key, value::int v from jsonb_each_text(coalesce(sh->'gad'->id->'need', '{}')) loop
        if coalesce((s.lvl->>nd.key)::int, 0) < nd.v then raise exception 'Voraussetzung fehlt: % Stufe %', sh->'gad'->nd.key->>'n', nd.v; end if;
      end loop;
      price := (sh->'gad'->id->'p'->>cur)::int;
      if s.licht < price then raise exception 'Nicht genug Relikte'; end if;
      s.licht := s.licht - price; s.lvl := jsonb_set(s.lvl, array[id], to_jsonb(cur + 1));
    elsif sh->'mus' ? id or sh->'fx' ? id then
      if s.own ? id then return s_view(s) || '{"dup":true}'; end if;
      price := coalesce((sh->'mus'->id->>'p')::int, (sh->'fx'->id->>'p')::int);
      if s.licht < price then raise exception 'Nicht genug Relikte'; end if;
      s.licht := s.licht - price; s.own := s.own || to_jsonb(id);
      if sh->'mus' ? id then s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(id)); else s.eq := jsonb_set(s.eq, array['fx', id], 'true'); end if;
    else raise exception 'Unbekannter Gegenstand'; end if;
    insert into history (user_id, kind, data) values (s.user_id, 'erwachen_kauf', jsonb_build_object('id', id, 'relikte', price));
  elsif act = 'music' then
    if coalesce(id, '') <> '' and not s.own ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(coalesce(id, '')));
  elsif act = 'fx' then
    if not s.own ? id or not sh->'fx' ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, array['fx', id], to_jsonb(not coalesce((s.eq->'fx'->>id)::boolean, false)));
  else raise exception 'Unbekannte Aktion'; end if;
  update s_profile set licht = s.licht, lvl = s.lvl, own = s.own, eq = s.eq, updated_at = now() where user_id = s.user_id;
  return s_view(s);
end $$;

-- ---------- Kammer des Auges: bezahlt mit denselben Relikten ----------
create or replace function public.api_c_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
-- Sperr-Reihenfolge wie im Trigger: erst c_profile, dann s_profile
declare s c_profile := c_me(); sp s_profile := s_me(); sh jsonb := g_cshop(); id text := a->>'id'; act text := a->>'act'; cur int; price int := 0; nd record;
begin
  if act = 'buy' then
    if sh->'gad' ? id then
      cur := coalesce((s.lvl->>id)::int, 0);
      if a ? 'expect' and (a->>'expect')::int <> cur then return c_view(s) || '{"dup":true}'; end if;
      if cur >= jsonb_array_length(sh->'gad'->id->'p') then raise exception 'Höchste Stufe erreicht'; end if;
      for nd in select key, value::int v from jsonb_each_text(coalesce(sh->'gad'->id->'need', '{}')) loop
        if coalesce((s.lvl->>nd.key)::int, 0) < nd.v then raise exception 'Voraussetzung fehlt: % Stufe %', sh->'gad'->nd.key->>'n', nd.v; end if;
      end loop;
      price := (sh->'gad'->id->'p'->>cur)::int;
      if sp.licht < price then raise exception 'Nicht genug Relikte'; end if;
      s.lvl := jsonb_set(s.lvl, array[id], to_jsonb(cur + 1));
    elsif sh->'mus' ? id or sh->'fx' ? id then
      if s.own ? id then return c_view(s) || '{"dup":true}'; end if;
      price := coalesce((sh->'mus'->id->>'p')::int, (sh->'fx'->id->>'p')::int);
      if sp.licht < price then raise exception 'Nicht genug Relikte'; end if;
      s.own := s.own || to_jsonb(id);
      if sh->'mus' ? id then s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(id)); else s.eq := jsonb_set(s.eq, array['fx', id], 'true'); end if;
    else raise exception 'Unbekannter Gegenstand'; end if;
    update s_profile set licht = licht - price, updated_at = now() where user_id = sp.user_id;
    insert into history (user_id, kind, data) values (s.user_id, 'auge_kauf', jsonb_build_object('id', id, 'relikte', price));
  elsif act = 'music' then
    if coalesce(id, '') <> '' and not s.own ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, '{mus}', to_jsonb(coalesce(id, '')));
  elsif act = 'fx' then
    if not s.own ? id or not sh->'fx' ? id then raise exception 'Nicht gekauft'; end if;
    s.eq := jsonb_set(s.eq, array['fx', id], to_jsonb(not coalesce((s.eq->'fx'->>id)::boolean, false)));
  else raise exception 'Unbekannte Aktion'; end if;
  update c_profile set lvl = s.lvl, own = s.own, eq = s.eq, updated_at = now() where user_id = s.user_id;
  return c_view(s);
end $$;

select public.admin_secure();
