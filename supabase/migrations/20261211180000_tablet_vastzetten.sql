-- Tablet vastzetten is een keuze van het gezin (standaard uit).
-- Staat hij aan, dan krijgen ouders in Beheer → Tablet en bij het klaarzetten van de tablet een stappenplan
-- om de tablet vast te zetten op Nestmundo (Android: App vastzetten, iPad: Begeleide toegang).
alter table public.families add column if not exists tablet_vastzetten boolean not null default false;
grant update (tablet_vastzetten) on public.families to authenticated;
