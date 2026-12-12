-- Abonnement van het gezin (NestMundo Pro). Betalen gaat via de winkel (nu Google Play, later ook Stripe op de website),
-- met RevenueCat ertussen. De app meldt het gezin bij RevenueCat aan met alleen het gezins-id (geen naam, geen e-mail).
-- RevenueCat stuurt bij elke wijziging een bericht naar de serverfunctie `revenuecat-webhook`; die vraagt de actuele
-- stand op bij RevenueCat en zet hem hier neer. Alleen de serverfunctie schrijft; ouders van het gezin mogen lezen.
-- Een betaalmuur zit hier nog niet aan vast: welke onderdelen alleen met abonnement werken, wordt later bepaald.

create table if not exists public.gezin_abonnement (
  family_id uuid primary key references public.families (id) on delete cascade,
  actief boolean not null default false,
  product text,                -- bijvoorbeeld nestmundo_pro:jaar
  winkel text,                 -- PLAY_STORE, APP_STORE, STRIPE ...
  verloopt_op timestamptz,     -- einde van de betaalde periode (null = loopt niet af)
  verlengt_vanzelf boolean,    -- false = opgezegd, loopt nog tot verloopt_op
  bijgewerkt_op timestamptz not null default now()
);
alter table public.gezin_abonnement enable row level security;
revoke all on public.gezin_abonnement from anon, authenticated;
grant select on public.gezin_abonnement to authenticated;

drop policy if exists gezin_abonnement_lezen on public.gezin_abonnement;
create policy gezin_abonnement_lezen on public.gezin_abonnement for select to authenticated
  using (public.is_family_parent(family_id));

-- Heeft dit gezin nu een lopend abonnement? Voor de betaalmuur later.
create or replace function public.gezin_heeft_abonnement(p_family uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select a.actief and (a.verloopt_op is null or a.verloopt_op > now())
                   from public.gezin_abonnement a where a.family_id = p_family), false);
$$;
revoke all on function public.gezin_heeft_abonnement(uuid) from public, anon;
grant execute on function public.gezin_heeft_abonnement(uuid) to authenticated;

-- Alleen voor de serverfunctie (service-sleutel). Onbekende id's (geen gezin) worden genegeerd.
create or replace function public.abonnement_bijwerken(
  p_family uuid, p_actief boolean, p_product text, p_winkel text, p_verloopt_op timestamptz, p_verlengt boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.families where id = p_family) then return; end if;
  insert into public.gezin_abonnement (family_id, actief, product, winkel, verloopt_op, verlengt_vanzelf, bijgewerkt_op)
  values (p_family, p_actief, p_product, p_winkel, p_verloopt_op, p_verlengt, now())
  on conflict (family_id) do update set actief = excluded.actief, product = excluded.product, winkel = excluded.winkel,
    verloopt_op = excluded.verloopt_op, verlengt_vanzelf = excluded.verlengt_vanzelf, bijgewerkt_op = now();
end;
$$;
revoke all on function public.abonnement_bijwerken(uuid, boolean, text, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.abonnement_bijwerken(uuid, boolean, text, text, timestamptz, boolean) to service_role;
