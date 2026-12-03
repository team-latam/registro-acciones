# El calendario del equipo, sin que sea público

Hasta el 6/10/2026 el calendario «LatAm» estaba **compartido de forma
pública, con todos los detalles**: la app y el trabajo de la madrugada lo
leían «como visitantes», con una clave de API, sin entrar con ninguna
cuenta. Eso significaba que cualquiera que tuviera el identificador del
calendario (está en el código de la página) veía todos los eventos desde
2019: títulos con nombres, lugares, fechas de viajes
(`docs/AUDITORIA.md`, U5).

Ahora lo lee una **cuenta de servicio**: una cuenta de Google que es de la
app, no de una persona, con el calendario compartido a su correo **solo
para ver**. Con eso el calendario puede dejar de ser público.

- **La app** le pide los cambios a la función `calendario` de Supabase
  (`calendario/index.ts`, la lógica en `_compartido/google.mjs`), con la
  sesión de quien la está usando. La función le pregunta a la base si esa
  persona puede escribir en el Registro (`puede_escribir()`: integrante o
  admin, no un observador; la misma regla de todas las tablas) y recién
  ahí lee con la cuenta de servicio. De cada evento devuelve solo los
  campos que usa la app (sin invitados, sin creador, sin link de Meet:
  `CAMPOS_DEL_EVENTO` en `_compartido/google.mjs`). De la videollamada que
  Calendar le agrega a un evento se pide solo el tipo de cada entrada
  (`conferenceData(entryPoints(entryPointType))`), nunca el enlace: alcanza
  para que un evento nuevo con Meet entre como «Virtual» (17/10/2026).
- **El trabajo de la madrugada** (`supabase/sync-calendar/`) lee con la
  misma cuenta, directo.
- **Escribir** en el calendario (crear o mover un evento desde la app)
  sigue igual: con el permiso de Google de cada persona.
- Los **feriados** siguen con la clave de API: son calendarios públicos
  de Google, no del equipo.

**Hecho el 6/10/2026**: la función publicada, la cuenta con el calendario
compartido solo para ver, y el calendario **cerrado** (comprobado desde
afuera: la clave de API recibe «Not Found»). La app y el nocturno ya no
tienen el camino viejo; los pasos de abajo quedan para rehacerlo si hiciera
falta (una llave nueva, otro proyecto).

La publica sola el workflow **«Funciones de Supabase»**
(`.github/workflows/funciones.yml`) en cada push a `main` que la toca.

---

## Lo que tiene que hacer el usuario, una vez

> ⚠️ La llave de la cuenta de servicio y el token de Supabase son como
> contraseñas. **No se pegan en el chat** (tampoco con Claude), ni en un
> mail, ni en una captura: van directo del panel donde nacen al de GitHub.

### 1. Crear la cuenta de servicio (Google Cloud)

1. Entrar a https://console.cloud.google.com/iam-admin/serviceaccounts
2. Arriba a la izquierda, elegir el proyecto de siempre (**40280679854**).
3. **+ Crear cuenta de servicio**.
   - Nombre: `registro-calendario`
   - **Crear y continuar**. Los dos pasos siguientes (roles y acceso) se
     dejan **vacíos**: **Continuar** y **Listo**. No necesita ningún rol:
     su único permiso va a ser ver el calendario.
4. En la lista aparece su correo, algo como
   `registro-calendario@….iam.gserviceaccount.com`. **Copiarlo** (no es
   secreto).
5. Tocar la cuenta → solapa **Claves** → **Agregar clave** → **Crear clave
   nueva** → **JSON** → **Crear**. Se baja un archivo `.json`: esa es la
   llave.

Si al crear la clave aparece un cartel de que «la creación de claves
está inhabilitada por una política», no seguir: contarle a Claude.

### 2. Compartirle el calendario (Google Calendar)

1. https://calendar.google.com → calendario **LatAm** → ⋮ →
   **Configuración y uso compartido**.
2. **Compartir con determinadas personas o grupos** → **Agregar personas y
   grupos**.
3. Pegar el correo de la cuenta de servicio, permiso **«Ver todos los
   detalles de los eventos»** → **Enviar**.

**Todavía no destildar «Compartir de forma pública»**: eso va al final.

### 3. Guardar la llave en GitHub

1. Abrir el archivo `.json` que se bajó con el Bloc de notas (clic derecho
   → Abrir con → Bloc de notas). `Ctrl+A`, `Ctrl+C`.
2. https://github.com/team-latam/registro-acciones/settings/secrets/actions
   → **New repository secret**
   - **Name:** `GOOGLE_CUENTA_DE_SERVICIO`
   - **Secret:** pegar todo
3. Borrar el `.json` de Descargas (y de la papelera). Si algún día hace
   falta otra, se crea una clave nueva en el mismo lugar.

### 4. Un token de Supabase para publicar la función

1. https://supabase.com/dashboard/account/tokens → **Generate new token**.
   - Nombre: `github-funciones`
   - Vencimiento: **Custom**, a menos de un año (Supabase no deja más).
     El del 6/10/2026 **vence el 30/9/2027**, anotado en `CLAUDE.md`.
   - Resource access: **Project** → el de la app. Permissions: todo en
     None salvo **Application services → Edge Functions** y **Edge
     Function Secrets**, en Read-write.
2. Copiar el token (empieza con `sbp_`). Se ve una sola vez.
3. En GitHub, igual que antes, **New repository secret**:
   - **Name:** `SUPABASE_ACCESS_TOKEN`
   - **Secret:** el token

### 5. Publicar y probar

1. https://github.com/team-latam/registro-acciones/actions → **Funciones de
   Supabase** → **Run workflow**. Tiene que terminar en verde, con
   «✓ La función contesta y pide sesión» en el resumen.
2. Ahí mismo, **Calendar** → **Run workflow**: también en verde. Esa
   corrida ya lee con la cuenta de servicio.
3. En la app: **Calendario** → **Traer de Google Calendar**. Tiene que
   decir que sincronizó.
4. En Supabase → **Edge Functions** → `calendario` → **Invocations**: tiene
   que haber pedidos recientes (los de la app).

### 6. Recién ahora: cerrar el calendario

1. Google Calendar → LatAm → Configuración → **Permisos de acceso para
   eventos** → **destildar «Compartir de forma pública»**.
2. Repetir las pruebas del paso 5 (2 y 3). Si las dos andan, listo: el
   calendario ya no se ve desde afuera.

Después ya no hace falta el secreto `CALENDAR_API_KEY` de GitHub (la
clave de la página sigue, solo para los feriados).

---

## Si algo falla

- **«Funciones de Supabase» en verde pero dice «faltan secretos»**: falta
  alguno de los dos del paso 3 o 4, o el nombre está mal escrito.
- **«✗ La llave de la cuenta de servicio no es un JSON válido»**: se pegó
  un pedazo o el archivo equivocado. Volver a copiar el `.json` entero.
- **La app avisa «sin permiso» o «Not Found» después de cerrar el
  calendario**: la cuenta de servicio no tiene el calendario compartido
  (paso 2). Mientras se arregla, volver a tildar «Compartir de forma
  pública» y todo vuelve a andar como antes.

---

# La función `avisar`: el correo al administrador (6/10/2026)

La pantalla de espera de alguien nuevo decía «Le avisamos al
administrador ✓» y no era cierto: ningún aviso salía (`docs/AUDITORIA.md`,
I10). Ahora la app de quien pide entrar llama a `avisar`
(`avisar/index.ts`, la lógica en `_compartido/avisos.mjs`, sus pruebas en
`_pruebas/avisos.mjs`), con su sesión. La función le pregunta a la base si
corresponde y a quién (`pedir_aviso_al_admin()`,
`supabase/16-aviso-al-admin.sql`): **uno por pedido, un intento por hora**,
al admin fijo y a los que tienen rol de admin. Así nadie puede usarla para
llenar la casilla de nadie. El correo sale con **Resend** (3.000 por mes
gratis); si salió, la base lo anota y recién ahí la pantalla muestra el ✓.
Si no salió, dice «Tu pedido quedó anotado: el administrador lo ve cuando
entra a la app», que es lo que pasa.

La publica el mismo workflow «Funciones de Supabase».

## Lo que tiene que hacer el usuario, una vez

1. Crear la cuenta en https://resend.com/signup **con la dirección donde
   quiere recibir los avisos** (la del admin). Sin un dominio propio
   verificado, Resend solo le entrega a la dirección de la cuenta, desde
   `onboarding@resend.dev`.
2. En Resend → **API Keys** → **Create API Key**: nombre `registro-avisos`,
   permiso **Sending access**. Copiarla (empieza con `re_`; se ve una sola
   vez). **No va al chat.**
3. GitHub → Settings → Secrets and variables → Actions → **New repository
   secret**: Name `RESEND_API_KEY`, Secret la llave.
4. Actions → **Funciones de Supabase** → **Run workflow**. En el resumen
   tiene que decir «✓ Llave de Resend cargada» y «✓ «avisar» contesta».
5. Probar: entrar a la app desde una ventana de incógnito con una cuenta
   de Google que no sea del equipo. La pantalla de espera tiene que decir
   «Le avisamos al administrador ✓» y el correo tiene que llegar (mirar
   también en Spam la primera vez). Después rechazar ese pedido en
   Administración → Solicitudes.

**Desde el 7/10/2026** el dominio `team-latam.com` está cargado en Resend
(los cuatro registros en Squarespace: `resend._domainkey`, `send`,
`rsend`, `_dmarc`) y los avisos salen de **`info@team-latam.com`**, con
las respuestas a `benny@team-latam.com` (pedido del usuario). Si Resend
no acepta el remitente (dominio sin verificar), el aviso sale igual desde
`onboarding@resend.dev`.

Antes de eso: para mandarle también a otros admins, hacía falta verificar un dominio en
Resend (Domains → Add domain, con registros en el DNS) y cargar el
remitente en el secreto de Supabase `AVISOS_DESDE`
(por ejemplo `Toldot <avisos@ese-dominio>`).

---

# Avisos por correo para el equipo (7/10/2026)

El dominio `team-latam.com` quedó **verificado en Resend** el 7/10/2026
(13:57): los avisos salen de `info@team-latam.com`.

Además del pedido de acceso, ahora hay (`supabase/17-avisos-por-correo.sql`):

- **Al momento**, por la función `avisar`: cuando alguien te menciona con
  @ o comenta en un posteo tuyo. La app de quien publica lo pide
  (`avisarPorCorreo` en `index.html`); la base decide a quién
  (`preparar_aviso`): solo su autor lo puede pedir, en los primeros 15
  minutos, y cada destinatario una sola vez (`avisos_enviados`).
- **Resúmenes diarios o semanales**, por el workflow «Resúmenes por correo»
  (`supabase/avisos/resumen.mjs`), que corre cada hora y le escribe a cada
  uno a su hora (hora de Argentina). Si no pasó nada, no llega nada.
- **Correo de prueba**, desde Mis preferencias.

**Quién puede recibir correos** lo decide un admin en **Administración →
Correos**: «Solo yo» (el admin fijo; es lo elegido de fábrica, a pedido
del usuario), «Todo el equipo» o «Elegir personas». Cada persona
habilitada elige después en **Mis preferencias → Notificaciones** si los
quiere, cuándo y de qué. Los diseños de los correos están en
`_compartido/correos.mjs` (aprobados por el usuario con capturas).

## Lo que cambió con la auditoría del 7/10/2026

- **Quien llama no ve a quién le llega.** `pedir_aviso_al_admin()`,
  `preparar_aviso()` y `preparar_prueba()` siguen decidiendo todo con la
  sesión de quien llama, pero ya no le devuelven la lista de
  destinatarios: guardan lo que hay que mandar en `avisos_listos` y
  contestan solo un número de turno. La función lo lee con la llave de
  servicio (`tomar_aviso()`, una vez y dentro de los 10 minutos). Hasta
  ese día, cualquiera que pidiera entrar podía ver, llamando a la base
  directo, los correos de los admins.
- **La llave de servicio** la carga el workflow como `LLAVE_DE_SERVICIO`
  (la misma `SUPABASE_SERVICE_ROLE_KEY` de las copias y los resúmenes);
  si no está, la función usa la que Supabase le da sola. Sin ninguna,
  contesta «sin-configurar».
- **Topes**: como mucho 30 avisos al momento por hora por autor (lo que
  pasa del tope llega en el resumen) y el correo de prueba, uno por hora
  y tres por día.
- **Si a alguien no le sale** (Resend falla), se borra su marca de
  «enviado» y le llega en el resumen del día. Ante un 429 de Resend
  (demasiados pedidos) espera y reintenta una vez, y entre un correo y
  otro hace una pausa.
- El nombre de quien escribió sale de su cuenta, no de la firma del
  posteo; el asunto va sin saltos de línea.
- `calendario` atiende solo a quien puede escribir (`puede_escribir()`:
  no a un observador) y devuelve de cada evento solo lo que usa la app.

## Cada uno en su idioma y a su hora (decisión del usuario, 7/10/2026)

- Los correos salen en el idioma que la persona eligió en la app
  (español, inglés, portugués o hebreo, este de derecha a izquierda), con
  las mismas palabras que usa la app. Lo escrito por alguien va con
  `dir="auto"`, así un comentario en hebreo dentro de un correo en
  español (o al revés) se ordena solo. Los textos, en `TX` de
  `_compartido/correos.mjs`.
- El resumen llega a la hora que cada uno eligió **en su hora**: la app
  guarda en sus preferencias `emailLang` (el idioma) y `emailTz` (la zona
  horaria del aparato), solo si a esa persona le pueden llegar correos.
  `prefs_de_correo()` los devuelve con lo de fábrica (español, Argentina)
  si faltan o no son válidos.
- **Todos los correos de Toldot (avisos, resúmenes y el de bienvenida de Brújula) llevan
  `reply_to: benny@team-latam.com`**, porque `info@team-latam.com` **no es una casilla**: es solo el
  remitente que firma en Resend (decisión del usuario, 24/11/2026). El mismo día se probó sacar el
  `reply_to` (el usuario no quería ver «reply-to benny@…» en el correo) y se volvió atrás en minutos:
  sin el `reply_to` las respuestas iban a una dirección sin casilla y se perdían. La forma de que el
  encabezado no se muestre **sin** perder respuestas es que `info@` pase a ser un alias de la cuenta de
  Benny en el correo del dominio; recién cuando eso funcione se puede sacar el `reply_to`.

---

# La función `brujula`: leer Drive y las planillas (23/11/2026)

Brújula en Toldot (`docs/brujula/README.md`): la pantalla Administración › Brújula le pide a esta función
(`brujula/index.ts`, la lógica en `_compartido/brujula.mjs`, sus pruebas en `_pruebas/brujula.mjs`) dos cosas, con la
sesión de quien la usa y **solo si es admin** (`puede_gestionar_brujula()`, `supabase/30-brujula.sql`): comprobar un link
de Drive y leer quién tiene cada carpeta del catálogo y qué hay cargado en las planillas.

- **Leer y escribir son dos permisos distintos.** Para leer (`comprobar`, `comprobar-planilla`, `leer`) pide a Google
  solo lectura; solo `dar`, `quitar`, `sacar-todos` y `descartar` piden el permiso de escribir (Drive y Sheets).
- **`descartar` («sacar de la lista»):** cierra las filas de planilla que esperaban acceso (las que el Script no pudo dar
  y dejó con un error). La fila **no se borra**: se le pone «Enviado» —lo único que el Script de los lunes respeta; con
  otra palabra la vuelve a procesar— y una nota «Sacado de la lista desde Toldot». Solo toca filas que siguen siendo de
  esa persona y que todavía no dicen «Enviado».
- **Las carpetas salen del catálogo** (`brujula_carpetas`, con la sesión de quien llama), nunca de lo que mande el
  navegador: la cuenta de servicio no se puede usar para mirar cualquier cosa de Drive.
- Quién tiene acceso a qué **no se guarda** en la base: se lee de Drive cada vez (también lo cambian las planillas y el
  Script de los lunes).
- La publica el mismo workflow «Funciones de Supabase». Sin el secreto `GOOGLE_CUENTA_BRUJULA` se publica igual y la
  función contesta «sin-configurar».

## Lo que tiene que hacer el usuario, una vez

> ⚠️ La llave de la cuenta de servicio es como una contraseña. **No se pega en el chat** (tampoco con Claude), ni en un
> mail, ni en una captura: va directo del panel donde nace al de GitHub.

1. En Google Cloud, con el mismo proyecto de siempre (**40280679854**, que no se borra): **APIs y servicios →
   Biblioteca** y habilitar **Google Drive API** y **Google Sheets API**.
2. Crear una cuenta de servicio **nueva, solo para Brújula** (`registro-brujula`, sin roles) y bajar su llave en JSON,
   igual que la del Calendar. Es mejor que reusar la del Calendar: si una llave se filtra, no queda expuesto lo otro.
3. Guardar la llave en GitHub como el secreto **`GOOGLE_CUENTA_BRUJULA`** (Name y Secret, como los otros), y borrar el `.json`.
4. Compartir con el correo de esa cuenta, como **Editor**, cada carpeta de Brújula y las dos planillas «Users». (Para leer
   alcanzaría con menos, pero las etapas siguientes necesitan Editor y así no se repite.)
5. Actions → **Funciones de Supabase** → Run workflow: tiene que decir «✓ La llave de Brújula es de la cuenta …» y
   «✓ «brujula» contesta y pide sesión».

---

# La función `gastos-drive`: copiar los comprobantes de Gastos a Drive (28/11/2026)

La etapa 2 de Gastos (`docs/rendicion-gastos/README.md`): cada comprobante se guarda primero en Toldot y esta función lo copia a Drive, con la forma que ya tienen las
carpetas del equipo (`Registro › año › Control de Gastos › persona › NN. Mes › viaje o Rutina`). La lógica de las carpetas y del archivo está en `_compartido/gastos_drive.mjs`,
la de la función en `_compartido/gastos_drive_funcion.mjs` (`gastos-drive/index.ts` solo la conecta) y sus pruebas en `_pruebas/gastos_drive.mjs` y
`_pruebas/gastos_drive_funcion.mjs`, contra un Drive, un Supabase y un bucket de mentira.

- **Un admin le dice a Toldot UNA carpeta, «Registro»** (el link, en Administración › Gastos); lo demás se usa si existe y se crea si falta: el año, «Control de Gastos», la carpeta
  de la persona (con su nombre de pila; se reconoce también por su apodo o su nombre entero), el mes y el viaje. Todo se reconoce sin fijarse en mayúsculas ni tildes
  («Iván» = «Ivan»). Un año anterior o el que viene funcionan solos.
- **Pedidos** (todos con la sesión de quien llama; ninguno usa una llave de servicio): `copiar` (un gasto: lo copia y anota cómo salió) y, solo para un admin, `previsualizar`
  (el camino paso por paso, con lo que ya existe y lo que se crearía, sin crear ni subir nada) y `comprobar-registro` (¿ese link es de una carpeta donde Toldot puede crear cosas?).
- **El navegador solo dice QUÉ gasto.** A dónde va sale de la base (`gastos_drive_destino`, con la sesión de quien llama: contesta null si el gasto no es suyo ni de un gestor), y el
  comprobante se lee del bucket con esa misma sesión. Ningún ID de carpeta de Drive vuelve al navegador.
- **Leer y escribir son dos permisos distintos.** Solo `copiar` pide a Google el permiso de escribir en Drive; lo demás pide el de solo leer.
- **La cuenta de servicio de Gastos** (`registro-gastos`, secreto `GOOGLE_CUENTA_GASTOS`) es solo de Gastos: separada de la del Calendar y de la de Brújula. Solo ve lo que se le
  compartió: **«Registro» entero, como Editor** (decisión del usuario, 28/11/2026: así Toldot crea solo todo lo que falte). Ojo: en la carpeta de cada persona hay planillas (una lleva
  el sueldo) que la cuenta también podría abrir; Toldot nunca las abre. Se le puede sacar el acceso a «Registro» cuando se quiera.
- **El puente** (30/11/2026): la cuenta de servicio no puede *subir archivos* a una carpeta común de «Mi unidad» (Google: «Service Accounts do not have storage quota»; la primera copia
  real creó las carpetas y no pudo subir el archivo), y «Registro» está en la cuenta de Gmail del equipo (sin Unidades compartidas). Con los secretos `GASTOS_PUENTE_URL` y `GASTOS_PUENTE_CLAVE`, `copiar`
  le manda el comprobante a un Google Apps Script de la cuenta dueña de «Registro» (`_puente_gastos/puente.gs`, cómo instalarlo en `_puente_gastos/LEEME.md`), que crea las carpetas y sube el archivo
  como esa cuenta; sin ellos, intenta con la cuenta de servicio (sirve solo en una Unidad compartida). La cuenta de servicio sigue haciendo lo de solo leer (`previsualizar`, `comprobar-registro`).
  El puente toma un cerrojo: una copia a la vez, así dos copias del mismo viaje no crean dos carpetas.
- Sin el secreto `GOOGLE_CUENTA_GASTOS` la función se publica igual y contesta «sin-configurar». La publica el mismo workflow «Funciones de Supabase»
  (`.github/workflows/funciones.yml`), que revisa la llave («✓ La llave de Gastos es de la cuenta …») y que la función contesta y pide sesión.
- **Lo que no salió se explica con una palabra** (`carpeta`, `permiso`, `limite`, `google`, `rechazado`, `sin-registro`, `sin-nombre`, `sin-fecha`, `sin-archivo`, `muy-grande`, `archivo`),
  nunca con lo que dijo Google (puede traer nombres o correos). Un corte o un límite queda «pendiente» y se reintenta solo; lo que hace falta que alguien arregle queda «error».
- **Un comprobante no se sube dos veces:** cada archivo lleva marcado de qué gasto es (`appProperties.toldot_gasto`), así un reintento después de que la base no alcanzó a anotarlo
  encuentra el que ya está. Si dos copias a la vez crean la misma carpeta, las dos se quedan con la más vieja.

**Viajes con varios destinos** (28/11/2026): `gastos_drive_destino` trae `destinos` (los títulos de las actividades del viaje, en orden de fechas; vacío si es de un solo lugar), `nombre_viaje` (el nombre
puesto a mano, que manda) y `desde` (el primero que empieza). La pieza (`_compartido/gastos_drive.mjs`: `sinPrefijoComun`, `unirDestinos`, `planDeDestino`) los junta en una sola carpeta:
«Guayaquil, Montañita y Quito» (sin el «Visita a» que comparten, con comas y una «y»; si no entra en 80 letras, «A, B y 2 más»). La misma regla está en `index.html` y
`herramientas/pruebas/gastos_viaje_test.mjs` las compara.

---

# La función `gastos-planilla`: cargar una rendición a la planilla «Rendición de gastos» (3/12/2026)

La etapa 3 de Gastos (`docs/rendicion-gastos/README.md`, «Etapa 3»): las rendiciones aprobadas se cargan a la planilla de Google de cada persona (una solapa por mes) o, mientras se prueba, a una **copia de
prueba**. La lógica sin nada de afuera (qué filas se aceptan, en qué solapa va cada una, cómo se reparte un viaje que cruza de mes, cómo se ven en la vista previa, cómo se le habla al puente) está en
`_compartido/gastos_planilla.mjs`; la de la función, en `_compartido/gastos_planilla_funcion.mjs` (`gastos-planilla/index.ts` solo la conecta); la planilla la escribe el **puente** (`_puente_gastos/puente.gs`), el único que
puede crear archivos en «Mi unidad». Pruebas: `_pruebas/gastos_planilla.mjs`, `_pruebas/gastos_planilla_funcion.mjs` y `_pruebas/puente_planilla.mjs`, contra una base y un puente de mentira. Usa los mismos secretos que la copia a Drive
(`GASTOS_PUENTE_URL` y `GASTOS_PUENTE_CLAVE`): sin ellos contesta «sin-puente».

- **Solo un administrador** (el fijo o el de rol; Finanzas no), y se lo pregunta a la base con la sesión de quien llama (`puede_gestionar_gastos_planilla`). Ninguna acción usa una llave de servicio.
- **Pedidos:** `vista` (qué se cargaría y dónde: la planilla, la solapa, en qué fila sigue y cada fila como se vería, con cuáles ya están; **no escribe nada**), `cargar`, `deshacer` (borra solo las filas de esa carga) y `buscar` («Planillas encontradas»).
- **El navegador solo manda las filas** (armadas en castellano por la app, con el mismo armado que la planilla del PDF de entrega). A dónde van, el modo (`prueba` o `real`), la carpeta «Registro» y los nombres con los que se busca la carpeta de la persona
  salen de la base (`gastos_planilla_destino`), y cada fila tiene que ser de un gasto aprobado de esa rendición. Lo que mande el navegador de más no cuenta. **En modo «prueba» nunca se escribe la planilla de la persona**, y «real» solo lo dice la base y solo después de una prueba cargada.
- **No se repite nada:** cada fila lleva en una columna oculta el ID del gasto; si ya está (o hay otra con la misma fecha, monto y concepto) se muestra como «ya cargada» o «parecida» y no se escribe. Se anota en la base solo lo que el puente dice que escribió.
- **Un viaje que cruza de mes:** la vista dice cuántas filas irían a cada solapa con cada respuesta («todo en el mes en que termina» o «cada gasto en su mes»); un viaje de diciembre a enero usa la solapa y la carpeta del año que viene.
- **Lo que no salió se explica con una palabra** (`sin-planilla`, `varias`, `solapa` —con las solapas que sí tiene—, `cabecera` —con las columnas que faltan—, `filas-ocupadas`, `sin-carpeta`, `permiso`, `ocupado`, `limite`, `google`, `sin-registro`, `anotar`), nunca con lo que dijo Google.
- **Si se escribió y la base no alcanzó a anotarlo:** contesta 502 «anotar» con `escrito: true`; la próxima vista reconoce esas filas por su ID oculto y no se repiten.
- La publica el mismo workflow «Funciones de Supabase» (`.github/workflows/funciones.yml`), que revisa que contesta y pide sesión.
