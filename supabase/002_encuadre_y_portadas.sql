-- Encuadre de cada foto (punto de interés, en % desde la izquierda y desde arriba)
alter table public.photos add column if not exists focus_x smallint not null default 50 check (focus_x between 0 and 100);
alter table public.photos add column if not exists focus_y smallint not null default 50 check (focus_y between 0 and 100);

-- Foto de portada elegida para cada álbum (si no hay, se usa la más reciente)
alter table public.categories add column if not exists cover_photo_id uuid references public.photos(id) on delete set null;
