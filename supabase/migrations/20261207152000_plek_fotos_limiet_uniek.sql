-- Limiet tegen scrapen, vriendelijker: tel verschillende uitjes in plaats van elke keer openen.
-- Maximaal 80 verschillende uitjes per uur (dit en het vorige klokuur) en 300 per 24 uur per account.
create table if not exists public.plek_foto_bekeken (
  user_id uuid not null references auth.users (id) on delete cascade,
  plek_ref text not null,
  uur timestamptz not null,
  primary key (user_id, uur, plek_ref)
);
alter table public.plek_foto_bekeken enable row level security;
drop table if exists public.plek_foto_opvragingen;

create or replace function public.plek_fotos_bij(p_plek_ref text)
returns table (id uuid, bestand text, breedte int, hoogte int, created_at timestamptz, van_ons boolean, nummer bigint)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_aantal int; v_dag int;
begin
  if not public.is_any_family_member() then return; end if;
  if not public.is_platform_admin() then
    -- Telt verschillende uitjes: hetzelfde uitje opnieuw openen telt niet nog een keer.
    insert into public.plek_foto_bekeken (user_id, plek_ref, uur)
    values (auth.uid(), p_plek_ref, date_trunc('hour', now()))
    on conflict do nothing;
    select count(distinct b.plek_ref) filter (where b.uur >= date_trunc('hour', now()) - interval '1 hour'),
           count(distinct b.plek_ref)
      into v_aantal, v_dag
      from public.plek_foto_bekeken b
     where b.user_id = auth.uid() and b.uur > now() - interval '24 hours';
    if v_aantal > 80 or v_dag > 300 then
      raise exception 'Je hebt de laatste tijd heel veel foto''s bekeken. Probeer het later opnieuw.';
    end if;
    if random() < 0.02 then
      delete from public.plek_foto_bekeken b where b.user_id = auth.uid() and b.uur < now() - interval '2 days';
    end if;
  end if;
  return query
  select f.id, f.bestand, f.breedte, f.hoogte, f.created_at, public.is_family_adult(f.family_id), f.nummer
  from public.plek_fotos f
  where f.plek_ref = p_plek_ref
    and f.status = 'zichtbaar'
  order by f.created_at desc
  limit 60;
end;
$$;
revoke execute on function public.plek_fotos_bij(text) from public, anon;
grant execute on function public.plek_fotos_bij(text) to authenticated;

