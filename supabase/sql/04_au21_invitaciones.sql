-- AU21 Performance: enlace de invitación para que cada jugador cree su propia cuenta.
create table public.au21_invitaciones (
  codigo text primary key default encode(extensions.gen_random_bytes(9), 'hex'),
  creada_por uuid not null default auth.uid() references auth.users(id) on delete cascade,
  activa boolean not null default true,
  usos int not null default 0,
  created_at timestamptz not null default now()
);
comment on table public.au21_invitaciones is 'AU21 Performance: enlaces de invitación del entrenador.';
alter table public.au21_invitaciones enable row level security;
create policy au21_inv_entrenador on public.au21_invitaciones for all to authenticated
  using ((select public.au21_es_entrenador())) with check ((select public.au21_es_entrenador()));

-- El jugador recién registrado se une con el código del enlace.
create or replace function public.au21_unirse(p_codigo text, p_nombre text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_cod text; v_nom text := left(btrim(coalesce(p_nombre, '')), 80); i int := 0;
begin
  if v_uid is null then raise exception 'sin_sesion'; end if;
  if exists (select 1 from public.au21_perfiles where id = v_uid) then
    return (select codigo from public.au21_perfiles where id = v_uid);
  end if;
  if not exists (select 1 from public.au21_invitaciones where codigo = p_codigo and activa) then
    raise exception 'invitacion_invalida';
  end if;
  if v_nom = '' then raise exception 'falta_nombre'; end if;
  loop
    i := i + 1;
    v_cod := public.au21_siguiente_codigo();
    begin
      insert into public.au21_perfiles (id, rol, codigo, nombre) values (v_uid, 'jugador', v_cod, v_nom);
      exit;
    exception when unique_violation then
      if i > 5 then raise; end if;
    end;
  end loop;
  update public.au21_invitaciones set usos = usos + 1 where codigo = p_codigo;
  return v_cod;
end $$;
revoke all on function public.au21_unirse(text, text) from public, anon;
grant execute on function public.au21_unirse(text, text) to authenticated;
