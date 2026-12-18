-- 1.2 „Ein Bunker“ (Teil 8): ein Shop. Die zwei teuersten Luxusartikel werden Belohnungen des Ordens.
-- Kosmisches Bewusstsein (Funkraum/Erwachen) und Das Allsehende Auge (Archiv/DAS AUGE) sind nicht mehr kaufbar.
-- Wer Elite ist, bekommt beide geschenkt. Wer sie schon gekauft hat, behält sie.

-- ---------- Kaufsperre ----------
alter function public.api_sp_shop(jsonb) rename to sp_shop_base;
alter function public.api_c_shop(jsonb) rename to c_shop_base;
revoke all on function public.sp_shop_base(jsonb) from public, anon, authenticated;
revoke all on function public.c_shop_base(jsonb) from public, anon, authenticated;

create or replace function public.api_sp_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if a->>'act' = 'buy' and a->>'id' = 'kosmos' then raise exception 'Kosmisches Bewusstsein gibt es nur als Belohnung des Ordens für die Elite.'; end if;
  return sp_shop_base(a);
end $$;

create or replace function public.api_c_shop(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if a->>'act' = 'buy' and a->>'id' = 'allsehend' then raise exception 'Das Allsehende Auge gibt es nur als Belohnung des Ordens für die Elite.'; end if;
  return c_shop_base(a);
end $$;

-- ---------- Geschenk für die Elite (wiederholbar, schenkt nie doppelt) ----------
create or replace function public.orden_lux(u uuid) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare neu boolean := false; ids jsonb := '[]';
begin
  if coalesce((select (lvl->>'allsehend')::int from c_profile where user_id = u), 0) < 1 then
    insert into c_profile (user_id) values (u) on conflict (user_id) do nothing;
    update c_profile set lvl = jsonb_set(coalesce(lvl, '{}'), '{allsehend}', '1'), updated_at = now()
      where user_id = u and coalesce((lvl->>'allsehend')::int, 0) < 1;
    if found then neu := true; ids := ids || '"allsehend"'; end if;
  end if;
  if coalesce((select (lvl->>'kosmos')::int from s_profile where user_id = u), 0) < 1 then
    insert into s_profile (user_id) values (u) on conflict (user_id) do nothing;
    update s_profile set lvl = jsonb_set(coalesce(lvl, '{}'), '{kosmos}', '1'), updated_at = now()
      where user_id = u and coalesce((lvl->>'kosmos')::int, 0) < 1;
    if found then neu := true; ids := ids || '"kosmos"'; end if;
  end if;
  if neu then insert into history (user_id, kind, data) values (u, 'orden_belohnung', jsonb_build_object('ids', ids)); end if;
  return neu;
end $$;
revoke all on function public.orden_lux(uuid) from public, anon, authenticated;

alter function public.api_o_me(jsonb) rename to o_me_base;
revoke all on function public.o_me_base(jsonb) from public, anon, authenticated;
create or replace function public.api_o_me(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r jsonb := o_me_base(a);
begin
  if coalesce((r->>'elite')::boolean, false) then
    r := r || jsonb_build_object('luxNew', orden_lux(auth.uid()));
  end if;
  return r || jsonb_build_object('lux', jsonb_build_array('Kosmisches Bewusstsein', 'Das Allsehende Auge'));
end $$;

select public.admin_secure();
