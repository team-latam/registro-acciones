# Lo que hay que tener presente

Hasta el 24/10/2026 esto estaba en `CLAUDE.md`, que cada sesión de Claude
lee entero en cada mensaje. Se mudó acá (decisión D13 de
`docs/AUDITORIA.md`) para que `CLAUDE.md` quede con las reglas y este
documento se lea cuando el pedido toque alguno de estos temas. Nada se
cambió de contenido: solo de lugar.

## Los documentos

En `docs/` (el índice, `docs/README.md`):

- `REDISENO.md`: las tandas hechas y las decisiones.
- `REVISION.md`: la revisión técnica y lo que queda.
- `QUE-GUARDAR.md`: qué tener a mano para reconstruir.
- `DOMINIO.md`: el plan, no ejecutado, de mudar el sitio a un dominio
  propio si `*.github.io` vuelve a bloquearse en Argentina.
- `AUDITORIA.md`: la última auditoría (30/11/2026, completa; código K y D30 en adelante, al final del
  documento); antes, en el mismo archivo, la del 24/11 (H, con el rompe-código), la de Brújula del 23/11 (V) y la
  del 20/11 (Y, Z y W: la masa crítica, la pasada de UX, la seguridad y el código muerto); el detalle en
  `informes/`, y las más viejas (la del 28/10, la del 24/10 con énfasis en seguridad, la completa del 10/10, la
  del 6/10, la de lo nuevo del 7/10 y la de la Agenda del 9/10) en `informes/historial/`.
- `RESTAURAR.md`: cómo volver atrás con una copia (workflow «Restaurar una
  copia», `supabase/respaldo/restaurar.mjs`).
- `PROPUESTAS.md`: las 16 propuestas (abajo).

## La marca: Toldot (14/11/2026)

El sistema se llama **Toldot** (תולדות, «generaciones») y estrena logo: cuatro
aros unidos por tres líneas, un árbol genealógico mínimo. «Registro de Acciones»
sigue siendo lo que hace y queda como la línea de abajo. El usuario eligió el
logo y el nombre el 14/11/2026 después de ver una vista previa
(`docs/DISENO-LOGO.md` es la ficha de diseño que se le pasó a otra IA para
crearlo). Los archivos, las reglas de uso y dónde está puesto cada versión:
`herramientas/publicar/marca/README.md` (tanda 106 en `docs/REDISENO.md`).

Lo que **falta** de ese cambio:
- **El video** (`herramientas/video/`): sus títulos y el cierre todavía no
  llevan la marca (`png/toldot-logo-completo-*.png`).
- **Dibujar la marca** en la tarjeta «Mi año» (un PNG) y en las diapositivas de
  «Presentar»: hoy llevan solo el texto «Toldot · Registro de Acciones».
- **El hebreo:** «יומן פעולות» (la línea de abajo) lo propuso el diseño y se
  adoptó sin que lo confirmara alguien que lea hebreo: conviene que lo mire una
  persona.
- **Instalar en el celular** (`apple-touch-icon` y manifiesto): solo si algún día
  se habilita; los PNG ya están.
- El **remitente de los correos** pasó a «Toldot <info@…>»: se ve recién al
  llegar el próximo aviso; el logo de sus encabezados aparece cuando el sitio se
  publica con `marca/toldot-correo.png` (lo revisa «¿Está arriba la página?»).
- El nombre del repositorio (`registro-acciones`) y las direcciones del sitio no
  cambian.

## Las 16 propuestas de mejoras (13/10/2026)

`docs/PROPUESTAS.md`: qué eligió el usuario (en dos vueltas), cómo se leyó
cada nota y el orden en que se hicieron; la página con las maquetas está
enlazada ahí. **Todo lo elegido ya está hecho** (tandas 70 a 78 de
`REDISENO.md`): planillas, «Repetir» con la fecha del año que viene,
«Tendencias» en Reportes y en el Inicio (los temas salen solos de lo que el
equipo escribe; el admin no define palabras: lo pidió así el 14/10/2026),
pasos con responsable y fecha, «Algo no anda», modo presentación, correo
mensual de lugares sin actividad, informe mensual con enlace de 48 horas y
«Mi año».

Falta que el usuario **prenda** en Administración › Correos el aviso de
lugares sin actividad (viene prendido, 6 meses) y el **informe mensual**
(viene apagado: hay que elegir a quién le llega); los correos nuevos solo
salen a quienes Administración › Correos habilita. Lo que dijo «no por
ahora» y el recorrido de un viaje en el mapa siguen en ese documento. Si
pide «las propuestas», arrancar de ahí.

## Brújula (23/11/2026)

Administración › Brújula: invitar, dar y quitar acceso a las carpetas de Drive, y editar el catálogo de carpetas por link
(`docs/brujula/README.md`). Hasta que el usuario haga **la parte de Google** (prender las APIs de Drive y Sheets, crear la cuenta de
servicio de Brújula, cargar su llave como `GOOGLE_CUENTA_BRUJULA` y compartirle las carpetas y las dos planillas como Editor; pasos en
`supabase/functions/LEEME.md`), la pantalla dice «Todavía no está conectado Google». El texto hebreo del
mail de bienvenida ya lo revisó alguien que lee hebreo (25/11/2026), y el aviso por correo de pendientes viene **apagado** (Administración › Correos). «Hebreo» ya está en los menús de
las planillas y en los dos Scripts (hecho por el usuario el 25/11/2026; el código de los Scripts vive solo en cada planilla); el aviso a los admin
sigue apagado («por ahora no»). Detalle en `docs/brujula/README.md`.

## Gastos y rendiciones (en construcción desde el 15/11/2026)

`docs/rendicion-gastos/README.md` tiene lo decidido, las etapas y en qué parte va cada cosa. Cada parte nueva se sube a `main` con el OK del usuario, con capturas (al llegar a `main`, el SQL se aplica a la base
real). El módulo está abierto al equipo desde el 19/11, y en `main` hay también, desde la noche del 28/11, **la copia de los comprobantes a Drive (etapa 2)** y **los viajes con varios destinos**. La auditoría del 30/11 (K7)
anotó que no hay anotado el OK del usuario para subirlas y, preguntado, dijo que no lo recuerda; el documento del módulo ya dice que están en `main`.

**El puente (30/11/2026).** La primera copia real mostró que la cuenta de servicio de Gastos no puede subir archivos a «Registro» (está en «Mi unidad» de una cuenta de Gmail). Se armó un «puente» (un Google Apps Script
en esa cuenta, `supabase/functions/_puente_gastos/`): hasta que el usuario lo instale (`LEEME.md` de esa carpeta: pegar el script, ejecutar `preparar` —inventa la clave y encuentra «Registro» solo—, publicarlo, dos secretos en GitHub y correr «Funciones de Supabase»),
la copia a Drive no podía subir archivos. **Instalado y andando desde el 2/12/2026** (9 comprobantes copiados de verdad); si algo no anda: «Si algo no anda» en ese `LEEME.md`. Los comprobantes siguen guardados en Toldot, nada se pierde.

**La carga a la planilla (etapa 3), decidida el 2/12/2026; construida y pasada a `main` el 3/12 (con el OK del usuario, tras ver las capturas).** El usuario eligió la opción A: la planilla «Rendición de gastos» de cada persona, empezando con una copia de prueba y mostrando las filas exactas
antes de escribir; la planilla de sueldos de esa carpeta no se toca. Se le mostró una maqueta (6 capturas, datos inventados). El 3/12 contestó los detalles (Cuenta, Cotización y Subtotal ARS vacías; columna oculta con el id del gasto; la copia de prueba en «Registro › Pruebas de Toldot») y se empezó a construir en la rama; qué se
propuso y cómo quedó, en la sección «Etapa 3» de `docs/rendicion-gastos/README.md`. Fue como todo Gastos: rama, capturas y OK del usuario antes de `main`. ~~Falta que el usuario vuelva a pegar el `puente.gs` nuevo~~
**Hecho el 22/12/2026:** el usuario lo actualizó desde el iPhone y el iPad (el 22/12 se lo volvimos a pasar entero en el chat; el editor de Apps Script no deja «seleccionar todo» en el iPhone ni en el iPad) y el puente ya lee
las planillas. **Pero la primera carga de prueba se cortó a la mitad:** las columnas de su planilla tienen listas desplegables estrictas («Quién pagó ?», «Factura» con «Si» sin tilde, «Moneda»…) y Toldot mandaba
valores que no están en la lista. **Arreglado en la rama el 22/12/2026** (puente versión 2: escribe la opción de cada lista, revisa todo antes y no deja filas a
medias). Llegó a `main` el 22/12/2026 con su OK («Si»). **Falta:** que pegue el puente nuevo (versión 2), borre la copia de prueba vieja y vuelva a probar. Detalle en `docs/rendicion-gastos/README.md` (Etapa 3).

**Lo que tiene que hacer el usuario para que Drive empiece a copiar:** (1) pegar el link de la carpeta «Registro» en Administración › Gastos › Copia a Drive y tocar «Comprobar»; (2) mirar «Así se copiaría» con
gastos de verdad; (3) prender el interruptor (viene apagado; con él apagado no se copia nada). La llave de la cuenta de Gastos (`GOOGLE_CUENTA_GASTOS`) ya se cargó el 28/11. **Conviene hacerlo recién cuando K1 esté
en `main`**: el botón «Reintentar» para los comprobantes que quedan en «Sin copiar» (decisión D30 de `docs/AUDITORIA.md`) está hecho y probado en la rama, y espera el OK del usuario con capturas.

## El video de presentación

En inglés, ~74 s, celular y compu; el usuario aprobó la v5 como final el
13/10/2026. Se rehace entero con `bash herramientas/video/hacer_video.sh`;
todo el proceso, las decisiones y lo que hay que revisar cuando la app
cambie están en `herramientas/video/README.md`. Los MP4 no están en el repo
(los tiene el usuario). Los datos de la demo son inventados: nunca ponerle
datos reales.

## El Mapeo de comunidades

El Excel («Mapeo - LatAm», un Sheet de Google del usuario) tiene nombres y
teléfonos de personas: no se commitea ni se embebe en ninguna página (el
repo y el sitio son públicos). La herramienta que lo revisaba
(`herramientas/mapeo.html`, 9/10/2026) se retiró a pedido del usuario el
10/10/2026; queda en el historial de Git (`REDISENO.md`, tanda 58), y lo
que sigue —subir ese Mapeo a la Agenda— es para otra conversación (lo de
«Traer una lista» en `REDISENO.md`).

## Copias de seguridad y tokens que vencen

Copias (`REVISION.md`, punto 13): andando desde el 5/10/2026 — workflow
«Copia de seguridad» (`supabase/respaldo/`) cada domingo al repo privado
`team-latam/registro-respaldos`, y Administración → Copia de seguridad
para bajar una.

- **`RESPALDOS_TOKEN` vence el 5/10/2027**: hay que renovarlo antes (pasos
  en `supabase/respaldo/LEEME.md`; la corrida avisa en rojo faltando 15
  días).
- **`SUPABASE_ACCESS_TOKEN`** (publica las funciones de Supabase,
  `supabase/functions/LEEME.md`) **vence el 30/9/2027**: renovarlo junto
  con el otro; si vence, las funciones siguen andando y solo falla publicar
  un cambio.

## El dominio

`team-latam.com` (el correo del equipo, y desde el 7/10/2026 el remitente
de los avisos de Resend) está en **Squarespace**
(account.squarespace.com/domains, la ex Google Domains) y se renueva
solo cada año, en diciembre. **La renovación de 2026 ya está hecha** (el
usuario lo confirmó el 16/12/2026); el próximo vencimiento sería el
**12/12/2027** (si hace falta la fecha exacta, se mira en Squarespace).
Cada diciembre: confirmar que se renovó y que la tarjeta sigue vigente. Si
se cae el dominio, se cae el correo `@team-latam.com` y con él el login
del admin.

Lo que pidió el usuario sobre esto (y que sigue en `CLAUDE.md`, porque
vale en cada sesión): antes del 1/12 no mencionárselo; desde el 1/12,
recordárselo al empezar cualquier sesión y guiarlo paso a paso; el 5/12,
avisarle puntualmente.

## Lo de GitHub

- Claude no puede crear repos en la cuenta `team-latam` (es una cuenta de
  usuario; la conexión de GitHub no tiene ese permiso).
- `main` está protegida contra `push --force` y contra el borrado.
