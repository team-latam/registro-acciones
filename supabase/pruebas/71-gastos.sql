\set QUIET on
-- ============================================================
-- Gastos y rendiciones (27-gastos.sql)
-- ============================================================
-- Lo que más importa: que cada persona vea y toque SOLO lo suyo, y que una
-- rendición pase por sus estados como se acordó (cargar, confirmar, mandar,
-- observar, corregir, volver a mandar, aprobar). Y la cuenta corriente con
-- números a mano, para que la cuenta no se pueda torcer sin que se note.
-- Personas y montos inventados.
truncate lab.resultados;
truncate public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
truncate public.posts, public.members cascade;
delete from public.app_config where key = 'preferences';
delete from storage.objects;
insert into public.members(email, name, nickname, role) values
  ('benny@team-latam.com', 'Benny', 'benny', 'admin'), ('ana@x.com', 'Ana', 'ana', 'member'),
  ('diego@x.com', 'Diego', 'diego', 'member'), ('olga@x.com', 'Olga', 'olga', 'observer'),
  ('otra.admin@x.com', 'Otra', 'otra', 'admin');
insert into public.posts (id, title, content, date, start_date, end_date, activity_type, author_name, author_email, participants) values
  ('p1', 'Visita a Lima', 'C', '2026-09-10', '2026-09-10', '2026-09-12', 'visita', 'Benny', 'benny@team-latam.com', '[{"name":"Ana","email":"ana@x.com"}]'),
  ('p2', 'Curso en Quito', 'C', '2026-09-20', '2026-09-20', '2026-09-21', 'curso', 'Benny', 'benny@team-latam.com', '[]'),
  ('p3', 'Rutina del lunes', 'C', '2026-09-07', '2026-09-07', '2026-09-07', 'rutina', 'Ana', 'ana@x.com', '[]'),
  ('p4', 'Seminario de Diego', 'C', '2026-09-25', '2026-09-25', '2026-09-25', 'seminario', 'Diego', 'diego@x.com', '[]');

-- Hacer algo como una persona y que QUEDE (lab.probar lo deshace). Devuelve
-- el resultado, o «error: …» si la base no lo dejó. (La misma de 73-problemas.sql.)
create or replace function lab.hacer(quien jsonb, sentencia text) returns text language plpgsql as $$
declare r text;
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', quien::text, true);
  execute sentencia into r;
  execute 'reset role';
  return r;
exception when others then
  execute 'reset role';
  return 'error: ' || left(sqlerrm, 80);
end $$;
-- ¿La base lo rechazó? (cualquier error cuenta)
create or replace function lab.rechaza(quien jsonb, sentencia text) returns text language sql as $$
  select (lab.hacer(quien, sentencia) like 'error:%')::text
$$;

-- ---------- ¿Para quién están abiertos? ----------
-- Desde el 19/11 Gastos dejó de ser una prueba: sin nada guardado, está abierto
-- para quien escribe en el sistema. El admin lo puede cerrar al equipo.
select lab.comprobar('sin nada guardado, una integrante los tiene (están abiertos al equipo)',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
insert into public.app_config(key, value) values ('preferences', '{"gastos": {"prendido": true, "tipos": []}}');
select lab.comprobar('…y con preferencias de gastos guardadas que no dicen nada de «abierto», también',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
update public.app_config set value = '{"gastos": {"abierto": false}}' where key = 'preferences';
select lab.comprobar('el admin fijo los tiene aunque estén cerrados al equipo',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
select lab.comprobar('un admin por rol, también',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
select lab.comprobar('cerrados al equipo, una integrante no',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'false');
select lab.comprobar('una observadora, no',
  $q$select lab.hacer(lab.como('olga@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'false');
select lab.comprobar('alguien de afuera, no',
  $q$select lab.hacer(lab.como('afuera@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'false');
select lab.comprobar('cerrados, una integrante no puede abrir una rendición aunque llame a la base por su cuenta',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p1', null)::text$x$)$q$, 'true');
select lab.comprobar('…ni cargar un gasto directo',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto) values ('x') returning id::text$x$)$q$, 'true');
select lab.comprobar('…ni anotar un movimiento',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('ana@x.com', 'recibido', '2026-09-01', 'USD', 10) returning id::text$x$)$q$, 'true');

-- ---------- El admin, con Gastos cerrado al equipo ----------
select lab.comprobar('el admin abre su rendición en cualquier actividad, aunque no figure como participante',
  $q$select (lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_rendicion_abrir('p2', null)::text$x$) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.comprobar('…y abrirla de nuevo da la misma (no se duplica)',
  $q$select (lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_rendicion_abrir('p2', null)::text$x$)
          = (select id::text from public.gastos_rendiciones where autor = 'benny@team-latam.com' and post_id = 'p2'))::text$q$, 'true');
select lab.comprobar('la rendición guarda el título de la actividad',
  $q$select titulo from public.gastos_rendiciones where autor = 'benny@team-latam.com' and post_id = 'p2'$q$, 'Curso en Quito');
select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_rendicion_abrir(null, '2026-09-17')::text$x$) as rb_mes \gset
select lab.comprobar('la rutina de un mes: con cualquier día del mes queda el primero',
  $q$select rutina_mes::text from public.gastos_rendiciones where id = '$q$ || :'rb_mes' || $q$'$q$, '2026-09-01');

-- ---------- Se abren para el equipo ----------
update public.app_config set value = '{"gastos": {"abierto": true}}' where key = 'preferences';
select lab.comprobar('abiertos: una integrante los tiene', $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
select lab.comprobar('una observadora sigue sin tenerlos (no carga nada)', $q$select lab.hacer(lab.como('olga@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'false');
select lab.comprobar('una integrante abre su rendición en una actividad donde figura como participante',
  $q$select (lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p1', null)::text$x$) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.comprobar('…pero no en una donde no participó',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p2', null)::text$x$)$q$, 'true');
select lab.comprobar('…ni en una que cargó otra persona',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p4', null)::text$x$)$q$, 'true');
select lab.comprobar('…ni en una Rutina (sus gastos van a la rutina del mes)',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p3', null)::text$x$)$q$, 'true');
select lab.comprobar('…ni en una actividad que no existe',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('nada', null)::text$x$)$q$, 'true');
select lab.comprobar('una actividad o un mes: las dos juntas, no',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir('p1', '2026-09-01')::text$x$)$q$, 'true');
select lab.comprobar('…y ninguna de las dos, tampoco',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir(null, null)::text$x$)$q$, 'true');
select lab.comprobar('quien cargó la actividad abre su rendición ahí', $q$select (lab.hacer(lab.como('diego@x.com'), $x$select public.gastos_rendicion_abrir('p4', null)::text$x$) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.comprobar('una integrante abre su rutina del mes', $q$select (lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-09-30')::text$x$) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.comprobar('una rendición no se crea directo (solo con la función)',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos_rendiciones(autor, rutina_mes) values ('ana@x.com', '2026-10-01') returning id::text$x$)$q$, 'true');

select id as ra from public.gastos_rendiciones where autor = 'ana@x.com' and post_id = 'p1' \gset
select id as ra_mes from public.gastos_rendiciones where autor = 'ana@x.com' and rutina_mes = '2026-09-01' \gset
select id as rd from public.gastos_rendiciones where autor = 'diego@x.com' and post_id = 'p4' \gset

-- ---------- Borrar una rendición vacía ----------
select lab.probar('una integrante borra una rendición suya, abierta y vacía', lab.como('ana@x.com'),
  format($x$delete from public.gastos_rendiciones where id = %L$x$, :'ra'), true);
select lab.probar('…no la de otra persona', lab.como('ana@x.com'), format($x$delete from public.gastos_rendiciones where id = %L$x$, :'rd'), false);
select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-08-05')::text$x$) as ra_ago \gset
update public.gastos_rendiciones set estado = 'enviada' where id = :'ra_ago';
select lab.probar('…ni una suya que ya mandó', lab.como('ana@x.com'), format($x$delete from public.gastos_rendiciones where id = %L$x$, :'ra_ago'), false);
select lab.probar('el admin fijo borra cualquiera vacía', lab.como('benny@team-latam.com'), format($x$delete from public.gastos_rendiciones where id = %L$x$, :'ra_ago'), true);
delete from public.gastos_rendiciones where id = :'ra_ago';

-- ---------- Cargar gastos ----------
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, forma_pago, tarjeta, archivo_hash, estado)
  values (%L, '2026-09-10', 'Hotel x 2 noches', 'alojamiento', 'USD', 100, 'persona', 'tarjeta', '1234', repeat('a', 64), 'confirmado') returning id::text$x$, :'ra')) as g1 \gset
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, rendido_moneda, rendido_monto, pago, estado)
  values (%L, '2026-09-11', 'Taxi', 'transporte', 'mxn', 350, 'USD', 17.50, 'persona', 'confirmado') returning id::text$x$, :'ra')) as g2 \gset
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-09-11', 'Almuerzo', 'comida', 'MXN', 200, 'persona', 'confirmado') returning id::text$x$, :'ra')) as g3 \gset
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-09-12', 'Pasaje', 'pasaje', 'USD', 50, 'organizacion', 'borrador') returning id::text$x$, :'ra')) as g4 \gset
-- La cena la pagó Diego, que también estuvo (18/11): va en la rendición de Ana, pero en ninguna cuenta.
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, pago_quien, estado)
  values (%L, '2026-09-12', 'Cena del equipo', 'comida', 'USD', 40, 'otro', 'diego@x.com', 'confirmado') returning id::text$x$, :'ra')) as g_otro \gset
select lab.comprobar('una integrante carga sus gastos (cinco, en su rendición)', $q$select count(*)::text from public.gastos where autor = 'ana@x.com'$q$, '5');
select lab.comprobar('uno lo pagó otra persona de la actividad, y queda quién', $q$select pago || '/' || pago_quien from public.gastos where id = '$q$ || :'g_otro' || $q$'$q$, 'otro/diego@x.com');
select lab.probar('«otra persona» sin decir quién no se confirma', lab.como('ana@x.com'),
  format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado) values (%L, '2026-09-12', 'X', 'comida', 'USD', 1, 'otro', 'confirmado')$x$, :'ra'), false);
select lab.probar('…pero un borrador puede quedar a medias', lab.como('ana@x.com'),
  format($x$insert into public.gastos(rendicion_id, concepto, pago) values (%L, 'X', 'otro')$x$, :'ra'), true);
select lab.probar('«quién pagó» va solo con «otra persona»', lab.como('ana@x.com'),
  format($x$insert into public.gastos(rendicion_id, concepto, pago, pago_quien) values (%L, 'X', 'persona', 'diego@x.com')$x$, :'ra'), false);
select lab.probar('…y quién pagó, con un largo razonable', lab.como('ana@x.com'),
  format($x$insert into public.gastos(rendicion_id, concepto, pago, pago_quien) values (%L, 'X', 'otro', repeat('x', 201))$x$, :'ra'), false);
select lab.probar('una rendición con gastos no se borra', lab.como('ana@x.com'), format($x$delete from public.gastos_rendiciones where id = %L$x$, :'ra'), false);
select lab.comprobar('la moneda se guarda en mayúsculas', $q$select moneda from public.gastos where concepto = 'Taxi'$q$, 'MXN');
select lab.comprobar('el gasto queda a nombre de quien lo carga aunque diga otra persona',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$insert into public.gastos(autor, concepto) values ('diego@x.com', 'a nombre de otro') returning autor$x$)$q$, 'ana@x.com');
delete from public.gastos where concepto = 'a nombre de otro';
select lab.comprobar('no se carga un gasto en la rendición de otra persona',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, concepto) values (%L, 'x') returning id::text$x$, '$q$ || :'rd' || $q$'))$q$, 'true');
select lab.comprobar('un gasto nuevo no nace mandado',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto, estado, fecha, tipo) values ('x', 'enviado', '2026-09-01', 'comida') returning id::text$x$)$q$, 'true');
select lab.comprobar('confirmado sin fecha, no (un borrador sí puede estar a medias)',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto, tipo, estado) values ('x', 'comida', 'confirmado') returning id::text$x$)$q$, 'true');
select lab.comprobar('una tarjeta se guarda con sus 4 últimos números, no más',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto, tarjeta) values ('x', '12345') returning id::text$x$)$q$, 'true');
select lab.comprobar('el comprobante va en la carpeta de su propio gasto',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto, archivo) values ('x', 'gastos/otro-gasto/a.pdf') returning id::text$x$)$q$, 'true');
select lab.comprobar('el mismo comprobante dos veces (misma huella) de la misma persona: no',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos(concepto, archivo_hash) values ('repetido', repeat('a', 64)) returning id::text$x$)$q$, 'true');
select lab.comprobar('…de otra persona, sí (cada uno tiene los suyos)',
  $q$select (lab.hacer(lab.como('diego@x.com'), $x$insert into public.gastos(concepto, archivo_hash) values ('el mismo ticket', repeat('a', 64)) returning id::text$x$) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.hacer(lab.como('diego@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-09-25', 'Cena', 'comida', 'USD', 30, 'persona', 'confirmado') returning id::text$x$, :'rd')) as gd \gset

-- ---------- Cada uno ve lo suyo ----------
select lab.comprobar('una integrante NO ve los gastos de otra persona',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from public.gastos where autor <> 'ana@x.com'$x$)$q$, '0');
select lab.comprobar('…ni sus rendiciones', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from public.gastos_rendiciones where autor <> 'ana@x.com'$x$)$q$, '0');
select lab.comprobar('ve los suyos', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, '5');
select lab.comprobar('un admin ve los de todos', $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select count(distinct autor)::text from public.gastos$x$)$q$, '2');
select lab.comprobar('una observadora no ve ninguno', $q$select lab.hacer(lab.como('olga@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, '0');
select lab.probar('una integrante no puede cambiar un gasto de otra persona', lab.como('ana@x.com'),
  format($x$update public.gastos set monto = 1 where id = %L$x$, :'gd'), false);
select lab.probar('…ni borrarlo', lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L$x$, :'gd'), false);

-- ---------- Corregir lo propio ----------
select lab.probar('corrige un gasto suyo que todavía no mandó', lab.como('ana@x.com'),
  format($x$update public.gastos set concepto = 'Hotel x 2 noches (Miraflores)' where id = %L$x$, :'g1'), true);
select lab.probar('no se lo aprueba sola', lab.como('ana@x.com'), format($x$update public.gastos set estado = 'aprobado' where id = %L$x$, :'g1'), false);
select lab.probar('ni se lo «observa»', lab.como('ana@x.com'), format($x$update public.gastos set estado = 'observado' where id = %L$x$, :'g1'), false);
select lab.probar('ni se lo pasa a otra persona', lab.como('ana@x.com'), format($x$update public.gastos set autor = 'diego@x.com' where id = %L$x$, :'g1'), false);

-- ---------- Los cambios de moneda (18/11, etapa 4) ----------
-- Ana cambió USD 100 por PEN 362 en Lima (ya con la comisión): la tasa sale de ahí.
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, autor, fecha, entregado_moneda, entregado_monto, recibido_moneda, recibido_monto, observaciones)
  values (%L, 'diego@x.com', '2026-09-10', 'usd', 100, 'pen', 362, ' Con comisión de PEN 8 ') returning id::text$x$, :'ra')) as c1 \gset
select lab.comprobar('una persona anota un cambio de moneda en su rendición: a su nombre, en mayúsculas y sin espacios de más',
  $q$select autor || '/' || entregado_moneda || '/' || recibido_moneda || '/' || observaciones from public.gastos_cambios where id = '$q$ || :'c1' || $q$'$q$, 'ana@x.com/USD/PEN/Con comisión de PEN 8');
select lab.comprobar('no en la rendición de otra persona',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, fecha, entregado_monto, recibido_moneda, recibido_monto) values (%L, '2026-09-10', 1, 'PEN', 3) returning id::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('la misma moneda de los dos lados, no',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, fecha, entregado_monto, recibido_moneda, recibido_monto) values (%L, '2026-09-10', 1, 'USD', 1) returning id::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('sin lo que se recibió, no',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, fecha, entregado_monto, recibido_moneda, recibido_monto) values (%L, '2026-09-10', 1, 'PEN', 0) returning id::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar('lo corrige mientras la rendición está abierta', lab.como('ana@x.com'), format($x$update public.gastos_cambios set recibido_monto = 362 where id = %L$x$, :'c1'), true);
select lab.probar('…pero no lo pasa a otra rendición', lab.como('ana@x.com'), format($x$update public.gastos_cambios set rendicion_id = %L where id = %L$x$, :'ra_mes', :'c1'), false);
select lab.comprobar('otra persona no lo ve', $q$select lab.hacer(lab.como('diego@x.com'), $x$select count(*)::text from public.gastos_cambios$x$)$q$, '0');
select lab.comprobar('un admin, sí', $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select count(*)::text from public.gastos_cambios$x$)$q$, '1');
select lab.comprobar('no entra en la cuenta corriente (no es un gasto)', $q$select count(*)::text from public.gastos where rendicion_id = '$q$ || :'ra' || $q$' and concepto ilike '%cambio%'$q$, '0');

-- ---------- Borrar una rendición entera, con sus gastos ----------
select lab.probar_valor('una integrante borra su rendición entera, con sus gastos', lab.como('ana@x.com'),
  format($x$select public.gastos_rendicion_borrar(%L)$x$, :'ra'),
  format($x$select (select count(*) from public.gastos where rendicion_id = %L) || '/' || (select count(*) from public.gastos_rendiciones where id = %L)$x$, :'ra', :'ra'), '0/0');
select lab.comprobar('…no la de otra persona',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…ni un admin por rol',
  $q$select lab.rechaza(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar_valor('el admin fijo, sí (y dice cuántos gastos se fueron)', lab.como('benny@team-latam.com'),
  format($x$create temp table if not exists borrados(n int) on commit drop; insert into borrados select public.gastos_rendicion_borrar(%L)$x$, :'ra'),
  $x$select n::text from borrados$x$, '5');
select lab.probar_valor('…y se van con ella sus cambios de moneda', lab.como('ana@x.com'),
  format($x$select public.gastos_rendicion_borrar(%L)$x$, :'ra'),
  format($x$select count(*)::text from public.gastos_cambios where rendicion_id = %L$x$, :'ra'), '0');
select lab.comprobar('lo de arriba no quedó: los cinco gastos siguen', $q$select count(*)::text from public.gastos where rendicion_id = '$q$ || :'ra' || $q$'$q$, '5');

-- ---------- Mandar la rendición ----------
select lab.comprobar('con un borrador adentro, la rendición no se manda',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$,
  'error: Faltan confirmar 1 gasto(s)');
select lab.hacer(lab.como('ana@x.com'), format($x$update public.gastos set estado = 'confirmado' where id = %L returning estado$x$, :'g4'));
select lab.comprobar('otra persona no puede mandar la rendición de Ana',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('con todo confirmado, se manda',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…y sus gastos quedan mandados', $q$select string_agg(distinct estado, ',') from public.gastos where rendicion_id = '$q$ || :'ra' || $q$'$q$, 'enviado');
select lab.comprobar('una rendición sin nada no se manda',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra_mes' || $q$'))$q$, 'true');
select lab.probar('mandado, un gasto ya no se corrige', lab.como('ana@x.com'), format($x$update public.gastos set monto = 99 where id = %L$x$, :'g1'), false);
select lab.probar('…ni se borra', lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), false);
-- Lo que sí se puede (16/12/2026, lo pidió el usuario): sumarle un comprobante que faltaba sin sacarla de revisión.
select lab.comprobar('…pero se le puede sumar un comprobante nuevo, que entra como borrador',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, concepto) values (%L, 'Café olvidado') returning estado$x$, '$q$ || :'ra' || $q$'))$q$, 'borrador');
select id as g_suma from public.gastos where concepto = 'Café olvidado' \gset
select lab.comprobar('…y la rendición sigue en revisión', $q$select estado from public.gastos_rendiciones where id = '$q$ || :'ra' || $q$'$q$, 'enviada');
select lab.comprobar('…un admin no la aprueba con eso a medio cargar',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$,
  'error: Le están sumando un comprobante: se aprueba cuando termine de sumarlo');
select lab.comprobar('…ni Ana lo suma sin confirmarlo',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_sumar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'error: Faltan confirmar 1 gasto(s)');
select lab.comprobar('…Ana lo confirma',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$update public.gastos set estado = 'confirmado', fecha = '2026-09-04', tipo = 'comida', moneda = 'USD', monto = 3 where id = %L returning estado$x$, '$q$ || :'g_suma' || $q$'))$q$, 'confirmado');
select lab.comprobar('…otra persona no se lo suma',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_sumar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar_valor('…Ana lo suma: entra a la revisión y la rendición sigue en revisión', lab.como('ana@x.com'),
  format($x$select public.gastos_rendicion_sumar(%L)$x$, :'ra'),
  format($x$select (select estado from public.gastos where id = %L) || '/' || (select estado from public.gastos_rendiciones where id = %L)$x$, :'g_suma', :'ra'), 'enviado/enviada');
select lab.comprobar('…(eso se deshizo: lo borra, y la rendición queda como estaba)',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L returning estado$x$, '$q$ || :'g_suma' || $q$'))$q$, 'confirmado');
select lab.probar('…ni su cambio de moneda', lab.como('ana@x.com'), format($x$update public.gastos_cambios set observaciones = 'x' where id = %L$x$, :'c1'), false);
select lab.probar('…que tampoco se borra', lab.como('ana@x.com'), format($x$delete from public.gastos_cambios where id = %L$x$, :'c1'), false);
select lab.comprobar('…ni se le suma otro cambio',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, fecha, entregado_monto, recibido_moneda, recibido_monto) values (%L, '2026-09-10', 1, 'PEN', 3) returning id::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar('…ni se cambia su total rápido', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"USD": 1}' where id = %L$x$, :'ra'), false);
select lab.comprobar('…ni se borra entera', $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar_valor('…salvo por el admin fijo (lo pidió el usuario el 17/11)', lab.como('benny@team-latam.com'),
  format($x$select public.gastos_rendicion_borrar(%L)$x$, :'ra'),
  format($x$select (select count(*) from public.gastos where rendicion_id = %L) || '/' || (select count(*) from public.gastos_rendiciones where id = %L)$x$, :'ra', :'ra'), '0/0');

-- ---------- Observar y corregir ----------
select lab.comprobar('una integrante no observa nada',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$select public.gastos_observar(%L, 'mmm')::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.comprobar('un admin no observa sin un comentario',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%L, '   ')::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.comprobar('un admin observa un gasto con un comentario',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%L, 'Falta la factura del hotel')::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.comprobar('…el gasto queda observado y la rendición sigue en revisión: se devuelve con todo junto (D18, 19/11)',
  $q$select g.estado || '/' || r.estado from public.gastos g join public.gastos_rendiciones r on r.id = g.rendicion_id where g.id = '$q$ || :'g1' || $q$'$q$, 'observado/enviada');
select lab.probar('…mientras sigue en revisión, la persona todavía no lo corrige', lab.como('ana@x.com'),
  format($x$update public.gastos set observaciones = 'apurada' where id = %L$x$, :'g1'), false);
select lab.probar('…ni lo borra', lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), false);
select lab.comprobar('…ni se aprueba con un gasto observado',
  $q$select lab.rechaza(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('una integrante no devuelve una rendición',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_devolver(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…los demás gastos siguen mandados', $q$select string_agg(distinct estado, ',') from public.gastos where rendicion_id = '$q$ || :'ra' || $q$' and id <> '$q$ || :'g1' || $q$'$q$, 'enviado');
select lab.comprobar('…y la persona ve el comentario', $q$select lab.hacer(lab.como('ana@x.com'), $x$select string_agg(texto, '|') from public.gastos_comentarios$x$)$q$, 'Falta la factura del hotel');
select lab.comprobar('otra persona no lo ve', $q$select lab.hacer(lab.como('diego@x.com'), $x$select count(*)::text from public.gastos_comentarios$x$)$q$, '0');
select lab.comprobar('otro admin, sí', $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select count(*)::text from public.gastos_comentarios$x$)$q$, '1');
-- El aviso por correo (17/11): Ana puede recibir correos y los tiene prendidos.
truncate public.avisos_enviados, public.avisos_listos;
update public.app_config set value = value || '{"correos": {"quienes": "todos"}}' where key = 'preferences';
select lab.probar_valor('mientras la rendición sigue en revisión, el aviso no sale (sale al devolverla)',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
select lab.comprobar('el admin la devuelve con lo observado: dice cuántos',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_devolver(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, '1');
select lab.comprobar('…y la rendición vuelve a la persona',
  $q$select estado from public.gastos_rendiciones where id = '$q$ || :'ra' || $q$'$q$, 'observada');
select lab.comprobar('devuelta, no se devuelve otra vez',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_devolver(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar_valor('el aviso de «te observaron un gasto» le llega a la persona, con el comentario, el gasto y quién lo observó',
  lab.como('benny@team-latam.com'), $q$select 1$q$,
  format($q$select (select x -> 'para' -> 0 ->> 'email' || '|' || (x ->> 'autor') || '|' || (x ->> 'texto') || '|' || (x ->> 'concepto') || '|' || (x ->> 'actividad') || '|' || (x ->> 'monto') || '|' || (x ->> 'gasto')
       from (select lab.aviso(public.preparar_aviso_de_gasto(%L)) x) y)$q$, :'g1'),
  'ana@x.com|Benny|Falta la factura del hotel|Hotel x 2 noches|Visita a Lima|100.00|' || :'g1');
select lab.probar_valor('quien lo pide recibe solo un turno: no ve a quién le llega',
  lab.como('benny@team-latam.com'), $q$select 1$q$,
  format($q$select string_agg(k, ',') from jsonb_object_keys(public.preparar_aviso_de_gasto(%L)) k$q$, :'g1'), 'ticket');
select lab.probar_valor('sale una sola vez por comentario',
  lab.como('benny@team-latam.com'), format($q$select public.preparar_aviso_de_gasto(%L)$q$, :'g1'),
  format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
select lab.probar_valor('otro admin que no lo observó no lo puede pedir',
  lab.como('otra.admin@x.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
select lab.probar_valor('una integrante tampoco',
  lab.como('ana@x.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
update public.gastos_comentarios set creado_el = creado_el - interval '8 days' where gasto_id = :'g1';
select lab.probar_valor('si el comentario es de hace más de una semana (o de antes del último envío), no',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
update public.gastos_comentarios set creado_el = creado_el + interval '8 days' where gasto_id = :'g1';
insert into public.user_prefs(email, prefs) values ('ana@x.com', '{"emailGastos": false}')
  on conflict (email) do update set prefs = excluded.prefs;
select lab.probar_valor('si la persona apagó «gastos» en Tu cuenta, no',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
update public.user_prefs set prefs = '{"emailOn": false}' where email = 'ana@x.com';
select lab.probar_valor('ni si apagó todos los correos',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
update public.user_prefs set prefs = '{"emailWhen": "weekly"}' where email = 'ana@x.com';
select lab.probar_valor('…pero llega al momento aunque haya elegido el resumen semanal',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select (public.preparar_aviso_de_gasto(%L) ? 'ticket')::text$q$, :'g1'), 'true');
delete from public.user_prefs where email = 'ana@x.com';
update public.app_config set value = value - 'correos' where key = 'preferences';
select lab.probar_valor('si la persona no puede recibir correos (Administración → Correos), no',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
select lab.comprobar('«gastos» viene prendido de fábrica en las preferencias de correo',
  $q$select (public.prefs_de_correo('diego@x.com') ->> 'gastos')$q$, 'true');
select lab.comprobar('un comentario no se escribe directo (solo con las funciones)',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$insert into public.gastos_comentarios(gasto_id, autor, texto) values (%L, 'ana@x.com', 'hola') returning id::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.probar('la persona corrige el gasto observado', lab.como('ana@x.com'),
  format($x$update public.gastos set observaciones = 'VISA. Factura pedida al hotel' where id = %L$x$, :'g1'), true);
select lab.probar('…pero no los que no le observaron', lab.como('ana@x.com'), format($x$update public.gastos set monto = 1 where id = %L$x$, :'g2'), false);
select lab.comprobar('con el gasto todavía observado, no se vuelve a mandar',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'error: Faltan confirmar 1 gasto(s)');
select lab.comprobar('la persona responde', $q$select (lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_comentar(%L, 'Ya la pedí')::text$x$, '$q$ || :'g1' || $q$')) ~ '^[0-9a-f-]{36}$')::text$q$, 'true');
select lab.comprobar('otra persona no puede comentar ese gasto',
  $q$select lab.rechaza(lab.como('diego@x.com'), format($x$select public.gastos_comentar(%L, 'hola')::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.comprobar('un admin no aprueba una rendición con una observación pendiente',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.hacer(lab.como('ana@x.com'), format($x$update public.gastos set estado = 'confirmado' where id = %L returning estado$x$, :'g1'));
update public.app_config set value = value || '{"correos": {"quienes": "todos"}}' where key = 'preferences';
select lab.probar_valor('ya corregido, el aviso de la observación no sale (el gasto ya no está observado)',
  lab.como('benny@team-latam.com'), $q$select 1$q$, format($q$select coalesce(public.preparar_aviso_de_gasto(%L)::text, 'nada')$q$, :'g1'), 'nada');
update public.app_config set value = value - 'correos' where key = 'preferences';
select lab.comprobar('corregido y confirmado, se vuelve a mandar',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');

-- ---------- Aprobar ----------
select lab.comprobar('una integrante no aprueba',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('un admin aprueba la rendición entera',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…con todos sus gastos, y queda quién la aprobó',
  $q$select (select string_agg(distinct estado, ',') from public.gastos where rendicion_id = '$q$ || :'ra' || $q$') || '/' || estado || '/' || aprobada_por
     from public.gastos_rendiciones where id = '$q$ || :'ra' || $q$'$q$, 'aprobado/aprobada/otra.admin@x.com');
select lab.probar('aprobado, un gasto no se corrige', lab.como('ana@x.com'), format($x$update public.gastos set monto = 1 where id = %L$x$, :'g1'), false);
select lab.probar('…ni se borra', lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), false);
select lab.probar('…salvo por el admin fijo, que borra un gasto aprobado', lab.como('benny@team-latam.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), true);
select lab.probar('…no un admin por rol', lab.como('otra.admin@x.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), false);
select lab.comprobar('aprobada, la persona no la borra entera',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…ni un admin por rol',
  $q$select lab.rechaza(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.probar_valor('…el admin fijo sí, con sus gastos (salen de la cuenta corriente)', lab.como('benny@team-latam.com'),
  format($x$select public.gastos_rendicion_borrar(%L)$x$, :'ra'),
  format($x$select (select count(*) from public.gastos where rendicion_id = %L) || '/' || (select count(*) from public.gastos_rendiciones where id = %L)$x$, :'ra', :'ra'), '0/0');
select lab.comprobar('lo de arriba no quedó: la rendición aprobada sigue', $q$select estado from public.gastos_rendiciones where id = '$q$ || :'ra' || $q$'$q$, 'aprobada');
select lab.comprobar('…ni se observa', $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%L, 'otra cosa')::text$x$, '$q$ || :'g2' || $q$'))$q$, 'true');
select lab.comprobar('Diego manda la suya (queda en revisión)',
  $q$select lab.hacer(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'rd' || $q$'))$q$, 'true');

-- ---------- El total rápido ----------
select lab.probar('una persona anota el total rápido de su rendición abierta', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"USD": 120.5, "MXN": 300}' where id = %L$x$, :'ra_mes'), true);
select lab.hacer(lab.como('ana@x.com'), format($x$update public.gastos_rendiciones set total_manual = '{"USD": 120.5, "MXN": 300}' where id = %L returning id::text$x$, :'ra_mes'));
select lab.comprobar('…y queda quién lo anotó', $q$select total_manual_por from public.gastos_rendiciones where id = '$q$ || :'ra_mes' || $q$'$q$, 'ana@x.com');
select lab.probar('una moneda en minúsculas, no', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"usd": 1}' where id = %L$x$, :'ra_mes'), false);
select lab.probar('un monto que no es número, no', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"USD": "mucho"}' where id = %L$x$, :'ra_mes'), false);
select lab.probar('con tres decimales, no', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"USD": 1.005}' where id = %L$x$, :'ra_mes'), false);
select lab.probar('de una rendición, por el navegador se toca solo el total rápido (no el estado)', lab.como('ana@x.com'),
  format($x$update public.gastos_rendiciones set estado = 'aprobada' where id = %L$x$, :'ra_mes'), false);
select lab.probar('…ni el total rápido de otra persona', lab.como('diego@x.com'),
  format($x$update public.gastos_rendiciones set total_manual = '{"USD": 1}' where id = %L$x$, :'ra_mes'), false);
select lab.comprobar('con solo un total rápido, la rendición se puede mandar',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra_mes' || $q$'))$q$, 'true');

-- ---------- La cuenta corriente: los movimientos ----------
select lab.hacer(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto, estado, descripcion)
  values ('ana@x.com', 'recibido', '2026-09-01', 'usd', 500, 'confirmado', 'Adelanto') returning id::text$x$) as m1 \gset
select lab.comprobar('una persona anota lo que recibió, y queda pendiente aunque diga confirmado',
  $q$select estado || '/' || moneda || '/' || cargado_por from public.gastos_movimientos where id = '$q$ || :'m1' || $q$'$q$, 'pendiente/USD/ana@x.com');
select lab.comprobar('no anota movimientos de otra persona',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('diego@x.com', 'recibido', '2026-09-01', 'USD', 10) returning id::text$x$)$q$, 'true');
select lab.comprobar('un ajuste lo anota un admin, no la persona',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('ana@x.com', 'ajuste', '2026-09-01', 'USD', 10) returning id::text$x$)$q$, 'true');
select lab.comprobar('lo recibido es un monto positivo',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('ana@x.com', 'recibido', '2026-09-01', 'USD', -10) returning id::text$x$)$q$, 'true');
select lab.comprobar('la persona no se confirma un movimiento',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_movimiento_confirmar(%L)::text$x$, '$q$ || :'m1' || $q$'))$q$, 'true');
select lab.comprobar('un admin lo confirma',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_movimiento_confirmar(%L)::text$x$, '$q$ || :'m1' || $q$'))$q$, 'true');
select lab.comprobar('…y queda quién lo confirmó', $q$select estado || '/' || confirmado_por from public.gastos_movimientos where id = '$q$ || :'m1' || $q$'$q$, 'confirmado/benny@team-latam.com');
select lab.probar('confirmado, la persona ya no lo cambia', lab.como('ana@x.com'), format($x$update public.gastos_movimientos set monto = 1 where id = %L$x$, :'m1'), false);
select lab.probar('…ni lo borra', lab.como('ana@x.com'), format($x$delete from public.gastos_movimientos where id = %L$x$, :'m1'), false);
select lab.hacer(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('ana@x.com', 'devuelto', '2026-09-20', 'USD', 20) returning id::text$x$) as m2 \gset
select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_movimiento_confirmar(%L)::text$x$, :'m2'));
select lab.hacer(lab.como('ana@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('ana@x.com', 'recibido', '2026-10-01', 'USD', 1000) returning id::text$x$) as m3 \gset
select lab.probar('lo pendiente lo puede corregir la persona', lab.como('ana@x.com'), format($x$update public.gastos_movimientos set descripcion = 'Adelanto de octubre' where id = %L$x$, :'m3'), true);
select lab.comprobar('un admin anota un ajuste (un saldo inicial), ya confirmado',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto, estado, descripcion)
      values ('ana@x.com', 'ajuste', '2026-08-31', 'USD', -50, 'confirmado', 'Saldo inicial') returning estado || '/' || confirmado_por$x$)$q$, 'confirmado/benny@team-latam.com');
select lab.comprobar('otra persona no ve los movimientos de Ana', $q$select lab.hacer(lab.como('diego@x.com'), $x$select count(*)::text from public.gastos_movimientos$x$)$q$, '0');

-- ---------- La cuenta corriente: los números ----------
-- Ana: gastos aprobados de su bolsillo: USD 100 (hotel) + USD 17,50 (el taxi
-- de MXN 350, rendido a mano en dólares) y MXN 200 (el almuerzo, sin
-- rendir en dólares). El pasaje de USD 50 lo pagó la organización y la cena
-- de USD 40, Diego (otra persona de la actividad): no entran.
-- Movimientos confirmados: recibió 500, devolvió 20, ajuste −50. El pedido
-- de 1000 sigue pendiente. Saldo USD: 117,50 + 20 − 50 − 500 = −412,50 (Ana
-- debe); MXN: 200 a su favor.
select lab.comprobar('lo gastado en dólares: solo lo de su bolsillo, con el monto rendido',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'gastado'$x$)$q$, '117.50');
select lab.comprobar('lo que pagó otra persona tampoco entra en la cuenta de esa persona',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select coalesce(public.gastos_cuenta('diego@x.com') -> 'USD' ->> 'gastado', '0')$x$)$q$, '0');
select lab.comprobar('el saldo en dólares (gastado + devuelto + ajuste − recibido)',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'saldo'$x$)$q$, '-412.50');
-- ---------- Reabrir una aprobada (18/11: un comprobante que llegó tarde) ----------
select lab.comprobar('una integrante no reabre su rendición aprobada',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_reabrir(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…ni una abierta se «reabre» (solo una aprobada)',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_reabrir(%L)::text$x$, '$q$ || :'ra_mes' || $q$'))$q$, 'true');
select lab.probar_valor('un admin por rol la reabre: vuelve a abierta, y lo aprobado sigue aprobado y en la cuenta',
  lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_reabrir(%L)$x$, :'ra'),
  format($x$select r.estado || '/' || coalesce(r.aprobada_por, '-') || '/' || (select string_agg(distinct g.estado, ',' order by g.estado) from public.gastos g where g.rendicion_id = r.id)
       || '/' || (public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'gastado') from public.gastos_rendiciones r where r.id = %L$x$, :'ra'), 'abierta/-/aprobado/117.50');
select lab.probar_valor('…y la persona le puede sumar el gasto que faltaba',
  lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_reabrir(%L)$x$, :'ra'),
  format($q$select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, concepto) values (%%L, 'Ticket tardío') returning 'ok'$x$, %L))$q$, :'ra'), 'ok');
select lab.comprobar('lo de arriba no quedó: la rendición sigue aprobada', $q$select estado from public.gastos_rendiciones where id = '$q$ || :'ra' || $q$'$q$, 'aprobada');
select lab.comprobar('lo pendiente se muestra aparte y no cuenta',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'pendiente'$x$)$q$, '-1000.00');
select lab.comprobar('lo que no se rindió en dólares queda en su moneda',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'MXN' ->> 'saldo'$x$)$q$, '200.00');
select lab.comprobar('el total rápido no mueve la cuenta (sigue sin pesos de más)',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'MXN' ->> 'gastado'$x$)$q$, '200.00');
select lab.comprobar('una rendición mandada y sin aprobar aparece «en revisión», no gastada',
  $q$select lab.hacer(lab.como('diego@x.com'), $x$select (public.gastos_cuenta('diego@x.com') -> 'USD' ->> 'en_revision') || '/' || (public.gastos_cuenta('diego@x.com') -> 'USD' ->> 'gastado')$x$)$q$, '30.00/0');
select lab.comprobar('una persona no pide la cuenta de otra',
  $q$select lab.rechaza(lab.como('diego@x.com'), $x$select public.gastos_cuenta('ana@x.com')::text$x$)$q$, 'true');
select lab.comprobar('un admin ve la de cualquiera',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'saldo'$x$)$q$, '-412.50');

-- ---------- Sin vincular ----------
select lab.hacer(lab.como('ana@x.com'), $x$insert into public.gastos(fecha, concepto, tipo, moneda, monto) values ('2026-10-02', 'Taxi', 'transporte', 'USD', 9) returning id::text$x$) as g5 \gset
select lab.comprobar('un gasto se puede cargar sin vincular (la actividad todavía no está)', $q$select coalesce(rendicion_id::text, 'sin vincular') from public.gastos where id = '$q$ || :'g5' || $q$'$q$, 'sin vincular');
select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-10-02')::text$x$) as ra_oct \gset
select lab.probar('…y se vincula después a una rendición suya abierta', lab.como('ana@x.com'),
  format($x$update public.gastos set rendicion_id = %L where id = %L$x$, :'ra_oct', :'g5'), true);
select lab.probar('…pero no a una ya aprobada', lab.como('ana@x.com'), format($x$update public.gastos set rendicion_id = %L where id = %L$x$, :'ra', :'g5'), false);

-- ---------- Los comprobantes en el bucket ----------
select lab.probar('sube el comprobante a la carpeta de un gasto suyo que todavía se corrige', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/%s/ticket.pdf')$x$, :'g5'), true);
select lab.probar('…no a la de un gasto de otra persona', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/%s/ticket.pdf')$x$, :'gd'), false);
select lab.probar('…ni a la de un gasto ya aprobado', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/%s/ticket.pdf')$x$, :'g1'), false);
select lab.probar('…ni a una subcarpeta', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/%s/otra/ticket.pdf')$x$, :'g5'), false);
select lab.probar('…ni a la carpeta de los gastos sin un gasto', lab.como('ana@x.com'),
  $x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/suelto.pdf')$x$, false);
insert into storage.objects (bucket_id, name, created_at) values
  ('adjuntos', 'gastos/' || :'g5' || '/ticket.pdf', now() - interval '10 days'),
  ('adjuntos', 'gastos/' || :'g5' || '/viejo.pdf', now() - interval '10 days'),
  ('adjuntos', 'gastos/' || :'gd' || '/cena.pdf', now() - interval '10 days'),
  ('adjuntos', 'posts/p1/img0_1.jpg', now() - interval '10 days');
update public.gastos set archivo = 'gastos/' || id || '/ticket.pdf' where id = :'g5';
update public.gastos set archivo = 'gastos/' || id || '/cena.pdf' where id = :'gd';
select lab.comprobar('ve su comprobante', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/%'$x$)$q$, '2');
select lab.comprobar('no ve el de otra persona', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from storage.objects where name like '%cena.pdf'$x$)$q$, '0');
select lab.comprobar('un admin los ve todos', $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select count(*)::text from storage.objects where name like 'gastos/%'$x$)$q$, '3');
select lab.comprobar('una observadora, ninguno', $q$select lab.hacer(lab.como('olga@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/%'$x$)$q$, '0');
select lab.comprobar('las fotos de los posteos se siguen viendo como siempre', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from storage.objects where name like 'posts/%'$x$)$q$, '1');
select lab.comprobar('alguien sin sesión pregunta por un comprobante y recibe un «no», no un error',
  $q$select public.gastos_archivo_visible('gastos/' || '$q$ || :'g5' || $q$' || '/ticket.pdf')::text$q$, 'false');
select lab.probar_valor_servicio('la limpieza del bucket NO toma como sobrante un comprobante en uso', 'select 1',
  $q$select case when (public.limpieza_del_bucket() -> 'huerfanos') ? ('gastos/' || '$q$ || :'g5' || $q$' || '/ticket.pdf') then 'sobra' else 'no' end$q$, 'no');
select lab.probar_valor_servicio('…pero sí uno que ningún gasto nombra', 'select 1',
  $q$select case when (public.limpieza_del_bucket() -> 'huerfanos') ? ('gastos/' || '$q$ || :'g5' || $q$' || '/viejo.pdf') then 'sobra' else 'no' end$q$, 'sobra');

-- ---------- El comprobante de un cambio de moneda (18/11) ----------
-- c1 está en la rendición aprobada; c2, en la de octubre, abierta.
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos_cambios(rendicion_id, fecha, entregado_monto, recibido_moneda, recibido_monto) values (%L, '2026-10-02', 50, 'PEN', 180) returning id::text$x$, :'ra_oct')) as c2 \gset
select lab.probar('sube el comprobante de un cambio suyo, con la rendición abierta', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/cambio-%s/recibo.jpg')$x$, :'c2'), true);
select lab.probar('…y lo anota en el cambio', lab.como('ana@x.com'),
  format($x$update public.gastos_cambios set archivo = 'gastos/cambio-%s/recibo.jpg', archivo_nombre = 'recibo.jpg', archivo_tipo = 'image/jpeg' where id = %L$x$, :'c2', :'c2'), true);
select lab.probar('…no con la carpeta de otro cambio', lab.como('ana@x.com'),
  format($x$update public.gastos_cambios set archivo = 'gastos/cambio-%s/recibo.jpg' where id = %L$x$, :'c1', :'c2'), false);
select lab.probar('no sube al de una rendición ya aprobada', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/cambio-%s/recibo.jpg')$x$, :'c1'), false);
select lab.probar('…ni al de otra persona', lab.como('diego@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/cambio-%s/recibo.jpg')$x$, :'c2'), false);
insert into storage.objects (bucket_id, name, created_at) values ('adjuntos', 'gastos/cambio-' || :'c2' || '/recibo.jpg', now() - interval '10 days');
update public.gastos_cambios set archivo = 'gastos/cambio-' || id || '/recibo.jpg' where id = :'c2';
select lab.comprobar('lo ve quien lo anotó', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/cambio-%'$x$)$q$, '1');
select lab.comprobar('otra persona, no', $q$select lab.hacer(lab.como('diego@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/cambio-%'$x$)$q$, '0');
select lab.comprobar('un admin, sí', $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/cambio-%'$x$)$q$, '1');
select lab.probar_valor_servicio('la limpieza no toma como sobrante el comprobante de un cambio', 'select 1',
  $q$select case when (public.limpieza_del_bucket() -> 'huerfanos') ? ('gastos/cambio-' || '$q$ || :'c2' || $q$' || '/recibo.jpg') then 'sobra' else 'no' end$q$, 'no');

-- ---------- El comprobante de un movimiento de la cuenta corriente (17/11) ----------
-- Opcional, en `gastos/mov-<id>/`. m3: pendiente, de Ana. m1: confirmado, de Ana.
select lab.probar('la persona sube el comprobante de un movimiento suyo pendiente', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/mov-%s/recibo.jpg')$x$, :'m3'), true);
select lab.probar('…y lo anota en el movimiento', lab.como('ana@x.com'),
  format($x$update public.gastos_movimientos set archivo = 'gastos/mov-%s/recibo.jpg', archivo_nombre = 'recibo.jpg', archivo_tipo = 'image/jpeg' where id = %L$x$, :'m3', :'m3'), true);
select lab.probar('…no con la carpeta de otro movimiento', lab.como('ana@x.com'),
  format($x$update public.gastos_movimientos set archivo = 'gastos/mov-%s/recibo.jpg' where id = %L$x$, :'m1', :'m3'), false);
select lab.probar('…ni con la de un gasto', lab.como('ana@x.com'),
  format($x$update public.gastos_movimientos set archivo = 'gastos/%s/recibo.jpg' where id = %L$x$, :'g5', :'m3'), false);
select lab.probar('no sube a la de un movimiento ya confirmado', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/mov-%s/recibo.jpg')$x$, :'m1'), false);
select lab.probar('…ni a la de un movimiento de otra persona', lab.como('diego@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/mov-%s/recibo.jpg')$x$, :'m3'), false);
select lab.probar('…ni a una subcarpeta', lab.como('ana@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/mov-%s/otra/recibo.jpg')$x$, :'m3'), false);
select lab.probar('un admin sube el de un movimiento confirmado', lab.como('otra.admin@x.com'),
  format($x$insert into storage.objects(bucket_id, name) values ('adjuntos', 'gastos/mov-%s/transferencia.pdf')$x$, :'m1'), true);
select lab.probar('…y lo anota', lab.como('benny@team-latam.com'),
  format($x$update public.gastos_movimientos set archivo = 'gastos/mov-%s/transferencia.pdf' where id = %L$x$, :'m1', :'m1'), true);
insert into storage.objects (bucket_id, name, created_at) values
  ('adjuntos', 'gastos/mov-' || :'m3' || '/recibo.jpg', now() - interval '10 days'),
  ('adjuntos', 'gastos/mov-' || :'m3' || '/viejo.jpg', now() - interval '10 days');
update public.gastos_movimientos set archivo = 'gastos/mov-' || id || '/recibo.jpg' where id = :'m3';
select lab.comprobar('la persona ve el comprobante de su movimiento', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/mov-%'$x$)$q$, '2');
select lab.comprobar('otra persona, no', $q$select lab.hacer(lab.como('diego@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/mov-%'$x$)$q$, '0');
select lab.comprobar('un admin, sí', $q$select lab.hacer(lab.como('otra.admin@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/mov-%'$x$)$q$, '2');
select lab.comprobar('una observadora, no', $q$select lab.hacer(lab.como('olga@x.com'), $x$select count(*)::text from storage.objects where name like 'gastos/mov-%'$x$)$q$, '0');
select lab.probar_valor_servicio('la limpieza no toma como sobrante el comprobante de un movimiento', 'select 1',
  $q$select case when (public.limpieza_del_bucket() -> 'huerfanos') ? ('gastos/mov-' || '$q$ || :'m3' || $q$' || '/recibo.jpg') then 'sobra' else 'no' end$q$, 'no');
select lab.probar_valor_servicio('…pero sí uno que ningún movimiento nombra', 'select 1',
  $q$select case when (public.limpieza_del_bucket() -> 'huerfanos') ? ('gastos/mov-' || '$q$ || :'m3' || $q$' || '/viejo.jpg') then 'sobra' else 'no' end$q$, 'sobra');

-- ---------- La llave de servicio (una restauración) escribe tal cual ----------
select lab.probar_valor_servicio('una copia restaurada trae los gastos con su estado y su autor',
  $q$insert into public.gastos(id, autor, concepto, estado, fecha, tipo, creado_el) values ('00000000-0000-0000-0000-000000000001', 'ana@x.com', 'Restaurado', 'aprobado', '2026-01-01', 'comida', '2026-01-02')$q$,
  $q$select estado || '/' || autor || '/' || creado_el::date from public.gastos where id = '00000000-0000-0000-0000-000000000001'$q$, 'aprobado/ana@x.com/2026-01-02');

-- ---------- La configuración del módulo (Administración → Gastos) ----------
-- Un admin prende el módulo y arma los tipos; la forma la controla la base.
select lab.comprobar('un admin guarda el interruptor y los tipos',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"prendido": true, "abierto": false, "tipos": [{"key": "comida"}, {"key": "peajes", "label": "Peajes"}, {"key": "reunion", "oculto": true}]}}')::text$x$)$q$, 'false');
select lab.comprobar('…y queda guardado tal cual',
  $q$select jsonb_array_length(value -> 'gastos' -> 'tipos')::text || '/' || (value -> 'gastos' ->> 'prendido') from public.app_config where key = 'preferences'$q$, '3/true');
select lab.comprobar('cambiar otra preferencia no tropieza con la de gastos',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"extraCities": {}}')::text$x$)$q$, 'false');
select lab.comprobar('una clave que no existe, no',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"color": "rojo"}}')::text$x$)$q$, 'true');
select lab.comprobar('el interruptor es sí o no, no un texto',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"prendido": "si"}}')::text$x$)$q$, 'true');
select lab.comprobar('los tipos son una lista',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"tipos": {"key": "comida"}}}')::text$x$)$q$, 'true');
select lab.comprobar('la clave de un tipo, en minúscula y sin espacios',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"tipos": [{"key": "Comida rica"}]}}')::text$x$)$q$, 'true');
select lab.comprobar('dos tipos con la misma clave, no',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', '{"gastos": {"tipos": [{"key": "comida"}, {"key": "comida", "label": "Otra"}]}}')::text$x$)$q$, 'true');
select lab.comprobar('un nombre de más de 60 letras, no',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', jsonb_build_object('gastos', jsonb_build_object('tipos', jsonb_build_array(jsonb_build_object('key', 'largo', 'label', repeat('x', 61))))))::text$x$)$q$, 'true');
select lab.comprobar('más de 40 tipos, no',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), $x$select public.guardar_config('preferences', jsonb_build_object('gastos', jsonb_build_object('tipos', (select jsonb_agg(jsonb_build_object('key', 't' || i)) from generate_series(1, 41) i))))::text$x$)$q$, 'true');
select lab.comprobar('una integrante no abre los gastos para sí misma',
  $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.guardar_config('preferences', '{"gastos": {"abierto": true}}')::text$x$)$q$, 'true');
select lab.comprobar('lo rechazado no cambió nada',
  $q$select jsonb_array_length(value -> 'gastos' -> 'tipos')::text || '/' || coalesce(value -> 'gastos' ->> 'abierto', '-') from public.app_config where key = 'preferences'$q$, '3/false');

-- ---------- Reabrir: se revisa solo lo nuevo o corregido (18/11) ----------
-- «El único que debería quedar para revisar tiene que ser el que tuvo cambios, no todos nuevamente.»
-- (Las pruebas de la configuración, justo arriba, lo dejaron cerrado para el equipo: se abre para Ana.)
update public.app_config set value = jsonb_set(value, '{gastos,abierto}', 'true') where key = 'preferences';
select lab.comprobar('cada gasto aprobado guarda cuándo se aprobó',
  $q$select count(*) filter (where aprobado_el is null) || '/' || count(*) from public.gastos where rendicion_id = '$q$ || :'ra' || $q$' and estado = 'aprobado'$q$, '0/5');
select aprobado_el::text as ap_hotel from public.gastos where id = :'g1' \gset
select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_reabrir(%L)::text$x$, :'ra'));
select lab.comprobar('reabierta, lo aprobado sigue aprobado',
  $q$select r.estado || '/' || (select string_agg(distinct g.estado, ',') from public.gastos g where g.rendicion_id = r.id) from public.gastos_rendiciones r where r.id = '$q$ || :'ra' || $q$'$q$, 'abierta/aprobado');
select lab.probar('…y la persona no lo corrige', lab.como('ana@x.com'), format($x$update public.gastos set monto = 1 where id = %L$x$, :'g1'), false);
select lab.probar('…ni lo borra', lab.como('ana@x.com'), format($x$delete from public.gastos where id = %L$x$, :'g1'), false);
select lab.comprobar('…ni borra la rendición entera (tiene gastos aprobados)',
  $q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_borrar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.hacer(lab.como('ana@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado, aprobado_el)
  values (%L, '2026-09-05', 'Ticket que llegó tarde', 'comida', 'USD', 12, 'persona', 'confirmado', now()) returning id::text$x$, :'ra')) as g_tarde \gset
select lab.comprobar('suma el que llegó tarde, y no se puede dar por aprobado desde el navegador',
  $q$select estado || '/' || coalesce(aprobado_el::text, '-') from public.gastos where id = '$q$ || :'g_tarde' || $q$'$q$, 'confirmado/-');
select lab.comprobar('mientras está reabierta, lo aprobado sigue en la cuenta corriente',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'gastado'$x$)$q$, '117.50');
select lab.comprobar('se vuelve a mandar con lo aprobado adentro',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…y queda en revisión solo el nuevo: lo aprobado no vuelve a revisarse',
  $q$select string_agg(estado || ':' || concepto, ', ' order by concepto) filter (where estado <> 'aprobado') || ' / ' || count(*) filter (where estado = 'aprobado')
     from public.gastos where rendicion_id = '$q$ || :'ra' || $q$'$q$, 'enviado:Ticket que llegó tarde / 5');
select lab.comprobar('en la cuenta, lo aprobado gastado y lo nuevo en revisión',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select (public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'gastado') || '/' || (public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'en_revision')$x$)$q$, '117.50/12.00');
select lab.comprobar('para corregir uno aprobado, un admin lo observa',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%L, 'Corregí la fecha del hotel')::text$x$, '$q$ || :'g1' || $q$'))$q$, 'true');
select lab.comprobar('…y la devuelve',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_devolver(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, '1');
select lab.probar('…y la persona lo puede corregir', lab.como('ana@x.com'), format($x$update public.gastos set fecha = '2026-09-09' where id = %L$x$, :'g1'), true);
select lab.hacer(lab.como('ana@x.com'), format($x$update public.gastos set fecha = '2026-09-09', estado = 'confirmado' where id = %L returning estado$x$, :'g1'));
select lab.comprobar('corregido, se manda de nuevo',
  $q$select lab.hacer(lab.como('ana@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('…en revisión, el nuevo y el corregido; los demás siguen aprobados',
  $q$select count(*) filter (where estado = 'enviado') || '+' || count(*) filter (where estado = 'aprobado') from public.gastos where rendicion_id = '$q$ || :'ra' || $q$'$q$, '2+4');
select lab.comprobar('se aprueba de nuevo',
  $q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%L)::text$x$, '$q$ || :'ra' || $q$'))$q$, 'true');
select lab.comprobar('el corregido conserva cuándo se aprobó la primera vez (su lugar en el PDF no cambia); el nuevo va después',
  $q$select ((select aprobado_el::text from public.gastos where id = '$q$ || :'g1' || $q$') = '$q$ || :'ap_hotel' || $q$')::text || '/' ||
     ((select aprobado_el from public.gastos where id = '$q$ || :'g_tarde' || $q$') > '$q$ || :'ap_hotel' || $q$'::timestamptz)::text$q$, 'true/true');
select lab.comprobar('y en la cuenta suma el nuevo',
  $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com') -> 'USD' ->> 'gastado'$x$)$q$, '129.50');
select lab.probar_valor('reabierta otra vez, un admin observa uno aprobado aunque no la hayan mandado',
  lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_reabrir(%L)$x$, :'ra'),
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%%L, 'Falta la factura')::text$x$, %L))
     || '/' || lab.hacer(lab.como('benny@team-latam.com'), format($x$select g.estado || '/' || r.estado from public.gastos g join public.gastos_rendiciones r on r.id = g.rendicion_id where g.id = %%L$x$, %L))$q$,
     :'g2', :'g2'), 'true/observado/observada');
select lab.comprobar('aprobada, uno aprobado no se observa (hay que reabrirla)',
  $q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_observar(%L, 'otra cosa')::text$x$, '$q$ || :'g2' || $q$'))$q$, 'true');

-- ---------- Lo propio lo aprueba otro admin (D17, 19/11) ----------
select lab.hacer(lab.como('benny@team-latam.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-09-17', 'Taxi a la oficina', 'transporte', 'USD', 9, 'persona', 'confirmado') returning id::text$x$, :'rb_mes')) as gb \gset
select lab.comprobar('el admin fijo manda la suya',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_enviar(%%L)::text$x$, %L))$q$, :'rb_mes'), 'true');
select lab.comprobar('…y no la aprueba él: hay otro admin',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rb_mes'), 'error: La tuya la aprueba otro admin o Finanzas');
select lab.comprobar('…la aprueba el otro admin',
  format($q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rb_mes'), 'true');
select lab.hacer(lab.como('otra.admin@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-09-18')::text$x$) as ro \gset
select lab.hacer(lab.como('otra.admin@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-09-18', 'Café', 'comida', 'USD', 4, 'persona', 'confirmado') returning id::text$x$, :'ro')) as go \gset
select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'ro'));
select lab.comprobar('un admin por rol tampoco aprueba la suya',
  format($q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'ro'), 'error: La tuya la aprueba otro admin o Finanzas');
select lab.comprobar('…la aprueba el admin fijo',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'ro'), 'true');
select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_rendicion_abrir(null, '2026-10-02')::text$x$) as rb_oct \gset
select lab.hacer(lab.como('benny@team-latam.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-10-02', 'Estacionamiento', 'transporte', 'USD', 3, 'persona', 'confirmado') returning id::text$x$, :'rb_oct')) as gb2 \gset
select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'rb_oct'));
update public.members set role = 'member' where email = 'otra.admin@x.com';
select lab.comprobar('si no hay otro admin, el admin fijo aprueba la suya',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rb_oct'), 'true');
update public.members set role = 'admin' where email = 'otra.admin@x.com';

-- ---------- Finanzas (19/11/2026): ve y gestiona todo, sin ser admin ----------
insert into public.members(email, name, nickname, role) values ('fin@x.com', 'Fin', 'fin', 'finance');
select lab.comprobar('Finanzas tiene los gastos abiertos', $q$select lab.hacer(lab.como('fin@x.com'), $x$select public.gastos_habilitado()::text$x$)$q$, 'true');
select lab.comprobar('…es gestora de gastos y no es admin', $q$select lab.hacer(lab.como('fin@x.com'), $x$select public.es_gestor_gastos()::text || '/' || public.es_admin_rol()::text$x$)$q$, 'true/false');
select lab.comprobar('una integrante común no es gestora', $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.es_gestor_gastos()::text$x$)$q$, 'false');
select lab.comprobar('una observadora tampoco', $q$select lab.hacer(lab.como('olga@x.com'), $x$select public.es_gestor_gastos()::text$x$)$q$, 'false');
select lab.comprobar('alguien de afuera tampoco', $q$select lab.hacer(lab.como('afuera@x.com'), $x$select public.es_gestor_gastos()::text$x$)$q$, 'false');
select count(*)::text as ng, (select count(*) from public.gastos_rendiciones)::text as nr from public.gastos \gset
select lab.comprobar('Finanzas ve todos los gastos', $q$select lab.hacer(lab.como('fin@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, :'ng');
select lab.comprobar('…y todas las rendiciones', $q$select lab.hacer(lab.como('fin@x.com'), $x$select count(*)::text from public.gastos_rendiciones$x$)$q$, :'nr');
select lab.comprobar('…y la cuenta de otra persona', $q$select lab.rechaza(lab.como('fin@x.com'), $x$select public.gastos_cuenta('ana@x.com')::text$x$)$q$, 'false');
select lab.comprobar('una integrante sigue sin ver la de otra', $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_cuenta('diego@x.com')::text$x$)$q$, 'true');
-- Lo que manda Diego: una rendición para observar y otra para aprobar.
select lab.hacer(lab.como('diego@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-11-02')::text$x$) as rfo \gset
select lab.hacer(lab.como('diego@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-11-02', 'Taxi del seminario', 'transporte', 'USD', 30, 'persona', 'confirmado') returning id::text$x$, :'rfo')) as gfo \gset
select lab.hacer(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'rfo'));
select lab.comprobar('Finanzas ve el comprobante de otra persona', $q$select lab.hacer(lab.como('fin@x.com'), $x$select public.gastos_archivo_visible('gastos/$q$ || :'gfo' || $q$/a.jpg')::text$x$)$q$, 'true');
select lab.comprobar('…y una integrante no el de otra', $q$select lab.hacer(lab.como('ana@x.com'), $x$select public.gastos_archivo_visible('gastos/$q$ || :'gfo' || $q$/a.jpg')::text$x$)$q$, 'false');
select lab.comprobar('Finanzas observa un gasto con un comentario',
  format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_observar(%%L, 'Falta el comprobante')::text$x$, %L))$q$, :'gfo'), 'true');
select lab.comprobar('…y puede devolver la rendición', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_devolver(%%L)::text$x$, %L))$q$, :'rfo'), '1');
select lab.hacer(lab.como('diego@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-10-03')::text$x$) as rfa \gset
select lab.hacer(lab.como('diego@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-10-03', 'Café', 'comida', 'USD', 6, 'persona', 'confirmado') returning id::text$x$, :'rfa')) as gfa \gset
select lab.hacer(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'rfa'));
select lab.comprobar('Finanzas aprueba la rendición de otra persona', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rfa'), 'true');
-- Lo propio lo aprueba otro (como con los admins).
select lab.hacer(lab.como('fin@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-11-04')::text$x$) as rff \gset
select lab.hacer(lab.como('fin@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-11-04', 'Almuerzo', 'comida', 'USD', 12, 'persona', 'confirmado') returning id::text$x$, :'rff')) as gff \gset
select lab.comprobar('Finanzas carga y manda sus propios gastos', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_enviar(%%L)::text$x$, %L))$q$, :'rff'), 'true');
select lab.comprobar('…y no aprueba la suya', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rff'), 'error: La tuya la aprueba otro admin o Finanzas');
select lab.comprobar('…la aprueba un admin', format($q$select lab.hacer(lab.como('otra.admin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rff'), 'true');
select lab.comprobar('Finanzas no abre una rendición en una actividad en la que no participó',
  $q$select lab.rechaza(lab.como('fin@x.com'), $x$select public.gastos_rendicion_abrir('p2', null)::text$x$)$q$, 'true');
select lab.comprobar('…ni borra rendiciones ajenas', format($q$select lab.rechaza(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_borrar(%%L)::text$x$, %L))$q$, :'rfa'), 'true');
select lab.probar('…ni borra gastos ajenos', lab.como('fin@x.com'), format($x$delete from public.gastos where id = %L$x$, :'gfa'), false);
-- La plata: confirma lo que anotó otra persona y anota ajustes.
select lab.hacer(lab.como('diego@x.com'), $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto) values ('diego@x.com', 'recibido', '2026-11-05', 'USD', 80) returning id::text$x$) as mvf \gset
select lab.comprobar('Finanzas confirma la plata que anotó otra persona', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_movimiento_confirmar(%%L)::text$x$, %L))$q$, :'mvf'), 'true');
select lab.probar('…y anota un ajuste en la cuenta de otra persona', lab.como('fin@x.com'),
  $x$insert into public.gastos_movimientos(persona, tipo, fecha, moneda, monto, estado) values ('diego@x.com', 'ajuste', '2026-11-06', 'USD', -5, 'confirmado')$x$, true);
select lab.probar('una integrante no confirma lo suyo', lab.como('diego@x.com'), format($x$select public.gastos_movimiento_confirmar(%L)$x$, :'mvf'), false);
-- Si hay Finanzas, el admin fijo ya no aprueba la suya aunque no quede otro admin.
update public.members set role = 'member' where email = 'otra.admin@x.com';
select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_rendicion_abrir(null, '2026-11-07')::text$x$) as rbf \gset
select lab.hacer(lab.como('benny@team-latam.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-11-07', 'Peaje', 'transporte', 'USD', 5, 'persona', 'confirmado') returning id::text$x$, :'rbf')) as gbf \gset
select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'rbf'));
select lab.comprobar('con Finanzas en el equipo, el admin fijo ya no aprueba la suya: la aprueba Finanzas',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rbf'), 'error: La tuya la aprueba otro admin o Finanzas');
select lab.comprobar('…y Finanzas la aprueba', format($q$select lab.hacer(lab.como('fin@x.com'), format($x$select public.gastos_rendicion_aprobar(%%L)::text$x$, %L))$q$, :'rbf'), 'true');
update public.members set role = 'admin' where email = 'otra.admin@x.com';
select lab.comprobar('el rol «finance» es un valor permitido y cualquier otro no', $q$select (select count(*) from pg_constraint where conname = 'members_role_check' and pg_get_constraintdef(oid) like '%finance%')::text$q$, '1');
select lab.probar('Finanzas no se cambia el rol a admin', lab.como('fin@x.com'), $x$update public.members set role = 'admin' where email = 'fin@x.com'$x$, false);

-- ---------- El aviso por correo de una rendición mandada (19/11/2026) ----------
truncate public.avisos_enviados, public.avisos_listos;
update public.app_config set value = value || '{"correos": {"quienes": "todos"}}' where key = 'preferences';
select lab.hacer(lab.como('diego@x.com'), $x$select public.gastos_rendicion_abrir(null, '2026-12-02')::text$x$) as rav \gset
select lab.hacer(lab.como('diego@x.com'), format($x$insert into public.gastos(rendicion_id, fecha, concepto, tipo, moneda, monto, pago, estado)
  values (%L, '2026-12-02', 'Taxi', 'transporte', 'USD', 33, 'persona', 'confirmado') returning id::text$x$, :'rav'));
select lab.probar_valor('abierta, la rendición no avisa a nadie', lab.como('diego@x.com'), $q$select 1$q$,
  format($q$select coalesce(public.preparar_aviso_de_rendicion(%L)::text, 'nada')$q$, :'rav'), 'nada');
select lab.hacer(lab.como('diego@x.com'), format($x$select public.gastos_rendicion_enviar(%L)::text$x$, :'rav'));
select lab.probar_valor('otra persona no puede pedir el aviso de una rendición ajena', lab.como('ana@x.com'), $q$select 1$q$,
  format($q$select coalesce(public.preparar_aviso_de_rendicion(%L)::text, 'nada')$q$, :'rav'), 'nada');
select lab.probar_valor('ni un admin: lo pide quien la mandó', lab.como('benny@team-latam.com'), $q$select 1$q$,
  format($q$select coalesce(public.preparar_aviso_de_rendicion(%L)::text, 'nada')$q$, :'rav'), 'nada');
select lab.hacer(lab.como('diego@x.com'), format($x$select coalesce(public.preparar_aviso_de_rendicion(%L)::text, 'nada')$x$, :'rav')) as t1 \gset
select lab.comprobar('quien la mandó recibe solo un turno: no ve a quién le llega', format($q$select string_agg(k, ',') from jsonb_object_keys(%L::jsonb) k$q$, :'t1'), 'ticket');
select lab.comprobar('le llega a los admins y a Finanzas, no a quien la mandó: el admin fijo, el otro admin y Finanzas',
  $q$select string_agg(email, ',' order by email) from public.avisos_enviados where tipo = 'rendicion'$q$, 'benny@team-latam.com,fin@x.com,otra.admin@x.com');
select lab.comprobar('lo que se arma: quién la mandó, dónde va, cuántos gastos y el total por moneda',
  format($q$select (x ->> 'autor') || '|' || (x ->> 'mes') || '|' || (x ->> 'gastos') || '|' || (x -> 'totales' ->> 'USD') || '|' || (x ->> 'rendicion') from (select lab.aviso(%L::jsonb) x) y$q$, :'t1'),
  'Diego|2026-12-01|1|33.00|' || :'rav');
select lab.comprobar('sale una sola vez por cada vez que se manda',
  format($q$select lab.hacer(lab.como('diego@x.com'), format($x$select coalesce(public.preparar_aviso_de_rendicion(%%L)::text, 'nada')$x$, %L))$q$, :'rav'), 'nada');
-- Quien lo apagó (el aviso de gastos de «Mis preferencias») no lo recibe.
truncate public.avisos_enviados, public.avisos_listos;
insert into public.user_prefs(email, prefs) values ('fin@x.com', '{"emailGastos": false}') on conflict (email) do update set prefs = excluded.prefs;
select lab.hacer(lab.como('diego@x.com'), format($x$select coalesce(public.preparar_aviso_de_rendicion(%L)::text, 'nada')$x$, :'rav'));
select lab.comprobar('si Finanzas lo apagó, no le llega (a los otros dos sí)',
  $q$select string_agg(email, ',' order by email) from public.avisos_enviados where tipo = 'rendicion'$q$, 'benny@team-latam.com,otra.admin@x.com');
delete from public.user_prefs where email = 'fin@x.com';
truncate public.avisos_enviados, public.avisos_listos;

-- ---------- Cerrados de nuevo para el equipo ----------
update public.app_config set value = '{"gastos": {"abierto": false}}' where key = 'preferences';
select lab.comprobar('cerrados, la integrante deja de ver hasta lo suyo', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, '0');
select lab.comprobar('…y su cuenta', $q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_cuenta('ana@x.com')::text$x$)$q$, 'true');
select lab.comprobar('el admin sigue viendo todo', $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select (count(*) > 0)::text from public.gastos$x$)$q$, 'true');
select lab.comprobar('Finanzas sigue viendo todo aunque estén cerrados al equipo', $q$select lab.hacer(lab.como('fin@x.com'), $x$select (count(*) > 0)::text || '/' || public.gastos_habilitado()::text from public.gastos$x$)$q$, 'true/true');

-- ---------- Importar lo histórico (20/11/2026) ----------
truncate public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
select 'a0000000-0000-4000-8000-000000000001' as lote \gset
select $j$[
 {"titulo":"Visita de prueba","lugar":"Ciudad Ejemplo","pais":"Chile","desde":"2026-09-10","hasta":"2026-09-14","historica":true,
  "gastos":[{"fecha":"2026-09-10","concepto":"Taxi","tipo":"transporte","moneda":"USD","monto":40,"pago":"persona"},
            {"fecha":"2026-09-11","concepto":"Hotel","tipo":"alojamiento","moneda":"USD","monto":300,"rendido_moneda":"USD","rendido_monto":300,"pago":"organizacion"}]},
 {"titulo":"Rutina octubre","rutina_mes":"2026-10-01","historica":false,
  "gastos":[{"fecha":"2026-10-03","concepto":"Librería","tipo":"oficina","moneda":"USD","monto":25,"pago":"persona"}]}
]$j$ as lote_json \gset
select lab.comprobar('un integrante no importa', format($q$select lab.rechaza(lab.como('ana@x.com'), format($x$select public.gastos_importar(%%L, %%L)::text$x$, %L, %L))$q$, :'lote', :'lote_json'), 'true');
select lab.comprobar('Finanzas tampoco importa', format($q$select lab.rechaza(lab.como('fin@x.com'), format($x$select public.gastos_importar(%%L, %%L)::text$x$, %L, %L))$q$, :'lote', :'lote_json'), 'true');
select lab.comprobar('el admin importa: dos rendiciones y tres gastos',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), format($x$select public.gastos_importar(%%L, %%L)::text$x$, %L, %L))$q$, :'lote', :'lote_json'), '{"gastos": 3, "movimientos": 0, "rendiciones": 2}');
select lab.comprobar('lo importado queda aprobado, a nombre de quien importa y con su lugar y país',
  $q$select string_agg(r.estado || '|' || r.autor || '|' || coalesce(r.pais, '-') || '|' || r.historica::text, ',' order by r.titulo) from public.gastos_rendiciones r$q$,
  'aprobada|benny@team-latam.com|-|false,aprobada|benny@team-latam.com|Chile|true');
select lab.comprobar('los gastos quedan aprobados', $q$select string_agg(distinct estado, ',') from public.gastos$q$, 'aprobado');
select lab.comprobar('la tanda no se importa dos veces', format($q$select lab.rechaza(lab.como('benny@team-latam.com'), format($x$select public.gastos_importar(%%L, %%L)::text$x$, %L, %L))$q$, :'lote', :'lote_json'), 'true');
select lab.comprobar('lo histórico NO entra en la cuenta corriente; lo que no es histórico, sí',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select (public.gastos_cuenta('benny@team-latam.com') -> 'USD' ->> 'gastado')$x$)$q$, '25.00');
select lab.comprobar('Finanzas ve lo importado', $q$select lab.hacer(lab.como('fin@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, '3');
select lab.comprobar('un integrante no ve lo importado', $q$select lab.hacer(lab.como('ana@x.com'), $x$select count(*)::text from public.gastos$x$)$q$, '0');
select lab.comprobar('un integrante no deshace una tanda', format($q$select lab.rechaza(lab.como('ana@x.com'), $x$select public.gastos_importar_deshacer(%L)::text$x$)$q$, :'lote'), 'true');
select lab.comprobar('un gasto con un tipo roto frena toda la tanda (no entra nada)',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar('a0000000-0000-4000-8000-000000000002', '[{"titulo":"X","gastos":[{"fecha":"2026-01-01","concepto":"ok","tipo":"transporte","monto":1},{"fecha":"2026-01-02","concepto":"mal","tipo":"CON ESPACIOS","monto":1}]}]'::jsonb)::text$x$) like 'error:%'$q$, 'true');
select lab.comprobar('…y de esa tanda no quedó nada', $q$select count(*)::text from public.gastos_rendiciones where lote_id = 'a0000000-0000-4000-8000-000000000002'$q$, '0');
select lab.comprobar('el admin deshace la tanda entera',
  format($q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar_deshacer(%L)::text$x$)$q$, :'lote'), '{"gastos": 3, "movimientos": 0, "rendiciones": 2}');
select lab.comprobar('…y no queda nada', $q$select (select count(*) from public.gastos)::text || '/' || (select count(*) from public.gastos_rendiciones)::text$q$, '0/0');

-- La plata recibida y devuelta entra como movimientos confirmados de quien importa, en la misma tanda.
select lab.comprobar('solo movimientos también es una tanda: entran confirmados, a nombre de quien importa',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar('a0000000-0000-4000-8000-000000000003', '[]'::jsonb, '[{"tipo":"recibido","fecha":"2026-10-15","moneda":"USD","monto":10825,"descripcion":"Fondos"},{"tipo":"devuelto","fecha":"2026-10-20","moneda":"usd","monto":100}]'::jsonb)::text$x$)$q$, '{"gastos": 0, "movimientos": 2, "rendiciones": 0}');
select lab.comprobar('…quedan confirmados, por el admin que importó, con la moneda en mayúsculas',
  $q$select string_agg(tipo || '|' || estado || '|' || persona || '|' || moneda || '|' || monto, ',' order by tipo) from public.gastos_movimientos$q$, 'devuelto|confirmado|benny@team-latam.com|USD|100.00,recibido|confirmado|benny@team-latam.com|USD|10825.00');
select lab.comprobar('…y mueven la cuenta corriente: lo recibido resta, lo devuelto suma',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select (public.gastos_cuenta('benny@team-latam.com') -> 'USD' ->> 'saldo')$x$)$q$, '-10725.00');
select lab.comprobar('un movimiento con tipo roto frena toda la tanda',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar('a0000000-0000-4000-8000-000000000004', '[]'::jsonb, '[{"tipo":"salario","fecha":"2026-10-15","moneda":"USD","monto":1}]'::jsonb)::text$x$) like 'error:%'$q$, 'true');
select lab.comprobar('una tanda vacía no se importa', $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar('a0000000-0000-4000-8000-000000000005', '[]'::jsonb)::text$x$) like 'error:%'$q$, 'true');
select lab.comprobar('deshacer la tanda borra también los movimientos',
  $q$select lab.hacer(lab.como('benny@team-latam.com'), $x$select public.gastos_importar_deshacer('a0000000-0000-4000-8000-000000000003')::text$x$)$q$, '{"gastos": 0, "movimientos": 2, "rendiciones": 0}');
select lab.comprobar('…y no queda ninguno', $q$select count(*)::text from public.gastos_movimientos$q$, '0');
-- Limpieza, para las pruebas que vienen después.
truncate public.gastos_comentarios, public.gastos, public.gastos_rendiciones, public.gastos_movimientos cascade;
delete from public.app_config where key = 'preferences';
delete from storage.objects;

\set QUIET off
select n, '  FALLA  ' || nombre || ' — ' || detalle as falla from lab.resultados where esperado <> obtenido order by n;
select count(*) filter (where esperado=obtenido) || ' pasaron, ' ||
       count(*) filter (where esperado<>obtenido) || ' fallaron  (de ' || count(*) || ')' as resultado from lab.resultados;
