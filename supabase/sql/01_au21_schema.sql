-- AU21 Performance: tablas aparte (prefijo au21_) y bucket de videos propio.
-- No toca tablas, funciones ni políticas existentes del proyecto.

create table public.au21_perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  rol text not null default 'jugador' check (rol in ('jugador','entrenador')),
  codigo text unique,
  nombre text not null default '',
  posicion text,
  fecha_nac date,
  pie text,
  club text,
  telefono text,
  ciudad text,
  peso_kg numeric(5,1),
  altura_cm numeric(5,1),
  ficha jsonb not null default '{}'::jsonb,
  ficha_completa boolean not null default false,
  consent_datos boolean not null default false,
  consent_promo text not null default 'no' check (consent_promo in ('nombre','anonimo','no')),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.au21_perfiles is 'AU21 Performance: un perfil por cuenta (jugador o entrenador).';

create or replace function public.au21_es_entrenador()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.au21_perfiles p where p.id = (select auth.uid()) and p.rol = 'entrenador' and p.activo);
$$;
revoke all on function public.au21_es_entrenador() from public, anon;
grant execute on function public.au21_es_entrenador() to authenticated;

-- El jugador puede completar su ficha, pero no cambiar su rol, código ni estado.
create or replace function public.au21_proteger_perfil()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.au21_es_entrenador() then
    new.rol := old.rol; new.codigo := old.codigo; new.activo := old.activo; new.id := old.id;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger au21_perfiles_proteger before update on public.au21_perfiles
  for each row execute function public.au21_proteger_perfil();

create table public.au21_controles (
  id bigint generated always as identity primary key,
  jugador uuid not null default auth.uid() references public.au21_perfiles(id) on delete cascade,
  fecha date not null default current_date,
  actividad text not null,
  duracion_min integer not null default 0 check (duracion_min between 0 and 600),
  minutos_jugados integer check (minutos_jugados between 0 and 200),
  rpe smallint not null check (rpe between 0 and 10),
  horas_sueno numeric(3,1) not null check (horas_sueno between 0 and 24),
  calidad_sueno smallint not null check (calidad_sueno between 1 and 5),
  fatiga smallint not null check (fatiga between 1 and 5),
  dolor smallint not null check (dolor between 1 and 5),
  estres smallint not null check (estres between 1 and 5),
  molestia boolean not null default false,
  zona text,
  intensidad_molestia smallint check (intensidad_molestia between 0 and 10),
  comentario text,
  carga integer generated always as (rpe * duracion_min) stored,
  created_at timestamptz not null default now()
);
create index au21_controles_jugador_fecha on public.au21_controles (jugador, fecha desc);

create table public.au21_videos (
  id uuid primary key default gen_random_uuid(),
  jugador uuid not null default auth.uid() references public.au21_perfiles(id) on delete cascade,
  tipo text not null check (tipo in ('test','tecnica')),
  test text check (test in ('cmj','spr','cod','ift')),
  ejercicio text,
  path text not null,
  tamano_bytes bigint,
  revisado boolean not null default false,
  created_at timestamptz not null default now()
);
create index au21_videos_jugador on public.au21_videos (jugador, created_at desc);

create table public.au21_tests (
  id bigint generated always as identity primary key,
  jugador uuid not null references public.au21_perfiles(id) on delete cascade,
  fecha date not null default current_date,
  test text not null check (test in ('cmj','spr10','spr30','cod_d','cod_i','ift')),
  valor numeric(6,2) not null,
  fuente text not null default 'jugador' check (fuente in ('jugador','entrenador')),
  video_id uuid references public.au21_videos(id) on delete set null,
  nota text,
  created_at timestamptz not null default now()
);
create index au21_tests_jugador on public.au21_tests (jugador, fecha);

create table public.au21_ejercicios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text not null check (categoria in ('Fuerza','Prevención','Velocidad','Campo','Movilidad')),
  dosis text,
  descripcion text,
  video_path text,
  created_at timestamptz not null default now()
);

create table public.au21_plantillas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  tipo text not null default 'fue' check (tipo in ('fue','cam','vel','rec','par','des')),
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.au21_plan (
  id uuid primary key default gen_random_uuid(),
  jugador uuid not null references public.au21_perfiles(id) on delete cascade,
  fecha date not null,
  titulo text not null,
  tipo text not null default 'fue' check (tipo in ('fue','cam','vel','rec','par','des')),
  items jsonb not null default '[]'::jsonb,
  hechos jsonb not null default '[]'::jsonb,
  nota text,
  created_at timestamptz not null default now()
);
create index au21_plan_jugador_fecha on public.au21_plan (jugador, fecha);

-- El jugador solo puede marcar ejercicios hechos en su plan.
create or replace function public.au21_proteger_plan()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.au21_es_entrenador() then
    new.jugador := old.jugador; new.fecha := old.fecha; new.titulo := old.titulo;
    new.tipo := old.tipo; new.items := old.items; new.nota := old.nota;
  end if;
  return new;
end $$;
create trigger au21_plan_proteger before update on public.au21_plan
  for each row execute function public.au21_proteger_plan();

create table public.au21_mensajes (
  id bigint generated always as identity primary key,
  jugador uuid not null references public.au21_perfiles(id) on delete cascade,
  autor uuid not null default auth.uid() references public.au21_perfiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 4000),
  video_id uuid references public.au21_videos(id) on delete set null,
  segundo numeric(7,2),
  leido boolean not null default false,
  created_at timestamptz not null default now()
);
create index au21_mensajes_jugador on public.au21_mensajes (jugador, created_at);

-- RLS
alter table public.au21_perfiles enable row level security;
alter table public.au21_controles enable row level security;
alter table public.au21_videos enable row level security;
alter table public.au21_tests enable row level security;
alter table public.au21_ejercicios enable row level security;
alter table public.au21_plantillas enable row level security;
alter table public.au21_plan enable row level security;
alter table public.au21_mensajes enable row level security;

create policy au21_perfiles_sel on public.au21_perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_perfiles_upd on public.au21_perfiles for update to authenticated
  using (id = (select auth.uid()) or (select public.au21_es_entrenador()))
  with check (id = (select auth.uid()) or (select public.au21_es_entrenador()));

create policy au21_controles_sel on public.au21_controles for select to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_controles_ins on public.au21_controles for insert to authenticated
  with check (jugador = (select auth.uid()));
create policy au21_controles_del on public.au21_controles for delete to authenticated
  using ((select public.au21_es_entrenador()));

create policy au21_videos_sel on public.au21_videos for select to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_videos_ins on public.au21_videos for insert to authenticated
  with check (jugador = (select auth.uid()) and path like (select auth.uid())::text || '/%');
create policy au21_videos_upd on public.au21_videos for update to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()));
create policy au21_videos_del on public.au21_videos for delete to authenticated
  using ((select public.au21_es_entrenador()));

create policy au21_tests_sel on public.au21_tests for select to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_tests_ins on public.au21_tests for insert to authenticated
  with check ((jugador = (select auth.uid()) and fuente = 'jugador') or (select public.au21_es_entrenador()));
create policy au21_tests_upd on public.au21_tests for update to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()));
create policy au21_tests_del on public.au21_tests for delete to authenticated
  using ((select public.au21_es_entrenador()));

create policy au21_ejercicios_sel on public.au21_ejercicios for select to authenticated
  using (exists (select 1 from public.au21_perfiles p where p.id = (select auth.uid())));
create policy au21_ejercicios_all on public.au21_ejercicios for all to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()));

create policy au21_plantillas_all on public.au21_plantillas for all to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()));

create policy au21_plan_sel on public.au21_plan for select to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_plan_upd on public.au21_plan for update to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()))
  with check (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_plan_ins on public.au21_plan for insert to authenticated
  with check ((select public.au21_es_entrenador()));
create policy au21_plan_del on public.au21_plan for delete to authenticated
  using ((select public.au21_es_entrenador()));

create policy au21_mensajes_sel on public.au21_mensajes for select to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));
create policy au21_mensajes_ins on public.au21_mensajes for insert to authenticated
  with check (autor = (select auth.uid()) and (jugador = (select auth.uid()) or (select public.au21_es_entrenador())));
create policy au21_mensajes_upd on public.au21_mensajes for update to authenticated
  using (jugador = (select auth.uid()) or (select public.au21_es_entrenador()))
  with check (jugador = (select auth.uid()) or (select public.au21_es_entrenador()));

-- Bucket privado de videos: 50 MB por archivo (límite del plan gratis).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('au21-videos', 'au21-videos', false, 52428800, array['video/mp4','video/quicktime','video/webm','video/x-m4v','image/jpeg','image/png']);

create policy au21_videos_obj_sel on storage.objects for select to authenticated
  using (bucket_id = 'au21-videos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.au21_es_entrenador())
    or ((storage.foldername(name))[1] = 'biblioteca' and exists (select 1 from public.au21_perfiles p where p.id = (select auth.uid())))
  ));
create policy au21_videos_obj_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'au21-videos' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text and exists (select 1 from public.au21_perfiles p where p.id = (select auth.uid())))
    or (select public.au21_es_entrenador())
  ));
create policy au21_videos_obj_del on storage.objects for delete to authenticated
  using (bucket_id = 'au21-videos' and (select public.au21_es_entrenador()));

-- Siguiente código libre AU21-###
create or replace function public.au21_siguiente_codigo()
returns text language sql stable security definer set search_path = '' as $$
  select 'AU21-' || lpad((coalesce(max(nullif(split_part(codigo, '-', 2), '')::int), 0) + 1)::text, 3, '0')
  from public.au21_perfiles where codigo ~ '^AU21-[0-9]+$';
$$;
revoke all on function public.au21_siguiente_codigo() from public, anon, authenticated;
grant execute on function public.au21_siguiente_codigo() to service_role;
