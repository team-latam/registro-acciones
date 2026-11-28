\set QUIET on
-- ============================================================
-- Gastos, etapa 2: la copia de los comprobantes a Drive (supabase/31-gastos-drive.sql) (28/11/2026)
-- ============================================================
-- Quién toca el interruptor y la carpeta «Registro» (solo un admin), la forma de lo que se guarda, desde cuándo se copia,
-- quién ve cómo va la copia (quien ve el gasto) y que NADIE la escriba directo; qué le contesta la base a la función de
-- Supabase cuando pregunta a dónde va un comprobante (para cada persona, con Gastos abierto o cerrado, con y sin carpeta
-- cargada, y con qué nombres se busca la carpeta de cada una), cómo se anota el resultado y qué comprobantes faltan copiar.
-- Personas, carpetas y archivos inventados.
truncate lab.resultados;
truncate public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_drive_ajustes;
insert into public.gastos_drive_ajustes (una) values (true);
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';
insert into public.members(email, name, nickname, role) values
  ('benny@team-latam.com', 'Benny', 'benny', 'admin'), ('otra@x.com', 'Otra', 'otra', 'admin'), ('fin@x.com', 'Fina', 'fina', 'finance'),
  ('ana@x.com', 'Ana Pérez', 'anita', 'member'), ('diego@x.com', 'Diego', 'diego', 'member'), ('olga@x.com', 'Olga', 'olga', 'observer'),
  ('maria@x.com', '  María José  Ruiz ', 'mari', 'member');
insert into public.posts (id, title, content, date, start_date, end_date, activity_type, author_name, author_email, participants) values
  ('p1', 'Visita a Lima', 'C', '2026-03-28', '2026-03-28', '2026-03-30', 'visita', 'Benny', 'benny@team-latam.com', '[{"name":"Ana","email":"ana@x.com"}]'),
  ('p2', 'Curso en Quito', 'C', '2026-09-20', '2026-09-20', '2026-09-21', 'curso', 'Diego', 'diego@x.com', '[]');
insert into public.gastos_rendiciones (id, autor, post_id, rutina_mes, titulo, estado, historica, lugar, desde, hasta) values
  ('a1000000-0000-4000-8000-000000000001', 'ana@x.com', 'p1', null, 'Lima (guardado)', 'abierta', false, null, null, null),
  ('a1000000-0000-4000-8000-000000000002', 'ana@x.com', null, '2026-09-01', 'Rutina de septiembre', 'abierta', false, null, null, null),
  ('a1000000-0000-4000-8000-000000000003', 'ana@x.com', null, null, 'Salta (histórica)', 'abierta', true, 'Salta', '2026-02-27', '2026-03-02'),
  ('a1000000-0000-4000-8000-000000000004', 'diego@x.com', 'p2', null, '', 'abierta', false, null, '2026-10-05', null),
  ('a1000000-0000-4000-8000-000000000005', 'ana@x.com', null, null, '', 'abierta', true, null, '2026-01-10', '2026-01-12'),
  ('a1000000-0000-4000-8000-000000000006', 'ana@x.com', null, null, '   ', 'abierta', true, ' Tucumán ', '2026-04-01', '2026-04-02');
-- Todos con comprobante menos el 4; el 3 es un borrador, el 5 está sin vincular. Cada uno con su hora, para saber el orden.
insert into public.gastos (id, autor, rendicion_id, estado, fecha, concepto, tipo, archivo, archivo_nombre, archivo_tipo, creado_el) values
  ('c1000000-0000-4000-8000-000000000001', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'confirmado', '2026-03-30', 'Taxi', 'transporte', 'gastos/c1000000-0000-4000-8000-000000000001/ticket.pdf', 'ticket.pdf', 'application/pdf', '2026-11-01 10:00:01+00'),
  ('c1000000-0000-4000-8000-000000000002', 'ana@x.com', 'a1000000-0000-4000-8000-000000000002', 'confirmado', '2026-09-12', 'Cena', 'comida', 'gastos/c1000000-0000-4000-8000-000000000002/cena.jpg', 'cena.jpg', 'image/jpeg', '2026-11-01 10:00:02+00'),
  ('c1000000-0000-4000-8000-000000000003', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'borrador', null, '', null, 'gastos/c1000000-0000-4000-8000-000000000003/foto.jpg', 'foto.jpg', 'image/jpeg', '2026-11-01 10:00:03+00'),
  ('c1000000-0000-4000-8000-000000000004', 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'confirmado', '2026-03-31', 'Café', 'comida', null, null, null, '2026-11-01 10:00:04+00'),
  ('c1000000-0000-4000-8000-000000000005', 'ana@x.com', null, 'confirmado', '2026-05-05', 'Subte', 'transporte', 'gastos/c1000000-0000-4000-8000-000000000005/subte.png', 'subte.png', 'image/png', '2026-11-01 10:00:05+00'),
  ('c1000000-0000-4000-8000-000000000006', 'diego@x.com', 'a1000000-0000-4000-8000-000000000004', 'confirmado', '2026-10-06', 'Hotel', 'alojamiento', 'gastos/c1000000-0000-4000-8000-000000000006/hotel.pdf', 'hotel.pdf', 'application/pdf', '2026-11-01 10:00:06+00'),
  ('c1000000-0000-4000-8000-000000000007', 'ana@x.com', 'a1000000-0000-4000-8000-000000000003', 'confirmado', '2026-03-01', 'Peaje', 'transporte', 'gastos/c1000000-0000-4000-8000-000000000007/peaje.pdf', 'peaje.pdf', 'application/pdf', '2026-11-01 10:00:07+00'),
  ('c1000000-0000-4000-8000-000000000008', 'ana@x.com', 'a1000000-0000-4000-8000-000000000005', 'confirmado', '2026-01-10', 'Nafta', 'transporte', 'gastos/c1000000-0000-4000-8000-000000000008/nafta.pdf', 'nafta.pdf', 'application/pdf', '2026-11-01 10:00:08+00'),
  ('c1000000-0000-4000-8000-000000000009', 'ana@x.com', 'a1000000-0000-4000-8000-000000000006', 'confirmado', '2026-04-01', 'Empanadas', 'comida', 'gastos/c1000000-0000-4000-8000-000000000009/emp.pdf', 'emp.pdf', 'application/pdf', '2026-11-01 10:00:09+00');

-- Llama algo como esa persona y dice qué contestó (o «ERR» y el mensaje); siempre lo deshace. Varias sentencias se separan
-- con « ;; »: las que empiezan con «select» suman su resultado (separados por «/»), las que empiezan con «!» se hacen y no
-- suman, las que empiezan con «#» se hacen como administrador de la base (para preparar o mirar), el resto se hace como esa persona.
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

-- Atajos para no repetir los mismos ID y los mismos pasos.
create or replace function lab.prender() returns text language sql as $$ select '#update public.gastos_drive_ajustes set activo = true'::text $$;
create or replace function lab.destino(quien text, gasto text, previo text default '') returns text language sql as $$
  select lab.llama(quien, previo || 'select coalesce(public.gastos_drive_destino(''c1000000-0000-4000-8000-00000000000' || gasto || '''::uuid)::text, ''(sin respuesta)'')')
$$;

-- ---------- Los ajustes: el interruptor y la carpeta «Registro» ----------
select lab.comprobar('ajustes: el interruptor arranca APAGADO, sin fecha y sin carpeta, y hay una sola fila', $q$select (select activo::text || ':' || coalesce(activo_desde::text, '-') || ':' || coalesce(registro, '-') from public.gastos_drive_ajustes) || '/' || (select count(*) from public.gastos_drive_ajustes)$q$, 'false:-:-/1');
select lab.comprobar('ajustes: de fábrica (no por lo que se haya hecho antes): apagado y la clave en verdadero', $q$select (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'gastos_drive_ajustes' and column_name = 'activo') || '/' || (select column_default from information_schema.columns where table_schema = 'public' and table_name = 'gastos_drive_ajustes' and column_name = 'una')$q$, 'false/true');
select lab.comprobar('ajustes: los ve el admin fijo', $q$select lab.llama('benny@team-latam.com', 'select count(*)::text from public.gastos_drive_ajustes')$q$, '1');
select lab.comprobar('ajustes: los ve una administradora por rol', $q$select lab.llama('otra@x.com', 'select count(*)::text from public.gastos_drive_ajustes')$q$, '1');
select lab.comprobar('ajustes: Finanzas no los ve', $q$select lab.llama('fin@x.com', 'select count(*)::text from public.gastos_drive_ajustes')$q$, '0');
select lab.comprobar('ajustes: una integrante no los ve', $q$select lab.llama('ana@x.com', 'select count(*)::text from public.gastos_drive_ajustes')$q$, '0');
select lab.comprobar('ajustes: una observadora no los ve', $q$select lab.llama('olga@x.com', 'select count(*)::text from public.gastos_drive_ajustes')$q$, '0');
select lab.comprobar('interruptor: el admin fijo lo prende, y queda quién, cuándo y desde cuándo', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set activo = true ;; select activo::text || '':'' || cambiado_por || '':'' || (cambiado_el > now() - interval ''1 minute'')::text || '':'' || (activo_desde > now() - interval ''1 minute'')::text from public.gastos_drive_ajustes')$q$, 'true:benny@team-latam.com:true:true');
select lab.comprobar('interruptor: una administradora por rol también', $q$select lab.llama('otra@x.com', 'update public.gastos_drive_ajustes set activo = true ;; select cambiado_por from public.gastos_drive_ajustes')$q$, 'otra@x.com');
select lab.comprobar('interruptor: Finanzas no lo prende (no toca ninguna fila)', $q$select lab.llama('fin@x.com', 'update public.gastos_drive_ajustes set activo = true ;; #select activo::text from public.gastos_drive_ajustes')$q$, 'false');
select lab.comprobar('interruptor: una integrante no lo prende', $q$select lab.llama('ana@x.com', 'update public.gastos_drive_ajustes set activo = true ;; #select activo::text from public.gastos_drive_ajustes')$q$, 'false');
select lab.comprobar('interruptor: una observadora no lo prende', $q$select lab.llama('olga@x.com', 'update public.gastos_drive_ajustes set activo = true ;; #select activo::text from public.gastos_drive_ajustes')$q$, 'false');
select lab.comprobar('interruptor: no se escribe a mano quién lo cambió', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set cambiado_por = ''otro@x.com''')$q$, 'ERR permission denied for table gastos_drive_ajustes');
select lab.comprobar('interruptor: ni cuándo', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set cambiado_el = now()')$q$, 'ERR permission denied for table gastos_drive_ajustes');
select lab.comprobar('interruptor: ni desde cuándo está prendido', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set activo_desde = now()')$q$, 'ERR permission denied for table gastos_drive_ajustes');
select lab.comprobar('interruptor: no se suma otro renglón', $q$select lab.llama('benny@team-latam.com', 'insert into public.gastos_drive_ajustes (una, activo) values (false, true)')$q$, 'ERR permission denied for table gastos_drive_ajustes');
select lab.comprobar('interruptor: no se borra', $q$select lab.llama('benny@team-latam.com', 'delete from public.gastos_drive_ajustes')$q$, 'ERR permission denied for table gastos_drive_ajustes');
select lab.comprobar('interruptor: la base no deja un segundo renglón (la clave solo puede ser «verdadero»)', $q$select lab.llama('benny@team-latam.com', '#insert into public.gastos_drive_ajustes (una) values (false)')$q$, 'ERR new row for relation "gastos_drive_ajustes" violates check constraint "gastos_drive_ajustes_una_check"');
select lab.comprobar('interruptor: ni repetir el único', $q$select lab.llama('benny@team-latam.com', '#insert into public.gastos_drive_ajustes (una) values (true)')$q$, 'ERR duplicate key value violates unique constraint "gastos_drive_ajustes_pkey"');
select lab.comprobar('interruptor: sin sesión (anon) no lo ve ni lo toca', $q$select has_table_privilege('anon', 'public.gastos_drive_ajustes', 'select')::text || has_table_privilege('anon', 'public.gastos_drive_ajustes', 'update')::text$q$, 'falsefalse');
-- «Desde cuándo»: se fija la primera vez que se prende y no se mueve aunque se apague y se vuelva a prender.
update public.gastos_drive_ajustes set activo = true;
create temp table primera as select activo_desde from public.gastos_drive_ajustes;
select pg_sleep(0.05);
update public.gastos_drive_ajustes set activo = false;
select lab.comprobar('desde cuándo: apagarlo no lo borra', $q$select (activo_desde = (select activo_desde from primera))::text from public.gastos_drive_ajustes$q$, 'true');
select pg_sleep(0.05);
update public.gastos_drive_ajustes set activo = true;
select lab.comprobar('desde cuándo: volver a prenderlo no lo mueve', $q$select (activo_desde = (select activo_desde from primera))::text from public.gastos_drive_ajustes$q$, 'true');
select lab.comprobar('desde cuándo: está en la fecha de la primera vez, y es anterior a la última vez que se tocó', $q$select (activo_desde < cambiado_el)::text from public.gastos_drive_ajustes$q$, 'true');
truncate public.gastos_drive_ajustes;
insert into public.gastos_drive_ajustes (una) values (true);
select lab.comprobar('desde cuándo: apagado desde siempre, no hay fecha (apagarlo no inventa una)', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set activo = false ;; select coalesce(activo_desde::text, ''sin fecha'') from public.gastos_drive_ajustes')$q$, 'sin fecha');
-- La carpeta «Registro»
select lab.comprobar('registro: el admin fijo la carga', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''RegistroDeLaOrg0AbCd'' ;; select registro from public.gastos_drive_ajustes')$q$, 'RegistroDeLaOrg0AbCd');
select lab.comprobar('registro: una administradora por rol también', $q$select lab.llama('otra@x.com', 'update public.gastos_drive_ajustes set registro = ''RegistroDeLaOrg0AbCd'' ;; select registro from public.gastos_drive_ajustes')$q$, 'RegistroDeLaOrg0AbCd');
select lab.comprobar('registro: Finanzas no la carga', $q$select lab.llama('fin@x.com', 'update public.gastos_drive_ajustes set registro = ''RegistroDeLaOrg0AbCd'' ;; #select coalesce(registro, ''-'') from public.gastos_drive_ajustes')$q$, '-');
select lab.comprobar('registro: una integrante no la carga', $q$select lab.llama('ana@x.com', 'update public.gastos_drive_ajustes set registro = ''RegistroDeLaOrg0AbCd'' ;; #select coalesce(registro, ''-'') from public.gastos_drive_ajustes')$q$, '-');
select lab.comprobar('registro: una observadora no la carga', $q$select lab.llama('olga@x.com', 'update public.gastos_drive_ajustes set registro = ''RegistroDeLaOrg0AbCd'' ;; #select coalesce(registro, ''-'') from public.gastos_drive_ajustes')$q$, '-');
select lab.comprobar('registro: un ID de 10 letras sí', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''abcdefghij'' ;; select registro from public.gastos_drive_ajustes')$q$, 'abcdefghij');
select lab.comprobar('registro: uno de 9 no', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''abcdefghi''')$q$, 'ERR new row for relation "gastos_drive_ajustes" violates check constraint "gastos_drive_ajustes_forma"');
select lab.comprobar('registro: uno de 100 sí', $q$select lab.llama('benny@team-latam.com', format('update public.gastos_drive_ajustes set registro = %L ;; select char_length(registro)::text from public.gastos_drive_ajustes', repeat('a', 100)))$q$, '100');
select lab.comprobar('registro: uno de 101 no', $q$select lab.llama('benny@team-latam.com', format('update public.gastos_drive_ajustes set registro = %L', repeat('a', 101)))$q$, 'ERR new row for relation "gastos_drive_ajustes" violates check constraint "gastos_drive_ajustes_forma"');
select lab.comprobar('registro: un link entero no es un ID', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''https://drive.google.com/drive/folders/abcdefghijkl''')$q$, 'ERR new row for relation "gastos_drive_ajustes" violates check constraint "gastos_drive_ajustes_forma"');
select lab.comprobar('registro: con un espacio no', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''abcde fghijk''')$q$, 'ERR new row for relation "gastos_drive_ajustes" violates check constraint "gastos_drive_ajustes_forma"');
select lab.comprobar('registro: se puede sacar (nulo)', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive_ajustes set registro = ''abcdefghij'' ;; update public.gastos_drive_ajustes set registro = null ;; select coalesce(registro, ''sin carpeta'') from public.gastos_drive_ajustes')$q$, 'sin carpeta');
-- De acá en adelante: la carpeta cargada y la copia apagada.
update public.gastos_drive_ajustes set registro = 'RegistroDeLaOrg0AbCd';

-- ---------- A dónde va un comprobante (lo que le contesta la base a la función) ----------
-- Hasta acá no se prendió nada: la copia está apagada y «Registro» cargada.
select lab.comprobar('destino: con el interruptor apagado, quien no es admin no recibe nada que copiar', $q$select lab.destino('ana@x.com', '1')$q$, '{"activo": false}');
select lab.comprobar('destino: Finanzas tampoco (no es admin de esto)', $q$select lab.destino('fin@x.com', '1')$q$, '{"activo": false}');
select lab.comprobar('destino: apagado, el gasto de otra persona, ni eso: no hay respuesta', $q$select lab.destino('diego@x.com', '1')$q$, '(sin respuesta)');
select lab.comprobar('destino: un gasto que no existe no tiene respuesta', $q$select lab.llama('ana@x.com', 'select coalesce(public.gastos_drive_destino(''c1000000-0000-4000-8000-0000000000ff'')::text, ''(sin respuesta)'')')$q$, '(sin respuesta)');
select lab.comprobar('destino: sin decir qué gasto, tampoco', $q$select lab.llama('ana@x.com', 'select coalesce(public.gastos_drive_destino(null)::text, ''(sin respuesta)'')')$q$, '(sin respuesta)');
select lab.comprobar('destino: un admin sí ve todo aunque esté apagado (para mirar a dónde iría antes de prender), y dice que está apagado',
  $q$select (lab.destino('benny@team-latam.com', '1')::jsonb ->> 'activo') || ':' || (lab.destino('benny@team-latam.com', '1')::jsonb ->> 'listo') || ':' || (lab.destino('otra@x.com', '1')::jsonb ->> 'lugar')$q$, 'false:true:Visita a Lima');
select lab.comprobar('destino: encendido, un viaje de una actividad de la Agenda, con todo lo que necesita la función',
  $q$select (lab.destino('ana@x.com', '1', lab.prender() || ' ;; ')::jsonb = $j${"autor": "ana@x.com", "desde": "2026-03-28", "gasto": {"id": "c1000000-0000-4000-8000-000000000001", "fecha": "2026-03-30", "archivo": "gastos/c1000000-0000-4000-8000-000000000001/ticket.pdf", "concepto": "Taxi", "archivo_tipo": "application/pdf", "archivo_nombre": "ticket.pdf"}, "lugar": "Visita a Lima", "destinos": [], "nombre_viaje": null, "listo": true, "activo": true, "rutina": false, "nombres": ["Ana", "anita", "Ana Pérez"], "registro": "RegistroDeLaOrg0AbCd", "de_quien": null, "mes_rutina": null}$j$::jsonb)::text$q$,
  'true');
select lab.comprobar('destino: la rutina del mes, con su mes y sin fecha de inicio',
  $q$select (lab.destino('ana@x.com', '2', lab.prender() || ' ;; ')::jsonb = $j${"autor": "ana@x.com", "desde": null, "gasto": {"id": "c1000000-0000-4000-8000-000000000002", "fecha": "2026-09-12", "archivo": "gastos/c1000000-0000-4000-8000-000000000002/cena.jpg", "concepto": "Cena", "archivo_tipo": "image/jpeg", "archivo_nombre": "cena.jpg"}, "lugar": "Rutina de septiembre", "destinos": [], "nombre_viaje": null, "listo": true, "activo": true, "rutina": true, "nombres": ["Ana", "anita", "Ana Pérez"], "registro": "RegistroDeLaOrg0AbCd", "de_quien": null, "mes_rutina": "2026-09-01"}$j$::jsonb)::text$q$,
  'true');
select lab.comprobar('destino: un borrador todavía no', $q$select lab.destino('ana@x.com', '3', lab.prender() || ' ;; ')$q$, '{"listo": false, "activo": true, "motivo": "borrador"}');
select lab.comprobar('destino: uno sin comprobante todavía no', $q$select lab.destino('ana@x.com', '4', lab.prender() || ' ;; ')$q$, '{"listo": false, "activo": true, "motivo": "sin-archivo"}');
select lab.comprobar('destino: uno sin vincular a una rendición todavía no', $q$select lab.destino('ana@x.com', '5', lab.prender() || ' ;; ')$q$, '{"listo": false, "activo": true, "motivo": "sin-vincular"}');
select lab.comprobar('destino: un borrador sin comprobante dice borrador (primero lo primero)', $q$select lab.destino('ana@x.com', '3', lab.prender() || ' ;; #update public.gastos set archivo = null, archivo_nombre = null, archivo_tipo = null where id = ''c1000000-0000-4000-8000-000000000003'' ;; ')$q$, '{"listo": false, "activo": true, "motivo": "borrador"}');
select lab.comprobar('destino: una rendición histórica lleva su propio comienzo, y su título', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000007'')) ->> ''desde'') || ''|'' || ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000007'')) ->> ''lugar'')')$q$, '2026-02-27|Salta (histórica)');
select lab.comprobar('destino: sin título guardado, el lugar de la rendición (sin espacios de más)', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000009'')) ->> ''lugar''')$q$, 'Tucumán');
select lab.comprobar('destino: sin título ni lugar, no hay nombre', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select coalesce((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000008'')) ->> ''lugar'', ''(nulo)'')')$q$, '(nulo)');
select lab.comprobar('destino: si la rendición tiene su comienzo, gana al de la actividad', $q$select lab.llama('diego@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000006'')) ->> ''desde''')$q$, '2026-10-05');
select lab.comprobar('destino: el título de la actividad gana al guardado en la rendición', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''lugar''')$q$, 'Visita a Lima');
select lab.comprobar('destino: si borran la actividad, queda el título que guardó la rendición', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #delete from public.posts where id = ''p1'' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''lugar'') || ''|'' || coalesce((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''desde'', ''(nulo)'')')$q$, 'Lima (guardado)|(nulo)');
select lab.comprobar('destino: un administrador pregunta por un gasto de Ana y recibe los nombres de ANA, no los suyos', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) -> ''nombres'')::text || ''|'' || ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''autor'')')$q$, '["Ana", "anita", "Ana Pérez"]|ana@x.com');
select lab.comprobar('destino: una administradora por rol también lo ve', $q$select lab.llama('otra@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''autor''')$q$, 'ana@x.com');
select lab.comprobar('destino: Finanzas también', $q$select lab.llama('fin@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''autor''')$q$, 'ana@x.com');
select lab.comprobar('destino: Diego no ve el gasto de Ana', $q$select lab.destino('diego@x.com', '1', lab.prender() || ' ;; ')$q$, '(sin respuesta)');
select lab.comprobar('destino: una observadora tampoco', $q$select lab.destino('olga@x.com', '1', lab.prender() || ' ;; ')$q$, '(sin respuesta)');
select lab.comprobar('destino: Diego sí ve el suyo', $q$select lab.llama('diego@x.com', lab.prender() || ' ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000006'')) ->> ''listo''')$q$, 'true');
-- Una sesión sin correo (o sin sesión de verdad) no recibe nada.
select lab.comprobar('sin correo: una sesión sin correo no recibe nada del destino', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; !select set_config(''request.jwt.claims'', ''{"role": "authenticated"}'', true) ;; select coalesce(public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')::text, ''(sin respuesta)'')')$q$, '(sin respuesta)');
select lab.comprobar('sin correo: ni puede anotar la copia de un gasto', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; !select set_config(''request.jwt.claims'', ''{"role": "authenticated"}'', true) ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('sin correo: ni ve qué falta copiar', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; !select set_config(''request.jwt.claims'', ''{"role": "authenticated"}'', true) ;; select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '0');
-- Los nombres con los que se busca la carpeta de cada persona.
select lab.comprobar('nombres: si el nombre, el apodo y el correo dicen lo mismo, es uno solo (sin repetir)', $q$select lab.llama('diego@x.com', lab.prender() || ' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000006'')) -> ''nombres'')::text')$q$, '["Diego"]');
select lab.comprobar('nombres: el de pila primero, después el apodo y el nombre entero, sin espacios de más', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; #update public.gastos set autor = ''maria@x.com'' where id = ''c1000000-0000-4000-8000-000000000001'' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) -> ''nombres'')::text')$q$, '["María", "mari", "María José  Ruiz"]');
select lab.comprobar('nombres: alguien que ya no está en el equipo: lo que hay antes de la arroba del correo, con mayúscula', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; #update public.gastos set autor = ''ex.miembro@x.com'' where id = ''c1000000-0000-4000-8000-000000000001'' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) -> ''nombres'')::text')$q$, '["Ex.Miembro"]');
select lab.comprobar('nombres: el correo del autor se busca sin mayúsculas', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; #update public.gastos set autor = ''Ana@X.com'' where id = ''c1000000-0000-4000-8000-000000000001'' ;; select ((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) -> ''nombres'' ->> 0)')$q$, 'Ana');
-- «Registro»
select lab.comprobar('registro: sin la carpeta cargada, la respuesta lo dice con un nulo', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #update public.gastos_drive_ajustes set registro = null ;; select coalesce((public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''registro'', ''(sin carpeta)'')')$q$, '(sin carpeta)');
-- Con Gastos cerrado al equipo: un admin y Finanzas siguen; la integrante, no.
select lab.comprobar('destino: con Gastos cerrado al equipo, Ana ya no recibe respuesta', $q$select lab.destino('ana@x.com', '1', lab.prender() || ' ;; #insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; ')$q$, '(sin respuesta)');
select lab.comprobar('destino: …el admin sí', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; #insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''listo''')$q$, 'true');
select lab.comprobar('destino: …y Finanzas también', $q$select lab.llama('fin@x.com', lab.prender() || ' ;; #insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select (public.gastos_drive_destino(''c1000000-0000-4000-8000-000000000001'')) ->> ''listo''')$q$, 'true');
-- Con el interruptor encendido, las respuestas de arriba dependen de él: apagado, vuelve el «no hay nada que copiar».
select lab.comprobar('destino: se apaga y Ana deja de recibir qué copiar', $q$select lab.destino('ana@x.com', '1', lab.prender() || ' ;; #update public.gastos_drive_ajustes set activo = false ;; ')$q$, '{"activo": false}');

-- ---------- Anotar cómo salió ----------
select lab.comprobar('marcar: copiado, con su ID de Drive', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text ;; select estado || '':'' || drive_id || '':'' || coalesce(motivo, ''-'') || '':'' || intentos || '':'' || (copiado_el is not null)::text || '':'' || (ultimo_intento is not null)::text from public.gastos_drive')$q$, 'true/copiado:ArchivoEnDrive0001:-:1:true:true');
select lab.comprobar('marcar: pendiente, con su motivo (y sin ID de archivo aunque venga uno)', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'', ''ArchivoEnDrive0001'', ''limite'')::text ;; select estado || '':'' || coalesce(drive_id, ''-'') || '':'' || motivo || '':'' || (copiado_el is null)::text from public.gastos_drive')$q$, 'true/pendiente:-:limite:true');
select lab.comprobar('marcar: error, con su motivo', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''error'', null, ''permiso'')::text ;; select estado || '':'' || motivo from public.gastos_drive')$q$, 'true/error:permiso');
select lab.comprobar('marcar: copiado no lleva motivo aunque venga uno', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'', ''google'')::text ;; select coalesce(motivo, ''-'') from public.gastos_drive')$q$, 'true/-');
select lab.comprobar('marcar: cada vez suma un intento', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'', null, ''google'')::text ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'', null, ''limite'')::text ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text ;; select intentos::text from public.gastos_drive')$q$, 'true/true/true/3');
select lab.comprobar('marcar: hay una sola fila por gasto', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'', null, ''google'')::text ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'', null, ''google'')::text ;; select count(*)::text from public.gastos_drive')$q$, 'true/true/1');
select lab.comprobar('marcar: un estado que no existe', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''listo'', null, ''google'')::text')$q$, 'ERR El estado de la copia es pendiente, copiado o error');
select lab.comprobar('marcar: sin estado', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', null, null, ''google'')::text')$q$, 'ERR El estado de la copia es pendiente, copiado o error');
select lab.comprobar('marcar: copiado sin ID de archivo', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'')::text')$q$, 'ERR Una copia hecha necesita el ID del archivo en Drive');
select lab.comprobar('marcar: copiado con un ID que no tiene la forma', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''corto'')::text')$q$, 'ERR Una copia hecha necesita el ID del archivo en Drive');
select lab.comprobar('marcar: copiado con un ID con espacios', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''un id con espacios'')::text')$q$, 'ERR Una copia hecha necesita el ID del archivo en Drive');
select lab.comprobar('marcar: un ID de 10 letras sí', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''abcdefghij'')::text')$q$, 'true');
select lab.comprobar('marcar: uno de 9 no', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''abcdefghi'')::text')$q$, 'ERR Una copia hecha necesita el ID del archivo en Drive');
select lab.comprobar('marcar: uno de 100 sí', $q$select lab.llama('ana@x.com', format('select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', %L)::text', repeat('a', 100)))$q$, 'true');
select lab.comprobar('marcar: uno de 101 no', $q$select lab.llama('ana@x.com', format('select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', %L)::text', repeat('a', 101)))$q$, 'ERR Una copia hecha necesita el ID del archivo en Drive');
select lab.comprobar('marcar: pendiente sin motivo', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''pendiente'')::text')$q$, 'ERR Una copia que no salió necesita el motivo');
select lab.comprobar('marcar: error sin motivo', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''error'')::text')$q$, 'ERR Una copia que no salió necesita el motivo');
select lab.comprobar('marcar: un motivo que no explica la pantalla', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''error'', null, ''Google dijo que ana@example.org no puede'')::text')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('marcar: cada motivo conocido entra', $q$select string_agg(lab.llama('ana@x.com', format('select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''error'', null, %L)::text', m)), ',') from unnest(array['carpeta','permiso','limite','google','rechazado','sin-registro','sin-nombre','sin-fecha','sin-archivo','muy-grande','archivo']) m$q$, 'true,true,true,true,true,true,true,true,true,true,true');
select lab.comprobar('marcar: el gasto de otra persona no se toca', $q$select lab.llama('diego@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('marcar: una observadora tampoco', $q$select lab.llama('olga@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('marcar: un gasto que no existe', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-0000000000ff'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('marcar: sin decir qué gasto', $q$select lab.llama('ana@x.com', 'select public.gastos_drive_marcar(null, ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('marcar: un admin marca el gasto de Ana', $q$select lab.llama('benny@team-latam.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'true');
select lab.comprobar('marcar: una administradora por rol también', $q$select lab.llama('otra@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'true');
select lab.comprobar('marcar: Finanzas también', $q$select lab.llama('fin@x.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'true');
select lab.comprobar('marcar: con Gastos cerrado al equipo, Ana no', $q$select lab.llama('ana@x.com', '#insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'ERR Ese gasto no se puede tocar');
select lab.comprobar('marcar: …y un admin sí', $q$select lab.llama('benny@team-latam.com', '#insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'')::text')$q$, 'true');
select lab.comprobar('marcar: si se borra el gasto, se borra su estado de copia', $q$select lab.llama('benny@team-latam.com', 'select public.gastos_drive_marcar(''c1000000-0000-4000-8000-000000000004'', ''error'', null, ''sin-archivo'')::text ;; #delete from public.gastos where id = ''c1000000-0000-4000-8000-000000000004'' ;; #select count(*)::text from public.gastos_drive')$q$, 'true/0');

-- ---------- Quién ve cómo va la copia, y que nadie la escriba directo ----------
insert into public.gastos_drive (gasto_id, estado, drive_id, copiado_el) values
  ('c1000000-0000-4000-8000-000000000001', 'copiado', 'ArchivoEnDrive0001', now());
insert into public.gastos_drive (gasto_id, estado, motivo) values
  ('c1000000-0000-4000-8000-000000000006', 'pendiente', 'google');
select lab.comprobar('ver: Ana ve el estado de lo suyo, no lo de Diego', $q$select lab.llama('ana@x.com', 'select string_agg(gasto_id::text, '','' order by gasto_id) from public.gastos_drive')$q$, 'c1000000-0000-4000-8000-000000000001');
select lab.comprobar('ver: Diego ve lo suyo, no lo de Ana', $q$select lab.llama('diego@x.com', 'select string_agg(gasto_id::text, '','' order by gasto_id) from public.gastos_drive')$q$, 'c1000000-0000-4000-8000-000000000006');
select lab.comprobar('ver: el admin fijo ve todo', $q$select lab.llama('benny@team-latam.com', 'select count(*)::text from public.gastos_drive')$q$, '2');
select lab.comprobar('ver: una administradora por rol también', $q$select lab.llama('otra@x.com', 'select count(*)::text from public.gastos_drive')$q$, '2');
select lab.comprobar('ver: Finanzas también', $q$select lab.llama('fin@x.com', 'select count(*)::text from public.gastos_drive')$q$, '2');
select lab.comprobar('ver: una observadora no ve nada', $q$select lab.llama('olga@x.com', 'select count(*)::text from public.gastos_drive')$q$, '0');
select lab.comprobar('ver: con Gastos cerrado al equipo, Ana no ve nada', $q$select lab.llama('ana@x.com', '#insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select count(*)::text from public.gastos_drive')$q$, '0');
select lab.comprobar('ver: …y un admin sigue viendo todo', $q$select lab.llama('benny@team-latam.com', '#insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select count(*)::text from public.gastos_drive')$q$, '2');
select lab.comprobar('escribir directo: Ana no inserta', $q$select lab.llama('ana@x.com', 'insert into public.gastos_drive (gasto_id, estado, motivo) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'')')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: ni se marca su propio comprobante como copiado', $q$select lab.llama('ana@x.com', 'update public.gastos_drive set estado = ''copiado'', drive_id = ''ArchivoInventado1'', copiado_el = now(), motivo = null')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: no borra', $q$select lab.llama('ana@x.com', 'delete from public.gastos_drive')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: el admin fijo tampoco inserta', $q$select lab.llama('benny@team-latam.com', 'insert into public.gastos_drive (gasto_id, estado, motivo) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'')')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: ni cambia', $q$select lab.llama('benny@team-latam.com', 'update public.gastos_drive set motivo = ''google''')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: ni borra', $q$select lab.llama('benny@team-latam.com', 'delete from public.gastos_drive')$q$, 'ERR permission denied for table gastos_drive');
select lab.comprobar('escribir directo: sin sesión (anon) no toca nada', $q$select has_table_privilege('anon', 'public.gastos_drive', 'select')::text || has_table_privilege('anon', 'public.gastos_drive', 'insert')::text$q$, 'falsefalse');
select lab.comprobar('forma: un ID de archivo que no tiene la forma de uno de Drive, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, drive_id, copiado_el) values (''c1000000-0000-4000-8000-000000000002'', ''copiado'', ''corto'', now())')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: ni uno con espacios', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, drive_id, copiado_el) values (''c1000000-0000-4000-8000-000000000002'', ''copiado'', ''un id con espacios'', now())')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: copiado sin ID, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, copiado_el) values (''c1000000-0000-4000-8000-000000000002'', ''copiado'', now())')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: un ID sin estado copiado, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, motivo, drive_id) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'', ''ArchivoEnDrive0001'')')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: copiado sin fecha de copia, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, drive_id) values (''c1000000-0000-4000-8000-000000000002'', ''copiado'', ''ArchivoEnDrive0001'')')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: una fecha de copia sin estado copiado, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, motivo, copiado_el) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'', now())')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: pendiente sin motivo, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'')')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: copiado con motivo, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, drive_id, copiado_el, motivo) values (''c1000000-0000-4000-8000-000000000002'', ''copiado'', ''ArchivoEnDrive0001'', now(), ''google'')')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: un estado que no existe, no', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, motivo) values (''c1000000-0000-4000-8000-000000000002'', ''hecho'', ''google'')')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: los intentos, de 0 a 100000', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, motivo, intentos) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'', 100001)')$q$, 'ERR new row for relation "gastos_drive" violates check constraint "gastos_drive_forma"');
select lab.comprobar('forma: …y con 100000 sí', $q$select lab.llama('otra@x.com', '#insert into public.gastos_drive (gasto_id, estado, motivo, intentos) values (''c1000000-0000-4000-8000-000000000002'', ''pendiente'', ''google'', 100000) ;; #select intentos::text from public.gastos_drive where gasto_id = ''c1000000-0000-4000-8000-000000000002''')$q$, '100000');
delete from public.gastos_drive where gasto_id = 'c1000000-0000-4000-8000-000000000002';

-- ---------- Qué comprobantes faltan copiar ----------
-- Los de Ana con comprobante, ya confirmados y en una rendición, son el 1, 2, 7, 8 y 9 (el 3 es un borrador, el 4 no tiene
-- comprobante y el 5 está sin vincular); el de Diego, el 6. Todos se crearon el 1/11/2026, bastante antes de que se prendiera.
delete from public.gastos_drive;
select lab.comprobar('faltan: con el interruptor apagado, ninguno', $q$select lab.llama('ana@x.com', 'select count(*)::text from public.gastos_drive_por_copiar()')$q$, '0');
select lab.comprobar('faltan: encendido, lo cargado ANTES no se copia solo (la skill ya lo guardó en Drive)', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar()')$q$, '0');
select lab.comprobar('faltan: …ni siquiera con el límite más grande', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(50)')$q$, '0');
select lab.comprobar('faltan: con «copiar también lo anterior», los de Ana, del más viejo al más nuevo',
  $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '001,002,007,008,009');
select lab.comprobar('faltan: Diego solo ve los suyos', $q$select lab.llama('diego@x.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '006');
select lab.comprobar('faltan: el admin ve los de todos, en orden', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '001,002,006,007,008,009');
select lab.comprobar('faltan: Finanzas también', $q$select lab.llama('fin@x.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '001,002,006,007,008,009');
select lab.comprobar('faltan: una administradora por rol también', $q$select lab.llama('otra@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '6');
select lab.comprobar('faltan: una observadora, ninguno', $q$select lab.llama('olga@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '0');
select lab.comprobar('faltan: «lo anterior» con la copia apagada sigue siendo ninguno', $q$select lab.llama('ana@x.com', 'select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '0');
select lab.comprobar('faltan: un borrador con comprobante no cuenta (el 3)', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, true) f where right(f::text, 3) = ''003''')$q$, '0');
select lab.comprobar('faltan: uno sin comprobante no cuenta (el 4)', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, true) f where right(f::text, 3) = ''004''')$q$, '0');
select lab.comprobar('faltan: uno sin vincular no cuenta (el 5)', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, true) f where right(f::text, 3) = ''005''')$q$, '0');
-- Lo que se toca DESPUÉS de prender sí entra solo.
select lab.comprobar('faltan: uno que se confirmó o se tocó después de prender entra solo', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #update public.gastos set tocado_el = now() + interval ''1 minute'' where id = ''c1000000-0000-4000-8000-000000000002'' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar() f')$q$, '002');
select lab.comprobar('faltan: …y uno tocado justo en el momento de prender también', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #update public.gastos set tocado_el = (select activo_desde from public.gastos_drive_ajustes) where id = ''c1000000-0000-4000-8000-000000000002'' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar() f')$q$, '002');
select lab.comprobar('faltan: …pero uno tocado un instante ANTES de prender, no', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #update public.gastos set tocado_el = (select activo_desde from public.gastos_drive_ajustes) - interval ''1 second'' where id = ''c1000000-0000-4000-8000-000000000002'' ;; select count(*)::text from public.gastos_drive_por_copiar()')$q$, '0');
select lab.comprobar('faltan: uno que ya se intentó y quedó pendiente (un corte) sigue en la lista, aunque sea de antes', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #insert into public.gastos_drive (gasto_id, estado, motivo) values (''c1000000-0000-4000-8000-000000000001'', ''pendiente'', ''limite'') ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar() f')$q$, '001');
select lab.comprobar('faltan: uno ya copiado sale de la lista', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #insert into public.gastos_drive (gasto_id, estado, drive_id, copiado_el) values (''c1000000-0000-4000-8000-000000000001'', ''copiado'', ''ArchivoEnDrive0001'', now()) ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '002,007,008,009');
select lab.comprobar('faltan: uno con error (lo arregla un admin) sale de la lista aun con «lo anterior»', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #insert into public.gastos_drive (gasto_id, estado, motivo) values (''c1000000-0000-4000-8000-000000000001'', ''error'', ''permiso'') ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(20, true) f')$q$, '002,007,008,009');
select lab.comprobar('faltan: el límite, de a uno', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(1, true) f')$q$, '001');
select lab.comprobar('faltan: el límite, de a dos', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select string_agg(right(f::text, 3), '','') from public.gastos_drive_por_copiar(2, true) f')$q$, '001,002');
select lab.comprobar('faltan: un límite de cero se toma como uno', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(0, true)')$q$, '1');
select lab.comprobar('faltan: un límite negativo también', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(-5, true)')$q$, '1');
select lab.comprobar('faltan: sin límite se toman hasta 20', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(null, true)')$q$, '5');
select lab.comprobar('faltan: «lo anterior» sin decir nada (nulo) se toma como que no', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(20, null)')$q$, '0');
select lab.comprobar('faltan: con Gastos cerrado al equipo, Ana ninguno', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '0');
select lab.comprobar('faltan: …el admin sigue viéndolos', $q$select lab.llama('benny@team-latam.com', lab.prender() || ' ;; #insert into public.app_config(key, value) values (''preferences'', ''{"gastos": {"abierto": false}}'') ;; select count(*)::text from public.gastos_drive_por_copiar(20, true)')$q$, '6');
-- Con más de 50, el tope es 50 aunque pidan más.
insert into public.gastos (autor, rendicion_id, estado, fecha, concepto, tipo, archivo, archivo_nombre, archivo_tipo)
  select 'ana@x.com', 'a1000000-0000-4000-8000-000000000001', 'confirmado', '2026-03-30', 'Extra ' || n, 'comida', 'gastos/extra-' || n || '/x.pdf', 'x.pdf', 'application/pdf' from generate_series(1, 60) n;
select lab.comprobar('faltan: pidiendo 500, vienen 50', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(500, true)')$q$, '50');
select lab.comprobar('faltan: pidiendo 50, vienen 50', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(50, true)')$q$, '50');
select lab.comprobar('faltan: pidiendo 49, vienen 49', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; select count(*)::text from public.gastos_drive_por_copiar(49, true)')$q$, '49');
select lab.comprobar('faltan: lo nuevo (cargado después de prender) también tiene el tope de 50', $q$select lab.llama('ana@x.com', lab.prender() || ' ;; #update public.gastos set tocado_el = now() + interval ''1 minute'' where concepto like ''Extra %'' ;; select count(*)::text from public.gastos_drive_por_copiar(500)')$q$, '50');
delete from public.gastos where concepto like 'Extra %';

-- ---------- Quién puede llamar a cada función, y qué permisos tiene cada tabla ----------
select lab.comprobar('permisos: sin sesión (anon) no llama a ninguna función', $q$select string_agg(has_function_privilege('anon', f, 'execute')::text, ',') from unnest(array['public.puede_gestionar_gastos_drive()', 'public.gastos_drive_puede(text)', 'public.gastos_drive_destino(uuid)', 'public.gastos_drive_marcar(uuid, text, text, text)', 'public.gastos_drive_por_copiar(integer, boolean)']) f$q$, 'false,false,false,false,false');
select lab.comprobar('permisos: quien tiene sesión sí llama a las cinco', $q$select string_agg(has_function_privilege('authenticated', f, 'execute')::text, ',') from unnest(array['public.puede_gestionar_gastos_drive()', 'public.gastos_drive_puede(text)', 'public.gastos_drive_destino(uuid)', 'public.gastos_drive_marcar(uuid, text, text, text)', 'public.gastos_drive_por_copiar(integer, boolean)']) f$q$, 'true,true,true,true,true');
select lab.comprobar('permisos: el disparador del interruptor no se llama de afuera', $q$select has_function_privilege('authenticated', 'public.gastos_drive_ajustes_tocar()', 'execute')::text || ',' || has_function_privilege('anon', 'public.gastos_drive_ajustes_tocar()', 'execute')::text$q$, 'false,false');
select lab.comprobar('permisos: la llave de servicio alcanza las dos tablas (la copia de seguridad las lee)', $q$select string_agg(has_table_privilege('service_role', t, 'select')::text, ',') from unnest(array['public.gastos_drive_ajustes', 'public.gastos_drive']) t$q$, 'true,true');
select lab.comprobar('permisos: las dos tablas tienen la seguridad por filas encendida', $q$select string_agg(relrowsecurity::text, ',' order by relname) from pg_class where relname in ('gastos_drive_ajustes', 'gastos_drive') and relnamespace = 'public'::regnamespace$q$, 'true,true');
select lab.comprobar('permisos: las funciones que deciden quién ve son de la base (security definer, sin ruta de búsqueda)', $q$select string_agg(p.proname || ':' || p.prosecdef::text || ':' || coalesce(array_to_string(p.proconfig, ''), ''), ',' order by p.proname) from pg_proc p where p.proname in ('gastos_drive_destino', 'gastos_drive_marcar', 'gastos_drive_por_copiar', 'gastos_drive_puede')$q$, 'gastos_drive_destino:true:search_path="",gastos_drive_marcar:true:search_path="",gastos_drive_por_copiar:true:search_path="",gastos_drive_puede:true:search_path=""');
select lab.comprobar('permisos: ya no existen las tablas de carpetas por año y por persona (la carpeta es una sola, «Registro»)', $q$select count(*)::text from pg_tables where schemaname = 'public' and tablename in ('gastos_drive_anios', 'gastos_drive_personas')$q$, '0');

-- Limpieza, para las pruebas que vienen después.
truncate public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_drive_ajustes;
insert into public.gastos_drive_ajustes (una) values (true);
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';

\set QUIET off
select n, '  FALLA  ' || nombre || ' — ' || detalle as falla from lab.resultados where esperado <> obtenido order by n;
select count(*) filter (where esperado=obtenido) || ' pasaron, ' ||
       count(*) filter (where esperado<>obtenido) || ' fallaron  (de ' || count(*) || ')' as resultado from lab.resultados;
