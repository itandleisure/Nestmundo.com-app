-- Hulp en vragen: een foto of schermafbeelding bijvoegen (bijvoorbeeld van een foutmelding).
-- De app verkleint de foto en tekent hem opnieuw als JPEG, zodat GPS-locatie en andere
-- EXIF-gegevens verdwijnen. Alleen degene die de vraag stelde en de beheerders (met
-- tweestapsverificatie) kunnen de foto zien. Bestanden staan in '<ticket-id>/<naam>.jpg'.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-fotos', 'support-fotos', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.mag_supportfoto(p_map text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.support_tickets where id::text = p_map and created_by = auth.uid()
  );
$$;
revoke execute on function public.mag_supportfoto(text) from public, anon;
grant execute on function public.mag_supportfoto(text) to authenticated;

create policy "supportfoto uploaden bij eigen vraag" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'support-fotos'
              and name ~ '^[0-9a-f-]{36}/[a-z0-9-]{1,60}\.jpg$'
              and public.mag_supportfoto((storage.foldername(name))[1]));

create policy "supportfoto bekijken" on storage.objects
  for select to authenticated
  using (bucket_id = 'support-fotos' and public.mag_supportfoto((storage.foldername(name))[1]));

create policy "supportfoto verwijderen door beheerder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'support-fotos' and public.is_platform_admin());
