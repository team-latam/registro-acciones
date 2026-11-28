-- ============================================================
-- Gastos · viajes con varios destinos (28/11/2026)
--
-- Un viaje que pasa por varios lugares (Guayaquil y Montañita) es UNA rendición para los gastos (una carpeta de Drive, un
-- total) y sigue siendo una actividad por lugar en la Agenda (cada una con su cierre y su información). Decidido con el
-- usuario el 28/11/2026 mirando la maqueta; el detalle, en docs/rendicion-gastos/README.md.
--
--   gastos_destinos   los lugares de una rendición. Una rendición de un solo lugar no tiene filas (como hasta ahora). Al sumar el
--                     segundo destino se crean las filas de los dos: el de la actividad de la rendición (`post_id` de la
--                     rendición, que no se saca) y el nuevo. Lleva el título de la actividad aunque después se borre.
--   gastos.destino_id de qué lugar es un gasto. null = «Todo el viaje» (el pasaje, lo que sirve para todos).
--   gastos_rendiciones.nombre   el nombre puesto a mano; null = el automático («A, B y C», por fecha), que arma la app y, para
--                     Drive, la función de Supabase.
--
-- Sumar un destino: si la persona ya tenía una rendición propia en esa actividad, sus gastos (y sus cambios de moneda) pasan al
-- viaje, cada gasto con el destino de su visita, y la rendición vacía se borra. Lo que ya estaba en la rendición del viaje
-- también queda con el destino de su visita (cada gasto conserva de dónde vino); lo que sirve para todo se pasa a mano a «Todo el
-- viaje». Sacar un destino: solo si ningún gasto lo usa.
-- ============================================================

alter table public.gastos_rendiciones add column if not exists nombre text;
alter table public.gastos_rendiciones drop constraint if exists rendiciones_nombre;
alter table public.gastos_rendiciones add constraint rendiciones_nombre check (nombre is null or length(nombre) between 1 and 120);

create table if not exists public.gastos_destinos (
  id           uuid primary key default gen_random_uuid(),
  rendicion_id uuid not null references public.gastos_rendiciones(id) on delete cascade,
  autor        text not null,
  post_id      text references public.posts(id) on delete set null,
  titulo       text not null default '',
  creado_el    timestamptz not null default now(),
  constraint destinos_forma check (length(autor) between 3 and 200 and length(titulo) <= 200)
);
-- Una actividad, una sola vez por rendición y por persona (no puede estar en dos viajes de la misma persona).
create unique index if not exists destinos_por_rendicion on public.gastos_destinos (rendicion_id, post_id) where post_id is not null;
create unique index if not exists destinos_por_persona on public.gastos_destinos (autor, post_id) where post_id is not null;
create index if not exists destinos_de_rendicion on public.gastos_destinos (rendicion_id);

alter table public.gastos add column if not exists destino_id uuid references public.gastos_destinos(id) on delete set null;
create index if not exists gastos_por_destino on public.gastos (destino_id) where destino_id is not null;

-- ---------- Quién puede qué ----------
alter table public.gastos_destinos enable row level security;
revoke all on public.gastos_destinos from anon, authenticated;
grant select on public.gastos_destinos to authenticated;
grant all on public.gastos_destinos to service_role;
-- Se ven los destinos de las rendiciones que se ven (la política de la rendición decide). Se escriben solo con las funciones de abajo.
drop policy if exists destinos_leer on public.gastos_destinos;
create policy destinos_leer on public.gastos_destinos for select
  using (exists (select 1 from public.gastos_rendiciones r where r.id = rendicion_id));

-- ---------- Un gasto solo puede ser de un destino de SU rendición ----------
-- Por el navegador (rol `authenticated`): el destino tiene que ser de la rendición del gasto. Si el gasto se pasa a otra rendición
-- sin tocar el destino, el destino de la anterior ya no vale y queda en «Todo el viaje». Las funciones de abajo y la llave de
-- servicio escriben tal cual (la clave foránea cuida lo demás).
create or replace function public.gastos_destino_controlar() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') or new.destino_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.destino_id is not distinct from old.destino_id and new.rendicion_id is not distinct from old.rendicion_id then
    return new;
  end if;
  if exists (select 1 from public.gastos_destinos d where d.id = new.destino_id and d.rendicion_id = new.rendicion_id) then return new; end if;
  if tg_op = 'UPDATE' and new.destino_id is not distinct from old.destino_id then
    new.destino_id := null;
    return new;
  end if;
  raise exception 'Ese destino no es de la rendición de este gasto' using errcode = 'check_violation';
end $$;
drop trigger if exists gastos_destino_controlar on public.gastos;
create trigger gastos_destino_controlar before insert or update on public.gastos
  for each row execute function public.gastos_destino_controlar();

-- ---------- Sumar otro destino al viaje ----------
-- Solo la persona de la rendición, mientras se puede corregir (abierta u observada). La actividad tiene que ser una en la que
-- participó (como al abrir una rendición). Devuelve { destino, movidos }: el id del destino nuevo y cuántos gastos pasaron de la
-- rendición propia de esa actividad (si la había) al viaje.
create or replace function public.gastos_destino_sumar(p_rendicion uuid, p_post text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare yo text := public.mi_correo(); r public.gastos_rendiciones; r2 public.gastos_rendiciones; p record; pp record;
        v_principal uuid; v_nuevo uuid; v_movidos integer := 0; v_otro uuid;
begin
  if yo is null or not public.gastos_habilitado() then
    raise exception 'Los gastos no están abiertos para tu cuenta' using errcode = 'insufficient_privilege';
  end if;
  select * into r from public.gastos_rendiciones x where x.id = p_rendicion for update;
  if not found or r.autor is distinct from yo then
    raise exception 'Esa rendición no es tuya' using errcode = 'insufficient_privilege';
  end if;
  if r.estado not in ('abierta', 'observada') then
    raise exception 'Esa rendición ya se mandó' using errcode = 'check_violation';
  end if;
  if r.post_id is null then
    raise exception 'Solo un viaje de una actividad puede tener varios destinos' using errcode = 'check_violation';
  end if;
  select x.id, x.title, x.activity_type, x.author_email, x.participants into p from public.posts x where x.id = p_post;
  if not found then
    raise exception 'Esa actividad no existe' using errcode = 'no_data_found';
  end if;
  if p.activity_type = 'rutina' then
    raise exception 'Los gastos de rutina van a la rutina del mes' using errcode = 'invalid_parameter_value';
  end if;
  if not (public.es_admin_fijo() or public.es_admin_rol()
          or lower(coalesce(p.author_email, '')) = lower(yo)
          or public.es_participante(p.participants, yo)) then
    raise exception 'Solo podés sumar actividades en las que participaste' using errcode = 'insufficient_privilege';
  end if;
  if p_post = r.post_id or exists (select 1 from public.gastos_destinos d where d.rendicion_id = r.id and d.post_id = p_post) then
    raise exception 'Ese destino ya está en este viaje' using errcode = 'check_violation';
  end if;
  -- Ya está en otro viaje con varios destinos (de esta persona, como el primer destino o como uno sumado): se suma desde ese viaje,
  -- no al revés. Una actividad con rendición propia y sin otros destinos no tiene filas acá: esa es la que se junta, más abajo.
  select d.rendicion_id into v_otro from public.gastos_destinos d where d.autor = yo and d.post_id = p_post and d.rendicion_id <> r.id;
  if v_otro is not null then
    raise exception 'Ese destino ya es parte de otro viaje con varios destinos' using errcode = 'check_violation';
  end if;
  -- La rendición propia de esa actividad, si la hay, se junta con esta.
  select * into r2 from public.gastos_rendiciones x where x.autor = yo and x.post_id = p_post and x.id <> r.id for update;
  if found then
    if r2.estado not in ('abierta', 'observada') then
      raise exception 'La rendición de esa actividad ya se mandó' using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.gastos g where g.rendicion_id = r2.id and g.estado = 'aprobado') then
      raise exception 'La rendición de esa actividad tiene gastos aprobados' using errcode = 'check_violation';
    end if;
    if r2.total_manual <> '{}'::jsonb then
      raise exception 'La rendición de esa actividad tiene un total rápido: borralo antes de juntarla' using errcode = 'check_violation';
    end if;
  end if;
  -- El destino de la actividad de la rendición (se crea al sumar el segundo) y el nuevo.
  select d.id into v_principal from public.gastos_destinos d where d.rendicion_id = r.id and d.post_id = r.post_id;
  if v_principal is null then
    select x.title into pp from public.posts x where x.id = r.post_id;
    insert into public.gastos_destinos (rendicion_id, autor, post_id, titulo)
      values (r.id, yo, r.post_id, left(coalesce(nullif(btrim(pp.title), ''), nullif(btrim(r.titulo), ''), ''), 200))
      returning id into v_principal;
    -- Lo que ya estaba cargado en la rendición viene de esa visita.
    update public.gastos set destino_id = v_principal where rendicion_id = r.id and destino_id is null;
  end if;
  insert into public.gastos_destinos (rendicion_id, autor, post_id, titulo)
    values (r.id, yo, p_post, left(coalesce(btrim(p.title), ''), 200)) returning id into v_nuevo;
  if r2.id is not null then
    update public.gastos set rendicion_id = r.id, destino_id = v_nuevo where rendicion_id = r2.id;
    get diagnostics v_movidos = row_count;
    update public.gastos_cambios set rendicion_id = r.id where rendicion_id = r2.id;
    delete from public.gastos_rendiciones where id = r2.id;
  end if;
  update public.gastos_rendiciones set tocada_el = now() where id = r.id;
  return jsonb_build_object('destino', v_nuevo, 'movidos', v_movidos);
end $$;

-- ---------- Sacar un destino del viaje ----------
-- Solo si ningún gasto es de ese destino (hay que pasarlos antes a otro destino o a «Todo el viaje»), y nunca el de la actividad
-- de la rendición. Si queda un solo destino, el viaje vuelve a ser de un solo lugar (se borran sus filas y el nombre a mano).
-- La actividad que se saca queda sin rendición: se abre de nuevo desde Gastos cuando haga falta.
create or replace function public.gastos_destino_sacar(p_rendicion uuid, p_destino uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare yo text := public.mi_correo(); r public.gastos_rendiciones; d public.gastos_destinos;
begin
  select * into r from public.gastos_rendiciones x where x.id = p_rendicion for update;
  if not found or r.autor is distinct from yo or not public.gastos_habilitado() then
    raise exception 'Esa rendición no es tuya' using errcode = 'insufficient_privilege';
  end if;
  if r.estado not in ('abierta', 'observada') then
    raise exception 'Esa rendición ya se mandó' using errcode = 'check_violation';
  end if;
  select * into d from public.gastos_destinos x where x.id = p_destino and x.rendicion_id = r.id;
  if not found then
    raise exception 'Ese destino no es de esta rendición' using errcode = 'no_data_found';
  end if;
  if d.post_id is not distinct from r.post_id then
    raise exception 'El primer destino del viaje no se saca' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.gastos g where g.destino_id = d.id) then
    raise exception 'Todavía hay gastos de ese destino: pasalos antes a otro' using errcode = 'check_violation';
  end if;
  delete from public.gastos_destinos where id = d.id;
  if (select count(*) from public.gastos_destinos x where x.rendicion_id = r.id) <= 1 then
    update public.gastos set destino_id = null where rendicion_id = r.id;
    delete from public.gastos_destinos where rendicion_id = r.id;
    update public.gastos_rendiciones set nombre = null, tocada_el = now() where id = r.id;
  else
    update public.gastos_rendiciones set tocada_el = now() where id = r.id;
  end if;
  return true;
end $$;

-- ---------- El nombre del viaje, a mano ----------
-- Vacío = vuelve el automático. Solo la persona de la rendición, mientras se puede corregir.
create or replace function public.gastos_viaje_nombrar(p_rendicion uuid, p_nombre text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare yo text := public.mi_correo(); r public.gastos_rendiciones; v text := nullif(btrim(coalesce(p_nombre, '')), '');
begin
  select * into r from public.gastos_rendiciones x where x.id = p_rendicion for update;
  if not found or r.autor is distinct from yo or not public.gastos_habilitado() then
    raise exception 'Esa rendición no es tuya' using errcode = 'insufficient_privilege';
  end if;
  if r.estado not in ('abierta', 'observada') then
    raise exception 'Esa rendición ya se mandó' using errcode = 'check_violation';
  end if;
  if v is not null and length(v) > 120 then
    raise exception 'El nombre del viaje no puede pasar de 120 letras' using errcode = 'check_violation';
  end if;
  update public.gastos_rendiciones set nombre = v, tocada_el = now() where id = r.id;
  return true;
end $$;

revoke execute on function public.gastos_destino_sumar(uuid, text) from public, anon;
revoke execute on function public.gastos_destino_sacar(uuid, uuid) from public, anon;
revoke execute on function public.gastos_viaje_nombrar(uuid, text) from public, anon;
grant execute on function public.gastos_destino_sumar(uuid, text) to authenticated;
grant execute on function public.gastos_destino_sacar(uuid, uuid) to authenticated;
grant execute on function public.gastos_viaje_nombrar(uuid, text) to authenticated;

-- En vivo, como las demás tablas de Gastos (supabase/pruebas/88-tiempo-real.sql las cuenta): cada uno recibe solo lo que puede ver.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gastos_destinos') then
    alter publication supabase_realtime add table public.gastos_destinos;
  end if;
end $$;
