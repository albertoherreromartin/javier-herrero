-- Esquema de la web de fotografía de Javier Herrero
-- Se ejecuta una vez en Supabase > SQL Editor.

-- Quién puede gestionar la web
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Categorías (álbumes)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  slug text not null unique,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Fotos
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  location text check (char_length(location) <= 120),
  category_id uuid references public.categories(id) on delete set null,
  path_full text not null,
  path_thumb text not null,
  width int,
  height int,
  taken_at timestamptz,
  exif jsonb,
  is_cover boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists photos_category_idx on public.photos(category_id);
create index if not exists photos_created_idx on public.photos(created_at desc);

-- Ajustes generales (una sola fila)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  about text,
  about_photo_path text,
  gear_camera text,
  gear_lens text,
  instagram text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- Mensajes del formulario de contacto
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 200 and email like '%@%'),
  message text not null check (char_length(message) between 1 and 4000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Seguridad por filas
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.photos enable row level security;
alter table public.settings enable row level security;
alter table public.messages enable row level security;

drop policy if exists "admins ven su fila" on public.admins;
create policy "admins ven su fila" on public.admins for select using (user_id = auth.uid());

drop policy if exists "categorias visibles" on public.categories;
create policy "categorias visibles" on public.categories for select using (true);
drop policy if exists "categorias admin" on public.categories;
create policy "categorias admin" on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "fotos publicadas visibles" on public.photos;
create policy "fotos publicadas visibles" on public.photos for select using (published or public.is_admin());
drop policy if exists "fotos admin" on public.photos;
create policy "fotos admin" on public.photos for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ajustes visibles" on public.settings;
create policy "ajustes visibles" on public.settings for select using (true);
drop policy if exists "ajustes admin" on public.settings;
create policy "ajustes admin" on public.settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "cualquiera escribe un mensaje" on public.messages;
create policy "cualquiera escribe un mensaje" on public.messages for insert with check (is_read = false);
drop policy if exists "admin lee mensajes" on public.messages;
create policy "admin lee mensajes" on public.messages for select using (public.is_admin());
drop policy if exists "admin gestiona mensajes" on public.messages;
create policy "admin gestiona mensajes" on public.messages for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin borra mensajes" on public.messages;
create policy "admin borra mensajes" on public.messages for delete using (public.is_admin());

grant select on public.categories, public.photos, public.settings to anon, authenticated;
grant insert on public.messages to anon, authenticated;
grant all on public.categories, public.photos, public.settings, public.messages to authenticated;
grant select on public.admins to authenticated;

-- Almacenamiento de fotos: lectura pública, escritura solo admins
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 15728640, array['image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 15728640, allowed_mime_types = array['image/jpeg','image/webp'];

drop policy if exists "fotos: admin sube" on storage.objects;
create policy "fotos: admin sube" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.is_admin());
drop policy if exists "fotos: admin cambia" on storage.objects;
create policy "fotos: admin cambia" on storage.objects for update to authenticated using (bucket_id = 'photos' and public.is_admin());
drop policy if exists "fotos: admin borra" on storage.objects;
create policy "fotos: admin borra" on storage.objects for delete to authenticated using (bucket_id = 'photos' and public.is_admin());

-- Categorías iniciales
insert into public.categories (name, slug, position) values
  ('Aves', 'aves', 1), ('Animales', 'animales', 2), ('Montaña', 'montana', 3), ('Incendios', 'incendios', 4)
on conflict (slug) do nothing;
