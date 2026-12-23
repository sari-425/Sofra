-- SOFRA: Verwaltung von Gerichten, Zutaten und Fotos über die Admin-Seite.
-- Eigenständig: Das Grundschema wird dafür nicht gebraucht. Anleitung in docs/admin.md.
--
-- Zugriffsregeln:
--   Veröffentlichtes  alle lesen, nur Admins schreiben
--   Entwürfe          nur Admins
--   Admin-Liste       jede Person sieht nur den eigenen Eintrag; ändern geht nur im Supabase-Dashboard

begin;

create schema if not exists private;
revoke all on schema private from public;

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Mitgelieferte Gerichte stehen im Code. Hier liegt nur, was neu ist oder davon abweicht.
create table public.katalog_gerichte (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  -- null = mitgeliefertes Gericht ist ausgeblendet
  inhalt jsonb check (jsonb_typeof(inhalt) = 'object' and length(inhalt::text) <= 200000),
  updated_at timestamptz not null default now()
);

create table public.katalog_entwuerfe (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  inhalt jsonb not null check (jsonb_typeof(inhalt) = 'object' and length(inhalt::text) <= 200000),
  updated_at timestamptz not null default now()
);

create table public.katalog_zutaten (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 80),
  inhalt jsonb not null check (jsonb_typeof(inhalt) = 'object' and length(inhalt::text) <= 20000),
  updated_at timestamptz not null default now()
);

create function private.ist_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
revoke execute on function private.ist_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.ist_admin() to authenticated;

alter table public.admins enable row level security;
alter table public.katalog_gerichte enable row level security;
alter table public.katalog_entwuerfe enable row level security;
alter table public.katalog_zutaten enable row level security;

revoke all on public.admins, public.katalog_gerichte, public.katalog_entwuerfe, public.katalog_zutaten from anon, authenticated;
grant select on public.katalog_gerichte, public.katalog_zutaten to anon;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.katalog_gerichte, public.katalog_entwuerfe, public.katalog_zutaten to authenticated;

create policy "Eigenen Eintrag sehen" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create policy "Alle lesen" on public.katalog_gerichte for select to anon, authenticated using (true);
create policy "Admins legen an" on public.katalog_gerichte for insert to authenticated with check ((select private.ist_admin()));
create policy "Admins ändern" on public.katalog_gerichte for update to authenticated using ((select private.ist_admin())) with check ((select private.ist_admin()));
create policy "Admins löschen" on public.katalog_gerichte for delete to authenticated using ((select private.ist_admin()));

create policy "Nur Admins" on public.katalog_entwuerfe for all to authenticated using ((select private.ist_admin())) with check ((select private.ist_admin()));

create policy "Alle lesen" on public.katalog_zutaten for select to anon, authenticated using (true);
create policy "Admins legen an" on public.katalog_zutaten for insert to authenticated with check ((select private.ist_admin()));
create policy "Admins ändern" on public.katalog_zutaten for update to authenticated using ((select private.ist_admin())) with check ((select private.ist_admin()));
create policy "Admins löschen" on public.katalog_zutaten for delete to authenticated using ((select private.ist_admin()));

-- Fotos: öffentlich abrufbar, nur WebP bis 1 MB. Hochladen und löschen dürfen nur Admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 1048576, array['image/webp']);

create policy "SOFRA-Fotos: Admins sehen" on storage.objects for select to authenticated using (bucket_id = 'fotos' and (select private.ist_admin()));
create policy "SOFRA-Fotos: Admins laden hoch" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and (select private.ist_admin()));
create policy "SOFRA-Fotos: Admins löschen" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and (select private.ist_admin()));

commit;
