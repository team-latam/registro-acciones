# La base de datos, sin copiar y pegar

Hasta ahora, cada cambio al SQL te lo pasaba por chat y vos lo pegabas en
el panel de Supabase. Eso se terminó: **el SQL vive en el repo y se aplica
solo al pushear a `main`.**

Era uno de los motivos de la mudanza: con Firebase no se podía, las reglas
de Firestore se publicaban a mano desde la consola.

---

## Lo único que tenés que hacer, una vez

### 1. Copiar la dirección de la base

En Supabase, el **botón verde `Connect`** de arriba de todo (al lado del
nombre de la rama). No está en el menú de la izquierda: Supabase lo movió
ahí.

Se abre una ventana con varias opciones. **Elegí "Session pooler".**

> ⚠️ **No elijas "Direct connection".** Esa es solo IPv6, y las máquinas de
> GitHub no tienen IPv6: el trabajo fallaría con un timeout que no dice
> nada útil. La de "Session pooler" anda por IPv4 y es la correcta para
> esto.

Es una línea que arranca con `postgresql://` y trae un `[YOUR-PASSWORD]` en
el medio: hay que reemplazarlo por la contraseña de la base.

Si no la tenés, se genera una nueva desde **Database → Settings** (o con
`Ctrl+K`, escribiendo "database password"). Ojo que al cambiarla se corta
cualquier otra cosa que la esté usando.

> ⚠️ **Esa línea es la llave maestra del proyecto**: quien la tenga puede
> leer, cambiar y borrar todo, sin pasar por los permisos. No la pegues en
> un chat (tampoco conmigo), ni en un mail, ni en un documento. Va directo
> del panel de Supabase al de GitHub.

### 2. Guardarla en GitHub

https://github.com/team-latam/registro-acciones/settings/secrets/actions
→ **New repository secret**

- **Name:** `SUPABASE_DB_URL`
- **Secret:** la línea que copiaste

Listo. No hay paso 3.

---

## Qué pasa a partir de ahí

Cada vez que se pushea a `main` un cambio en `supabase/`:

1. **Se arma un Postgres nuevo, vacío y descartable**, y se le aplica el
   esquema entero — dos veces, para comprobar que aplicar lo mismo de nuevo
   no rompe nada.
2. **Se corren todas las comprobaciones** contra esa base: permisos de los
   tres roles, validaciones, topes, me gusta, la hora del servidor,
   importación, tiempo real.
3. **Se vuelve a aplicar el esquema con datos adentro**, al límite de lo
   que se permite: la base de verdad no está vacía, y un archivo que
   endurece algo sin acordarse de lo ya guardado se cae acá y no allá.
4. **Recién si todo eso quedó en verde**, se aplica a tu Supabase.

Si falla aunque sea una comprobación, el segundo paso no corre y **tu base
no se toca**.

### Dónde mirar

https://github.com/team-latam/registro-acciones/actions

Un tilde verde es que se aplicó. Una cruz roja es que algo no dio, y tu
base quedó como estaba. Si entrás, la corrida te dice cuál archivo falló y
por qué.

### Si algo falla a la mitad

No queda a medias: cada archivo se aplica **entero o nada**. Si el tercero
falla, el primero y el segundo quedaron aplicados, el tercero no dejó ni un
rastro, y los que venían después ni se intentaron.

---

## Los archivos

Se aplican en orden. Todos se pueden correr más de una vez sin romper nada
— aplicar lo que ya estaba aplicado simplemente no cambia nada.

| | Qué es |
|---|---|
| `01-tablas.sql` | Las 8 tablas y el bucket de adjuntos |
| `02-politicas.sql` | Quién puede tocar qué. Es la única autorización del lado del servidor |
| `03-validacion.sql` | Qué forma tiene que tener lo que se guarda |
| `04-funciones.sql` | Lo que hace la base y no el navegador (me gusta, fechas, qué sobra en el bucket) |
| `05-sin-importacion.sql` | Saca las funciones por las que entraron los datos de Firebase: esa puerta ya no tiene motivo para estar abierta |
| `06-tiempo-real.sql` | Que los cambios lleguen solos a las pantallas abiertas |
| `09-contenido-vacio.sql` | Saca el relleno de los eventos de Calendar sin descripción |
| `10-fechas-de-1970.sql` | Corrige lo que el sincronizador nocturno haya fechado en 1970 |
| `11-firmas-guardadas.sql` | Corrige las fotos que quedaron guardadas con su firma vencida en vez de su ruta |
| `12` a `17` | Lo que llegó de Calendar (sacados, sugerencias y las funciones de ordenar; la pantalla de Administración se retiró el 12/10/2026, la base queda), los títulos sin el tipo adelante, unificar cuentas, el aviso al admin y los avisos por correo (cada uno se explica en su encabezado) |
| `18-personas.sql` | Personas sin cuenta: la tabla `personas`, unirlas, vincularlas a una cuenta, y pasar a fichas los nombres sueltos que ya estaban |
| `19-agenda.sql` | La Agenda: instituciones de cada lugar y quién está en cada una (`agenda_listas`, `instituciones`, `contactos`; la gente son las fichas de `personas`, que suman teléfonos e idiomas en `18`), y `agenda_traer` para traer una lista entera |
| `20-contactos-por-lugar.sql` | Un contacto de la Agenda puede ser de un lugar y no de una institución: `nivel` (institucion, ciudad, pais, region, latam) con `country`, `city` o `zona` según el caso; la institución deja de ser obligatoria y una restricción no deja nada a medias |
| `21-avisos-de-pasos.sql` | El aviso por correo de un paso de «Lo que sigue» que le asignaron a alguien (`preparar_aviso_de_paso`): solo lo pide quien lo asignó, en los primeros 15 minutos, una vez por asignación, y llega al momento a quien puede recibir correos y no apagó «Pendientes que me asignan». Suma `emailPasos` y `emailVence` a las preferencias de correo |
| `22-problemas.sql` | «Algo no anda» y los errores que la app anota sola (`problemas`): se escribe solo con `contar_problema` y `anotar_error` (con el correo de quien llama y topes por hora), el mismo error se agrupa en una fila; lo lee, marca y borra un admin |
| `23-informe-mensual.sql` | El informe mensual por correo, con enlace que vence a las 48 horas: `informe_vigente` (¿el enlace de ese mes sigue valiendo para quien llama?, según la marca de `avisos_enviados` que escribe `supabase/avisos/informe.mjs`) y `preparar_informe_de_prueba` (el admin se manda uno de prueba) |
| `24-agenda-lugares-al-traer.sql` | Traer una lista a la Agenda con gente de una ciudad, un país, una región o toda LatAm, sin institución: `agenda_traer` recibe un tercer parámetro `p_lugares` (reemplaza a la de dos), `contactos.lista` (de qué lista vino cada contacto de un lugar) y `agenda_persona_traida` (buscar o crear a la persona, sin tildes ni mayúsculas, que usan las dos partes) |
| `25-agenda-notas-al-traer.sql` | La nota de cada persona al traer una lista (`nota` en `p_instituciones` y `p_lugares`): una persona nueva nace con ella, a una que no tenía se le da y a una que ya tenía se le suma al final (nunca se pisa; no se repite; hasta 300 letras). Reemplaza `agenda_persona_traida` |
| `26-agenda-sacar-lista.sql` | Sacar una lista de la Agenda (`agenda_sacar_lista(lista, ejecutar)`, solo admin): con `ejecutar = false` cuenta qué se iría; con `true` borra las instituciones de la lista, sus contactos y las personas que vinieron de ella y quedaron sin nada (se conserva quien figura en un evento, tiene nota/correo/idiomas o está en otro lugar) |
| `27-gastos.sql` | **Gastos y rendiciones** (desde el 15/11/2026, en prueba hasta el 19/11; ver `docs/rendicion-gastos/`; desde el 17/11, con el aviso por correo de «te observaron un gasto», `preparar_aviso_de_gasto`, que funciona como el de los pasos): `gastos_rendiciones` (lo de una persona en una actividad o en su rutina de un mes), `gastos`, `gastos_comentarios` (la observación del admin y la respuesta) y `gastos_movimientos` (la cuenta corriente: recibido, devuelto, ajuste); desde el 18/11, `gastos_cambios` (los cambios de moneda de una rendición, con su comprobante en `gastos/cambio-<id>/`: dan la tasa y van en el PDF de entrega). Y cada gasto guarda cuándo se aprobó (`aprobado_el`): al reabrir una rendición, lo aprobado queda aprobado y se revisa solo lo nuevo o corregido, y el PDF numera al final lo que llegó tarde. Cada persona ve solo lo suyo y un admin, todo; desde el 19/11 está abierto para quien escribe en el sistema salvo que un admin lo cierre (`preferences → gastos.abierto = false`, `gastos_habilitado`). Los pasos (`gastos_rendicion_abrir`, `_enviar`, `gastos_observar`, `gastos_comentar`, `gastos_rendicion_aprobar`; desde el 19/11, observar no la devuelve: se devuelve con todo junto con `gastos_rendicion_devolver`, y la propia la aprueba otro admin salvo que no haya otro), la cuenta (`gastos_cuenta`, `gastos_movimiento_confirmar`) y los comprobantes en el bucket (`gastos/<id>/…`, `gastos_archivo_visible`/`_subible`). La forma de `preferences → gastos` (el interruptor y los tipos) la controla `gastos_config_ok` |
| `28-ultimas-entradas.sql` | Cuándo entró cada persona por última vez (`ultimas_entradas()`, solo admin; devuelve un correo y una fecha): Administración › Personas dejaba de saber la última entrada de quien no hubiera tocado nada entre las últimas 1.000 acciones del registro y decía «Nunca entró» (docs/AUDITORIA.md, Y7, 20/11/2026). |
| `29-aviso-de-acceso.sql` | El correo «Ya podés entrar» para quien pidió acceso (`preparar_aviso_de_acceso`, D26 del 20/11/2026): solo lo pide un admin, solo para alguien que se aprobó hace menos de 15 minutos, una sola vez por persona (marca en `avisos_enviados`) y con un tope de 30 por hora. Funciona como el de los pasos y los gastos: la función `avisar` pide el turno con la sesión del admin y recién después lee a quién mandarlo. |
| `30-brujula.sql` | **Brújula** (desde el 23/11/2026, en construcción; ver `docs/brujula/`): el catálogo de carpetas de Drive que Toldot puede compartir (`brujula_carpetas`: el ID sale del link, nombre propio, orden, si se ofrece al invitar y en qué planillas se anota), las planillas de Google «Users» (`brujula_planillas`) y los paquetes de carpetas (`brujula_paquetes`, `brujula_paquete_carpetas`). **Solo un admin** ve y toca todo (`puede_gestionar_brujula()`). No guarda quién tiene acceso a qué: eso se lee de Drive (función `brujula`, `functions/LEEME.md`). |
| `31-gastos-drive.sql` | **La copia de los comprobantes de Gastos a Drive** (etapa 2, desde el 28/11/2026, en construcción; ver `docs/rendicion-gastos/`): un interruptor apagado de fábrica con la carpeta «Registro» y desde cuándo se prendió (`gastos_drive_ajustes`, una sola fila, solo de un admin) y cómo va la copia de cada comprobante (`gastos_drive`: pendiente, copiado o error, con el ID del archivo en Drive), que ve quien ve el gasto y que NADIE escribe directo: lo escribe `gastos_drive_marcar`, que comprueba que quien llama pueda ver ese gasto. Todo lo demás (el año, «Control de Gastos», la carpeta de cada persona, el mes y el viaje) lo crea la función `gastos-drive` en Drive si falta. `gastos_drive_destino` le dice a la función a dónde va un comprobante y con qué nombres buscar la carpeta de su autor; `gastos_drive_por_copiar`, qué falta copiar (lo cargado antes de prender, solo a pedido); `gastos_drive_con_error`, lo que quedó en «error» (solo un admin: el botón «Reintentar»). Sin llave de servicio: las funciones se llaman con la sesión de quien copia. El ID de la carpeta de Drive es privado (solo en esta base). |
| `32-gastos-destinos.sql` | **Viajes con varios destinos** (28/11/2026, en construcción; ver `docs/rendicion-gastos/`): `gastos_destinos` (los lugares de una rendición; una de un solo lugar no tiene filas), `gastos.destino_id` (de qué lugar es cada gasto; vacío = «Todo el viaje») y `gastos_rendiciones.nombre` (el nombre a mano). Las funciones `gastos_destino_sumar` (junta la rendición propia de esa actividad, si había), `gastos_destino_sacar` (solo sin gastos) y `gastos_viaje_nombrar`; un disparador cuida que un gasto solo sea de un destino de SU rendición. Nadie escribe `gastos_destinos` directo. `gastos_drive_destino` (en el 31) trae los lugares y el nombre para Drive. Pruebas: `71-gastos-destinos.sql`. |
| `33-gastos-planilla.sql` | **La carga de las rendiciones a la planilla «Rendición de gastos» de cada persona** (etapa 3, decidida el 2/12/2026, construida y pasada a `main` el 3/12, ya aplicada a la base real; ver `docs/rendicion-gastos/`, «Etapa 3»): `gastos_planilla_ajustes` (interruptor apagado de fábrica y modo «prueba» o «real»; a «real» solo se pasa con una carga de prueba hecha), `gastos_planilla_cargas` y `gastos_planilla_filas` (qué se cargó, dónde y qué gastos entraron, para no repetir y para deshacer). Solo un admin las ve; nadie las escribe directo: `gastos_planilla_anotar` y `gastos_planilla_deshecha`. La planilla la escribe el puente (`functions/_puente_gastos/`), no esta base. Prueba: `pruebas/71-gastos-planilla.sql`. |

**Cada cosa se define en UN solo archivo.** Como se vuelven a aplicar
todos en cada push, dos archivos que definen lo mismo distinto se pisan
en cada corrida — y si el de antes es más estricto que lo que ya está
guardado, el esquema deja de poder aplicarse. Pasó con el contenido de un
posteo (1 carácter en el `03`, 0 en el `09`): por eso el `07` y el `08`
se fundieron en el `01` y el `03`, y del `09` en adelante solo se corrigen
datos.

## La mudanza (terminada)

**Desde el 3 de octubre de 2026, Supabase es la base del equipo**, y la
única. Para entonces el equipo ya trabajaba ahí (con `?base=supabase`), y
Supabase tenía cosas que Firebase no: por eso no hubo una «importación
final» que dejara Supabase igual a Firebase, que habría borrado lo cargado
acá.

Ese mismo día:

1. Se bajó la última copia de Firebase y el importador la comparó con
   Supabase: faltaban 4 posteos, 6 comentarios, 4 registros de actividad y
   unas preferencias. Se trajo eso y nada más.
2. Se cerró Firestore (reglas que no dejaban entrar a nadie) y después
   se borró su base. La última copia quedó guardada aparte.
3. Se sacó de la app todo lo de Firebase, y de la base la puerta de la
   importación (`05-sin-importacion.sql`). El importador quedó en el
   historial del repo.

4. En Firebase Console se apagó el login con Google y se borró su lista de
   usuarios. Hosting nunca tuvo nada publicado, y Storage nunca se activó.

Lo que queda del proyecto de Firebase es el proyecto de Google Cloud que
está detrás, y **no se borra**: ahí viven el permiso y la clave de
Calendar, y el cliente de Google con el que se pide el permiso.

## El otro secreto

Hay dos trabajos automáticos más que también necesitan algo tuyo: el que
trae los cambios de Google Calendar todas las madrugadas
(`sync-calendar/LEEME.md`) y el que limpia del bucket los archivos que ya
no usa nadie, los domingos (`limpieza/LEEME.md`). Los dos usan la **llave
de servicio** (`SUPABASE_SERVICE_ROLE_KEY`), que es otra cosa distinta de
la dirección de la base de arriba. Los secretos se cargan todos en el
mismo lugar.

---

`pruebas/` es aparte y **nunca** se aplica a la base de verdad: adentro hay
un `auth` de mentira y una función para hacerse pasar por cualquier
persona. Eso existe para probar permisos en una base descartable, y es
justo lo que no puede existir en producción. Por eso vive en otra carpeta.

---

## A mano, si alguna vez hace falta

Los dos scripts que corre GitHub son los mismos que se pueden correr a
mano:

```
./supabase/aplicar.sh "postgresql://…"          # aplica el esquema
./supabase/pruebas/correr.sh "postgresql://…"   # corre las pruebas
```

El segundo **solo contra una base descartable**: cada archivo de prueba
empieza vaciando las tablas.
