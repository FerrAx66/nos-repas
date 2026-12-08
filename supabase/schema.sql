-- Nos repas · structure de la base Supabase
-- À lancer une fois dans Supabase : SQL Editor > New query > coller ce fichier > Run.
-- Peut être relancé sans risque : rien n'est effacé.

-- 1. Qui a le droit d'utiliser l'appli : une adresse e-mail par ligne
create table if not exists public.membres (
  email text primary key
);
alter table public.membres enable row level security;
drop policy if exists "membres : voir sa propre ligne" on public.membres;
create policy "membres : voir sa propre ligne" on public.membres
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

create or replace function public.est_membre() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membres where lower(email) = lower(auth.jwt() ->> 'email'));
$$;
revoke all on function public.est_membre() from public, anon;
grant execute on function public.est_membre() to authenticated;

-- 2. Les données de l'appli (recettes, planning, courses, notes, réglages…)
create table if not exists public.docs (
  path text primary key,          -- "collection/identifiant", ex. "recettes/abc123"
  coll text not null,             -- "recettes", "planning", "courses"…
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists docs_coll on public.docs (coll);
alter table public.docs enable row level security;

drop policy if exists "docs : lire" on public.docs;
drop policy if exists "docs : ajouter" on public.docs;
drop policy if exists "docs : modifier" on public.docs;
drop policy if exists "docs : supprimer" on public.docs;
create policy "docs : lire" on public.docs for select to authenticated using (public.est_membre());
create policy "docs : ajouter" on public.docs for insert to authenticated with check (public.est_membre());
create policy "docs : modifier" on public.docs for update to authenticated using (public.est_membre()) with check (public.est_membre());
create policy "docs : supprimer" on public.docs for delete to authenticated using (public.est_membre());

revoke all on public.docs, public.membres from anon;
grant select, insert, update, delete on public.docs to authenticated;
grant select on public.membres to authenticated;

-- 3. Mise à jour en direct entre les téléphones
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null;
end $$;

-- 4. Photos des plats (adresses longues et impossibles à deviner ; seuls les membres peuvent en envoyer)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "photos : envoyer" on storage.objects;
drop policy if exists "photos : supprimer" on storage.objects;
create policy "photos : envoyer" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.est_membre());
create policy "photos : supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.est_membre());

-- 5. Vos deux adresses : remplacez les exemples par les adresses de vos comptes, puis lancez.
--    (Pour ajouter quelqu'un plus tard : Table Editor > membres > Insert row.)
insert into public.membres (email) values
  ('premiere.adresse@exemple.fr'),
  ('deuxieme.adresse@exemple.fr')
on conflict do nothing;
