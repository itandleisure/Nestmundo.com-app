-- Hulp en vragen: een vraag stap voor stap invullen.
-- De ouder kiest eerst het onderdeel (spelletjes, leren, profielen ...), dan voor welke kinderen, welk spel of vak,
-- en wat er mis gaat (foutmelding, doet iets vreemds, ziet er niet goed uit ...). Die keuzes komen als `details`
-- bij de vraag, zodat het beheer meteen ziet waar het over gaat. Op wens gaat er ook wat over het toestel mee
-- (app-versie, soort toestel, schermgrootte), zodat we een probleem met de opmaak kunnen nadoen.
-- Geen namen in `details`: alleen de id's van de kinderen. Het beheer zoekt de voornamen op via admin_tickets.

alter table public.support_tickets add column if not exists details jsonb;

-- Oude versie (twee velden) weg, zodat er maar één create_ticket is. Oude apps sturen p_details niet mee: dat mag.
drop function if exists public.create_ticket(text, text);

create or replace function public.create_ticket(p_subject text, p_body text, p_details jsonb default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fid uuid;
  tid uuid;
  d jsonb := null;
  t jsonb;
  kinderen jsonb;
  kort text := '^[a-z0-9_-]{1,40}$';
begin
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;
  select family_id into fid from public.family_members
   where user_id = auth.uid() and role in ('owner', 'parent') limit 1;

  -- Alleen bekende velden, kort en netjes. De rest wordt weggelaten.
  if p_details is not null and jsonb_typeof(p_details) = 'object' then
    d := '{}'::jsonb;
    if p_details->>'onderdeel' ~ kort then d := d || jsonb_build_object('onderdeel', p_details->>'onderdeel'); end if;
    if p_details->>'soort' ~ kort then d := d || jsonb_build_object('soort', p_details->>'soort'); end if;
    if p_details->>'wat' ~ kort then d := d || jsonb_build_object('wat', p_details->>'wat'); end if;
    if p_details->>'wie' in ('alle', 'kinderen', 'onbekend', 'ouder') then d := d || jsonb_build_object('wie', p_details->>'wie'); end if;
    if p_details->>'toestel_soort' in ('dit', 'tablet', 'ander') then
      d := d || jsonb_build_object('toestel_soort', p_details->>'toestel_soort');
    end if;
    -- Kinderen: alleen id's van kinderen uit het eigen gezin.
    if fid is not null and jsonb_typeof(p_details->'profielen') = 'array' then
      select coalesce(jsonb_agg(m.id), '[]'::jsonb) into kinderen
        from public.family_members m
       where m.family_id = fid and m.role = 'child'
         and m.id::text in (select jsonb_array_elements_text(p_details->'profielen'));
      if jsonb_array_length(kinderen) > 0 then d := d || jsonb_build_object('profielen', kinderen); end if;
    end if;
    -- Toestel: alleen korte teksten.
    t := p_details->'toestel';
    if jsonb_typeof(t) = 'object' then
      d := d || jsonb_build_object('toestel', (
        select coalesce(jsonb_object_agg(k, left(t->>k, 80)), '{}'::jsonb)
          from unnest(array['app', 'systeem', 'browser', 'scherm', 'venster', 'taal', 'app_of_web']) k
         where t ? k and jsonb_typeof(t->k) in ('string', 'number')));
    end if;
  end if;

  insert into public.support_tickets (family_id, created_by, subject, details)
  values (fid, auth.uid(), left(p_subject, 140), d) returning id into tid;
  insert into public.support_messages (ticket_id, author_id, from_staff, body)
  values (tid, auth.uid(), false, p_body);
  return tid;
end;
$$;
revoke execute on function public.create_ticket(text, text, jsonb) from public, anon;
grant execute on function public.create_ticket(text, text, jsonb) to authenticated;

-- Beheer: tickets met de keuzes en de voornamen van de kinderen waar het over gaat.
drop function if exists public.admin_tickets(text);
create or replace function public.admin_tickets(p_status text default null)
returns table (
  id uuid, subject text, status text, created_at timestamptz, updated_at timestamptz,
  family_id uuid, family_name text, requester_email text, messages int,
  details jsonb, profielnamen text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'alleen voor beheerders (met tweestapsverificatie)';
  end if;
  return query
  select t.id, t.subject, t.status, t.created_at, t.updated_at, t.family_id, f.name,
         (select u.email::text from auth.users u where u.id = t.created_by),
         (select count(*)::int from public.support_messages sm where sm.ticket_id = t.id),
         t.details,
         (select array_agg(m.display_name order by m.display_name) from public.family_members m
           where m.family_id = t.family_id
             and m.id::text in (select jsonb_array_elements_text(coalesce(t.details->'profielen', '[]'::jsonb))))
    from public.support_tickets t
    left join public.families f on f.id = t.family_id
   where p_status is null or t.status = p_status
   order by (t.status = 'open') desc, t.updated_at desc
   limit 500;
end;
$$;
revoke execute on function public.admin_tickets(text) from public, anon;
grant execute on function public.admin_tickets(text) to authenticated;
