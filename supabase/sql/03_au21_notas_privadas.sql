create table public.au21_notas (
  id bigint generated always as identity primary key,
  jugador uuid not null references public.au21_perfiles(id) on delete cascade,
  autor uuid not null default auth.uid() references public.au21_perfiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 4000),
  created_at timestamptz not null default now()
);
comment on table public.au21_notas is 'AU21 Performance: notas privadas del entrenador sobre cada jugador. El jugador no las ve.';
create index au21_notas_jugador on public.au21_notas (jugador, created_at desc);
alter table public.au21_notas enable row level security;
create policy au21_notas_entrenador on public.au21_notas for all to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()) and autor = (select auth.uid()));
