-- ============================================================
-- Gastos, etapa 2: la copia de los comprobantes a Google Drive (28/11/2026)
-- ============================================================
-- Cada comprobante se guarda primero en Toldot (bucket `adjuntos`, `gastos/<id>/<archivo>`); la copia a Drive viene
-- después y la hace la función de Supabase `gastos-drive` (supabase/functions/) con una cuenta de Google que es de la
-- app. La forma de las carpetas y lo decidido: docs/rendicion-gastos/README.md, «Etapa 2».
--
-- Un admin solo le dice a Toldot UNA carpeta, una vez: «Registro». Todo lo demás lo crea la función si falta, con la forma
-- que ya tienen las carpetas: <año> › Control de Gastos › <persona> › NN. Mes › <viaje o «Rutina»>. Por eso esta parte de
-- la base guarda muy poco:
--   - `gastos_drive_ajustes` (una sola fila): el interruptor (`activo`, de fábrica APAGADO: nada se copia hasta que un
--     admin lo prende), desde cuándo se prendió por primera vez (`activo_desde`: lo que se cargó antes no se copia solo) y el ID de la
--     carpeta «Registro» (`registro`, sale del link que pega el admin).
--   - `gastos_drive`: cómo va la copia de cada comprobante (pendiente, copiado o error) y el ID del archivo en Drive.
--
-- Quién puede:
--   - Los ajustes, solo un admin (el fijo o el de rol; Finanzas no): ni leerlos puede otra persona.
--   - `gastos_drive`: lo ve quien ve el gasto (su autor y los gestores), pero NADIE lo escribe directo: lo escribe
--     `gastos_drive_marcar`, que comprueba que quien llama pueda ver ese gasto. Así una persona no se puede marcar un
--     comprobante como «copiado» en una tabla que no es suya ni inventarle un archivo de Drive a otro.
--   - La función de Supabase no usa ninguna llave de servicio: llama a estas funciones con la sesión de quien está
--     copiando, y la base decide. El ID de la carpeta de Drive es privado: no va al repo, solo a esta base.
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
  una          boolean primary key default true check (una),
  activo       boolean not null default false,
  activo_desde timestamptz,
  registro     text,
  cambiado_el  timestamptz not null default now(),
  cambiado_por text default public.mi_correo()
);
insert into public.gastos_drive_ajustes (una) values (true) on conflict do nothing;
alter table public.gastos_drive_ajustes drop constraint if exists gastos_drive_ajustes_forma;
alter table public.gastos_drive_ajustes add constraint gastos_drive_ajustes_forma check (
  registro is null or registro ~ '^[A-Za-z0-9_-]{10,100}$'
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
  and (motivo is null or motivo in ('carpeta', 'permiso', 'limite', 'google', 'rechazado', 'sin-registro', 'sin-nombre',
                                    'sin-fecha', 'sin-archivo', 'muy-grande', 'archivo'))
  and (estado = 'copiado' or motivo is not null)
  and (estado <> 'copiado' or motivo is null)
  and intentos between 0 and 100000
);
create index if not exists gastos_drive_estado on public.gastos_drive (estado) where estado <> 'copiado';

-- Cuándo y quién cambió los ajustes, y desde cuándo está prendido: lo pone la base, no lo escribe nadie.
create or replace function public.gastos_drive_ajustes_tocar() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  new.una := true;
  new.cambiado_el := now();
  new.cambiado_por := public.mi_correo();
  -- Desde cuándo se prendió POR PRIMERA VEZ: apagarlo y volver a prenderlo no lo mueve (así lo que se cargó con la copia apagada
  -- por un rato no se pierde); y nadie lo escribe a mano.
  new.activo_desde := coalesce(old.activo_desde, case when new.activo then now() end);
  return new;
end $$;
drop trigger if exists gastos_drive_ajustes_tocar on public.gastos_drive_ajustes;
create trigger gastos_drive_ajustes_tocar before update on public.gastos_drive_ajustes
  for each row execute function public.gastos_drive_ajustes_tocar();

-- ---------- Quién puede ----------
do $$
declare t text;
begin
  foreach t in array array['gastos_drive_ajustes', 'gastos_drive'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  drop policy if exists gastos_drive_ajustes_admin on public.gastos_drive_ajustes;
  create policy gastos_drive_ajustes_admin on public.gastos_drive_ajustes for all
    using ((select public.puede_gestionar_gastos_drive())) with check ((select public.puede_gestionar_gastos_drive()));
end $$;
grant select on public.gastos_drive_ajustes to authenticated;
grant update (activo, registro) on public.gastos_drive_ajustes to authenticated;
-- La llave de servicio no recibe sola los permisos de las tablas nuevas (docs/AUDITORIA.md): la copia de seguridad las lee con ella.
grant all on public.gastos_drive_ajustes, public.gastos_drive to service_role;

-- El estado de la copia lo ve quien ve el gasto (la subconsulta pasa por las políticas de `gastos`). Nadie lo escribe directo.
grant select on public.gastos_drive to authenticated;
drop policy if exists gastos_drive_leer on public.gastos_drive;
create policy gastos_drive_leer on public.gastos_drive for select
  using (exists (select 1 from public.gastos g where g.id = gasto_id));

-- ---------- Qué hace falta saber para copiar un comprobante ----------
-- La llama la función de Supabase con la sesión de quien está copiando. Contesta null si el gasto no existe o no es de quien
-- llama (no se distingue: así no se averigua qué gastos hay), y si no, un objeto con lo que la función necesita:
--   { activo: false }                         el interruptor está apagado (y quien llama no es admin): no se copia nada
--   { activo, listo: false, motivo }          todavía no se puede: borrador, sin comprobante o sin vincular a una rendición
--   { activo, listo: true, gasto, autor, registro, nombres, rutina, mes_rutina, desde, lugar, destinos, nombre_viaje, de_quien }
-- Un admin recibe todo también con el interruptor apagado (`activo: false`): así puede mirar a dónde iría cada cosa antes
-- de prenderlo. `registro` es la carpeta madre (null si todavía no se cargó). `nombres` son los nombres con los que se busca
-- la carpeta de quien cargó el gasto (el autor, no quien llama): el primero (su nombre de pila) es con el que se crea si no
-- existe; los otros (su apodo, su nombre entero) sirven para reconocer una carpeta que ya está. El nombre del viaje sale del
-- título de la actividad (el mismo que muestra la app), y si no hay, del título guardado o del lugar de la rendición. Un viaje
-- va en el mes en que EMPIEZA (`desde`; en una rendición histórica, su propio `desde`).
-- Un viaje con varios destinos (32-gastos-destinos.sql): `destinos` son los títulos de sus actividades en orden de fechas (vacío si
-- es de un solo lugar; la pieza de Drive los junta con comas y una «y»), `nombre_viaje` el nombre puesto a mano (manda sobre todo
-- lo demás) y `desde` la fecha en que empieza el primero.
create or replace function public.gastos_drive_destino(p_gasto uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare g public.gastos; r public.gastos_rendiciones; p public.posts; m public.members; a public.gastos_drive_ajustes;
        v_nombres jsonb := '[]'::jsonb; c text; v_activo boolean; v_destinos jsonb := '[]'::jsonb; v_desde date;
begin
  select * into g from public.gastos where id = p_gasto;
  if not found or not public.gastos_drive_puede(g.autor) then return null; end if;
  select * into a from public.gastos_drive_ajustes x where x.una;
  v_activo := coalesce(a.activo, false);
  if not v_activo and not public.puede_gestionar_gastos_drive() then return jsonb_build_object('activo', false); end if;
  if g.estado = 'borrador' then return jsonb_build_object('activo', v_activo, 'listo', false, 'motivo', 'borrador'); end if;
  if g.archivo is null then return jsonb_build_object('activo', v_activo, 'listo', false, 'motivo', 'sin-archivo'); end if;
  if g.rendicion_id is null then return jsonb_build_object('activo', v_activo, 'listo', false, 'motivo', 'sin-vincular'); end if;
  select * into r from public.gastos_rendiciones x where x.id = g.rendicion_id;
  if r.post_id is not null then select * into p from public.posts x where x.id = r.post_id; end if;
  select * into m from public.members x where lower(x.email) = lower(btrim(g.autor));
  foreach c in array array[split_part(btrim(coalesce(m.name, '')), ' ', 1), btrim(coalesce(m.nickname, '')), btrim(coalesce(m.name, ''))] loop
    if c is not null and c <> '' and not exists (select 1 from jsonb_array_elements_text(v_nombres) e where lower(e) = lower(c)) then
      v_nombres := v_nombres || to_jsonb(c);
    end if;
  end loop;
  -- Alguien que ya no está en el equipo (o sin nombre cargado): lo que hay antes de la arroba de su correo.
  if jsonb_array_length(v_nombres) = 0 then v_nombres := to_jsonb(array[initcap(split_part(lower(btrim(g.autor)), '@', 1))]); end if;
  -- Los lugares del viaje (si tiene varios): por la fecha en que empieza cada actividad, y a igual fecha, en el orden en que se sumaron.
  select coalesce(jsonb_agg(s.t order by s.f nulls last, s.orden), '[]'::jsonb), min(s.f) into v_destinos, v_desde
    from (select coalesce(nullif(btrim(px.title), ''), nullif(btrim(d.titulo), '')) as t, px.start_date as f, d.creado_el as orden
            from public.gastos_destinos d left join public.posts px on px.id = d.post_id where d.rendicion_id = r.id) s
   where s.t is not null;
  if jsonb_array_length(v_destinos) < 2 then v_destinos := '[]'::jsonb; v_desde := null; end if;
  return jsonb_build_object(
    'activo', v_activo, 'listo', true,
    'gasto', jsonb_build_object('id', g.id, 'fecha', g.fecha, 'concepto', g.concepto, 'archivo', g.archivo,
                                'archivo_nombre', g.archivo_nombre, 'archivo_tipo', g.archivo_tipo),
    'autor', g.autor,
    'registro', a.registro,
    'nombres', v_nombres,
    'rutina', r.rutina_mes is not null,
    'mes_rutina', r.rutina_mes,
    'desde', case when v_desde is not null then least(coalesce(r.desde, p.start_date, v_desde), v_desde) else coalesce(r.desde, p.start_date) end,
    'lugar', coalesce(nullif(btrim(p.title), ''), nullif(btrim(r.titulo), ''), nullif(btrim(r.lugar), '')),
    'destinos', v_destinos,
    'nombre_viaje', nullif(btrim(coalesce(r.nombre, '')), ''),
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
-- Solo cuenta lo que se tocó desde que se prendió el interruptor por primera vez (o lo que ya se intentó y quedó pendiente): lo cargado antes
-- no se copia solo, porque la skill ya lo guardó en Drive y se duplicaría. Con p_anteriores en true entra todo (el botón «Copiar
-- también lo anterior»). La app llama a esto al abrir Gastos y copia de a uno: así lo que falló por un corte se reintenta solo.
create or replace function public.gastos_drive_por_copiar(p_limite integer default 20, p_anteriores boolean default false) returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select g.id
    from public.gastos g
    cross join public.gastos_drive_ajustes a
    left join public.gastos_drive d on d.gasto_id = g.id
   where a.una and a.activo
     and g.archivo is not null and g.estado <> 'borrador' and g.rendicion_id is not null
     and coalesce(d.estado, 'pendiente') = 'pendiente'
     and (d.gasto_id is not null or coalesce(p_anteriores, false) or g.tocado_el >= a.activo_desde)
     and public.gastos_drive_puede(g.autor)
   order by g.creado_el, g.id
   limit greatest(1, least(coalesce(p_limite, 20), 50))
$$;

-- Los gastos que quedaron en «error»: algo que un admin tenía que arreglar (el permiso de la cuenta de Gastos, la carpeta «Registro»…). La app no los vuelve a pedir sola
-- (gastos_drive_por_copiar los deja afuera a propósito: un error que se repite no tiene que insistir en cada apertura), pero un admin los reintenta a mano con el botón
-- «Reintentar» de Administración › Gastos › Copia a Drive (auditoría del 30/11/2026, K1/D30). Solo un admin (el fijo o el de rol; Finanzas no) y con la copia prendida;
-- los intentados hace más tiempo primero, así, si un lote entero vuelve a fallar, el próximo toque sigue con otros (hasta p_limite, 50 como máximo).
create or replace function public.gastos_drive_con_error(p_limite integer default 50) returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select g.id
    from public.gastos g
    join public.gastos_drive d on d.gasto_id = g.id
    cross join public.gastos_drive_ajustes a
   where a.una and a.activo and d.estado = 'error'
     and g.archivo is not null and g.estado <> 'borrador' and g.rendicion_id is not null
     and public.puede_gestionar_gastos_drive()
   order by d.ultimo_intento nulls first, g.id
   limit greatest(1, least(coalesce(p_limite, 50), 50))
$$;

-- Lo mismo que 27-gastos.sql: las funciones nuevas de `public` se pueden llamar de entrada desde el navegador, así que se les
-- saca el permiso a `anon` y se lo damos a quien tenga sesión; cada una decide adentro quién puede.
revoke execute on function public.puede_gestionar_gastos_drive() from public, anon;
revoke execute on function public.gastos_drive_puede(text) from public, anon;
revoke execute on function public.gastos_drive_destino(uuid) from public, anon;
revoke execute on function public.gastos_drive_marcar(uuid, text, text, text) from public, anon;
revoke execute on function public.gastos_drive_por_copiar(integer, boolean) from public, anon;
revoke execute on function public.gastos_drive_con_error(integer) from public, anon;
revoke execute on function public.gastos_drive_ajustes_tocar() from public, anon, authenticated;
grant execute on function public.puede_gestionar_gastos_drive() to authenticated;
grant execute on function public.gastos_drive_puede(text) to authenticated;
grant execute on function public.gastos_drive_destino(uuid) to authenticated;
grant execute on function public.gastos_drive_marcar(uuid, text, text, text) to authenticated;
grant execute on function public.gastos_drive_por_copiar(integer, boolean) to authenticated;
grant execute on function public.gastos_drive_con_error(integer) to authenticated;
