-- ============================================================
-- Gastos, etapa 3: la carga a la planilla «Rendición de gastos» de cada persona (3/12/2026)
-- ============================================================
-- Las rendiciones aprobadas se cargan, de a una y con las filas a la vista, en la planilla de Google «Rendición de gastos» que cada persona
-- tiene en su carpeta de «Registro». Lo decidió el usuario el 2/12/2026 (opción A) y el 3/12 contestó el detalle: docs/rendicion-gastos/README.md,
-- «Etapa 3». La planilla la escribe el «puente» (supabase/functions/_puente_gastos/, la cuenta dueña de «Registro»); la función de Supabase
-- `gastos-planilla` se lo pide con la sesión de quien llama. Esta parte de la base guarda poco:
--   - `gastos_planilla_ajustes` (una sola fila): el interruptor (`activo`, de fábrica APAGADO), a dónde se escribe (`modo`: «prueba» = una copia de la
--     planilla en «Registro › Pruebas de Toldot», la de la persona no se toca; «real» = la de la persona) y desde cuándo se prendió por primera vez
--     (`activo_desde`: lo aprobado antes no se ofrece como «falta cargar»: ya pudo cargarse con la skill).
--     Pasar a «real» solo se puede si ya hay una carga de prueba hecha y no deshecha: lo pidió el usuario (primero la copia, con su OK la real).
--   - `gastos_planilla_cargas`: cada vez que se escribió una tanda en una solapa (el ID de la planilla escrita, la solapa y las filas), para ver cómo va
--     y para poder deshacerla.
--   - `gastos_planilla_filas`: qué gastos entraron en cada carga (para no cargar dos veces el mismo gasto en el mismo lugar).
--
-- Quién puede: SOLO un admin (el fijo o el de rol; Finanzas tampoco). Las tablas las lee un admin y NADIE las escribe directo: se escriben con
-- `gastos_planilla_anotar` y `gastos_planilla_deshecha`, que comprueban todo. La función de Supabase no usa ninguna llave de servicio.
-- Los ID de planillas son privados: no van al repo, solo a esta base.
--
-- Se puede correr más de una vez sin romper nada.

create or replace function public.puede_gestionar_gastos_planilla() returns boolean
  language sql stable as $$ select coalesce(public.es_admin_fijo() or public.es_admin_rol(), false) $$;

-- ---------- Las tablas ----------
create table if not exists public.gastos_planilla_ajustes (
  una          boolean primary key default true check (una),
  activo       boolean not null default false,
  modo         text not null default 'prueba',
  activo_desde timestamptz,
  cambiado_el  timestamptz not null default now(),
  cambiado_por text default public.mi_correo()
);
insert into public.gastos_planilla_ajustes (una) values (true) on conflict do nothing;
alter table public.gastos_planilla_ajustes drop constraint if exists gastos_planilla_ajustes_forma;
alter table public.gastos_planilla_ajustes add constraint gastos_planilla_ajustes_forma check (modo in ('prueba', 'real'));

create table if not exists public.gastos_planilla_cargas (
  id           uuid primary key default gen_random_uuid(),
  rendicion_id uuid not null references public.gastos_rendiciones(id) on delete cascade,
  modo         text not null,
  planilla     text not null,
  solapa       text not null,
  desde_fila   integer not null,
  hasta_fila   integer not null,
  n            integer not null,
  creada_el    timestamptz not null default now(),
  creada_por   text default public.mi_correo(),
  deshecha_el  timestamptz,
  deshecha_por text
);
alter table public.gastos_planilla_cargas drop constraint if exists gastos_planilla_cargas_forma;
alter table public.gastos_planilla_cargas add constraint gastos_planilla_cargas_forma check (
  modo in ('prueba', 'real')
  and planilla ~ '^[A-Za-z0-9_-]{10,100}$'
  and length(btrim(solapa)) between 1 and 40
  and desde_fila between 2 and 100000 and hasta_fila between desde_fila and 100000
  and n between 1 and 500 and n <= hasta_fila - desde_fila + 1
  and ((deshecha_el is null) = (deshecha_por is null))
);
create index if not exists gastos_planilla_cargas_rendicion on public.gastos_planilla_cargas (rendicion_id) where deshecha_el is null;

create table if not exists public.gastos_planilla_filas (
  id       uuid primary key default gen_random_uuid(),
  carga_id uuid not null references public.gastos_planilla_cargas(id) on delete cascade,
  gasto_id uuid not null references public.gastos(id) on delete cascade,
  unique (carga_id, gasto_id)
);
create index if not exists gastos_planilla_filas_gasto on public.gastos_planilla_filas (gasto_id);

-- Cuándo y quién cambió los ajustes, y desde cuándo está prendido: lo pone la base, no lo escribe nadie. Y a «real» solo se pasa con una carga de prueba hecha.
create or replace function public.gastos_planilla_ajustes_tocar() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  new.una := true;
  new.cambiado_el := now();
  new.cambiado_por := public.mi_correo();
  new.activo_desde := coalesce(old.activo_desde, case when new.activo then now() end);
  if new.modo = 'real' and old.modo <> 'real'
     and not exists (select 1 from public.gastos_planilla_cargas c where c.modo = 'prueba' and c.deshecha_el is null) then
    raise exception 'Para cargar a la planilla de verdad, primero hay que cargar una rendición de prueba' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists gastos_planilla_ajustes_tocar on public.gastos_planilla_ajustes;
create trigger gastos_planilla_ajustes_tocar before update on public.gastos_planilla_ajustes
  for each row execute function public.gastos_planilla_ajustes_tocar();

-- ---------- Quién puede ----------
do $$
declare t text;
begin
  foreach t in array array['gastos_planilla_ajustes', 'gastos_planilla_cargas', 'gastos_planilla_filas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
  end loop;
  create policy gastos_planilla_ajustes_admin on public.gastos_planilla_ajustes for all
    using ((select public.puede_gestionar_gastos_planilla())) with check ((select public.puede_gestionar_gastos_planilla()));
  create policy gastos_planilla_cargas_admin on public.gastos_planilla_cargas for select using ((select public.puede_gestionar_gastos_planilla()));
  create policy gastos_planilla_filas_admin on public.gastos_planilla_filas for select using ((select public.puede_gestionar_gastos_planilla()));
end $$;
grant select on public.gastos_planilla_ajustes, public.gastos_planilla_cargas, public.gastos_planilla_filas to authenticated;
grant update (activo, modo) on public.gastos_planilla_ajustes to authenticated;
-- La llave de servicio no recibe sola los permisos de las tablas nuevas (docs/AUDITORIA.md): la copia de seguridad las lee con ella.
grant all on public.gastos_planilla_ajustes, public.gastos_planilla_cargas, public.gastos_planilla_filas to service_role;

-- ---------- Los nombres con los que se busca la carpeta de una persona ----------
-- El primero (su nombre de pila) es con el que se crea si no existe; los otros (su apodo, su nombre entero) sirven para reconocer una carpeta que ya está.
-- Lo mismo que hace `gastos_drive_destino`. Alguien que ya no está en el equipo (o sin nombre cargado): lo que hay antes de la arroba de su correo.
create or replace function public.gastos_planilla_nombres(p_autor text) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare m public.members; v_nombres jsonb := '[]'::jsonb; c text;
begin
  select * into m from public.members x where lower(x.email) = lower(btrim(p_autor));
  foreach c in array array[split_part(btrim(coalesce(m.name, '')), ' ', 1), btrim(coalesce(m.nickname, '')), btrim(coalesce(m.name, ''))] loop
    if c is not null and c <> '' and not exists (select 1 from jsonb_array_elements_text(v_nombres) e where lower(e) = lower(c)) then
      v_nombres := v_nombres || to_jsonb(c);
    end if;
  end loop;
  if jsonb_array_length(v_nombres) = 0 then v_nombres := to_jsonb(array[initcap(split_part(lower(btrim(p_autor)), '@', 1))]); end if;
  return v_nombres;
end $$;

-- ---------- A dónde iría una rendición ----------
-- La llama la función de Supabase con la sesión de quien llama. Contesta null si quien llama no es admin o la rendición no existe (no se distingue), y si no:
--   { activo, modo, registro, listo: false, motivo }   todavía no se puede: la rendición no está aprobada, es histórica (ya salió de la planilla) o no tiene gastos
--   { activo, modo, registro, listo: true, autor, nombres, rutina, mes_rutina, gastos: [id…], cargados: [id…], antes: bool }
-- `registro` es la carpeta «Registro» que ya cargó un admin para la copia a Drive (la misma). `gastos` son los gastos aprobados de la rendición; `cargados`, los que ya
-- están cargados (sin deshacer) en el modo de ahora; `antes` dice que se aprobó antes de prender la carga (puede estar ya en la planilla, hecha con la skill).
create or replace function public.gastos_planilla_destino(p_rendicion uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare r public.gastos_rendiciones; a public.gastos_planilla_ajustes; d public.gastos_drive_ajustes; v_gastos jsonb; v_cargados jsonb;
begin
  if not public.puede_gestionar_gastos_planilla() then return null; end if;
  select * into r from public.gastos_rendiciones x where x.id = p_rendicion;
  if not found then return null; end if;
  select * into a from public.gastos_planilla_ajustes x where x.una;
  select * into d from public.gastos_drive_ajustes x where x.una;
  if r.estado <> 'aprobada' then
    return jsonb_build_object('activo', coalesce(a.activo, false), 'modo', coalesce(a.modo, 'prueba'), 'registro', d.registro, 'listo', false, 'motivo', 'sin-aprobar');
  end if;
  if r.historica then
    return jsonb_build_object('activo', coalesce(a.activo, false), 'modo', coalesce(a.modo, 'prueba'), 'registro', d.registro, 'listo', false, 'motivo', 'historica');
  end if;
  select coalesce(jsonb_agg(g.id order by g.fecha nulls last, g.creado_el, g.id), '[]'::jsonb) into v_gastos
    from public.gastos g where g.rendicion_id = r.id and g.estado = 'aprobado';
  if jsonb_array_length(v_gastos) = 0 then
    return jsonb_build_object('activo', coalesce(a.activo, false), 'modo', coalesce(a.modo, 'prueba'), 'registro', d.registro, 'listo', false, 'motivo', 'sin-gastos');
  end if;
  select coalesce(jsonb_agg(distinct f.gasto_id), '[]'::jsonb) into v_cargados
    from public.gastos_planilla_filas f join public.gastos_planilla_cargas c on c.id = f.carga_id
   where c.rendicion_id = r.id and c.modo = coalesce(a.modo, 'prueba') and c.deshecha_el is null;
  return jsonb_build_object(
    'activo', coalesce(a.activo, false), 'modo', coalesce(a.modo, 'prueba'), 'registro', d.registro, 'listo', true,
    'autor', r.autor, 'nombres', public.gastos_planilla_nombres(r.autor),
    'rutina', r.rutina_mes is not null, 'mes_rutina', r.rutina_mes,
    'gastos', v_gastos, 'cargados', v_cargados,
    'antes', a.activo_desde is null or r.aprobada_el is null or r.aprobada_el < a.activo_desde);
end $$;

-- ---------- Las personas con rendiciones (para «Planillas encontradas») ----------
-- Solo un admin. Una fila por persona que tiene alguna rendición real (no histórica), con los nombres con los que se busca su carpeta.
create or replace function public.gastos_planilla_personas() returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.puede_gestionar_gastos_planilla() then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('autor', s.autor, 'nombres', public.gastos_planilla_nombres(s.autor)) order by s.autor), '[]'::jsonb) into v
    from (select distinct lower(btrim(r.autor)) as autor from public.gastos_rendiciones r where not r.historica) s;
  return v;
end $$;

-- ---------- Anotar una carga ----------
-- Solo esta función escribe `gastos_planilla_cargas` y `gastos_planilla_filas`. Comprueba que la copia esté prendida, que el modo sea el de ahora, que la rendición esté
-- aprobada y que cada gasto sea de ella, esté aprobado y no esté ya cargado (sin deshacer) en ese modo. Contesta el ID de la carga.
create or replace function public.gastos_planilla_anotar(p_rendicion uuid, p_modo text, p_planilla text, p_solapa text, p_desde integer, p_hasta integer, p_gastos uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.gastos_rendiciones; a public.gastos_planilla_ajustes; v_id uuid; v_n integer;
begin
  if not public.puede_gestionar_gastos_planilla() then
    raise exception 'Solo un administrador carga a la planilla' using errcode = 'insufficient_privilege';
  end if;
  select * into a from public.gastos_planilla_ajustes x where x.una;
  if not coalesce(a.activo, false) then raise exception 'La carga a la planilla está apagada' using errcode = 'check_violation'; end if;
  if p_modo is distinct from a.modo then raise exception 'Se está cargando en modo %, no en %', a.modo, coalesce(p_modo, '(nada)') using errcode = 'check_violation'; end if;
  select * into r from public.gastos_rendiciones x where x.id = p_rendicion;
  if not found or r.estado <> 'aprobada' or r.historica then raise exception 'Esa rendición no se puede cargar' using errcode = 'check_violation'; end if;
  v_n := coalesce(cardinality(p_gastos), 0);
  if v_n = 0 then raise exception 'No hay gastos para anotar' using errcode = 'check_violation'; end if;
  if (select count(distinct g) from unnest(p_gastos) g) <> v_n then raise exception 'Un gasto está repetido' using errcode = 'check_violation'; end if;
  if (select count(*) from public.gastos g where g.id = any(p_gastos) and g.rendicion_id = r.id and g.estado = 'aprobado') <> v_n then
    raise exception 'Hay un gasto que no es de esa rendición o no está aprobado' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.gastos_planilla_filas f join public.gastos_planilla_cargas c on c.id = f.carga_id
              where f.gasto_id = any(p_gastos) and c.modo = p_modo and c.deshecha_el is null) then
    raise exception 'Hay un gasto que ya está cargado' using errcode = 'unique_violation';
  end if;
  insert into public.gastos_planilla_cargas (rendicion_id, modo, planilla, solapa, desde_fila, hasta_fila, n)
  values (r.id, p_modo, p_planilla, btrim(p_solapa), p_desde, p_hasta, v_n) returning id into v_id;
  insert into public.gastos_planilla_filas (carga_id, gasto_id) select v_id, g from unnest(p_gastos) g;
  return v_id;
end $$;

-- ---------- Anotar que una carga se deshizo ----------
create or replace function public.gastos_planilla_deshecha(p_carga uuid) returns boolean
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.puede_gestionar_gastos_planilla() then
    raise exception 'Solo un administrador deshace una carga' using errcode = 'insufficient_privilege';
  end if;
  update public.gastos_planilla_cargas set deshecha_el = now(), deshecha_por = public.mi_correo() where id = p_carga and deshecha_el is null;
  return found;
end $$;

-- Lo mismo que 27-gastos.sql: las funciones nuevas de `public` se pueden llamar de entrada desde el navegador, así que se les saca el permiso a `anon` y se lo damos a
-- quien tenga sesión; cada una decide adentro quién puede.
revoke execute on function public.puede_gestionar_gastos_planilla() from public, anon;
revoke execute on function public.gastos_planilla_nombres(text) from public, anon, authenticated;
revoke execute on function public.gastos_planilla_destino(uuid) from public, anon;
revoke execute on function public.gastos_planilla_personas() from public, anon;
revoke execute on function public.gastos_planilla_anotar(uuid, text, text, text, integer, integer, uuid[]) from public, anon;
revoke execute on function public.gastos_planilla_deshecha(uuid) from public, anon;
revoke execute on function public.gastos_planilla_ajustes_tocar() from public, anon, authenticated;
grant execute on function public.puede_gestionar_gastos_planilla() to authenticated;
grant execute on function public.gastos_planilla_destino(uuid) to authenticated;
grant execute on function public.gastos_planilla_personas() to authenticated;
grant execute on function public.gastos_planilla_anotar(uuid, text, text, text, integer, integer, uuid[]) to authenticated;
grant execute on function public.gastos_planilla_deshecha(uuid) to authenticated;
