-- ============================================================
-- Gastos, etapa 2: la copia de los comprobantes a Google Drive (28/11/2026)
-- ============================================================
-- Cada comprobante se guarda primero en Toldot (bucket `adjuntos`, `gastos/<id>/<archivo>`); la copia a Drive viene
-- después y la hace la función de Supabase `gastos-drive` (supabase/functions/) con una cuenta de Google que es de la
-- app. La forma de las carpetas y lo decidido: docs/rendicion-gastos/README.md, «Etapa 2».
--
-- Esta parte de la base guarda SOLO lo que Toldot decide:
--   - `gastos_drive_ajustes`: un interruptor (`activo`, de fábrica APAGADO: nada se copia hasta que un admin lo prende).
--   - `gastos_drive_anios`: la carpeta «Control de Gastos» de cada año (la elige un admin pegando su link de Drive).
--   - `gastos_drive_personas`: el NOMBRE de la carpeta de cada persona dentro de «Control de Gastos» (lo elige un admin;
--     por el nombre y no por el ID, así sirve igual el año que viene: la carpeta de cada año se busca por su nombre).
--   - `gastos_drive`: cómo va la copia de cada comprobante (pendiente, copiado o error) y el ID del archivo en Drive.
--
-- Quién puede:
--   - Los tres primeros, solo un admin (el fijo o el de rol; Finanzas no): ni leerlos puede otra persona.
--   - `gastos_drive`: lo ve quien ve el gasto (su autor y los gestores), pero NADIE lo escribe directo: lo escribe
--     `gastos_drive_marcar`, que comprueba que quien llama pueda ver ese gasto. Así una persona no se puede marcar un
--     comprobante como «copiado» en una tabla que no es suya ni inventarle un archivo de Drive a otro.
--   - La función de Supabase no usa ninguna llave de servicio: llama a estas funciones con la sesión de quien está
--     copiando, y la base decide. Los ID de las carpetas de Drive son privados: no van al repo, solo a esta base.
--
-- Se puede correr más de una vez sin romper nada.

-- ---------- ¿Quién gestiona la copia a Drive? ----------
create or replace function public.puede_gestionar_gastos_drive() returns boolean
  language sql stable as $$ select coalesce(public.es_admin_fijo() or public.es_admin_rol(), false) $$;

-- ¿Quien llama puede ver los gastos de esa persona? Lo mismo que dicen las políticas de `gastos`: el autor (con Gastos
-- abierto para él) y los gestores.
create or replace function public.gastos_drive_puede(p_autor text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce((p_autor = public.mi_correo() and public.gastos_habilitado()) or public.es_gestor_gastos(), false)
$$;

-- ---------- Las tablas ----------
create table if not exists public.gastos_drive_ajustes (
  una         boolean primary key default true check (una),
  activo      boolean not null default false,
  cambiado_el timestamptz not null default now(),
  cambiado_por text default public.mi_correo()
);
insert into public.gastos_drive_ajustes (una) values (true) on conflict do nothing;

create table if not exists public.gastos_drive_anios (
  anio       integer primary key,
  carpeta    text not null,
  creada     timestamptz not null default now(),
  creada_por text default public.mi_correo()
);
alter table public.gastos_drive_anios drop constraint if exists gastos_drive_anios_forma;
alter table public.gastos_drive_anios add constraint gastos_drive_anios_forma check (
  anio between 2000 and 2100
  and carpeta ~ '^[A-Za-z0-9_-]{10,100}$'
);

create table if not exists public.gastos_drive_personas (
  persona    text primary key,
  carpeta    text not null,
  creada     timestamptz not null default now(),
  creada_por text default public.mi_correo()
);
alter table public.gastos_drive_personas drop constraint if exists gastos_drive_personas_forma;
alter table public.gastos_drive_personas add constraint gastos_drive_personas_forma check (
  persona = lower(btrim(persona)) and char_length(persona) between 3 and 200
  and carpeta = btrim(carpeta) and char_length(carpeta) between 1 and 100
  -- el nombre de una carpeta de Drive no lleva barras ni caracteres de control (la función los limpia igual, pero acá no entran)
  and carpeta !~ '[\\/[:cntrl:]]'
);

create table if not exists public.gastos_drive (
  gasto_id       uuid primary key references public.gastos(id) on delete cascade,
  estado         text not null default 'pendiente',
  drive_id       text,
  motivo         text,
  intentos       integer not null default 0,
  ultimo_intento timestamptz,
  copiado_el     timestamptz
);
alter table public.gastos_drive drop constraint if exists gastos_drive_forma;
alter table public.gastos_drive add constraint gastos_drive_forma check (
  estado in ('pendiente', 'copiado', 'error')
  and (drive_id is null or drive_id ~ '^[A-Za-z0-9_-]{10,100}$')
  -- Copiado quiere decir que hay un archivo en Drive, con su ID y su fecha; los otros dos no.
  and ((estado = 'copiado') = (drive_id is not null))
  and ((estado = 'copiado') = (copiado_el is not null))
  -- El motivo es una palabra de las que explica la pantalla (nunca lo que dijo Google: puede traer nombres o correos).
  and (motivo is null or motivo in ('carpeta', 'permiso', 'limite', 'google', 'rechazado', 'sin-carpeta-de-persona',
                                    'sin-carpeta-del-año', 'sin-fecha', 'sin-archivo', 'muy-grande', 'archivo'))
  and (estado = 'copiado' or motivo is not null)
  and (estado <> 'copiado' or motivo is null)
  and intentos between 0 and 100000
);
create index if not exists gastos_drive_estado on public.gastos_drive (estado) where estado <> 'copiado';

-- Cuándo y quién cambió el interruptor: lo pone la base, no lo escribe nadie.
create or replace function public.gastos_drive_ajustes_tocar() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  new.una := true;
  new.cambiado_el := now();
  new.cambiado_por := public.mi_correo();
  return new;
end $$;
drop trigger if exists gastos_drive_ajustes_tocar on public.gastos_drive_ajustes;
create trigger gastos_drive_ajustes_tocar before update on public.gastos_drive_ajustes
  for each row execute function public.gastos_drive_ajustes_tocar();

-- ---------- Quién puede ----------
do $$
declare t text;
begin
  foreach t in array array['gastos_drive_ajustes', 'gastos_drive_anios', 'gastos_drive_personas', 'gastos_drive'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['gastos_drive_ajustes', 'gastos_drive_anios', 'gastos_drive_personas'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all using ((select public.puede_gestionar_gastos_drive())) with check ((select public.puede_gestionar_gastos_drive()))', t || '_admin', t);
  end loop;
end $$;
grant select on public.gastos_drive_ajustes to authenticated;
grant update (activo) on public.gastos_drive_ajustes to authenticated;
grant select, delete on public.gastos_drive_anios, public.gastos_drive_personas to authenticated;
grant insert (anio, carpeta) on public.gastos_drive_anios to authenticated;
grant update (carpeta) on public.gastos_drive_anios to authenticated;
grant insert (persona, carpeta) on public.gastos_drive_personas to authenticated;
grant update (carpeta) on public.gastos_drive_personas to authenticated;
-- La llave de servicio no recibe sola los permisos de las tablas nuevas (docs/AUDITORIA.md): la copia de seguridad las lee con ella.
grant all on public.gastos_drive_ajustes, public.gastos_drive_anios, public.gastos_drive_personas, public.gastos_drive to service_role;

-- El estado de la copia lo ve quien ve el gasto (la subconsulta pasa por las políticas de `gastos`). Nadie lo escribe directo.
grant select on public.gastos_drive to authenticated;
drop policy if exists gastos_drive_leer on public.gastos_drive;
create policy gastos_drive_leer on public.gastos_drive for select
  using (exists (select 1 from public.gastos g where g.id = gasto_id));

-- ---------- Qué hace falta saber para copiar un comprobante ----------
-- La llama la función de Supabase con la sesión de quien está copiando. Contesta null si el gasto no existe o no es de quien
-- llama (no se distingue: así no se averigua qué gastos hay), y si no, un objeto con lo que la función necesita:
--   { activo: false }                         el interruptor está apagado: no se copia nada
--   { activo: true, listo: false, motivo }    todavía no se puede: borrador, sin comprobante o sin vincular a una rendición
--   { activo: true, listo: true, gasto, autor, persona, anios, rutina, mes_rutina, desde, lugar, de_quien }
-- `persona` es el nombre de la carpeta de quien cargó el gasto (el autor, no quien llama: un admin que copia lo de otra
-- persona lo copia a la carpeta de esa persona); `anios` son las carpetas «Control de Gastos» de cada año; el nombre del viaje
-- sale del título de la actividad (el mismo que muestra la app), y si no hay, del título guardado o del lugar de la rendición.
-- Un viaje va en el mes en que EMPIEZA (`desde`; en una rendición histórica, su propio `desde`).
create or replace function public.gastos_drive_destino(p_gasto uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare g public.gastos; r public.gastos_rendiciones; p public.posts; v_activo boolean;
begin
  select * into g from public.gastos where id = p_gasto;
  if not found or not public.gastos_drive_puede(g.autor) then return null; end if;
  select a.activo into v_activo from public.gastos_drive_ajustes a where a.una;
  if not coalesce(v_activo, false) then return jsonb_build_object('activo', false); end if;
  if g.estado = 'borrador' then return jsonb_build_object('activo', true, 'listo', false, 'motivo', 'borrador'); end if;
  if g.archivo is null then return jsonb_build_object('activo', true, 'listo', false, 'motivo', 'sin-archivo'); end if;
  if g.rendicion_id is null then return jsonb_build_object('activo', true, 'listo', false, 'motivo', 'sin-vincular'); end if;
  select * into r from public.gastos_rendiciones x where x.id = g.rendicion_id;
  if r.post_id is not null then select * into p from public.posts x where x.id = r.post_id; end if;
  return jsonb_build_object(
    'activo', true, 'listo', true,
    'gasto', jsonb_build_object('id', g.id, 'fecha', g.fecha, 'concepto', g.concepto, 'archivo', g.archivo,
                                'archivo_nombre', g.archivo_nombre, 'archivo_tipo', g.archivo_tipo),
    'autor', g.autor,
    'persona', (select pe.carpeta from public.gastos_drive_personas pe where pe.persona = lower(btrim(g.autor))),
    'anios', (select coalesce(jsonb_object_agg(an.anio::text, an.carpeta), '{}'::jsonb) from public.gastos_drive_anios an),
    'rutina', r.rutina_mes is not null,
    'mes_rutina', r.rutina_mes,
    'desde', coalesce(r.desde, p.start_date),
    'lugar', coalesce(nullif(btrim(p.title), ''), nullif(btrim(r.titulo), ''), nullif(btrim(r.lugar), '')),
    'de_quien', null);
end $$;

-- ---------- Anotar cómo salió la copia ----------
-- Solo esta función escribe `gastos_drive`. `copiado` necesita el ID del archivo en Drive; `pendiente` (se va a volver a
-- intentar solo) y `error` (hace falta que alguien arregle algo) necesitan el motivo. Cada llamada suma un intento.
create or replace function public.gastos_drive_marcar(p_gasto uuid, p_estado text, p_drive_id text default null, p_motivo text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare g public.gastos;
begin
  select * into g from public.gastos where id = p_gasto;
  if not found or not public.gastos_drive_puede(g.autor) then
    raise exception 'Ese gasto no se puede tocar' using errcode = 'insufficient_privilege';
  end if;
  if p_estado is null or p_estado not in ('pendiente', 'copiado', 'error') then
    raise exception 'El estado de la copia es pendiente, copiado o error' using errcode = 'check_violation';
  end if;
  if p_estado = 'copiado' and (p_drive_id is null or p_drive_id !~ '^[A-Za-z0-9_-]{10,100}$') then
    raise exception 'Una copia hecha necesita el ID del archivo en Drive' using errcode = 'check_violation';
  end if;
  if p_estado <> 'copiado' and p_motivo is null then
    raise exception 'Una copia que no salió necesita el motivo' using errcode = 'check_violation';
  end if;
  insert into public.gastos_drive as d (gasto_id, estado, drive_id, motivo, intentos, ultimo_intento, copiado_el)
  values (p_gasto, p_estado, case when p_estado = 'copiado' then p_drive_id end, case when p_estado <> 'copiado' then p_motivo end, 1, now(),
          case when p_estado = 'copiado' then now() end)
  on conflict (gasto_id) do update
     set estado = excluded.estado, drive_id = excluded.drive_id, motivo = excluded.motivo,
         intentos = d.intentos + 1, ultimo_intento = now(), copiado_el = excluded.copiado_el;
  return true;
end $$;

-- ---------- Qué comprobantes faltan copiar ----------
-- Los ids (hasta p_limite, los más viejos primero) de los gastos de quien llama (o, para un gestor, de todos) con comprobante,
-- ya confirmados y en una rendición, que no están copiados ni dados por error (un error lo arregla un admin y lo reintenta a mano).
-- La app llama a esto al abrir Gastos y copia de a uno: así lo que falló por un corte se reintenta solo.
create or replace function public.gastos_drive_por_copiar(p_limite integer default 20) returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select g.id
    from public.gastos g
    left join public.gastos_drive d on d.gasto_id = g.id
   where g.archivo is not null and g.estado <> 'borrador' and g.rendicion_id is not null
     and coalesce(d.estado, 'pendiente') = 'pendiente'
     and exists (select 1 from public.gastos_drive_ajustes a where a.una and a.activo)
     and public.gastos_drive_puede(g.autor)
   order by g.creado_el, g.id
   limit greatest(1, least(coalesce(p_limite, 20), 50))
$$;

-- Lo mismo que 27-gastos.sql: las funciones nuevas de `public` se pueden llamar de entrada desde el navegador, así que se les
-- saca el permiso a `anon` y se lo damos a quien tenga sesión; cada una decide adentro quién puede.
revoke execute on function public.puede_gestionar_gastos_drive() from public, anon;
revoke execute on function public.gastos_drive_puede(text) from public, anon;
revoke execute on function public.gastos_drive_destino(uuid) from public, anon;
revoke execute on function public.gastos_drive_marcar(uuid, text, text, text) from public, anon;
revoke execute on function public.gastos_drive_por_copiar(integer) from public, anon;
revoke execute on function public.gastos_drive_ajustes_tocar() from public, anon, authenticated;
grant execute on function public.puede_gestionar_gastos_drive() to authenticated;
grant execute on function public.gastos_drive_puede(text) to authenticated;
grant execute on function public.gastos_drive_destino(uuid) to authenticated;
grant execute on function public.gastos_drive_marcar(uuid, text, text, text) to authenticated;
grant execute on function public.gastos_drive_por_copiar(integer) to authenticated;
