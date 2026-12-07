-- Tips bij uitjes automatisch vertalen in de taal van de lezer.
-- * Elke tip wordt per taal maar één keer vertaald (via DeepL, in de serverfunctie vertaal-tips) en hier bewaard.
-- * Naar DeepL gaat alleen de tekst van de tip: geen naam, gezin of plek.
-- * taal = de taal waarin de tip geschreven is (zoals DeepL die herkent).

alter table public.plek_reacties add column taal text check (taal ~ '^[a-z]{2}$');

create table public.plek_reactie_vertalingen (
  reactie_id uuid not null references public.plek_reacties (id) on delete cascade,
  taal text not null check (taal ~ '^[a-z]{2}$'),
  tekst text not null check (char_length(tekst) between 1 and 2000),
  created_at timestamptz not null default now(),
  primary key (reactie_id, taal)
);
alter table public.plek_reactie_vertalingen enable row level security;

-- Reacties met (als die er is) de vertaling in p_taal.
drop function if exists public.plek_reacties_bij(text);
create or replace function public.plek_reacties_bij(p_plek_ref text, p_taal text default null)
returns table (id uuid, tekst text, created_at timestamptz, van_ons boolean, status text, mag_terugzetten boolean,
               taal text, vertaling text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.tekst, r.created_at, public.is_family_adult(r.family_id), r.status,
         r.status = 'verborgen' and not r.door_gezin_teruggezet,
         r.taal,
         (select v.tekst from public.plek_reactie_vertalingen v where v.reactie_id = r.id and v.taal = p_taal)
  from public.plek_reacties r
  where r.plek_ref = p_plek_ref
    and public.is_any_family_adult()
    and (r.status = 'zichtbaar' or public.is_family_adult(r.family_id))
  order by r.created_at desc
  limit 100;
$$;

-- Welke zichtbare tips bij deze plek moeten nog vertaald worden naar p_taal? (aangeroepen namens de lezer)
create or replace function public.tips_te_vertalen(p_plek_ref text, p_taal text)
returns table (id uuid, tekst text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.tekst from public.plek_reacties r
  where r.plek_ref = p_plek_ref
    and r.status = 'zichtbaar'
    and public.is_any_family_adult()
    and p_taal ~ '^[a-z]{2}$'
    and (r.taal is null or r.taal <> p_taal)
    and not exists (select 1 from public.plek_reactie_vertalingen v where v.reactie_id = r.id and v.taal = p_taal)
  order by r.created_at desc
  limit 25;
$$;

-- Vertalingen bewaren (alleen de serverfunctie, met de service-sleutel).
-- p_items: [{ "id": uuid, "bron": "es", "taal": "nl", "tekst": "..." }]
create or replace function public.bewaar_tip_vertalingen(p_items jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update public.plek_reacties set taal = lower(it->>'bron')
     where id = (it->>'id')::uuid and taal is null and lower(it->>'bron') ~ '^[a-z]{2}$';
    if lower(it->>'bron') is distinct from lower(it->>'taal') then
      insert into public.plek_reactie_vertalingen (reactie_id, taal, tekst)
      values ((it->>'id')::uuid, lower(it->>'taal'), left(it->>'tekst', 2000))
      on conflict (reactie_id, taal) do nothing;
    end if;
  end loop;
end;
$$;

revoke execute on function public.plek_reacties_bij(text, text) from public, anon;
revoke execute on function public.tips_te_vertalen(text, text) from public, anon;
revoke execute on function public.bewaar_tip_vertalingen(jsonb) from public, anon, authenticated;
grant execute on function public.plek_reacties_bij(text, text) to authenticated;
grant execute on function public.tips_te_vertalen(text, text) to authenticated;
grant execute on function public.bewaar_tip_vertalingen(jsonb) to service_role;
