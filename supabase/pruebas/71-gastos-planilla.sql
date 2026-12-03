\set QUIET on
-- ============================================================
-- Gastos, etapa 3: la carga a la planilla (supabase/33-gastos-planilla.sql) (3/12/2026)
-- ============================================================
-- Quién toca el interruptor y el modo (solo un admin), que a «real» solo se pase con una carga de prueba hecha, qué le contesta la base a la función de Supabase
-- cuando pregunta a dónde iría una rendición, cómo se anota una carga (todo lo que se comprueba antes) y cómo se deshace, y que NADIE escriba las tablas directo.
-- Personas, planillas y gastos inventados.
truncate lab.resultados;
truncate public.gastos_planilla_filas, public.gastos_planilla_cargas, public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_planilla_ajustes, public.gastos_drive_ajustes;
insert into public.gastos_planilla_ajustes (una) values (true);
insert into public.gastos_drive_ajustes (una, registro) values (true, 'RegistroDeLaOrg0AbCd');
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';
insert into public.members(email, name, nickname, role) values
  ('benny@team-latam.com', 'Benny', 'benny', 'admin'), ('otra@x.com', 'Otra', 'otra', 'admin'), ('fin@x.com', 'Fina', 'fina', 'finance'),
  ('ana@x.com', 'Ana Pérez', 'anita', 'member'), ('diego@x.com', 'Diego', 'diego', 'member'), ('olga@x.com', 'Olga', 'olga', 'observer');
insert into public.posts (id, title, content, date, start_date, end_date, activity_type, author_name, author_email, participants) values
  ('p1', 'Visita a Rosario', 'C', '2026-11-27', '2026-11-27', '2026-12-02', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('p2', 'Curso en Quito', 'C', '2026-09-20', '2026-09-20', '2026-09-21', 'curso', 'Diego', 'diego@x.com', '[]');
-- 1 aprobada (viaje de Ana, dos gastos aprobados y uno confirmado), 2 abierta (la rutina de Ana), 3 histórica, 4 aprobada pero sin gastos aprobados, 5 aprobada de Diego.
insert into public.gastos_rendiciones (id, autor, post_id, rutina_mes, titulo, estado, aprobada_el, historica) values
  ('a1000000-0000-4000-8000-000000000001', 'ana@x.com', 'p1', null, '', 'aprobada', '2026-12-02 12:00+00', false),
  ('a1000000-0000-4000-8000-000000000002', 'ana@x.com', null, '2026-09-01', 'Rutina de septiembre', 'abierta', null, false),
  ('a1000000-0000-4000-8000-000000000003', 'ana@x.com', null, null, 'Salta (histórica)', 'aprobada', '2026-03-02 12:00+00', true),
  ('a1000000-0000-4000-8000-000000000004', 'ana@x.com', null, null, 'Sin nada aprobado', 'aprobada', '2026-12-02 12:00+00', false),
  ('a1000000-0000-4000-8000-000000000005', 'diego@x.com', 'p2', null, '', 'aprobada', '2026-09-22 12:00+00', false);
insert into public.gastos (id, autor, rendicion_id, estado, fecha, concepto, tipo, creado_el) values
  ('c1000000-0000-4000-8000-000000000001', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'aprobado', '2026-11-27', 'Micro', 'pasaje', '2026-11-28 10:00:00+00'),
  ('c1000000-0000-4000-8000-000000000002', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'aprobado', '2026-12-01', 'Cena', 'comida', '2026-12-01 10:00:00+00'),
  ('c1000000-0000-4000-8000-000000000003', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'confirmado', '2026-12-02', 'Taxi', 'transporte', '2026-12-02 10:00:00+00'),
  ('c1000000-0000-4000-8000-000000000004', 'ana@x.com', 'a1000000-0000-4000-8000-000000000002', 'confirmado', '2026-09-12', 'Cena', 'comida', '2026-09-12 10:00:00+00'),
  ('c1000000-0000-4000-8000-000000000005', 'ana@x.com', 'a1000000-0000-4000-8000-000000000003', 'aprobado', '2026-03-01', 'Peaje', 'transporte', '2026-03-01 10:00:00+00'),
  ('c1000000-0000-4000-8000-000000000006', 'ana@x.com', 'a1000000-0000-4000-8000-000000000004', 'confirmado', '2026-12-01', 'Café', 'comida', '2026-12-01 11:00:00+00'),
  ('c1000000-0000-4000-8000-000000000007', 'diego@x.com', 'a1000000-0000-4000-8000-000000000005', 'aprobado', '2026-09-20', 'Hotel', 'alojamiento', '2026-09-20 10:00:00+00');

-- Llama algo como esa persona y dice qué contestó (o «ERR» y el mensaje); siempre lo deshace. Mismo lenguaje que 71-gastos-drive.sql: varias sentencias se separan con « ;; »,
-- «select» suma su resultado, «!» se hace y no suma, «#» se hace como administrador de la base (para preparar o mirar).
create or replace function lab.llama(quien text, sentencia text) returns text language plpgsql as $$
declare r text; p text; salida text[] := '{}';
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', lab.como(quien)::text, true);
  begin
    foreach p in array string_to_array(sentencia, ' ;; ') loop
      if left(p, 1) = '#' then
        execute 'reset role';
        if substr(p, 2) ~* '^\s*select' then execute substr(p, 2) into r; salida := salida || coalesce(r, '(nulo)'); else execute substr(p, 2); end if;
        execute 'set local role authenticated';
      elsif p ~* '^\s*select' then execute p into r; salida := salida || coalesce(r, '(nulo)');
      elsif left(p, 1) = '!' then execute substr(p, 2);
      else execute p; end if;
    end loop;
    raise exception '#%', array_to_string(salida, '/') using errcode = 'P0001';
  exception when others then
    if sqlerrm like '#%' then r := substr(sqlerrm, 2); else r := 'ERR ' || sqlerrm; end if;
  end;
  execute 'reset role';
  return r;
end $$;

-- Atajos: prender la carga, anotar una carga (rendición n, gastos [n…]), mirar el destino.
create or replace function lab.prender_pl(modo text default 'prueba') returns text language sql as $$
  select '#update public.gastos_planilla_ajustes set activo = true ;; '::text
$$;
create or replace function lab.anota(quien text, previo text default '', rend int default 1, gastos int[] default array[1, 2], modo text default 'prueba',
                                     desde int default 33, hasta int default 34, planilla text default 'PlanillaDeLaPersona01') returns text language sql as $$
  select lab.llama(quien, previo || 'select (public.gastos_planilla_anotar(''a1000000-0000-4000-8000-00000000000' || rend || '''::uuid, ''' || modo || ''', ''' || planilla || ''', ''DIC26'', '
    || desde || ', ' || hasta || ', array[' || (select string_agg('''c1000000-0000-4000-8000-00000000000' || g || '''::uuid', ',') from unnest(gastos) g) || ']::uuid[]) is not null)::text')
$$;
create or replace function lab.destino_pl(quien text, rend int, previo text default '') returns text language sql as $$
  select lab.llama(quien, previo || 'select coalesce(public.gastos_planilla_destino(''a1000000-0000-4000-8000-00000000000' || rend || '''::uuid)::text, ''(sin respuesta)'')')
$$;
-- Una carga hecha de verdad (como administrador de la base), para las pruebas que parten de que ya hay una.
drop routine if exists lab.cargar_hecha(text, boolean);
create or replace procedure lab.cargar_hecha(modo text default 'prueba', deshecha boolean default false) language plpgsql as $$
declare v uuid;
begin
  insert into public.gastos_planilla_cargas (rendicion_id, modo, planilla, solapa, desde_fila, hasta_fila, n, deshecha_el, deshecha_por)
  values ('a1000000-0000-4000-8000-000000000001', modo, 'PlanillaDeLaPersona01', 'DIC26', 33, 34, 2, case when deshecha then now() end, case when deshecha then 'benny@team-latam.com' end) returning id into v;
  insert into public.gastos_planilla_filas (carga_id, gasto_id) values (v, 'c1000000-0000-4000-8000-000000000001'), (v, 'c1000000-0000-4000-8000-000000000002');
end $$;

-- ---------- Los ajustes ----------
select lab.comprobar('ajustes: arrancan APAGADOS, en «prueba», sin fecha y hay una sola fila', $q$select (select activo::text || ':' || modo || ':' || coalesce(activo_desde::text, '-') from public.gastos_planilla_ajustes) || ':' || (select count(*) from public.gastos_planilla_ajustes)$q$, 'false:prueba:-:1');
select lab.comprobar('ajustes: de fábrica (no por lo que se haya hecho antes) apagado y «prueba»', $q$select (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'gastos_planilla_ajustes' and column_name = 'activo') || (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'gastos_planilla_ajustes' and column_name = 'modo')$q$, 'false''prueba''::text');
select lab.comprobar('ajustes: los ve el admin fijo', $q$select lab.llama('benny@team-latam.com', 'select count(*)::text from public.gastos_planilla_ajustes')$q$, '1');
select lab.comprobar('ajustes: los ve una administradora por rol', $q$select lab.llama('otra@x.com', 'select count(*)::text from public.gastos_planilla_ajustes')$q$, '1');
select lab.comprobar('ajustes: Finanzas no los ve', $q$select lab.llama('fin@x.com', 'select count(*)::text from public.gastos_planilla_ajustes')$q$, '0');
select lab.comprobar('ajustes: una integrante no los ve', $q$select lab.llama('ana@x.com', 'select count(*)::text from public.gastos_planilla_ajustes')$q$, '0');
select lab.comprobar('ajustes: una observadora no los ve', $q$select lab.llama('olga@x.com', 'select count(*)::text from public.gastos_planilla_ajustes')$q$, '0');
select lab.comprobar('interruptor: el admin fijo lo prende, y queda quién, cuándo y desde cuándo', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set activo = true ;; select activo::text || '':'' || cambiado_por || '':'' || (activo_desde is not null)::text from public.gastos_planilla_ajustes')$q$, 'true:benny@team-latam.com:true');
select lab.comprobar('interruptor: una administradora por rol también', $q$select lab.llama('otra@x.com', 'update public.gastos_planilla_ajustes set activo = true ;; select cambiado_por from public.gastos_planilla_ajustes')$q$, 'otra@x.com');
select lab.comprobar('interruptor: Finanzas no lo prende (no toca ninguna fila)', $q$select lab.llama('fin@x.com', 'update public.gastos_planilla_ajustes set activo = true ;; #select activo::text from public.gastos_planilla_ajustes')$q$, 'false');
select lab.comprobar('interruptor: una integrante no lo prende', $q$select lab.llama('ana@x.com', 'update public.gastos_planilla_ajustes set activo = true ;; #select activo::text from public.gastos_planilla_ajustes')$q$, 'false');
select lab.comprobar('interruptor: una observadora no lo prende', $q$select lab.llama('olga@x.com', 'update public.gastos_planilla_ajustes set activo = true ;; #select activo::text from public.gastos_planilla_ajustes')$q$, 'false');
select lab.comprobar('interruptor: no se escribe a mano quién lo cambió', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set cambiado_por = ''otro@x.com''')$q$, 'ERR permission denied for table gastos_planilla_ajustes');
select lab.comprobar('interruptor: ni cuándo', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set cambiado_el = now()')$q$, 'ERR permission denied for table gastos_planilla_ajustes');
select lab.comprobar('interruptor: ni desde cuándo está prendido', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set activo_desde = now()')$q$, 'ERR permission denied for table gastos_planilla_ajustes');
select lab.comprobar('interruptor: no se suma otro renglón', $q$select lab.llama('benny@team-latam.com', 'insert into public.gastos_planilla_ajustes (una, activo) values (false, true)')$q$, 'ERR permission denied for table gastos_planilla_ajustes');
select lab.comprobar('interruptor: no se borra', $q$select lab.llama('benny@team-latam.com', 'delete from public.gastos_planilla_ajustes')$q$, 'ERR permission denied for table gastos_planilla_ajustes');
select lab.comprobar('interruptor: la base no deja un segundo renglón (la clave solo puede ser «verdadero»)', $q$select lab.llama('benny@team-latam.com', '#insert into public.gastos_planilla_ajustes (una) values (false)')$q$, 'ERR new row for relation "gastos_planilla_ajustes" violates check constraint "gastos_planilla_ajustes_una_check"');
select lab.comprobar('interruptor: sin sesión (anon) no ve nada ni toca nada', $q$select has_table_privilege('anon', 'public.gastos_planilla_ajustes', 'select')::text || has_table_privilege('anon', 'public.gastos_planilla_ajustes', 'update')::text || has_table_privilege('anon', 'public.gastos_planilla_cargas', 'select')::text || has_table_privilege('anon', 'public.gastos_planilla_filas', 'select')::text$q$, 'falsefalsefalsefalse');
-- «Desde cuándo»: se fija la primera vez que se prende y no se mueve aunque se apague y se vuelva a prender.
update public.gastos_planilla_ajustes set activo = true;
create temp table primera_pl as select activo_desde from public.gastos_planilla_ajustes;
select pg_sleep(0.05);
update public.gastos_planilla_ajustes set activo = false;
select lab.comprobar('desde cuándo: apagarlo no lo borra', $q$select (activo_desde = (select activo_desde from primera_pl))::text from public.gastos_planilla_ajustes$q$, 'true');
select pg_sleep(0.05);
update public.gastos_planilla_ajustes set activo = true;
select lab.comprobar('desde cuándo: volver a prenderlo no lo mueve', $q$select (activo_desde = (select activo_desde from primera_pl))::text from public.gastos_planilla_ajustes$q$, 'true');
truncate public.gastos_planilla_ajustes;
insert into public.gastos_planilla_ajustes (una) values (true);
select lab.comprobar('desde cuándo: apagado desde siempre, no hay fecha (apagarlo no inventa una)', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set activo = false ;; select coalesce(activo_desde::text, ''-'') from public.gastos_planilla_ajustes')$q$, '-');

-- ---------- El modo: «real» solo después de una prueba ----------
select lab.comprobar('modo: sin ninguna carga de prueba no se pasa a «real»', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set modo = ''real''')$q$, 'ERR Para cargar a la planilla de verdad, primero hay que cargar una rendición de prueba');
select lab.comprobar('modo: «real» tampoco con una carga de prueba que se deshizo', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', true) ;; update public.gastos_planilla_ajustes set modo = ''real''')$q$, 'ERR Para cargar a la planilla de verdad, primero hay que cargar una rendición de prueba');
select lab.comprobar('modo: con una carga de prueba hecha, el admin pasa a «real»', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; update public.gastos_planilla_ajustes set modo = ''real'' ;; select modo from public.gastos_planilla_ajustes')$q$, 'real');
select lab.comprobar('modo: una carga «real» sola no alcanza (hace falta la de prueba)', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''real'', false) ;; update public.gastos_planilla_ajustes set modo = ''real''')$q$, 'ERR Para cargar a la planilla de verdad, primero hay que cargar una rendición de prueba');
select lab.comprobar('modo: se puede volver a «prueba» cuando se quiera', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; update public.gastos_planilla_ajustes set modo = ''real'' ;; update public.gastos_planilla_ajustes set modo = ''prueba'' ;; select modo from public.gastos_planilla_ajustes')$q$, 'prueba');
select lab.comprobar('modo: otra cosa que prueba o real no', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_planilla_ajustes set modo = ''otro''')$q$, 'ERR new row for relation "gastos_planilla_ajustes" violates check constraint "gastos_planilla_ajustes_forma"');
select lab.comprobar('modo: una integrante no lo cambia', $q$select lab.llama('ana@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; update public.gastos_planilla_ajustes set modo = ''real'' ;; #select modo from public.gastos_planilla_ajustes')$q$, 'prueba');
select lab.comprobar('modo: Finanzas tampoco', $q$select lab.llama('fin@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; update public.gastos_planilla_ajustes set modo = ''real'' ;; #select modo from public.gastos_planilla_ajustes')$q$, 'prueba');

-- ---------- A dónde iría una rendición ----------
select lab.comprobar('destino: el admin fijo ve la rendición aprobada: lista, con los gastos aprobados en orden de fecha (no el confirmado)', $q$select lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'gastos'$q$, '["c1000000-0000-4000-8000-000000000001", "c1000000-0000-4000-8000-000000000002"]');
select lab.comprobar('destino: lista, con el nombre de pila primero y después el apodo y el nombre entero', $q$select lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'nombres'$q$, '["Ana", "anita", "Ana Pérez"]');
select lab.comprobar('destino: dice quién rinde y que no es una rutina', $q$select (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'autor') || ':' || (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'rutina') || ':' || (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'listo')$q$, 'ana@x.com:false:true');
select lab.comprobar('destino: lleva la carpeta «Registro» de la copia a Drive', $q$select lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'registro'$q$, 'RegistroDeLaOrg0AbCd');
select lab.comprobar('destino: una administradora por rol también', $q$select (lab.destino_pl('otra@x.com', 1)::jsonb ->> 'listo')$q$, 'true');
select lab.comprobar('destino: Finanzas no recibe nada (ni que existe)', $q$select lab.destino_pl('fin@x.com', 1)$q$, '(sin respuesta)');
select lab.comprobar('destino: la autora de la rendición tampoco', $q$select lab.destino_pl('ana@x.com', 1)$q$, '(sin respuesta)');
select lab.comprobar('destino: una observadora tampoco', $q$select lab.destino_pl('olga@x.com', 1)$q$, '(sin respuesta)');
select lab.comprobar('destino: una rendición que no existe, tampoco', $q$select lab.llama('benny@team-latam.com', 'select coalesce(public.gastos_planilla_destino(''a1000000-0000-4000-8000-0000000000ff''::uuid)::text, ''(sin respuesta)'')')$q$, '(sin respuesta)');
select lab.comprobar('destino: una rendición abierta todavía no (sin-aprobar)', $q$select (lab.destino_pl('benny@team-latam.com', 2)::jsonb ->> 'listo') || ':' || (lab.destino_pl('benny@team-latam.com', 2)::jsonb ->> 'motivo')$q$, 'false:sin-aprobar');
select lab.comprobar('destino: una histórica no (ya salió de la planilla)', $q$select (lab.destino_pl('benny@team-latam.com', 3)::jsonb ->> 'motivo')$q$, 'historica');
select lab.comprobar('destino: aprobada pero sin gastos aprobados', $q$select (lab.destino_pl('benny@team-latam.com', 4)::jsonb ->> 'motivo')$q$, 'sin-gastos');
select lab.comprobar('destino: dice cómo está la carga (apagada, en «prueba»)', $q$select (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'activo') || ':' || (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'modo')$q$, 'false:prueba');
select lab.comprobar('destino: aun apagada, un admin recibe todo (para mirar antes de prender)', $q$select (lab.destino_pl('benny@team-latam.com', 5)::jsonb ->> 'listo')$q$, 'true');
select lab.comprobar('destino: «antes» es verdadero si la carga nunca se prendió', $q$select (lab.destino_pl('benny@team-latam.com', 1)::jsonb ->> 'antes')$q$, 'true');
select lab.comprobar('destino: «antes» es falso si se aprobó después de prender la primera vez', $q$select lab.destino_pl('benny@team-latam.com', 1, '#update public.gastos_planilla_ajustes set activo = true ;; #update public.gastos_planilla_ajustes set activo_desde = ''2026-12-01 00:00+00'' where false ;; #update public.gastos_rendiciones set aprobada_el = now() + interval ''1 hour'' where id = ''a1000000-0000-4000-8000-000000000001'' ;; ')::jsonb ->> 'antes'$q$, 'false');
select lab.comprobar('destino: «antes» es verdadero si se aprobó antes de prender', $q$select lab.destino_pl('benny@team-latam.com', 1, '#update public.gastos_planilla_ajustes set activo = true ;; #update public.gastos_rendiciones set aprobada_el = ''2020-01-01 00:00+00'' where id = ''a1000000-0000-4000-8000-000000000001'' ;; ')::jsonb ->> 'antes'$q$, 'true');
select lab.comprobar('destino: sin carpeta «Registro» cargada, viene vacía (la función lo dice)', $q$select lab.destino_pl('benny@team-latam.com', 1, '#update public.gastos_drive_ajustes set registro = null ;; ')::jsonb ->> 'registro' is null$q$, 'true');
select lab.comprobar('destino: lo ya cargado (en el modo de ahora) viene en «cargados»', $q$select lab.destino_pl('benny@team-latam.com', 1, '#call lab.cargar_hecha(''prueba'', false) ;; ')::jsonb ->> 'cargados'$q$, '["c1000000-0000-4000-8000-000000000001", "c1000000-0000-4000-8000-000000000002"]');
select lab.comprobar('destino: una carga hecha en el otro modo no cuenta', $q$select lab.destino_pl('benny@team-latam.com', 1, '#call lab.cargar_hecha(''real'', false) ;; ')::jsonb ->> 'cargados'$q$, '[]');
select lab.comprobar('destino: una carga deshecha no cuenta', $q$select lab.destino_pl('benny@team-latam.com', 1, '#call lab.cargar_hecha(''prueba'', true) ;; ')::jsonb ->> 'cargados'$q$, '[]');
select lab.comprobar('destino: una persona que ya no está en el equipo se busca por lo que hay antes de la arroba', $q$select lab.destino_pl('benny@team-latam.com', 1, '#delete from public.members where email = ''ana@x.com'' ;; ')::jsonb ->> 'nombres'$q$, '["Ana"]');

-- ---------- Las personas con rendiciones ----------
select lab.comprobar('personas: el admin ve a las que rinden (no a las históricas solas), con sus nombres', $q$select lab.llama('benny@team-latam.com', 'select public.gastos_planilla_personas()::text')$q$, '[{"autor": "ana@x.com", "nombres": ["Ana", "anita", "Ana Pérez"]}, {"autor": "diego@x.com", "nombres": ["Diego"]}]');
select lab.comprobar('personas: Finanzas no recibe nada', $q$select lab.llama('fin@x.com', 'select coalesce(public.gastos_planilla_personas()::text, ''(nulo)'')')$q$, '(nulo)');
select lab.comprobar('personas: una integrante tampoco', $q$select lab.llama('ana@x.com', 'select coalesce(public.gastos_planilla_personas()::text, ''(nulo)'')')$q$, '(nulo)');

-- ---------- Anotar una carga ----------
select lab.comprobar('anotar: con la carga apagada no se anota', $q$select lab.anota('benny@team-latam.com')$q$, 'ERR La carga a la planilla está apagada');
select lab.comprobar('anotar: prendida, el admin fijo anota una carga', $q$select lab.anota('benny@team-latam.com', lab.prender_pl())$q$, 'true');
select lab.comprobar('anotar: una administradora por rol también', $q$select lab.anota('otra@x.com', lab.prender_pl())$q$, 'true');
select lab.comprobar('anotar: Finanzas no', $q$select lab.anota('fin@x.com', lab.prender_pl())$q$, 'ERR Solo un administrador carga a la planilla');
select lab.comprobar('anotar: la autora de la rendición tampoco', $q$select lab.anota('ana@x.com', lab.prender_pl())$q$, 'ERR Solo un administrador carga a la planilla');
select lab.comprobar('anotar: una observadora tampoco', $q$select lab.anota('olga@x.com', lab.prender_pl())$q$, 'ERR Solo un administrador carga a la planilla');
select lab.comprobar('anotar: en el modo equivocado no (se carga en «prueba», no en «real»)', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), modo => 'real')$q$, 'ERR Se está cargando en modo prueba, no en real');
select lab.comprobar('anotar: sin modo no', $q$select lab.llama('benny@team-latam.com', lab.prender_pl() || 'select public.gastos_planilla_anotar(''a1000000-0000-4000-8000-000000000001''::uuid, null, ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, array[''c1000000-0000-4000-8000-000000000001'']::uuid[])::text')$q$, 'ERR Se está cargando en modo prueba, no en (nada)');
select lab.comprobar('anotar: una rendición abierta no', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), rend => 2, gastos => array[4])$q$, 'ERR Esa rendición no se puede cargar');
select lab.comprobar('anotar: una histórica no', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), rend => 3, gastos => array[5])$q$, 'ERR Esa rendición no se puede cargar');
select lab.comprobar('anotar: una rendición que no existe no', $q$select lab.llama('benny@team-latam.com', lab.prender_pl() || 'select public.gastos_planilla_anotar(''a1000000-0000-4000-8000-0000000000ff''::uuid, ''prueba'', ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, array[''c1000000-0000-4000-8000-000000000001'']::uuid[])::text')$q$, 'ERR Esa rendición no se puede cargar');
select lab.comprobar('anotar: sin gastos no', $q$select lab.llama('benny@team-latam.com', lab.prender_pl() || 'select public.gastos_planilla_anotar(''a1000000-0000-4000-8000-000000000001''::uuid, ''prueba'', ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, array[]::uuid[])::text')$q$, 'ERR No hay gastos para anotar');
select lab.comprobar('anotar: un gasto de otra rendición no', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), gastos => array[1, 7])$q$, 'ERR Hay un gasto que no es de esa rendición o no está aprobado');
select lab.comprobar('anotar: un gasto que no está aprobado no', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), gastos => array[1, 3], desde => 33, hasta => 34)$q$, 'ERR Hay un gasto que no es de esa rendición o no está aprobado');
select lab.comprobar('anotar: un gasto repetido en la lista no', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), gastos => array[1, 1])$q$, 'ERR Un gasto está repetido');
select lab.comprobar('anotar: no se anota dos veces lo mismo en el mismo modo', $q$select lab.anota('benny@team-latam.com', lab.prender_pl() || '#call lab.cargar_hecha(''prueba'', false) ;; ')$q$, 'ERR Hay un gasto que ya está cargado');
select lab.comprobar('anotar: lo cargado y deshecho se puede volver a cargar', $q$select lab.anota('benny@team-latam.com', lab.prender_pl() || '#call lab.cargar_hecha(''prueba'', true) ;; ')$q$, 'true');
select lab.comprobar('anotar: ni uno solo de los gastos puede estar ya cargado', $q$select lab.anota('benny@team-latam.com', lab.prender_pl() || '#call lab.cargar_hecha(''prueba'', false) ;; ', gastos => array[2], desde => 40, hasta => 40)$q$, 'ERR Hay un gasto que ya está cargado');
select lab.comprobar('anotar: quedan anotados la carga y sus gastos', $q$select lab.llama('benny@team-latam.com', lab.prender_pl() || '#select (public.gastos_planilla_anotar(''a1000000-0000-4000-8000-000000000001''::uuid, ''prueba'', ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, array[''c1000000-0000-4000-8000-000000000001'', ''c1000000-0000-4000-8000-000000000002'']::uuid[]) is not null)::text ;; #select (select count(*) from public.gastos_planilla_cargas)::text || '':'' || (select count(*) from public.gastos_planilla_filas)::text || '':'' || (select solapa || desde_fila || ''-'' || hasta_fila || modo from public.gastos_planilla_cargas)')$q$, 'true/1:2:DIC2633-34prueba');
select lab.comprobar('anotar: queda quién la hizo', $q$select lab.llama('otra@x.com', lab.prender_pl() || '#select (public.gastos_planilla_anotar(''a1000000-0000-4000-8000-000000000001''::uuid, ''prueba'', ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, array[''c1000000-0000-4000-8000-000000000001'']::uuid[]) is not null)::text ;; #select creada_por from public.gastos_planilla_cargas')$q$, 'true/otra@x.com');
select lab.comprobar('anotar: el ID de la planilla tiene que parecer uno (10 a 100 letras y números)', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), planilla => 'corto')$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');
select lab.comprobar('anotar: ni un link entero', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), planilla => 'https://docs.google.com/spreadsheets/d/abcdefghijkl')$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');
select lab.comprobar('anotar: las filas no pueden ser menos que los gastos (2 gastos en 1 fila)', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), desde => 33, hasta => 33)$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');
select lab.comprobar('anotar: ni empezar en la cabecera (fila 1)', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), desde => 1, hasta => 2)$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');
select lab.comprobar('anotar: ni terminar antes de empezar', $q$select lab.anota('benny@team-latam.com', lab.prender_pl(), desde => 34, hasta => 33)$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');

-- ---------- Deshacer ----------
select lab.comprobar('deshacer: el admin marca la carga como deshecha, con quién y cuándo', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; select public.gastos_planilla_deshecha((select id from public.gastos_planilla_cargas))::text ;; #select (deshecha_el is not null)::text || '':'' || deshecha_por from public.gastos_planilla_cargas')$q$, 'true/true:benny@team-latam.com');
select lab.comprobar('deshacer: dos veces, la segunda no hace nada', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; select public.gastos_planilla_deshecha((select id from public.gastos_planilla_cargas))::text ;; select public.gastos_planilla_deshecha((select id from public.gastos_planilla_cargas))::text')$q$, 'true/false');
select lab.comprobar('deshacer: Finanzas no', $q$select lab.llama('fin@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select public.gastos_planilla_deshecha((select id from public.gastos_planilla_cargas))::text')$q$, 'ERR Solo un administrador deshace una carga');
select lab.comprobar('deshacer: una integrante no', $q$select lab.llama('ana@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select public.gastos_planilla_deshecha((select id from public.gastos_planilla_cargas))::text')$q$, 'ERR Solo un administrador deshace una carga');
select lab.comprobar('deshacer: lo que no existe, no (dice que no hizo nada)', $q$select lab.llama('benny@team-latam.com', 'select public.gastos_planilla_deshecha(''a1000000-0000-4000-8000-0000000000ff''::uuid)::text')$q$, 'false');
select lab.comprobar('deshacer: no se puede escribir a mano que se deshizo (ni quién)', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; update public.gastos_planilla_cargas set deshecha_el = now()')$q$, 'ERR permission denied for table gastos_planilla_cargas');
select lab.comprobar('deshacer: la base no deja «deshecha» sin quién', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; #update public.gastos_planilla_cargas set deshecha_el = now()')$q$, 'ERR new row for relation "gastos_planilla_cargas" violates check constraint "gastos_planilla_cargas_forma"');

-- ---------- Quién ve las cargas, y que nadie las escribe directo ----------
select lab.comprobar('cargas: las ve el admin fijo (con sus gastos)', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; select (select count(*) from public.gastos_planilla_cargas)::text || '':'' || (select count(*) from public.gastos_planilla_filas)::text')$q$, '1:2');
select lab.comprobar('cargas: las ve una administradora por rol', $q$select lab.llama('otra@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select count(*)::text from public.gastos_planilla_cargas')$q$, '1');
select lab.comprobar('cargas: Finanzas no las ve', $q$select lab.llama('fin@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select count(*)::text from public.gastos_planilla_cargas')$q$, '0');
select lab.comprobar('cargas: la autora tampoco las ve', $q$select lab.llama('ana@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select (select count(*) from public.gastos_planilla_cargas)::text || (select count(*) from public.gastos_planilla_filas)::text')$q$, '00');
select lab.comprobar('cargas: una observadora tampoco', $q$select lab.llama('olga@x.com', '#call lab.cargar_hecha(''prueba'', false) ;; select count(*)::text from public.gastos_planilla_cargas')$q$, '0');
select lab.comprobar('cargas: ni el admin las escribe directo', $q$select lab.llama('benny@team-latam.com', 'insert into public.gastos_planilla_cargas (rendicion_id, modo, planilla, solapa, desde_fila, hasta_fila, n) values (''a1000000-0000-4000-8000-000000000001'', ''prueba'', ''PlanillaDeLaPersona01'', ''DIC26'', 33, 34, 2)')$q$, 'ERR permission denied for table gastos_planilla_cargas');
select lab.comprobar('cargas: ni las borra', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; delete from public.gastos_planilla_cargas')$q$, 'ERR permission denied for table gastos_planilla_cargas');
select lab.comprobar('filas: ni el admin las escribe directo', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; insert into public.gastos_planilla_filas (carga_id, gasto_id) select id, ''c1000000-0000-4000-8000-000000000007'' from public.gastos_planilla_cargas')$q$, 'ERR permission denied for table gastos_planilla_filas');
select lab.comprobar('filas: ni las borra', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; delete from public.gastos_planilla_filas')$q$, 'ERR permission denied for table gastos_planilla_filas');
select lab.comprobar('borrar un gasto cargado se lleva su marca (la carga queda)', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; #delete from public.gastos where id = ''c1000000-0000-4000-8000-000000000002'' ;; #select (select count(*) from public.gastos_planilla_cargas)::text || '':'' || (select count(*) from public.gastos_planilla_filas)::text')$q$, '1:1');
select lab.comprobar('borrar la rendición se lleva sus cargas', $q$select lab.llama('benny@team-latam.com', '#call lab.cargar_hecha(''prueba'', false) ;; #update public.gastos set rendicion_id = null where rendicion_id = ''a1000000-0000-4000-8000-000000000001'' ;; #delete from public.gastos_rendiciones where id = ''a1000000-0000-4000-8000-000000000001'' ;; #select (select count(*) from public.gastos_planilla_cargas)::text || (select count(*) from public.gastos_planilla_filas)::text')$q$, '00');
select lab.comprobar('funciones: anon no ejecuta ninguna de las nuevas', $q$select (select count(*) from (values ('puede_gestionar_gastos_planilla()'), ('gastos_planilla_destino(uuid)'), ('gastos_planilla_personas()'), ('gastos_planilla_anotar(uuid, text, text, text, integer, integer, uuid[])'), ('gastos_planilla_deshecha(uuid)'), ('gastos_planilla_nombres(text)'), ('gastos_planilla_ajustes_tocar()')) v(f) where has_function_privilege('anon', 'public.' || f, 'execute'))::text$q$, '0');
select lab.comprobar('funciones: el ayudante de nombres no se llama desde el navegador (solo lo usan las demás)', $q$select has_function_privilege('authenticated', 'public.gastos_planilla_nombres(text)', 'execute')::text$q$, 'false');

-- Limpieza, para las pruebas que vienen después.
truncate public.gastos_planilla_filas, public.gastos_planilla_cargas, public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_planilla_ajustes, public.gastos_drive_ajustes;
insert into public.gastos_planilla_ajustes (una) values (true);
insert into public.gastos_drive_ajustes (una) values (true);
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';

\set QUIET off
select n, '  FALLA  ' || nombre || ' — ' || detalle as falla from lab.resultados where esperado <> obtenido order by n;
select count(*) filter (where esperado=obtenido) || ' pasaron, ' ||
       count(*) filter (where esperado<>obtenido) || ' fallaron  (de ' || count(*) || ')' as resultado from lab.resultados;
