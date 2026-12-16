-- La lista blanca de funciones de `public` que anon y authenticated pueden ejecutar
-- (docs/AUDITORIA.md, R27). La comparten DOS lugares, para que no se desfasen:
--   * supabase/pruebas/75-funciones-ejecutables.sql, contra el laboratorio;
--   * supabase/verificar/permisos.sql, contra la base de verdad.
-- Crea la tabla temporal `esperadas`. NO empieza con dos dígitos a propósito: el corredor
-- de supabase/pruebas/ corre solo los archivos NN-*.sql, y este no es una prueba.
-- ---------- La lista ----------
-- (firma, ¿la ejecuta anon?, ¿la ejecuta authenticated?)
--
-- Quedan afuera las funciones de disparador (devuelven `trigger`): Postgres
-- no deja llamarlas a mano ("trigger functions can only be called as
-- triggers"), y más abajo se comprueba.
create temp table esperadas (firma text primary key, anon boolean not null, authenticated boolean not null);
insert into esperadas values
  -- Ayudantes que dicen algo de QUIEN LLAMA, nada de los demás. anon las
  -- ejecuta porque las políticas las usan; sin sesión devuelven "no".
  ('admin_fijo()',                          true, true),   -- una constante
  ('mi_correo()',                           true, true),   -- el correo de su propia credencial
  ('mi_rol()',                              true, true),   -- security definer: su rol, 'member' si no está
  ('esta_aprobado()',                       true, true),   -- security definer: ¿está en el equipo?
  ('es_admin_fijo()',                       true, true),
  ('es_admin_rol()',                        true, true),
  ('puede_gestionar_brujula()',             true, true),   -- Brújula (30-brujula.sql, 23/11/2026): admin fijo o de rol; solo un sí o un no sobre quien llama
  ('puede_gestionar_gastos_drive()',        false, true),  -- Gastos, copia a Drive (31-gastos-drive.sql, 28/11/2026): admin fijo o de rol; solo un sí o un no sobre quien llama
  ('puede_gestionar_gastos_planilla()',     false, true),  -- Gastos, carga a la planilla (33-gastos-planilla.sql, 3/12/2026): admin fijo o de rol; solo un sí o un no sobre quien llama
  ('es_finanzas()',                         true, true),   -- Finanzas (19/11/2026): solo devuelve si quien llama tiene ese rol
  ('es_gestor_gastos()',                    true, true),   -- admin fijo, admin por rol o Finanzas: solo un sí o un no
  ('puede_escribir()',                      true, true),
  ('sesion_valida()',                       true, true),
  ('correo_de_su_google()',                 true, true),   -- security definer: solo mira SU identidad
  ('sin_sesion_de_persona()',               true, true),
  ('puede_editar_posteo(text, text, text[])', true, true), -- puro: compara los argumentos con su correo
  ('datos_del_pedido()',                    true, true),   -- navegador e IP de SU propio pedido
  -- Gastos (27-gastos.sql): dicen algo de QUIEN LLAMA y nada de los demás.
  -- Las usan las políticas; sin sesión contestan «no».
  -- Última entrada de cada persona (28-ultimas-entradas.sql, 20/11/2026): solo devuelve filas a un admin.
  ('ultimas_entradas()',                    false, true),
  -- «Ya podés entrar» (29-aviso-de-acceso.sql, D26-A): solo un admin, solo para alguien recién aprobado, una vez.
  ('preparar_aviso_de_acceso(text)',        false, true),
  ('gastos_habilitado()',                   true, true),   -- security definer: ¿los gastos están abiertos para mí?
  ('gastos_archivo_visible(text)',          true, true),   -- security definer: ¿puedo ver ESTE comprobante? (sí solo si es mío o soy admin)
  ('gastos_archivo_subible(text)',          true, true),   -- security definer: ¿puedo subir a ESTA ruta? (solo a un gasto mío que se puede corregir)
  -- Puras: solo miran lo que se les pasa (validaciones y comparaciones).
  ('archivos_ok(jsonb)',                    true, true),
  ('campos_cambiados(jsonb, jsonb)',        true, true),
  ('ciudades_ok(jsonb)',                    true, true),
  ('entero_de_pref(jsonb, integer, integer, integer)', true, true),
  ('es_importado(posts)',                   true, true),
  ('es_participante(jsonb, text)',          true, true),
  ('fecha_de_papelera(text)',               true, true),
  ('fechas_ok(text[], integer)',            true, true),
  ('links_ok(jsonb)',                       true, true),
  ('lista_ok(jsonb, integer)',              true, true),
  ('mudanzas_ok(jsonb)',                    true, true),
  ('participantes_ok(jsonb)',               true, true),
  ('rutas_ok(text[], integer)',             true, true),
  ('sin_tildes(text)',                      true, true),
  ('sincronizacion_ok(jsonb)',              true, true),
  ('telefonos_ok(jsonb)',                   true, true),
  ('territorio_ok(jsonb)',                  true, true),
  ('textos_ok(text[], integer, integer)',   true, true),
  ('tipo_ok(jsonb)',                        true, true),
  ('tipos_ok(jsonb)',                       true, true),
  ('gastos_totales_ok(jsonb)',              true, true),   -- pura: un total por moneda bien formado (27-gastos.sql)
  ('gastos_config_ok(jsonb)',               true, true),   -- pura: la forma de preferences → gastos (27-gastos.sql)
  -- security invoker: pasan por las políticas de quien llama. anon las
  -- ejecuta pero no tiene permiso sobre ninguna tabla, así que no logra nada.
  ('guardar_config(text, jsonb)',           true, true),
  ('guardar_preferencias(jsonb)',           true, true),
  ('me_gusta_comentario(text, boolean)',    true, true),
  ('me_gusta_posteo(text, boolean)',        true, true),
  ('resumen_de_posteo(jsonb)',              true, true),   -- lee app_config con los permisos de quien llama
  -- Solo con sesión (anon no las ejecuta): las de administración cortan
  -- adentro si no sos admin; las de avisos, si no es tu pedido.
  ('agenda_sacar_lista(text, boolean)',    false, true),  -- admin (26-agenda-sacar-lista.sql)
  ('agenda_traer(text, jsonb, jsonb)',      false, true),  -- admin (instituciones y lugares, 24-agenda-lugares-al-traer.sql)
  ('aviso_al_admin_enviado()',              false, true),  -- solo sobre SU pedido de acceso
  ('anotar_error(text, text, text, jsonb)', false, true),  -- solo anota con el correo de quien llama; tope por hora
  ('clasificar_importados(jsonb)',          false, true),  -- admin (security invoker)
  ('contar_problema(text, text, jsonb)',    false, true),  -- solo con el correo de quien llama; tope por hora
  ('devolver_al_registro(text[])',          false, true),  -- admin
  ('informe_vigente(text)',                false, true),  -- solo con el correo de quien llama; dice si SU enlace sigue valiendo
  ('olvidar_preferencias(text)',            false, true),  -- admin; las del admin fijo, solo él
  ('pedir_aviso_al_admin()',                false, true),  -- solo sobre SU pedido de acceso; devuelve un turno, no destinatarios
  ('preparar_aviso(text, text)',            false, true),  -- solo sobre lo que escribió quien llama; devuelve un turno
  ('preparar_aviso_de_paso(text)',          false, true),  -- solo sobre el paso que asignó quien llama; devuelve un turno
  ('preparar_informe_de_prueba(text)',     false, true),  -- admin, solo a su propio correo; devuelve un turno
  ('preparar_prueba()',                     false, true),  -- solo a su propio correo; devuelve un turno
  ('reemplazar_correo(text[], text, text)', false, true),  -- pura
  ('sacar_del_registro(text[])',            false, true),  -- admin
  ('tamano_del_bucket()',                   false, true),  -- admin
  ('unificar_cuentas(text, text)',          false, true),  -- admin
  ('unir_personas(text, text)',             false, true),  -- admin
  ('vincular_persona(text, text)',          false, true),  -- admin
  -- Gastos (27-gastos.sql): cortan adentro si no es tuyo o no sos admin.
  ('gastos_comentar(uuid, text)',           false, true),  -- solo en un gasto propio (o un admin); con el correo de quien llama
  ('gastos_cuenta(text)',                   false, true),  -- la cuenta corriente propia; la de otra persona, solo un admin
  ('gastos_drive_destino(uuid)',            false, true),  -- solo en un gasto propio (o un gestor); contesta null si no es de quien llama; lee los ID de las carpetas de Drive solo para esa copia
  ('gastos_drive_marcar(uuid, text, text, text)', false, true),  -- solo en un gasto propio (o un gestor): anota cómo salió la copia; es lo único que escribe gastos_drive
  ('gastos_destino_sumar(uuid, text)',      false, true),  -- solo en una rendición propia que se puede corregir: suma un destino al viaje y, si la persona ya tenía rendición en esa actividad, junta los gastos
  ('gastos_destino_sacar(uuid, uuid)',      false, true),  -- solo en una rendición propia que se puede corregir, y un destino sin gastos
  ('gastos_viaje_nombrar(uuid, text)',      false, true),  -- solo en una rendición propia que se puede corregir: el nombre del viaje a mano
  ('gastos_drive_por_copiar(integer, boolean)', false, true),  -- los ids de los gastos propios (o, un gestor, de todos) que faltan copiar; hasta 50; lo cargado antes de prender solo con «lo anterior»
  ('gastos_drive_con_error(integer)', false, true),  -- los ids de los gastos con la copia en «error» (solo un admin): para el botón «Reintentar»; hasta 50
  ('gastos_drive_puede(text)',               false, true),  -- solo dice si quien llama puede ver los gastos de esa persona (lo mismo que las políticas de gastos)
  ('gastos_planilla_destino(uuid)',         false, true),  -- solo un admin; contesta null si no lo es o la rendición no existe; lee los ID de la carpeta «Registro» y de los gastos de una rendición aprobada
  ('gastos_planilla_personas()',             false, true),  -- solo un admin; contesta null si no lo es; las personas con rendiciones y los nombres con los que se busca su carpeta
  ('gastos_planilla_anotar(uuid, text, text, text, integer, integer, uuid[])', false, true),  -- solo un admin: anota una carga a la planilla (comprueba la carga prendida, el modo, la rendición y cada gasto); es lo único que escribe cargas y filas
  ('gastos_planilla_deshecha(uuid)',         false, true),  -- solo un admin: anota que una carga se deshizo
  ('gastos_importar(uuid, jsonb, jsonb)',    false, true),  -- solo un admin; el importador de gastos históricos
  ('gastos_importar_deshacer(uuid)',         false, true),  -- solo un admin; deshace una tanda importada
  ('gastos_movimiento_confirmar(uuid)',     false, true),  -- admin
  ('gastos_observar(uuid, text)',           false, true),  -- admin
  ('gastos_rendicion_reabrir(uuid)',        false, true),  -- admin: una aprobada vuelve a abierta
  ('preparar_aviso_de_gasto(uuid)',         false, true),  -- admin, sobre el gasto que acaba de observar; devuelve un turno
  ('preparar_aviso_de_rendicion(uuid)',     false, true),  -- quien acaba de mandar una rendición; devuelve un turno (a admins y Finanzas)
  ('gastos_rendicion_abrir(text, date)',    false, true),  -- solo para quien llama, en una actividad donde participó (o un admin)
  ('gastos_rendicion_aprobar(uuid)',        false, true),  -- admin
  ('gastos_rendicion_devolver(uuid)',       false, true),  -- admin (D18, 19/11)
  ('gastos_rendicion_borrar(uuid)',         false, true),  -- solo la rendición propia mientras se puede corregir (o el admin fijo)
  ('gastos_rendicion_enviar(uuid)',         false, true),  -- solo la rendición propia
  ('gastos_rendicion_sumar(uuid)',          false, true);  -- solo la rendición propia, en revisión: lo confirmado que le sumó pasa a la revisión (16/12/2026)

