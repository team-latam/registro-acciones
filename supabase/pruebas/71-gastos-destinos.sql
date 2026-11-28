\set QUIET on
-- ============================================================
-- Gastos · viajes con varios destinos (supabase/32-gastos-destinos.sql) (28/11/2026)
-- ============================================================
-- Sumar otro destino a una rendición (con y sin rendición propia de esa actividad, con tres destinos, y todo lo que se
-- rechaza), sacarlo, el nombre puesto a mano, quién ve y quién escribe los destinos, que un gasto solo pueda ser de un destino
-- de SU rendición, qué pasa al borrar la rendición o la actividad, y lo que le contesta la base a la copia a Drive. Personas,
-- lugares y plata inventados.
truncate lab.resultados;
truncate public.gastos_destinos, public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_drive_ajustes;
insert into public.gastos_drive_ajustes (una, activo) values (true, true);
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';
insert into public.members(email, name, nickname, role) values
  ('benny@team-latam.com', 'Benny', 'benny', 'admin'), ('otra@x.com', 'Otra', 'otra', 'admin'), ('fin@x.com', 'Fina', 'fina', 'finance'),
  ('ana@x.com', 'Ana Pérez', 'anita', 'member'), ('diego@x.com', 'Diego', 'diego', 'member'), ('olga@x.com', 'Olga', 'olga', 'observer');
insert into public.posts (id, title, content, date, start_date, end_date, activity_type, author_name, author_email, participants) values
  ('g1', 'Visita a Guayaquil', 'C', '2026-11-16', '2026-11-16', '2026-11-18', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g2', 'Visita a Montañita', 'C', '2026-11-19', '2026-11-19', '2026-11-22', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g3', 'Visita a Quito', 'C', '2026-11-23', '2026-11-23', '2026-11-24', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g4', 'Visita a Cuenca', 'C', '2026-11-25', '2026-11-25', '2026-11-26', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g5', 'Curso en Lima', 'C', '2026-10-01', '2026-10-01', '2026-10-02', 'curso', 'Diego', 'diego@x.com', '[]'),
  ('g6', 'Visita a Salta', 'C', '2026-11-10', '2026-11-10', '2026-11-12', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g7', 'Visita a Jujuy', 'C', '2026-11-05', '2026-11-05', '2026-11-07', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g8', 'Visita a Loja', 'C', '2026-11-28', '2026-11-28', '2026-11-29', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g9', 'Congreso en Bogotá', 'C', '2026-09-01', '2026-09-01', '2026-09-02', 'congreso', 'Benny', 'benny@team-latam.com', '[]'),
  ('g10', 'Visita a Ambato', 'C', '2026-12-01', '2026-12-01', '2026-12-02', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g11', 'Visita a Riobamba', 'C', '2026-12-03', '2026-12-03', '2026-12-04', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g12', 'Visita a Latacunga', 'C', '2026-12-05', '2026-12-05', '2026-12-06', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g13', 'Visita a Ibarra', 'C', '2026-12-05', '2026-12-05', '2026-12-06', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g14', 'Visita a Tulcán', 'C', '2026-12-07', '2026-12-07', '2026-12-08', 'visita', 'Ana', 'ana@x.com', '[]'),
  ('g15', 'Curso en Cuenca', 'C', '2026-10-10', '2026-10-10', '2026-10-11', 'curso', 'Diego', 'diego@x.com', '[{"name":"Ana","email":"ana@x.com"}]'),
  ('pr', 'Rutina de noviembre', 'C', '2026-11-02', '2026-11-02', '2026-11-02', 'rutina', 'Ana', 'ana@x.com', '[]');
-- R1 Guayaquil, R2 Montañita (con un cambio de moneda), R3 Quito vacía, R4 de Diego, R5 rutina, R6 mandada, R7 un viaje ya unido
-- (Salta y Jujuy), R8 del admin, R10 mandada, R11 con un gasto aprobado, R12 con un total rápido, R13 un viaje ya unido (Ibarra y Tulcán).
insert into public.gastos_rendiciones (id, autor, post_id, rutina_mes, titulo, estado, total_manual) values
  ('d1000000-0000-4000-8000-000000000001', 'ana@x.com', 'g1', null, 'Visita a Guayaquil', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000002', 'ana@x.com', 'g2', null, 'Visita a Montañita', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000003', 'ana@x.com', 'g3', null, 'Visita a Quito', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000004', 'diego@x.com', 'g5', null, 'Curso en Lima', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000005', 'ana@x.com', null, '2026-11-01', '', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000006', 'ana@x.com', 'g4', null, 'Visita a Cuenca', 'enviada', '{}'),
  ('d1000000-0000-4000-8000-000000000007', 'ana@x.com', 'g6', null, 'Visita a Salta', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000008', 'benny@team-latam.com', 'g9', null, 'Congreso en Bogotá', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000009', 'otra@x.com', 'g9', null, 'Congreso en Bogotá', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000010', 'ana@x.com', 'g10', null, 'Visita a Ambato', 'enviada', '{}'),
  ('d1000000-0000-4000-8000-000000000011', 'ana@x.com', 'g11', null, 'Visita a Riobamba', 'abierta', '{}'),
  ('d1000000-0000-4000-8000-000000000012', 'ana@x.com', 'g12', null, 'Visita a Latacunga', 'abierta', '{"USD": 10}'),
  ('d1000000-0000-4000-8000-000000000013', 'ana@x.com', 'g13', null, 'Visita a Ibarra', 'abierta', '{}');
insert into public.gastos_destinos (id, rendicion_id, autor, post_id, titulo, creado_el) values
  ('f1000000-0000-4000-8000-000000000701', 'd1000000-0000-4000-8000-000000000007', 'ana@x.com', 'g6', 'Visita a Salta', '2026-11-01 10:00+00'),
  ('f1000000-0000-4000-8000-000000000702', 'd1000000-0000-4000-8000-000000000007', 'ana@x.com', 'g7', 'Visita a Jujuy', '2026-11-01 11:00+00'),
  ('f1000000-0000-4000-8000-000000001301', 'd1000000-0000-4000-8000-000000000013', 'ana@x.com', 'g13', 'Visita a Ibarra', '2026-11-02 10:00+00'),
  ('f1000000-0000-4000-8000-000000001302', 'd1000000-0000-4000-8000-000000000013', 'ana@x.com', 'g14', 'Visita a Tulcán', '2026-11-02 11:00+00');
insert into public.gastos (id, autor, rendicion_id, estado, fecha, concepto, tipo, monto, rendido_monto, archivo, archivo_nombre, archivo_tipo) values
  ('c2000000-0000-4000-8000-000000000001', 'ana@x.com', 'd1000000-0000-4000-8000-000000000001', 'confirmado', '2026-11-16', 'Pasaje', 'pasaje', 400, 400, 'gastos/c2000000-0000-4000-8000-000000000001/p.pdf', 'p.pdf', 'application/pdf'),
  ('c2000000-0000-4000-8000-000000000002', 'ana@x.com', 'd1000000-0000-4000-8000-000000000001', 'confirmado', '2026-11-16', 'Hotel Guayaquil', 'alojamiento', 120, 120, null, null, null),
  ('c2000000-0000-4000-8000-000000000003', 'ana@x.com', 'd1000000-0000-4000-8000-000000000002', 'confirmado', '2026-11-19', 'Bus', 'transporte', 18, 18, null, null, null),
  ('c2000000-0000-4000-8000-000000000004', 'ana@x.com', 'd1000000-0000-4000-8000-000000000002', 'confirmado', '2026-11-19', 'Hotel Montañita', 'alojamiento', 95, 95, null, null, null),
  ('c2000000-0000-4000-8000-000000000005', 'ana@x.com', 'd1000000-0000-4000-8000-000000000011', 'aprobado', '2026-12-03', 'Taxi', 'transporte', 10, 10, null, null, null),
  ('c2000000-0000-4000-8000-000000000006', 'ana@x.com', 'd1000000-0000-4000-8000-000000000007', 'confirmado', '2026-11-10', 'Vuelo', 'pasaje', 300, 300, 'gastos/c2000000-0000-4000-8000-000000000006/v.pdf', 'v.pdf', 'application/pdf'),
  ('c2000000-0000-4000-8000-000000000007', 'ana@x.com', 'd1000000-0000-4000-8000-000000000013', 'confirmado', '2026-12-05', 'Cena', 'comida', 40, 40, 'gastos/c2000000-0000-4000-8000-000000000007/c.pdf', 'c.pdf', 'application/pdf'),
  ('c2000000-0000-4000-8000-000000000008', 'diego@x.com', 'd1000000-0000-4000-8000-000000000004', 'confirmado', '2026-10-01', 'Taxi', 'transporte', 9, 9, null, null, null);
update public.gastos set destino_id = 'f1000000-0000-4000-8000-000000000701' where id = 'c2000000-0000-4000-8000-000000000006';
update public.gastos set destino_id = 'f1000000-0000-4000-8000-000000001301' where id = 'c2000000-0000-4000-8000-000000000007';
insert into public.gastos_cambios (id, rendicion_id, autor, fecha, entregado_moneda, entregado_monto, recibido_moneda, recibido_monto) values
  ('cc000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000002', 'ana@x.com', '2026-11-19', 'USD', 100, 'COP', 390000);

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

-- Atajos: la rendición n, el gasto n, y los pasos más repetidos.
create or replace function lab.rd(n integer) returns text language sql as $$ select 'd1000000-0000-4000-8000-' || lpad(n::text, 12, '0') $$;
create or replace function lab.gx(n integer) returns text language sql as $$ select 'c2000000-0000-4000-8000-' || lpad(n::text, 12, '0') $$;
-- Suma el destino `post` a la rendición n (devuelve cuántos gastos pasaron) y sigue con lo que se pida después (« ;; select … »).
create or replace function lab.sumar(quien text, rend integer, post text, despues text default '') returns text language sql as $$
  select lab.llama(quien, format('select (public.gastos_destino_sumar(%L::uuid, %L)->>''movidos'')', lab.rd(rend), post) || despues)
$$;
-- La sentencia que saca el destino de esa actividad de la rendición n.
create or replace function lab.sacar_sql(rend integer, post text) returns text language sql as $$
  select format('select public.gastos_destino_sacar(%L::uuid, (select id from public.gastos_destinos where rendicion_id = %L::uuid and post_id = %L))::text', lab.rd(rend), lab.rd(rend), post)
$$;
create or replace function lab.cuantos(rend integer) returns text language sql as $$
  select format('select count(*)::text from public.gastos_destinos where rendicion_id = %L', lab.rd(rend))
$$;

-- ---------- Sumar el segundo destino, con la rendición de esa actividad ----------
select lab.comprobar('sumar: Montañita se junta con Guayaquil; pasan 2 gastos, quedan 2 destinos y la rendición de Montañita ya no está', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; %s ;; select count(*)::text from public.gastos_rendiciones where id = %L', lab.cuantos(1), lab.rd(2)))$q$, '2/2/0');
select lab.comprobar('sumar: cada gasto queda con el destino de su visita (los que ya estaban y los que pasaron)', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; select string_agg(g.concepto || '':'' || coalesce(d.titulo, ''todo''), '', '' order by g.concepto) from public.gastos g left join public.gastos_destinos d on d.id = g.destino_id where g.rendicion_id = %L', lab.rd(1)))$q$, '2/Bus:Visita a Montañita, Hotel Guayaquil:Visita a Guayaquil, Hotel Montañita:Visita a Montañita, Pasaje:Visita a Guayaquil');
select lab.comprobar('sumar: el cambio de moneda de Montañita pasa al viaje', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; select count(*)::text from public.gastos_cambios where rendicion_id = %L', lab.rd(1)))$q$, '2/1');
select lab.comprobar('sumar: una actividad sin rendición propia no pasa nada (0 gastos), y los de la rendición quedan con su visita', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; %s ;; select count(*)::text from public.gastos where rendicion_id = %L and destino_id is not null', lab.cuantos(1), lab.rd(1)))$q$, '0/2/2');
select lab.comprobar('sumar: el primer destino y el nuevo tienen el título de su actividad', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; select string_agg(titulo, '', '' order by titulo) from public.gastos_destinos where rendicion_id = %L', lab.rd(1)))$q$, '0/Visita a Guayaquil, Visita a Loja');
select lab.comprobar('sumar: se pueden sumar tres destinos (Guayaquil, Montañita y Loja)', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; select public.gastos_destino_sumar(%L::uuid, ''g8'')->>''movidos'' ;; %s', lab.rd(1), lab.cuantos(1)))$q$, '2/0/3');
select lab.comprobar('sumar: desde el viaje ya unido de Ibarra y Tulcán se suma otro y quedan tres (se junta la rendición vacía de Quito)', $q$select lab.sumar('ana@x.com', 13, 'g3', format(' ;; %s', lab.cuantos(13)))$q$, '0/3');
select lab.comprobar('sumar: la rendición del viaje queda con el mismo dueño y sigue abierta', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; select autor || '':'' || estado from public.gastos_rendiciones where id = %L', lab.rd(1)))$q$, '2/ana@x.com:abierta');
select lab.comprobar('sumar: también una rendición observada se puede juntar y seguir', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; select estado from public.gastos_rendiciones where id = %L', lab.rd(1)))$q$, '0/abierta');
select lab.comprobar('sumar: con la rendición observada también se puede', $q$select lab.llama('ana@x.com', format('#update public.gastos_rendiciones set estado = ''observada'' where id = %L ;; select public.gastos_destino_sumar(%L::uuid, ''g8'')->>''movidos''', lab.rd(1), lab.rd(1)))$q$, '0');
select lab.comprobar('sumar: el admin fijo puede sumar una actividad en la que no participó, en SU rendición', $q$select lab.sumar('benny@team-latam.com', 8, 'g5', format(' ;; %s', lab.cuantos(8)))$q$, '0/2');

select lab.comprobar('abrir: pedir la rendición de una actividad que ya es destino de un viaje devuelve la del viaje (no abre otra)', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sumar(%L::uuid, ''g2'')->>''movidos'' ;; select (public.gastos_rendicion_abrir(''g2'') = %L::uuid)::text ;; select count(*)::text from public.gastos_rendiciones where autor = ''ana@x.com'' and post_id = ''g2''', lab.rd(1), lab.rd(1)))$q$, '2/true/0');
select lab.comprobar('abrir: el primer destino del viaje también devuelve el viaje', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sumar(%L::uuid, ''g8'')->>''movidos'' ;; select (public.gastos_rendicion_abrir(''g8'') = %L::uuid)::text', lab.rd(1), lab.rd(1)))$q$, '0/true');
select lab.comprobar('abrir: una actividad que no es de ningún viaje unido abre la suya como siempre', $q$select lab.llama('ana@x.com', format('select (public.gastos_rendicion_abrir(''g2'') = %L::uuid)::text', lab.rd(2)))$q$, 'true');

-- ---------- Lo que se rechaza al sumar ----------
select lab.comprobar('sumar: la rendición de otra persona no', $q$select lab.sumar('ana@x.com', 4, 'g2')$q$, 'ERR Esa rendición no es tuya');
select lab.comprobar('sumar: ni un admin sobre la rendición de otra persona', $q$select lab.sumar('benny@team-latam.com', 1, 'g2')$q$, 'ERR Esa rendición no es tuya');
select lab.comprobar('sumar: una observadora no tiene los gastos abiertos', $q$select lab.sumar('olga@x.com', 1, 'g2')$q$, 'ERR Los gastos no están abiertos para tu cuenta');
select lab.comprobar('sumar: una rendición ya mandada no', $q$select lab.sumar('ana@x.com', 6, 'g2')$q$, 'ERR Esa rendición ya se mandó');
select lab.comprobar('sumar: la rutina del mes no tiene destinos', $q$select lab.sumar('ana@x.com', 5, 'g2')$q$, 'ERR Solo un viaje de una actividad puede tener varios destinos');
select lab.comprobar('sumar: no se suma una rutina', $q$select lab.sumar('ana@x.com', 1, 'pr')$q$, 'ERR Los gastos de rutina van a la rutina del mes');
select lab.comprobar('sumar: una actividad que no existe no', $q$select lab.sumar('ana@x.com', 1, 'zz')$q$, 'ERR Esa actividad no existe');
select lab.comprobar('sumar: una actividad en la que no participó no', $q$select lab.sumar('ana@x.com', 1, 'g5')$q$, 'ERR Solo podés sumar actividades en las que participaste');
select lab.comprobar('sumar: la misma actividad de la rendición no (ya es el primer destino)', $q$select lab.sumar('ana@x.com', 1, 'g1')$q$, 'ERR Ese destino ya está en este viaje');
select lab.comprobar('sumar: el mismo destino dos veces no', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; select public.gastos_destino_sumar(%L::uuid, ''g2'')::text', lab.rd(1)))$q$, 'ERR Ese destino ya está en este viaje');
select lab.comprobar('sumar: si la rendición de esa actividad ya se mandó, no se junta', $q$select lab.sumar('ana@x.com', 1, 'g10')$q$, 'ERR La rendición de esa actividad ya se mandó');
select lab.comprobar('sumar: ni si tiene gastos aprobados', $q$select lab.sumar('ana@x.com', 1, 'g11')$q$, 'ERR La rendición de esa actividad tiene gastos aprobados');
select lab.comprobar('sumar: ni si tiene un total rápido', $q$select lab.sumar('ana@x.com', 1, 'g12')$q$, 'ERR La rendición de esa actividad tiene un total rápido: borralo antes de juntarla');
select lab.comprobar('sumar: el primer destino de otro viaje con varios destinos no se suma al revés', $q$select lab.sumar('ana@x.com', 1, 'g13')$q$, 'ERR Ese destino ya es parte de otro viaje con varios destinos');
select lab.comprobar('sumar: ni un destino sumado a otro viaje', $q$select lab.sumar('ana@x.com', 1, 'g14')$q$, 'ERR Ese destino ya es parte de otro viaje con varios destinos');
select lab.comprobar('sumar: sin sesión no hay quién', $q$select lab.llama('nadie@x.com', format('select public.gastos_destino_sumar(%L::uuid, ''g2'')::text', lab.rd(1)))$q$, 'ERR Los gastos no están abiertos para tu cuenta');
select lab.comprobar('sumar: si algo falla no queda nada a medias (al rechazar por el total rápido, la rendición de Latacunga sigue y no hay destinos nuevos)', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sumar(%L::uuid, ''g12'')::text', lab.rd(1))) || '/' || (select count(*)::text from public.gastos_destinos where rendicion_id = lab.rd(1)::uuid) || '/' || (select count(*)::text from public.gastos_rendiciones where id = lab.rd(12)::uuid)$q$, 'ERR La rendición de esa actividad tiene un total rápido: borralo antes de juntarla/0/1');

-- ---------- Sacar un destino ----------
select lab.comprobar('sacar: sin gastos, sale; y al quedar uno solo el viaje vuelve a ser de un lugar (sin filas y con los gastos sin destino)', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; %s ;; %s ;; select count(*)::text from public.gastos where rendicion_id = %L and destino_id is not null', lab.sacar_sql(1, 'g8'), lab.cuantos(1), lab.rd(1)))$q$, '0/true/0/0');
select lab.comprobar('sacar: con tres destinos, sacar uno deja dos', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; select public.gastos_destino_sumar(%L::uuid, ''g3'')->>''movidos'' ;; %s ;; %s', lab.rd(1), lab.sacar_sql(1, 'g8'), lab.cuantos(1)))$q$, '0/0/true/2');
select lab.comprobar('sacar: con gastos de ese destino no, hay que pasarlos antes', $q$select lab.sumar('ana@x.com', 1, 'g2', ' ;; ' || lab.sacar_sql(1, 'g2'))$q$, 'ERR Todavía hay gastos de ese destino: pasalos antes a otro');
select lab.comprobar('sacar: pasados los gastos a «Todo el viaje», sale', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; !update public.gastos set destino_id = null where destino_id = (select id from public.gastos_destinos where rendicion_id = %L and post_id = ''g2'') ;; %s ;; %s', lab.rd(1), lab.sacar_sql(1, 'g2'), lab.cuantos(1)))$q$, '2/true/0');
select lab.comprobar('sacar: el primer destino del viaje no', $q$select lab.sumar('ana@x.com', 1, 'g8', ' ;; ' || lab.sacar_sql(1, 'g1'))$q$, 'ERR El primer destino del viaje no se saca');
select lab.comprobar('sacar: al volver a un solo lugar se borra el nombre puesto a mano', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; select public.gastos_viaje_nombrar(%L::uuid, ''Mi viaje'')::text ;; %s ;; select coalesce(nombre, ''-'') from public.gastos_rendiciones where id = %L', lab.rd(1), lab.sacar_sql(1, 'g8'), lab.rd(1)))$q$, '0/true/true/-');
select lab.comprobar('sacar: el destino de otra rendición no', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sacar(%L::uuid, %L::uuid)::text', lab.rd(1), 'f1000000-0000-4000-8000-000000001302'))$q$, 'ERR Ese destino no es de esta rendición');
select lab.comprobar('sacar: la rendición de otra persona no', $q$select lab.llama('benny@team-latam.com', format('select public.gastos_destino_sacar(%L::uuid, %L::uuid)::text', lab.rd(13), 'f1000000-0000-4000-8000-000000001302'))$q$, 'ERR Esa rendición no es tuya');
select lab.comprobar('sacar: una rendición ya mandada no', $q$select lab.llama('ana@x.com', format('#update public.gastos_rendiciones set estado = ''enviada'' where id = %L ;; select public.gastos_destino_sacar(%L::uuid, %L::uuid)::text', lab.rd(13), lab.rd(13), 'f1000000-0000-4000-8000-000000001302'))$q$, 'ERR Esa rendición ya se mandó');
select lab.comprobar('sacar: Tulcán del viaje de Ibarra (sin gastos) sale y el viaje vuelve a un lugar', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sacar(%L::uuid, %L::uuid)::text ;; select count(*)::text from public.gastos_destinos where rendicion_id = %L', lab.rd(13), 'f1000000-0000-4000-8000-000000001302', lab.rd(13)))$q$, 'true/0');

-- ---------- El nombre del viaje, a mano ----------
select lab.comprobar('nombre: se guarda sin los espacios de los costados', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, ''  Mi viaje al norte  '')::text ;; select nombre from public.gastos_rendiciones where id = %L', lab.rd(7), lab.rd(7)))$q$, 'true/Mi viaje al norte');
select lab.comprobar('nombre: vacío vuelve al automático (nulo)', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, ''Otro'')::text ;; select public.gastos_viaje_nombrar(%L::uuid, ''   '')::text ;; select coalesce(nombre, ''-'') from public.gastos_rendiciones where id = %L', lab.rd(7), lab.rd(7), lab.rd(7)))$q$, 'true/true/-');
select lab.comprobar('nombre: 120 letras sí', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, %L)::text ;; select char_length(nombre)::text from public.gastos_rendiciones where id = %L', lab.rd(7), repeat('a', 120), lab.rd(7)))$q$, 'true/120');
select lab.comprobar('nombre: 121 no', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, %L)::text', lab.rd(7), repeat('a', 121)))$q$, 'ERR El nombre del viaje no puede pasar de 120 letras');
select lab.comprobar('nombre: la rendición de otra persona no', $q$select lab.llama('benny@team-latam.com', format('select public.gastos_viaje_nombrar(%L::uuid, ''X'')::text', lab.rd(7)))$q$, 'ERR Esa rendición no es tuya');
select lab.comprobar('nombre: una observadora no', $q$select lab.llama('olga@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, ''X'')::text', lab.rd(7)))$q$, 'ERR Esa rendición no es tuya');
select lab.comprobar('nombre: una rendición ya mandada no', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, ''X'')::text', lab.rd(6)))$q$, 'ERR Esa rendición ya se mandó');
select lab.comprobar('nombre: no se escribe directo (solo el total rápido se toca a mano)', $q$select lab.llama('ana@x.com', 'update public.gastos_rendiciones set nombre = ''X''')$q$, 'ERR permission denied for table gastos_rendiciones');
select lab.comprobar('nombre: la base no deja uno vacío (ni de más de 120)', $q$select lab.llama('benny@team-latam.com', '#update public.gastos_rendiciones set nombre = ''''')$q$, 'ERR new row for relation "gastos_rendiciones" violates check constraint "rendiciones_nombre"');

-- ---------- Un gasto, de un destino de SU rendición ----------
select lab.comprobar('gasto: se le puede poner un destino de su rendición', $q$select lab.llama('ana@x.com', format('!update public.gastos set destino_id = %L where id = %L ;; select (destino_id = %L)::text from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(6), 'f1000000-0000-4000-8000-000000000701', lab.gx(6)))$q$, 'true');
select lab.comprobar('gasto: y sacárselo («Todo el viaje»)', $q$select lab.llama('ana@x.com', format('!update public.gastos set destino_id = %L where id = %L ;; !update public.gastos set destino_id = null where id = %L ;; select coalesce(destino_id::text, ''todo'') from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(6), lab.gx(6), lab.gx(6)))$q$, 'todo');
select lab.comprobar('gasto: un destino de otra rendición no', $q$select lab.llama('ana@x.com', format('update public.gastos set destino_id = %L where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(1)))$q$, 'ERR Ese destino no es de la rendición de este gasto');
select lab.comprobar('gasto: pasado a otra rendición sin tocar el destino, el destino de la anterior ya no vale', $q$select lab.llama('ana@x.com', format('!update public.gastos set destino_id = %L where id = %L ;; !update public.gastos set rendicion_id = %L where id = %L ;; select coalesce(destino_id::text, ''todo'') from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(6), lab.rd(1), lab.gx(6), lab.gx(6)))$q$, 'todo');
select lab.comprobar('gasto: pasado a otra rendición y con el destino de la anterior a la vez, no', $q$select lab.llama('ana@x.com', format('!update public.gastos set destino_id = %L where id = %L ;; update public.gastos set rendicion_id = %L, destino_id = %L where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(6), lab.rd(1), 'f1000000-0000-4000-8000-000000000702', lab.gx(6)))$q$, 'ERR Ese destino no es de la rendición de este gasto');
select lab.comprobar('gasto: uno nuevo nace con un destino de su rendición', $q$select lab.llama('ana@x.com', format('!insert into public.gastos (id, autor, rendicion_id, estado, destino_id) values (%L, ''ana@x.com'', %L, ''borrador'', %L) ;; select count(*)::text from public.gastos where id = %L and destino_id is not null', 'c2000000-0000-4000-8000-000000000099', lab.rd(7), 'f1000000-0000-4000-8000-000000000702', 'c2000000-0000-4000-8000-000000000099'))$q$, '1');
select lab.comprobar('gasto: uno nuevo con el destino de otra rendición no', $q$select lab.llama('ana@x.com', format('insert into public.gastos (id, autor, rendicion_id, estado, destino_id) values (%L, ''ana@x.com'', %L, ''borrador'', %L)', 'c2000000-0000-4000-8000-000000000099', lab.rd(1), 'f1000000-0000-4000-8000-000000000702'))$q$, 'ERR Ese destino no es de la rendición de este gasto');
select lab.comprobar('gasto: la llave de servicio (una restauración) escribe tal cual', $q$select lab.llama('ana@x.com', format('#update public.gastos set destino_id = %L where id = %L ;; #select (destino_id = %L)::text from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(1), 'f1000000-0000-4000-8000-000000000701', lab.gx(1)))$q$, 'true');
select lab.comprobar('gasto: sacar un destino con la función no deja gastos apuntando a uno que ya no está (la clave foránea los suelta)', $q$select lab.llama('ana@x.com', format('#update public.gastos set destino_id = %L where id = %L ;; #delete from public.gastos_destinos where id = %L ;; #select coalesce(destino_id::text, ''todo'') from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(6), 'f1000000-0000-4000-8000-000000000701', lab.gx(6)))$q$, 'todo');


-- ---------- Lo que no se toca y los bordes ----------
select lab.comprobar('sumar: no toca los gastos de otros viajes ni de otras personas (sin destino sigue sin destino, con destino sigue con el suyo)', $q$select lab.sumar('ana@x.com', 1, 'g2', format(' ;; #select coalesce(destino_id::text, ''sin'') from public.gastos where id = %L ;; #select (destino_id = ''f1000000-0000-4000-8000-000000000701'')::text from public.gastos where id = %L', lab.gx(8), lab.gx(6)))$q$, '2/sin/true');
select lab.comprobar('sumar: deja anotado cuándo se tocó la rendición', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; select (tocada_el > creada_el)::text from public.gastos_rendiciones where id = %L', lab.rd(1)))$q$, '0/true');
select lab.comprobar('sacar: al volver a un solo lugar no toca los gastos de otros viajes', $q$select lab.sumar('ana@x.com', 1, 'g8', format(' ;; %s ;; #select (destino_id is not null)::text from public.gastos where id = %L', lab.sacar_sql(1, 'g8'), lab.gx(6)))$q$, '0/true/true');
select lab.comprobar('sacar: con más de dos destinos, también anota cuándo se tocó la rendición', $q$select lab.llama('ana@x.com', format('select public.gastos_destino_sumar(%L::uuid, ''g3'')->>''movidos'' ;; #update public.gastos_rendiciones set tocada_el = creada_el where id = %L ;; %s ;; select (tocada_el > creada_el)::text from public.gastos_rendiciones where id = %L', lab.rd(13), lab.rd(13), lab.sacar_sql(13, 'g3'), lab.rd(13)))$q$, '0/true/true');
select lab.comprobar('sumar: una administradora por rol puede sumar una actividad en la que no participó', $q$select lab.sumar('otra@x.com', 9, 'g5')$q$, '0');
select lab.comprobar('sumar: quien participó sin haberla cargado también (figura entre los participantes)', $q$select lab.sumar('ana@x.com', 1, 'g15')$q$, '0');
select lab.comprobar('base: el título de un destino de 200 letras sí', $q$select lab.llama('benny@team-latam.com', format('#insert into public.gastos_destinos (rendicion_id, autor, titulo) values (%L, ''ana@x.com'', %L) ;; #select ''ok''', lab.rd(3), repeat('a', 200)))$q$, 'ok');
select lab.comprobar('base: el de 201 no', $q$select lab.llama('benny@team-latam.com', format('#insert into public.gastos_destinos (rendicion_id, autor, titulo) values (%L, ''ana@x.com'', %L)', lab.rd(3), repeat('a', 201)))$q$, 'ERR new row for relation "gastos_destinos" violates check constraint "destinos_forma"');
select lab.comprobar('base: el autor de 3 letras sí y el de 2 no', $q$select lab.llama('benny@team-latam.com', format('#insert into public.gastos_destinos (rendicion_id, autor) values (%L, ''abc'') ;; #select ''ok''', lab.rd(3))) || '/' || lab.llama('benny@team-latam.com', format('#insert into public.gastos_destinos (rendicion_id, autor) values (%L, ''ab'')', lab.rd(3)))$q$, 'ok/ERR new row for relation "gastos_destinos" violates check constraint "destinos_forma"');
select lab.comprobar('gasto: lo que no cambió no se vuelve a controlar (un destino que ya estaba mal no se pierde al corregir otra cosa)', $q$select lab.llama('ana@x.com', format('#update public.gastos set destino_id = %L where id = %L ;; !update public.gastos set concepto = ''Pasaje 2'' where id = %L ;; select (destino_id = %L)::text from public.gastos where id = %L', 'f1000000-0000-4000-8000-000000000701', lab.gx(1), lab.gx(1), 'f1000000-0000-4000-8000-000000000701', lab.gx(1)))$q$, 'true');
select lab.comprobar('gasto: un destino de OTRO viaje no, aunque esta rendición tenga destinos propios', $q$select lab.llama('ana@x.com', format('update public.gastos set destino_id = %L where id = %L', 'f1000000-0000-4000-8000-000000001301', lab.gx(6)))$q$, 'ERR Ese destino no es de la rendición de este gasto');

-- ---------- Quién ve y quién escribe los destinos ----------
select lab.comprobar('ver: Ana ve los destinos de sus dos viajes unidos', $q$select lab.llama('ana@x.com', 'select count(*)::text from public.gastos_destinos')$q$, '4');
select lab.comprobar('ver: el admin los ve todos', $q$select lab.llama('benny@team-latam.com', 'select count(*)::text from public.gastos_destinos')$q$, '4');
select lab.comprobar('ver: Finanzas los ve todos', $q$select lab.llama('fin@x.com', 'select count(*)::text from public.gastos_destinos')$q$, '4');
select lab.comprobar('ver: Diego no ve los de Ana', $q$select lab.llama('diego@x.com', 'select count(*)::text from public.gastos_destinos')$q$, '0');
select lab.comprobar('ver: una observadora no ve ninguno', $q$select lab.llama('olga@x.com', 'select count(*)::text from public.gastos_destinos')$q$, '0');
select lab.comprobar('escribir: nadie escribe directo (insertar)', $q$select lab.llama('ana@x.com', 'insert into public.gastos_destinos (rendicion_id, autor, titulo) values (''d1000000-0000-4000-8000-000000000001'', ''ana@x.com'', ''X'')')$q$, 'ERR permission denied for table gastos_destinos');
select lab.comprobar('escribir: ni cambiar', $q$select lab.llama('ana@x.com', 'update public.gastos_destinos set titulo = ''X''')$q$, 'ERR permission denied for table gastos_destinos');
select lab.comprobar('escribir: ni borrar (ni el admin)', $q$select lab.llama('benny@team-latam.com', 'delete from public.gastos_destinos')$q$, 'ERR permission denied for table gastos_destinos');
select lab.comprobar('escribir: sin sesión (anon) no ve ni toca nada', $q$select has_table_privilege('anon', 'public.gastos_destinos', 'select')::text || has_table_privilege('anon', 'public.gastos_destinos', 'insert')::text || has_table_privilege('anon', 'public.gastos_destinos', 'update')::text || has_table_privilege('anon', 'public.gastos_destinos', 'delete')::text$q$, 'falsefalsefalsefalse');
select lab.comprobar('funciones: las tres las ejecuta quien tiene sesión y no anon', $q$select (has_function_privilege('authenticated', 'public.gastos_destino_sumar(uuid, text)', 'execute') and has_function_privilege('authenticated', 'public.gastos_destino_sacar(uuid, uuid)', 'execute') and has_function_privilege('authenticated', 'public.gastos_viaje_nombrar(uuid, text)', 'execute'))::text || (has_function_privilege('anon', 'public.gastos_destino_sumar(uuid, text)', 'execute') or has_function_privilege('anon', 'public.gastos_destino_sacar(uuid, uuid)', 'execute') or has_function_privilege('anon', 'public.gastos_viaje_nombrar(uuid, text)', 'execute'))::text$q$, 'truefalse');
select lab.comprobar('base: una actividad no puede estar dos veces en el mismo viaje (índice único)', $q$select lab.llama('benny@team-latam.com', '#insert into public.gastos_destinos (rendicion_id, autor, post_id, titulo) values (''d1000000-0000-4000-8000-000000000007'', ''ana@x.com'', ''g6'', ''Otra vez'')')$q$, 'ERR duplicate key value violates unique constraint "destinos_por_rendicion"');
select lab.comprobar('base: ni en dos viajes de la misma persona (índice único)', $q$select lab.llama('benny@team-latam.com', '#insert into public.gastos_destinos (rendicion_id, autor, post_id, titulo) values (''d1000000-0000-4000-8000-000000000001'', ''ana@x.com'', ''g6'', ''Otra vez'')')$q$, 'ERR duplicate key value violates unique constraint "destinos_por_persona"');

-- ---------- Borrar el viaje o la actividad ----------
select lab.comprobar('borrar: al borrar la rendición de un viaje unido se van sus destinos', $q$select lab.llama('ana@x.com', format('select public.gastos_rendicion_borrar(%L::uuid)::text ;; %s ;; select count(*)::text from public.gastos_destinos', lab.rd(13), lab.cuantos(13)))$q$, '1/0/2');
select lab.comprobar('borrar la actividad: el destino queda con el título que tenía y sin actividad', $q$select lab.llama('ana@x.com', '#delete from public.posts where id = ''g14'' ;; select coalesce(post_id, ''sin actividad'') || '':'' || titulo from public.gastos_destinos where id = ''f1000000-0000-4000-8000-000000001302''')$q$, 'sin actividad:Visita a Tulcán');

-- ---------- Lo que le contesta la base a la copia a Drive ----------
select lab.comprobar('drive: un viaje de varios destinos trae los lugares en orden de fechas (Jujuy empieza antes que Salta)', $q$select lab.llama('ana@x.com', format('select (public.gastos_drive_destino(%L::uuid)->''destinos'')::text', lab.gx(6)))$q$, '["Visita a Jujuy", "Visita a Salta"]');
select lab.comprobar('drive: y empieza cuando empieza el primero', $q$select lab.llama('ana@x.com', format('select public.gastos_drive_destino(%L::uuid)->>''desde''', lab.gx(6)))$q$, '2026-11-05');
select lab.comprobar('drive: sin nombre puesto a mano, el nombre del viaje es nulo', $q$select lab.llama('ana@x.com', format('select public.gastos_drive_destino(%L::uuid)->>''nombre_viaje''', lab.gx(6)))$q$, '(nulo)');
select lab.comprobar('drive: con nombre puesto a mano, viene el nombre', $q$select lab.llama('ana@x.com', format('select public.gastos_viaje_nombrar(%L::uuid, '' Norte '')::text ;; select public.gastos_drive_destino(%L::uuid)->>''nombre_viaje''', lab.rd(7), lab.gx(6)))$q$, 'true/Norte');
select lab.comprobar('drive: un viaje de un solo lugar no trae destinos (lista vacía) ni nombre', $q$select lab.llama('ana@x.com', format('select (public.gastos_drive_destino(%L::uuid)->''destinos'')::text || ''/'' || coalesce(public.gastos_drive_destino(%L::uuid)->>''nombre_viaje'', ''-'')', lab.gx(1), lab.gx(1)))$q$, '[]/-');
select lab.comprobar('drive: si una actividad del viaje se borró, su lugar sigue con el título guardado y va al final', $q$select lab.llama('ana@x.com', format('#delete from public.posts where id = ''g7'' ;; select (public.gastos_drive_destino(%L::uuid)->''destinos'')::text', lab.gx(6)))$q$, '["Visita a Salta", "Visita a Jujuy"]');
select lab.comprobar('drive: lo que ya traía sigue igual (el lugar de la actividad de la rendición y de quién es)', $q$select lab.llama('ana@x.com', format('select (public.gastos_drive_destino(%L::uuid)->>''lugar'') || ''/'' || (public.gastos_drive_destino(%L::uuid)->>''autor'')', lab.gx(1), lab.gx(1)))$q$, 'Visita a Guayaquil/ana@x.com');

-- Limpieza, para las pruebas que vienen después.
truncate public.gastos_destinos, public.gastos_drive, public.gastos_cambios, public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.gastos_drive_ajustes;
insert into public.gastos_drive_ajustes (una) values (true);
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';

\set QUIET off
select n, '  FALLA  ' || nombre || ' — ' || detalle as falla from lab.resultados where esperado <> obtenido order by n;
select count(*) filter (where esperado=obtenido) || ' pasaron, ' ||
       count(*) filter (where esperado<>obtenido) || ' fallaron  (de ' || count(*) || ')' as resultado from lab.resultados;
