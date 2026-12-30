alter table public.au21_plan add column md text, add column rpe_obj smallint check (rpe_obj between 0 and 10), add column origen text not null default 'manual' check (origen in ('manual','sugerido'));
create or replace function public.au21_proteger_plan()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.au21_es_entrenador() then
    new.jugador := old.jugador; new.fecha := old.fecha; new.titulo := old.titulo;
    new.tipo := old.tipo; new.items := old.items; new.nota := old.nota;
    new.md := old.md; new.rpe_obj := old.rpe_obj; new.origen := old.origen;
  end if;
  return new;
end $$;
insert into public.au21_ejercicios (nombre, categoria, dosis) values
('Trote suave','Movilidad','15 min'),('Sprints repetidos (RST)','Velocidad','2 bloques de 6 × 5 s, pausa 25 s'),('HIIT largo','Campo','4 × 3 min, pausa 3 min');
