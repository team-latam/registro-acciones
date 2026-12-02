# Auditoría completa — 20 de noviembre de 2026

> Las anteriores están en `docs/informes/historial/`: la completa del 28/10/2026
> (códigos T y X, con lo de Gastos del 19/11 y las decisiones D14–D19), la completa
> con énfasis en seguridad del 24/10 (S y D10–D13), la completa del 10/10 (R y
> D1–D9), la del 6/10 (U, I, M, B, O), la de lo nuevo del 7/10 (C, E, P, G) y la de
> la Agenda del 9/10 (A). Los de esta van con **Y**, y sus decisiones siguen la
> numeración: **D20** en adelante. El método: `herramientas/auditoria/METODO.md`.

> **24/11/2026:** hay una auditoría completa más nueva, al final de este documento (**código H**, decisiones D28 y D29). Lo de acá
> arriba sigue vigente: Y12 (sin conexión) quedó en «nada por ahora».

> **30/11/2026:** y otra más nueva todavía, también al final (**código K**, decisiones **D30 a D33**): la completa de después de la copia a Drive de
> Gastos, los viajes con varios destinos y la limpieza del bucket. Lo que sigue abierto está en su sección «Lo que sigue abierto».

Pedido del usuario (20/11): **una revisión completa de todo el sistema**, con la
crítica de diseño de `/impeccable` y la auditoría interna, buscando lo que no se
veía «por estar tan metidos en la propia experiencia» y lo que depende de que el
sistema **no tiene masa crítica**: pocas personas, pocas actividades, y casi nunca
dos personas usándolo al mismo tiempo.

El detalle de cada hallazgo (dónde, cómo se verificó, qué número dio) está en
`docs/informes/2026-11-20-completa.md`. La página para el usuario, en palabras
simples y con capturas: se enlaza abajo, al final de «Cómo quedó».

**Cómo se hizo.** Sobre `9769ab8` de `main`. Las herramientas completas: **5.009
comprobaciones de la app** (1 en rojo, solo en este sandbox: ver Y14), Calendar y
copias en verde, **1.298 de la base** en verde; 669 pantallas en 13 combinaciones
de tamaño, idioma, oscuro y letra ancha, **sin un solo recorte**; datos variados
con dos semillas (1.500 y 800 posteos); la carga con el procesador 4 y 6 veces más
lento; el detector de diseño de impeccable (4 avisos, todos falsas alarmas). A
mano, y esto es lo nuevo: **la app con tres equipos distintos** (recién creado, de
3 personas, de 45 y 3.000 actividades), **dos personas editando lo mismo**, el
registro de actividad lleno, el botón «Atrás» del celular, un texto a medio
escribir, el buscador con lo que dice un hilo, lo que muestran «Tendencias» y
«Sugerencias» con 12 a 80 actividades puestas **al azar**, y un título largo de
verdad. Todo con la app de mentira; ningún dato real salió de acá.

---

## En una página

> **Estado al cierre (20/11/2026, a la tarde):** todo lo que sigue está **arreglado y subido**, salvo Y12 (sin conexión: el
> usuario dijo «nada por ahora»). Las filas tachadas dicen qué se hizo y qué prueba lo cuida. Lo que se midió *antes* de
> arreglar se deja como se escribió, para que se vea de dónde se partió. Al final, la revisión de seguridad, el código muerto
> y las optimizaciones (código W).

**Nada urgente.** La base, las copias y la seguridad están bien; no hay datos de
personas nuevos en el repositorio. Lo que apareció es de otra clase: cosas que **el
volumen real del equipo (de 2 a 6 actividades por mes) esconde o inventa**, y cosas
que **solo ocurren cuando hay otra persona** o cuando se usa el sistema fuera de la
oficina.

1. **Un título largo en «Próximos eventos» desarma el Inicio** (Y1, importante). Con
   un solo evento de 79 letras en los próximos 30 días, la columna del costado pasa
   de 276 a 565 px y el Feed queda en 583 (en 1024 px, en 407). Se corrige solo cuando
   el evento pasa. Nadie lo vio porque el título largo de los datos de prueba cae a
   40 días. Una línea de CSS.
2. **Dos personas editando el mismo evento: gana la última y se pierde lo de la otra,
   sin aviso** (Y2, importante). Probado: A solo corrige el título; la fecha, el lugar
   y el archivo que había subido B desaparecen, y el hilo dice solo «título».
3. **La página pasó los 600 KB que nos habíamos puesto de límite** (Y3, importante):
   748 KB comprimidos (eran 585 hace tres semanas; lo sumó Gastos). Sin comentarios ni
   espacios bajaría a unos 530 KB.
4. **Con el volumen del equipo, algunas pantallas inventan señales** (Y5, Y6, Y7):
   «Tendencias» muestra que algo «subió» o «se apagó» **en 12 de 12 equipos cuyas
   actividades están puestas al azar**; «Sugerencias para 2027» manda a planificar
   enero a agosto (antes de que el equipo usara el sistema); y Administración dice
   «Nunca entró» de alguien que entró, cuando el registro de actividad crece.
5. **Fuera de la oficina**: «Atrás» del celular saca de la app (Y8), un texto a medio
   escribir se pierde al recargar (Y9), el buscador no encuentra lo que se habló en
   un hilo ni lo que dice el resumen de un Cierre (Y10), no hay cómo compartir el
   enlace de un evento (Y11), y sin conexión no se ve nada (Y12).

---

## La lista, por prioridad

**Quién**: Claude lo hace solo, o el **usuario** decide.

### Urgente

Nada.

### Importante

| # | Qué | Por qué | Quién |
|---|---|---|---|
| Y1 | ~~Un título largo en «Próximos eventos» estira la columna del costado del Inicio (`.feed-side`, `flex:0 0 276px`, sin `min-width:0`, con `.fs-item` en `nowrap`) y aprieta el Feed. Verificado con los datos de la app de mentira más un evento de 79 letras a 5 días: columna 276 → 565 px, Feed 872 → 583 (1440 px) y 696 → 407 (1024 px). Con los datos variados de la herramienta, el Feed queda en 0 a 200 px: eran los cuatro «cortados» que marcó `datos` (la foto de una tarjeta y los filtros).~~ ✅ 20/11: `.feed-side` con `min-width:0; max-width:276px`; los textos largos se cortan con puntos suspensivos, como ya estaba pensado. `columna_lateral_test` (un evento largo a 5 días, un hito largo y una palabra de 70 letras, en 1024, 1280 y 1440: falla contra la página de antes en 5 comprobaciones) | Pasa con cualquier evento de los próximos 30 días cuyo título supere ~40 letras («Seminario regional de seguridad comunitaria para instituciones del Cono Sur y Brasil» tiene 84). Cada persona de escritorio lo ve, todos los días, hasta que el evento pasa. | Claude |
| Y2 | ~~Dos personas editando el mismo evento se pisan. El formulario de «Editar» guarda **todos** los campos con lo que tenían al abrirse (`parcheDeEdicion`, `d.editingPost` es una foto de ese momento). Probado: A abre «Editar», B cambia la fecha, anota el lugar y sube un archivo, A corrige el título y guarda → en la base queda la fecha vieja, sin lugar y sin el archivo de B (el archivo queda suelto en el bucket). El mensaje del hilo dice solo «título». Lo mismo con los hitos y el resumen de un proyecto (`milestones` y `resumen` se reescriben enteros).~~ ✅ 20/11 (D20-A): el formulario de «Editar» guarda solo lo que esa persona cambió (`parcheDeEdicion` compara cada campo con lo que había al abrir); lo que cambió la otra (fecha, lugar, archivos) se conserva, el resumen del hilo cuenta solo lo suyo, y si la otra persona cambió justo lo MISMO se pregunta «Guardar lo mío» / «Cancelar» (al cancelar, el formulario sigue abierto con lo escrito). `edicion_simultanea_test` | Hoy casi nunca pasa (poca gente, poco al mismo tiempo): es exactamente lo que aparece cuando el equipo crece, y cuando pasa **no deja ningún rastro**. | **usuario** (D20) |
| Y3 | ~~`index.html` pesa **748 KB comprimidos** (761 KB con gzip -9; 2.481 KB sin comprimir). D1 (6/10) dijo «volver a mirarlo al llegar a 600»; el 28/10 eran 585. La primera carga con 4G lento baja en 3,8 s y con 3G en 15 s; en un celular 6 veces más lento, el primer posteo aparece a los 1,5 s (la compu, 0,24 s). Medido: sin comentarios ni espacios (sin renombrar nada) el JS baja de 664 a 474 KB y el CSS de 89 a 50 KB: **unos 530 KB en total**.~~ ✅ 20/11 (D21-A): al publicar, `herramientas/publicar/achicar.mjs` saca espacios, saltos de línea y comentarios del JavaScript y del CSS (sin cambiar ningún nombre): **de 755 a 515 KB por la red (−32 %), de 2,5 a 1,8 MB sin comprimir**; bajarla con 4G lento pasa de 3,9 a 2,6 s y con 3G de 15 a 11 s; el primer posteo en un celular 4 veces más lento, de 1,05 a 0,94 s. El fuente no cambia. `achicar_test` recorre las 52 pantallas y ventanas en compu (español) y celular (hebreo) con el fuente y con la achicada y compara el texto y cómo se dibuja cada elemento: sin una diferencia, y falla si el achicado rompe el JavaScript o un estilo; `csp_publicada_test` usa lo achicado | Cada visita nueva y cada publicación lo bajan entero; quien viaja con datos lentos es quien más lo siente, y cada tanda lo agranda. | **usuario** (D21) |

### Medio

| # | Qué | Por qué | Quién |
|---|---|---|---|
| Y4 | ~~**Las horas de un evento no dicen en qué zona están.** Todo evento con hora se crea en Calendar con la zona del calendario compartido (hoy Argentina, GMT-3, `zonaDelCalendario()`), sea cual sea el lugar; el formulario y las tarjetas muestran «09:00–17:00» sin más. Una visita en Ciudad de México cargada con la hora de allá queda 3 horas corrida para los invitados de Calendar; para alguien en Israel, «15:00» de una reunión virtual es ambiguo. Verificado en el código; **no probado con una invitación real de Calendar**.~~ ✅ 20/11 (D22-A): el formulario dice «🕘 Hora de Buenos Aires, la del Calendar del equipo» (`#cZonaHoraria`, con la zona del calendario compartido) y la hora de cada tarjeta lo dice al pasar el dedo. No se cambió qué zona usa Calendar: la nota nombra la del calendario compartido y, si todavía no se leyó, la del aparato (la misma con la que se crea el evento). `zona_horaria_test` | Es un equipo repartido en varios países y husos; el 6/10 (I5) se arregló que la hora no cambie sola, no que se sepa de qué zona es. | **usuario** (D22) |
| Y5 | ~~**«Tendencias» muestra cambios que son puro azar** con el volumen del equipo. Se pusieron 12, 24, 40 y 80 actividades al azar (sin ninguna tendencia por construcción) en 12 equipos de cada tamaño: **la tarjeta aparece en 11 de 12 y en 12 de 12** y siempre trae algo como «Chile 4 → 0 *se apagó*» o «Visita 6 → 3 ▼ −3». Los mínimos de hoy (8 actividades en 180 días; 3 en un tramo) están pensados para otro volumen.~~ ✅ 20/11 (D23-A): «Tendencias» muestra un cambio de lugar o de tipo solo si es mayor que el azar (z ≥ 3) y, si no hay ninguno, dice «Nada cambió más de lo que podría ser azar» o «Todavía hay pocos datos para hablar de tendencias». Con 12 equipos al azar por tamaño pasó de **12 de 12 con cambios inventados a 0 de 12**. `tendencias_azar_test` (y `tendencias_test`, con la exigencia anterior apagada para seguir probando lo suyo) | Alguien puede decidir «retomar Chile» por una diferencia de tres actividades. | **usuario** (D23) |
| Y6 | ~~**Reportes cuenta como «sin actividad» los meses de antes de que el equipo usara el sistema.** Con un equipo que empezó en octubre: «Sugerencias para 2027 — No hubo actividad en enero, febrero, marzo, abril, mayo, junio, julio, agosto y septiembre: conviene planificar algo para esos meses», nueve barras en cero en «Mes a mes» y «Solo el 0% de las actividades tiene participantes».~~ ✅ 20/11: los meses sin actividad se cuentan desde el primer mes con algo cargado, y sin ningún participante dice «Ninguna actividad tiene participantes cargados» en vez de «Solo el 0 %». `reportes_sugerencias_test` | Recomienda planificar meses que ya pasaron, y hace parecer que el equipo estuvo parado. | Claude |
| Y7 | ~~**Administración › Personas dice «Nunca entró» (y suma a «Inactivos») de alguien que entró hace 12 días** cuando el registro de actividad tiene más de 1.000 acciones nuevas: la app carga solo las últimas 1.000 (`subscribeRecent(1000)`) y de ahí saca el último ingreso de cada uno. Probado con 1.500 acciones más nuevas. No hay una columna de «última vez» en la base.~~ ✅ 20/11: `supabase/28-ultimas-entradas.sql` (`ultimas_entradas()`, solo admin, devuelve un correo y una fecha) y la app la pide aparte; ya no depende de las últimas 1.000 acciones. `ultima_entrada_test` (1.500 acciones más nuevas) y `supabase/pruebas/69-ultimas-entradas.sql` (6 comprobaciones: solo admin, sin nombres ni detalles) | Con 25 a 30 personas activas, 1.000 acciones son menos de un mes: la pantalla empieza a mentir justo cuando más hace falta. | Claude |
| Y8 | ~~**El botón «Atrás» del celular saca de la app.** La app no usa el historial del navegador (solo `replaceState` para limpiar la dirección): de la ficha de un país, «Atrás» deja la página; también cierra de golpe una ventana abierta. Probado.~~ ✅ 20/11: la app usa el historial del navegador: cada cambio de pantalla (solapa, ficha de un país) suma una entrada y «Atrás» vuelve; una ventana abierta suma otra y «Atrás» la cierra (como Escape); cerrar con un botón no deja una de más; desde el Inicio «Atrás» sale de la página, como en cualquier sitio. `atras_test` | Es el gesto más natural en un teléfono. | Claude |
| Y9 | ~~**Un texto a medio escribir se pierde al recargar** (evento, rutina y respuesta: 3 de 3). No hay borrador guardado. En el celular el navegador recarga solo al volver de otra aplicación.~~ ✅ 20/11: lo que se escribe (rutina, título y comentarios de un evento, una respuesta) se guarda en el aparato mientras se escribe, vuelve al recargar y se borra al publicar, al cerrar sesión y al entrar con otra cuenta; un evento que se está *editando* no se guarda. Con el almacenamiento lleno todo sigue andando. `borradores_test` | Se pierde un texto largo escrito en un viaje. | Claude |
| Y10 | ~~**El buscador no mira lo que se habló ni lo que dice el Cierre.** `matchesTextFilter` mira título, comentarios, autor, participantes, lugar y alcance. No mira las respuestas del hilo, el resumen que sale de un Cierre (objetivos, pasos, resumen ejecutivo), los hitos de un proyecto ni los nombres de archivo. Probado: «portón» (en una respuesta), «motivado» (en un resumen) y «Presupuesto aprobado» (un hito) dan «Sin resultados».~~ ✅ 20/11: el buscador mira también las respuestas del hilo, el resumen de un Cierre (resumen ejecutivo, objetivos, pasos), los hitos y los nombres de archivo; los mensajes automáticos del sistema no cuentan. `buscador_enlace_test` | La cadena documento → resumen → ficha es lo más valioso de la memoria (informe de diseño y uso, 6/10): hoy se llega por el título, no por lo que dice. | Claude |
| Y11 | ~~**No hay «Copiar enlace» de un evento**, aunque el enlace (`?post=`) ya existe: lo usan los correos y la columna «Enlace» de la planilla.~~ ✅ 20/11: «🔗 Copiar enlace» en el menú ⋯ de cada actividad (el mismo `?post=` de los correos, sin lo que la dirección ya traiga); si el portapapeles no se puede usar, el aviso trae el enlace para copiarlo a mano. `buscador_enlace_test` | Es un equipo que vive en WhatsApp: mandar «mirá este evento» es lo primero que se pide. | Claude |
| Y12 | **Sin conexión no se ve nada y no se puede instalar en el celular** (no hay `serviceWorker` ni manifiesto; ya figuraba en ESTADO como «solo si algún día se habilita»). Lo nuevo es el motivo: en una visita (aeropuerto, interior) es cuando se necesita el próximo evento, el plan y el teléfono de la Agenda. | Verificado en el código. Cuánto pasa en la práctica lo sabe el usuario. | **usuario** (D24) |
| Y13 | ~~**El recorrido de bienvenida** (`tourSteps()`) tiene 11 pasos (el de Gastos tiene 56 palabras y el de Reportes 62) y **dos prometen «Tendencias»**, que con menos de 8 actividades en 180 días no aparece en ninguna parte. Verificado en una cuenta nueva de un equipo chico, compu y celular.~~ ✅ 20/11: el recorrido se reescribió con el vocabulario nuevo (D25) y los dos pasos que prometían «Tendencias» (Inicio y Reportes) ahora dicen «con suficientes actividades» / «con suficientes datos»; `tour_test` | Es lo primero que ve cada cuenta nueva; promete lo que no está. | Claude |

### Bajo

| # | Qué | Quién |
|---|---|---|
| Y14 | ~~`agenda_ventanas_test` («celular: «Rab a cargo» se lee entero en su campo») **da rojo siempre en este sandbox**, también con la página de hace un día; en GitHub pasa («Publicar el sitio» salió verde para `9769ab8`). Una prueba que siempre falla acá enseña a ignorar el rojo, y la regla D12 pide «todas, siempre». Hacerla robusta a la letra del sandbox (RECURRENTES, «Lo que entra justo acá…»)~~ ✅ 20/11: la prueba mide el ancho con la letra de la marca (Montserrat); si la máquina no la puede bajar (este sandbox no llega a fonts.gstatic.com) lo dice y salta esa medición, y en GitHub, que sí la baja, se mide como siempre. Ya no da rojo acá (D12: todas, siempre) | Claude |
| Y15 | ~~Falsas alarmas de las herramientas: 12 «teléfonos» (los números de los dibujos SVG del logo) y cuatro textos~~ ✅ 20/11: `seguridad` ya no mira dibujos ni identificadores de ceros; las demás, en `conocidos.json` con su porqué | Claude |
| Y16 | ~~Una dirección inventada con el dominio de verdad del equipo (la de «Fabi Finanzas») en tres pruebas de Gastos. La regla pide `@x.com`~~ ✅ 20/11: las tres pruebas de Gastos usan una dirección con `@x.com` | Claude |
| Y17 | ~~`firmar()` pide **todas** las direcciones de adjuntos en una sola llamada (`createSignedUrls`, sin partir): con miles de adjuntos, la primera carga en un aparato nuevo es un pedido muy grande. **No verificado contra la base real** (la de mentira no lo modela); mirarlo si el medidor de «Copia de seguridad» pasa de unos pocos cientos de MB~~ ✅ 20/11: `firmar()` pide las direcciones en pedidos de hasta `FIRMAS_POR_PEDIDO` (no una llamada con todos los adjuntos); `sb_test`. Contra la base real sigue sin verificarse | Claude, cuando haga falta |
| Y18 | Lo de siempre y ya anotado: ~~`diasEntre` y `csvDeTabla` sin usar~~ ✅ 20/11 (borradas; ver código W); 12 anchos de pantalla en el CSS; funciones largas (`crearSupabaseStore`, `textoDelPdf`, `renderFichaLugar`). Lo que queda no se toca: juntar los anchos cambia el diseño entre ellos y partir las funciones es riesgo sin ganancia para quien usa el sistema | Se deja anotado |

### Para el usuario

| # | Qué | Opciones (la recomendada primero) |
|---|---|---|
| D20 | ✅ 20/11: **A** (la recomendada). **¿Qué pasa si dos personas editan el mismo evento?** (Y2) | **A**: cada una guarda solo lo que cambió, y si la otra tocó lo mismo, se avisa. **B**: se avisa «alguien lo cambió mientras editabas» y se vuelve a abrir. **C**: dejar como está |
| D21 | ✅ 20/11: **A** (la recomendada). **¿Hacemos más liviana la página?** (Y3) | **A**: al publicar, se le sacan los comentarios y los espacios (no se cambia nada de cómo se escribe ni se prueba: lo que se prueba es lo publicado). **B**: además, Gastos en un archivo aparte que se baja al entrar a Gastos. **C**: dejar como está |
| D22 | ✅ 20/11: **A** (la recomendada). **¿De qué zona son las horas de un evento?** (Y4) | **A**: de Buenos Aires para todo (como hoy), pero escrito junto a la hora y en las tarjetas. **B**: la del país del evento (más cambios, Calendar lo acepta por evento). **C**: dejar como está |
| D23 | ✅ 20/11: **A** (la recomendada). **¿Qué hacemos con «Tendencias» cuando hay pocas actividades?** (Y5) | **A**: se muestra solo cuando el cambio es más grande que el azar, y si no alcanza dice «todavía hay pocos datos». **B**: se deja, con una nota «con pocas actividades un cambio de 2 o 3 puede ser azar». **C**: sacarla del Inicio y dejarla solo en Reportes |
| D24 | ✅ 20/11: **C** (nada por ahora; se puede volver a decidir). **¿Instalable en el celular y con algo sin conexión?** (Y12) | **A**: instalable (ícono, pantalla completa, más rápida), sin sin-conexión. **B**: lo de A, y poder ver la Agenda y lo próximo sin conexión. **C**: nada por ahora |

---

## Lo que está bien y conviene no tocar

- **La app a cualquier escala**: vacía (cada pantalla dice qué falta y qué hacer), con 3.000
  actividades y 45 personas (sin errores, sin textos rotos, sin página corrida; el Inicio
  se dibuja en 20–30 ms), el listado de Personas con buscador y filtros.
- **Las 1.000 filas de PostgREST**: la lectura de cada tabla pide de a páginas con la
  cuenta total (`traerTodas`); no hay datos que se corten sin aviso.
- **El buscador**: encuentra «cordoba» como «Córdoba» y «sao paulo» como «San Pablo».
- **Los cuatro idiomas y el celular**: 669 vistas en 13 combinaciones sin un recorte.
- **Los permisos de la base**: 1.298 pruebas en verde; Gastos repasado por rol (X3, X4).
- **Cuando algo falla**: avisos entendibles, «Probar de nuevo», nada se pierde a medias.
- **El detector de diseño de impeccable**: cuatro avisos, todos revisados: la imagen vacía
  es el visor de fotos (se llena al abrir), Montserrat es la tipografía de la marca, la
  sombra de color es una sombra de elevación del color de la marca y las rayas son la
  trama de «planificado» en las diapositivas. Ninguno es un defecto.

## Operación (para tenerlo a la vista)

- **El peso**: la página que se publica baja **515 KB** comprimidos (el fuente pesa 755; Y3 y código W), bajo el límite de
  600. Cargar en un celular 4 veces más lento, el primer posteo a los 0,94 s; 6 veces, 1,52 s; la compu, 0,23 s.
  `codigo.mjs` lo mide en cada auditoría.
- **Vence**: `RESPALDOS_TOKEN` 5/10/2027; `SUPABASE_ACCESS_TOKEN` 30/9/2027.
- **Workflows**: «Publicar el sitio» salió verde para `fc8b9cc` (20/11, 21:23 UTC), ya con la página achicada. El intento
  anterior (`fc32a80`) no salió por una prueba de tiempos de Gastos que solo falla en GitHub (se arregló en la app y en la
  prueba; `RECURRENTES.md`) y siguió en línea la versión anterior. «Base de datos» aplicó `28` y `29` en Supabase. Calendar, copias
  y resúmenes, en verde.
- **Ramas**: `main` y la de esta sesión (el usuario puede borrarla).
- **Un solo admin**: la lista de Personas muestra un solo admin. Las aprobaciones de
  cuentas, las rendiciones propias (D17) y compartir Calendar dependen de una persona.
  Conviene que haya un segundo admin; lo decide el usuario (no hace falta código).

## Lo que no pude verificar desde acá

- **Un teléfono de verdad** (D8, T10): el teclado, la cámara, «Atrás» y los borradores se
  probaron en un Chromium con el tamaño del celular, no en un iPhone ni en un Android.
- **Una invitación real de Calendar con la hora de otro país** (Y4): está en el código.
- **El correo «Ya podés entrar» (Z4) por Resend, de verdad**: las pruebas cubren lo que la app pide, lo que la base decide y
  cómo se arma el correo en cuatro idiomas, pero desde acá no se manda un correo real. La primera vez que se apruebe a alguien,
  conviene mirar que le llegue.
- **Las funciones SQL `28` y `29` en la base real**: se aplicaron (el workflow «Base de datos» salió verde), pero «Verificar los
  permisos» (a mano, solo lee) todavía no se corrió contra ellas.
- **La base real** (nunca se toca desde acá): cuánto ocupa el bucket, cuántos eventos tiene
  el registro de actividad hoy, si hay actividad en los meses de antes de octubre.
- **Los límites del plan gratis de Supabase para el tiempo real**: cada persona abre 18
  canales (medido en la app de mentira). No sé cuántas conexiones a la vez permite el plan
  hoy; conviene mirarlo en el panel cuando el equipo pase de unas pocas decenas.
- **Las traducciones**: 3.274 textos en cuatro idiomas escritos sin revisión de personas que
  los lean de corrido. Una revisión por alguien del equipo que lea hebreo y portugués
  (con la línea «יומן פעולות» que ya estaba pendiente) vale más que cualquier prueba.

## Lo que sigue abierto de las anteriores

**R12** (el ensayo completo de restauración), **D8** (probar en un teléfono: Agenda, «+ Sumar»,
foto desde la cámara y T10), el pedido a GitHub de borrar las copias sueltas del 24/10
(ticket 4899727), **T9** (crear un evento con el teclado desde una casilla del calendario),
y del repaso de diseño el logo en el video y en las diapositivas.

## Cómo quedó

Esta auditoría empezó **sin arreglar nada** (solo las herramientas) y terminó arreglando todo, en dos
subidas a `main`, el mismo 20/11/2026:

1. **Primera subida:** Y1 (la columna del costado) y Z1 (el primer toque en «Publicar»), que eran lo más
   visible y se podían probar solos.
2. **Segunda subida, todo junto** (a pedido del usuario: «todos los arreglos juntos y subidos juntos, de manera
   directa»): Y2 a Y11, Y13, Y14, Y16 a Y18 y Z2 a Z6, con las decisiones D20 a D27 contestadas, más la revisión
   de seguridad, el código muerto y las optimizaciones (código W, al final). **Queda abierta solo Y12** (sin conexión
   e instalable: el usuario eligió «nada por ahora», D24-C).

Cada arreglo entró con su prueba, en rojo contra el código de antes. Nuevas, en `herramientas/pruebas/`:
`columna_lateral`, `toque_publicar`, `edicion_simultanea`, `tendencias_azar`, `reportes_sugerencias`,
`ultima_entrada`, `atras`, `borradores`, `buscador_enlace`, `toque_controles`, `zona_horaria`, `acceso_aviso` y
`achicar`; en la base, `69` y `70`; en las funciones, el bloque `acceso` de `_pruebas/avisos.mjs`. Cambiar ~320
textos por el vocabulario nuevo (D25) obligó a actualizar el texto que esperaban 13 pruebas viejas, y dejó dos frases
que habían quedado sin sentido («17 actividades en 3 actividades» pasó a «17 veces en 3 actividades»). Al probar todo junto
aparecieron además **dos errores de armado** que ninguna prueba chica habría visto (una página de prueba con lista fija de
nombres y una función aislada que no conocía una función nueva: `RECURRENTES.md`) y **un tropiezo real**: con los botones
nuevos de 44 px, la ventanita de «Responsable» podía dejar el botón pegado al borde de arriba en el celular (el navegador
mueve la página solo después de que la app revisó); ahora la app vuelve a revisar cuando ese movimiento terminó.

La primera publicación de la segunda subida **no salió**: GitHub, que es más lento que el sandbox, encontró una
comprobación de 5.186 (`gastos_test`, «el foco vuelve a la lista») que miraba el foco en el mismo instante en que
se guardaba el dato, antes de que la lista terminara de dibujarse. Se arregló en la app (si la lista tarda, el
foco se reintenta unos instantes: también ayuda en un celular lento) y en la prueba (espera en vez de exigirlo
en el acto), y se volvió a subir. La versión anterior siguió en línea todo ese rato, que es para lo que existe
ese portero (U1).

Las herramientas: `masa.mjs` (la masa crítica; ya cuida Y1, Y2 y Y5 a Y10 y los controles chicos, y exceptúa los enlaces
dentro de un texto como pide WCAG 2.2), `codigo.mjs` (ahora mide lo que **se publica**, ya achicado, contra el límite de
600 KB), dos falsas alarmas corregidas en `seguridad` y cuatro anotadas en `conocidos.json`; patrones nuevos en
`RECURRENTES.md` y filas actualizadas en `METODO.md`.

La página para el usuario, con capturas y las decisiones D20–D24 con su recomendación:
https://claude.ai/artifact/7aJtRBkkMyoyrdkub6xjtj (privada).

---

## Agregado: la pasada de UX (20/11/2026, a pedido del usuario) — código Z

Pedido del usuario, al terminar lo de arriba: «¿no te parece que pueden haber más cosas para
cambiar? ¿Cosas de UX?». Tenía razón: la primera pasada miró sobre todo datos, volumen y
funcionamiento, y casi no miró la entrada, la espera de aprobación, Países, la Agenda, Gastos,
el menú «Más», los formularios, el tamaño de los botones ni el vocabulario. Esta pasada los mira,
con capturas, con un toque simulado (no un clic de mouse) y midiendo. Las decisiones siguen:
**D25** en adelante.

### Importante

| # | Qué | Por qué | Quién |
|---|---|---|---|
| Z1 | ~~**En el celular, el primer toque en «Publicar» de «Nuevo evento» no hace nada.** Con un campo de texto con el foco (el «Dónde», por ejemplo), `html.teclado .modal{…}` (índice, ~5142) cambia el relleno, el alto y la posición del cuadro al soltar el foco: el botón sube entre 29 y 46 px entre que se apoya el dedo y se levanta, y el toque cae en otra parte. Probado con un toque simulado en 844, 740, 661 y 600 px de alto: **nunca publica al primer toque**; con el mouse en la compu, sí. La rutina de una línea y «Responder» andan. Es el **T10 del 28/10** («sin verificar en un teléfono»): se reproduce siempre y a cualquier alto, no solo en pantalla corta. Sigue sin verificarse en un teléfono de verdad (D8)~~ ✅ 20/11: **la causa**: al apoyar el dedo en «Publicar», el foco pasa del campo al botón y `focusin` apagaba `html.teclado` en el acto, entre `mousedown` y `mouseup` (el `mouseup` y el `click` caían en un `div`). Ahora `vigilarTeclado` no apaga el modo teclado mientras hay algo apoyado y lo apaga cuando el toque terminó (con el clic ya entregado, y con un seguro de 1,5 s si el toque se corta). `toque_publicar_test` (un toque, no un clic; a 844, 740, 661 y 600 de alto, más «el modo teclado no se queda trabado» y «de un campo a otro sigue prendido»: falla contra la página de antes en 8 comprobaciones) | Es el botón principal del flujo principal: se toca, no pasa nada, y no hay mensaje. Se toca de nuevo y anda: parece que el sistema se colgó | Claude (con una prueba con `touchscreen.tap`) |

### Medio

| # | Qué | Por qué | Quién |
|---|---|---|---|
| Z2 | ~~**Ninguna prueba mide el tamaño de lo que se toca.** En el Inicio del celular, 26 de 100 controles miden menos de 44 px y 8 menos de 24: «Me gusta» 19×36 y «Responder» 17×36 (juntos, en cada tarjeta), el nombre de una persona 92×15, «📄 2/3» 63×21, «⋯» 40×30, «ver quién dio Me gusta» 19×36. En Reportes, 15 filas de 336×15 que se tocan para ver esas actividades; en el Calendario, las flechas 34×32 y «+ Nuevo evento» 96×23; «¿Cómo funciona?» 116×15; los tres botones de la cabecera 36×36. WCAG 2.2 AA pide 24×24 (o espacio alrededor) y 44 es lo recomendado~~ ✅ 20/11: en el celular, «Me gusta», «Responder», «⋯» y «ver quién dio Me gusta» miden 44×44 (el área crece con relleno: el dibujo no cambia), lo secundario 32 de alto y las flechas del Calendario 40×40; la compu no cambia. `toque_controles_test` y la comprobación de `masa` (que ahora exceptúa los enlaces dentro de un texto, como pide WCAG 2.2) | Es lo que más se toca en un teléfono, con un dedo, en movimiento. Agrandar el área de toque con relleno invisible no cambia cómo se ve | Claude |
| Z3 | ~~**La misma cosa se llama de cinco maneras.** En los 3.247 textos en español: *actividad* 139 veces, *evento* 98, *posteo* 63, *registro* 34, *rutina* 23. Y la pantalla de inicio es «Inicio» en la pestaña y «Feed» en cuatro textos («Ver en el Feed», «se filtra el Feed», «Sale al Feed al instante»): «Feed» es una palabra en inglés que nadie del equipo usa. «Países» tiene adentro las ciudades, las zonas, el mapa y la Agenda de teléfonos~~ ✅ 20/11 (D25-A): «actividad» para todo (rutina, visita, curso… son tipos de actividad), «Inicio» y nunca «Feed», «posteo» y «registro» (para las actividades) desaparecen de las pantallas: ~320 textos en los cuatro idiomas, el recorrido incluido. Los nombres de afuera (el registro de actividad, un posteo de código) no se tocaron. `tour_test` y toda la suite | Alguien nuevo no sabe si «posteo», «registro» y «actividad» son lo mismo; el recorrido de bienvenida lo cuenta de una manera y la pantalla de otra | **usuario** (D25) |
| Z4 | ~~**Nadie le avisa a quien pidió acceso que ya lo aprobaron.** Los correos que existen son: pedido (al admin), posteo, respuesta, paso, gasto, rendición, informe y prueba; ninguno es «ya podés entrar». La pantalla de espera dice «se actualiza sola» (solo si la deja abierta) y «Suele tardar menos de un día». Tampoco dice a quién escribirle~~ ✅ 20/11 (D26-A): al aprobar un pedido (o dar acceso por adelantado) sale el correo «Ya podés entrar a Toldot», en el idioma de la persona y con el botón a la app. La base lo decide (`supabase/29-aviso-de-acceso.sql`: solo un admin, solo a alguien aprobado hace menos de 15 minutos, una vez por persona, 30 por hora). `acceso_aviso_test` (falla contra la página de antes), `supabase/pruebas/70-aviso-de-acceso.sql` (11) y `_pruebas/avisos.mjs` (idiomas, hebreo de derecha a izquierda, un nombre con HTML no se cuela) | Quien pide entrar cierra la pestaña y no vuelve. Es la primera impresión del sistema | **usuario** (D26) |

### Bajo

| # | Qué | Quién |
|---|---|---|
| Z5 | ~~**La barra de abajo del celular es solo íconos de emoji** (casa, calendario, mapa, ≡), sin una palabra. El del Calendario dibuja siempre «17 de julio» (es el dibujo del emoji) y «Países» es un mapa. Proyectos, Gastos y Reportes están a dos toques, detrás de «Más» (Gastos es lo que se usa en un viaje). Los emoji también cambian de dibujo según el aparato~~ ✅ 20/11 (D27-A): la barra de abajo del celular tiene su palabra debajo de cada ícono (Inicio, Calendario, Países, Más) y un dibujo propio para el Calendario. `app_dom_test`, `tour_test` | **usuario** (D27) |
| Z6 | ~~La casilla «No pasarlo a Google Calendar» de «Nuevo evento» está redactada al revés: se tilda para **apagar** algo, y lo normal es tildar para prender. Mejor «Solo en Toldot»~~ ✅ 20/11: la casilla dice «Solo en Toldot (sin Google Calendar)» y se tilda para prender, no para apagar | Claude |
| Z7 | Lo que se vio y está bien, para no tocarlo: la entrada (una sola acción, «¿Es tu primera vez?» en una línea, idiomas a mano), «Rechazada» con «Pedir acceso de nuevo», la Agenda con el botón verde de WhatsApp, la «Lectura rápida» de cada país, Proyectos con «Marcar cumplido» en el mismo lugar, y los toques para cargar: **una rutina, 2; un evento con lugar, 6** (el +, «Nuevo evento», título, lugar, elegir el lugar, Publicar) | Se deja |

### Para el usuario

| # | Qué | Opciones (la recomendada primero) |
|---|---|---|
| D25 | ✅ 20/11: **A** (la recomendada). **¿Cómo le decimos a lo que carga el equipo?** (Z3) | **A**: «actividad» para todo (rutina, visita, curso… son tipos de actividad), «Inicio» y nunca «Feed», y «posteo» desaparece de las pantallas. **B**: solo cambiar «Feed» por «Inicio». **C**: dejar como está |
| D26 | ✅ 20/11: **A** (la recomendada). **¿Le mandamos un correo a quien pidió acceso cuando lo aprueban?** (Z4) | **A**: sí, uno corto: «Ya podés entrar», con el botón a la app (a la dirección con la que pidió, la de Google). **B**: no; la pantalla de espera dice «el administrador te avisa» y quién es. **C**: dejar como está |
| D27 | ✅ 20/11: **A** (la recomendada). **¿Le ponemos palabras a la barra de abajo del celular?** (Z5) | **A**: sí, el nombre debajo de cada ícono (Inicio, Calendario, Países, Más) y un dibujo propio para el calendario. **B**: dejar los íconos solos |

### Herramientas y patrones

`masa.mjs` suma dos comprobaciones del celular: el primer toque en «Publicar» (Z1) y los controles de
menos de 24×24 px en el Inicio (Z2). Dos patrones nuevos en `RECURRENTES.md`.

---

## Agregado: seguridad, código muerto y optimizaciones (20/11/2026, a pedido del usuario) — código W

Pedido del usuario, junto con el de arreglar todo y subirlo junto: «revises la seguridad del
sistema, así como entender si hay código muerto o cuestiones que se podrían optimizar». Se
hizo sobre todo lo de esta tanda, mirando lo que cambió desde las revisiones de seguridad del
24/10 y del 28/10: Gastos (15 al 19/11), el lector de comprobantes, los avisos por correo y lo
de hoy. Lo que ya estaba revisado y resuelto (S1 a S13, D10 a D13) no se vuelve a proponer.

### Seguridad: nada urgente ni importante

| Qué se miró | Cómo | Resultado |
|---|---|---|
| **La base** | La suite SQL entera (1.315 comprobaciones); Gastos a mano: las 5 tablas con RLS, las 18 funciones `security definer` con `search_path` fijo; lo nuevo de hoy (`28` y `29`) | Todo en verde. `ultimas_entradas()` y `preparar_aviso_de_acceso` son solo para admin; la primera devuelve un correo y una fecha, la segunda no manda a nadie que no se haya aprobado hace menos de 15 minutos |
| **La función `avisar`** (recibe pedidos de afuera) | Leída entera, con el tipo nuevo `acceso` | Dos pasos: la base decide con la **sesión de quien llama** y recién después se leen los datos con la llave de servicio; sin sesión, 401; CORS con lista exacta (`team-latam.github.io` y `localhost`); un nombre con HTML no se cuela al correo (prueba). Sin cambios que hacer |
| **La página: datos que entran al HTML sin escapar** | Cada interpolación nueva de esta tanda (`git diff -U0 -- index.html` con `${` y sin `esc(`) | Todas son texto fijo, números o van con `esc()`. El enlace de «Copiar enlace» va con `encodeURIComponent` y el aviso lo muestra con `textContent` |
| **Lo que se guarda en el aparato** | Los borradores (Y9) | Texto en claro en `localStorage`, como cualquier borrador del navegador: se borra al cerrar sesión y al entrar con otra cuenta, así que no le queda a la persona siguiente. No guarda lo de un evento que se está editando |
| **La CSP y los servidores de afuera** | `seguridad` y la CSP completa | Sin servidores nuevos; la huella de cada script se calcula **sobre lo achicado** y `csp_publicada_test` lo prueba (arranca, no frena nada propio, un script colado no corre) |
| **Los workflows** | Permisos, entornos y qué paso usa llaves | Sin cambios de permisos; S9/D11 sigue vigente (las llaves solo para `main`). Lo nuevo es un paso `npm ci --ignore-scripts` en «Publicar el sitio» |
| **La cadena de publicación (nueva)** | `esbuild` al publicar | **Riesgo aceptado, con las trabas puestas:** una librería de la cadena puede cambiar lo que se publica. Versión exacta (0.24.2), `package-lock.json` con huella (npm la verifica en `npm ci`), sin scripts de instalación, y dos pruebas sobre lo que sale (`achicar_test`, `csp_publicada_test`). Es el mismo nivel de confianza que ya tiene Playwright |
| **Datos de personas en el repo** | `seguridad` | Un solo aviso: el correo de una cuenta de prueba que aparecía **en este mismo documento** (Y16): se sacó |

**Lo que no se pudo verificar desde acá:** la base real (nunca se toca desde acá) y un correo
real por Resend. Después de subir esto, el workflow «Verificar los permisos» (Actions → Run
workflow, a mano, solo lectura) confirma en la base de verdad que `28` y `29` quedaron como en
el laboratorio.

### Código muerto

- **Borrado:** `diasEntre` y `csvDeTabla` (anotadas desde el 24/10 como «solo las usa una
  prueba»). La prueba del CSV se pasó a `celdaCsv`, que sí se usa (la defensa contra fórmulas,
  M11, sigue probada).
- **Revisado y no hay más:** de los 1.949 nombres de nivel superior de `index.html`, ninguno
  otro sin uso (cinco aparecían una sola vez y tres se usan con `...`: ver `RECURRENTES.md`);
  ni clases de CSS ni ramas del despachador sueltas (`codigo`).
- **Se deja anotado, no se toca:** los 12 anchos de pantalla distintos del CSS (juntarlos
  cambia el diseño entre esos anchos) y las funciones más largas (`crearSupabaseStore`, 1.243
  líneas; `textoDelPdf`, 315; `renderFichaLugar`, 306). Partirlas es riesgo sin ganancia para
  quien usa el sistema.

### Optimizaciones

| | Antes | Ahora |
|---|---|---|
| **Lo que baja cada visita** (comprimido) | 755 KB (Y3: pasaba el límite de 600) | **515 KB** (−32 %); sin comprimir, de 2,5 a 1,8 MB |
| **Bajar la página** con 4G lento / con 3G | 3,9 s / 15 s | **2,6 s / 11 s** |
| **El primer posteo en la pantalla**, celular 4 veces más lento | 1,05 s | **0,94 s** |
| **El primer posteo en la pantalla**, celular 6 veces más lento | 1,67 s | **1,52 s** |
| **El primer posteo en la pantalla**, en una compu | 0,23 s | 0,23 s (sin cambio: la compu no lo nota) |

- **Descartado, con el motivo:** renombrar variables y funciones (~10 % más; la app busca cosas
  por su nombre y no vale el riesgo), partir Gastos en un archivo aparte (la opción B de D21,
  no se eligió) y el servicio sin conexión (D24-C, nada por ahora).
- **Para mirar cuando el equipo crezca (no es de hoy):** cada persona abre 18 canales de
  tiempo real; el plan gratis de Supabase tiene un tope de conexiones que no pude consultar desde
  acá. Conviene mirarlo en el panel cuando el equipo pase de unas pocas decenas.

---

## Agregado: Brújula (23/11/2026) — código V

Auditoría **de lo nuevo** (`RAPIDO=1`) sobre lo que se sumó con Administración › Brújula (`8586b2a`). Las herramientas, en
verde: **5.269 comprobaciones de la app**, **1.363 de la base**, Calendar y copias; pantallas en 1280, 390 y 390 en hebreo
sin recortes. Revisado a mano, porque el cambio toca la base, una función de Supabase, workflows y datos de personas:

| Código | Qué | Qué se hizo |
|---|---|---|
| ~~V1~~ | **Una línea de «Lectura rápida» de la ficha de un país empujaba toda la página de costado** si el proyecto tenía un nombre largo sin espacios (en el celular, también en hebreo). No es de Brújula: la encontró `datos` y ya estaba antes (se verificó contra el `index.html` de antes). | Arreglado: ese texto se achica y corta. Prueba nueva `ficha_palabra_larga_test.mjs` (en rojo contra el código anterior, 3 de 12). |
| ~~V2~~ | Código muerto: `BJ_TOPE_CARPETAS`, una constante de Brújula que nadie usaba. | Borrada. |
| ~~V3~~ | Falso positivo: el ejemplo «Ana Pérez, ana@ejemplo.org» de «Pegar una lista» salía como texto sin `t()`. Un nombre propio y un correo van igual en los cuatro idiomas. | Anotado en `conocidos.json`. |
| ~~V4~~ | **Los títulos chicos de los menús se veían mal en hebreo** (lo mostró el usuario el 24/11/2026 con el menú de Administración: «צוות», «איך רושמים», «מערכת», y el título «ניהול»). Eran rótulos pensados para el alfabeto latino (`.admin-grupo` y otros 70 del estilo: 11 px, negrita 800, `letter-spacing` y `uppercase`); en hebreo no hay mayúsculas, separar las letras estorba y 11 px en negrita se empasta. | **Arreglado, solo en hebreo** (bloque «Hebreo» del CSS): ninguna letra separada ni mayúsculas, los 36 rótulos de menos de 12 px suben a 12,5 px en negrita común, el menú de Administración con rótulos de 13 px, y las etiquetas chicas en 800 pasan a 700. En español no cambia nada. Prueba nueva `barrido_compu_test.mjs` y `barrido_variantes_test.mjs` (recorren toda la app en hebreo, escritorio y celular; hasta el 24/11/2026 eran `hebreo_titulos_test.mjs`; fallan contra la pantalla de antes). Los chips, estados y encabezados de calendario de 11–11,5 px también suben a 12 px (24/11/2026): en hebreo ya no queda ningún texto de menos de 12 px (la prueba lo exige). |
| ~~V5~~ | **Escape en el teclado, en los formularios de actividad** (lo encontró la prueba nueva del teclado, 24/11/2026). (a) En «Dirección exacta», Escape cerraba las sugerencias **y además** abría el «¿Descartar?» del formulario: el atajo del formulario no sabía de ese desplegable. (b) En «Dónde», en las menciones (`@`) y en los participantes, si lo escrito no tenía coincidencias («Sin coincidencias» a la vista), Escape no hacía nada, y como el campo seguía con texto tampoco dejaba cerrar el formulario. | Arreglado: el formulario ya no se entera de un Escape que cerró un desplegable, y sin coincidencias Escape borra lo escrito (la mención deja el texto y cierra el aviso). Cubierto por `herramientas/pruebas/teclado_autocompletar_test.mjs` (166 comprobaciones; falla contra el código anterior y contra 10 roturas de prueba del teclado). |
| V6 | **Piloto del rompe-código** (`herramientas/auditoria/herramientas/mutaciones.mjs`, 24/11/2026) sobre el manejador del teclado de `index.html` (líneas 32934–33094, 40 roturas elegidas al azar con la semilla 1, contra `teclado_autocompletar_test`). Primera vuelta: **24 de 40 detectadas (60 %)**. Los 16 sobrevivientes mostraron lo que la prueba todavía no miraba: que las flechas, Enter y Tab no se «escapan» (`preventDefault`), que «Sumar editor» y «Responsable» no ofrecen a quien ya está (la lista que se ve y la del teclado tienen que ser la misma), y atajos sin ninguna prueba en todo el repo: Enter en «nuevo hito», en la hora y en la fecha escrita, las flechas de las listas de Personas y del menú de Administración, y el nombre de un filtro guardado. | Se sumaron a la prueba (de 108 a 166 comprobaciones). Segunda y tercera vuelta, misma semilla: **33 de 40 (83 %)** y **36 de 40 (90 %)**. Los 4 que quedan son equivalentes: borrar un `return;` al final de una rama que ya manejó la tecla no cambia nada porque lo que sigue no corresponde a ese campo. Se anota para quien lo vuelva a correr: **un `return;` borrado casi siempre es un falso sobreviviente.** |

Lo que se miró a mano y está bien:

- **Quién puede:** las cuatro tablas y la función `brujula` son solo del admin (la base lo decide con la sesión de quien llama;
  la función no confía en lo que mande la pantalla: las carpetas tienen que estar en el catálogo y cada permiso se comprueba
  contra Drive antes de borrarlo; un editor nunca se saca).
- **Interpolaciones nuevas en el HTML sin `esc()`:** todas son números, textos fijos traducidos o HTML ya escapado al armarse.
- **Privacidad:** Toldot no guarda en la base los nombres ni los correos de las planillas (se leen de Google cada vez). Lo único
  que queda de una persona de afuera es su correo en el **registro de actividad** (`brujula_dio`, `brujula_quito`), que lee solo
  un admin, para saber a quién se le dio o se le quitó. El mail de bienvenida sale por Resend y no se guarda.
- **Recorrido de bienvenida:** Brújula es de admins; ya está cubierto por `TOUR_SIN_PASO.admin` (el recorrido es para todo el equipo).
- **Peso:** lo que se publica, achicado, pasó de 515 a **532 KB comprimidos** (el límite es 600): Brújula sumó unos 17 KB.
  Queda poco margen: lo próximo grande conviene medirlo antes.

---

## Agregado: auditoría completa (24/11/2026) — código H

Pedido del usuario (24/11): «empecemos con 1» (la auditoría completa, después de la tanda de Brújula, el hebreo, el teclado y las
pruebas más ágiles). Sobre `68f9966` de `main`. Las herramientas completas, en verde: **5.536 comprobaciones de la app** (154 archivos),
**1.363 de la base**, Calendar y copias; **669 pantallas en 13 combinaciones** de tamaño, idioma y oscuro **sin un solo recorte**; datos
variados con dos semillas (1.500 y 800 actividades: el Inicio se dibuja en 24 a 40 ms); la carga con el procesador 4 y 6 veces más lento
(primer posteo a los 1,2 y 1,9 s); la página que se publica pesa **535 KB** comprimidos (el límite que nos pusimos es 600; Brújula sumó unos 20 KB).
A mano: la pantalla de Brújula en compu y celular, claro, oscuro y hebreo, vacía, sin Google conectado y con una sola persona; el mail de
bienvenida en español y hebreo; los permisos de la base y de la función `brujula`; los workflows y las corridas programadas; el recorrido de
bienvenida (Administración se deja afuera a propósito). Todo con la app de mentira; ningún dato real salió de acá.

**Nada urgente.** La seguridad no cambió (la función `brujula` y sus cuatro tablas siguen siendo solo del administrador, comprobado con la
sesión de quien llama; los workflows de las pruebas no usan secretos). Lo encontrado:

| # | Qué | Nivel | Quién |
|---|---|---|---|
| H1 | ~~**Los resúmenes por correo no llegan a la hora que se elige.** El trabajo está programado cada hora y GitHub lo corrió **3,2 veces por día** entre el 15 y el 24/11 (huecos de 6 a 12 horas). Quien elige las 9 de la mañana lo recibe, de mediana, ~8 horas después (a las 12: ~5; a las 18: ~3); en 1 de 192 casos medidos no le llegó ese día (el margen es de 12 horas). Lo mismo les pasa a «El día que vence: a primera hora» y a «Lugares sin actividad». Los avisos **al momento** (menciones, respuestas, pedidos) no dependen de esto: salen al instante por la función `avisar`. Es lo que ya anotaba RECURRENTES («GitHub atrasa los que corren solos»), pero nunca se había medido cuánto.~~ ✅ 24/11: **D28, opción A** (la recomendada): Mis preferencias dice «Llega a lo largo del día, desde esa hora», y «El día que vence» ya no promete «a primera hora» (`correos_test`, falla contra el texto de antes). La causa sigue (GitHub corre el trabajo ~3 veces por día); si algún día importa la hora exacta, queda la opción B (el reloj de Supabase). | medio | usuario |
| ~~H2~~ | ~~**Con uno, los textos con cantidad dicen «1 personas»**: Brújula («CARE · 1 personas», «1 carpetas», «1 filas · 1 pendientes», «Ya tiene 1 carpetas», «¿Darles acceso a 1 personas?», «se quitó el acceso a 1 personas»; en hebreo «1 אנשים») y Gastos › Importar historial («1 gastos», «1 movimientos de plata», «1 filas de salario», «Ver los 1 gastos»…). Las pruebas **daban por bueno** el texto malo («CARE 1 personas», «1 gastos · USD 25.00», «1 filas de salario»).~~ ✅ 24/11: singular en los cuatro idiomas (`bjCuantasPersonas`, `bjCuantasCarpetas`, `gxNGastos`, `gxNRendiciones`, `gxNMovimientos`); las frases largas de Importar se reescribieron para servir con uno o con varios. Pruebas nuevas en `brujula_test` (10 comprobaciones: uno de cada cosa, y hebreo) y `gastos_importar_test`; las que bendecían el texto malo se corrigieron. Y la herramienta `textos` ahora **marca** los «{n} cosas» sin rama para uno (de 18 candidatos, 3 eran reales; el resto, en `conocidos.json`). | medio | Claude |
| ~~H3~~ | ~~En la cabecera de la grilla de Brújula, **los nombres de las carpetas quedaban 11 px más abajo** que «Persona» (el usuario había pedido «alineación vertical media»): el renglón del ícono vacío de una carpeta sin emoji empujaba el nombre.~~ ✅ 24/11: el ícono vacío no ocupa lugar (`.bj-c-ic:empty`); prueba que mide el centro de cada título (±3 px, en compu y en angosto). | bajo | Claude |
| ~~H4~~ | ~~Sin Google conectado, «Todavía no está conectado Google.» salía **dos veces** (el aviso con «Reintentar» y el cuadro de la lista).~~ ✅ 24/11: la lista no repite el aviso. | bajo | Claude |
| H5 | ~~**En modo oscuro, lo elegido se distingue poco de lo no elegido**: el relleno del botón elegido contra el no elegido da **1,4 a 2,1 a 1** (Brújula 1,5; Reportes 1,4 y 1,5; las solapas del Inicio 2,1; en claro, Brújula y Reportes dan de 12 a 21 a 1, y las solapas del Inicio se distinguen además por la barra de abajo). El texto cambia de color pero no de peso. Es de toda la app, no solo de Brújula. WCAG pide 3 a 1 para mostrar un estado.~~ ✅ 24/11: **D29, opción A**: en oscuro, el elegido va con el celeste de la marca y letra oscura (chips de Personas/Carpetas, filtros, Reportes, Agenda, Gastos, Correos, solapas del Inicio, idioma del mail…; las tarjetas «Todo Brújula / A medida», con borde celeste). En claro no cambia nada. Prueba nueva en `barrido_celular_test` (que mira el oscuro): en cada grupo de botones el elegido se distingue del que no, a 3 a 1; falla contra el CSS de antes. | bajo | usuario |
| H6 | ~~En el celular, **los puntos de cada persona (●○) no dicen a qué carpeta corresponde cada uno** (están ocultos para el lector de pantalla y sin nombre a la vista; la etiqueta «1 de 2» ayuda, pero no cuál falta). Con 2 carpetas se adivina; con 6 u 8 no.~~ Decidido el 24/11: **no, por ahora** (si se suman carpetas, se vuelve a mirar). | opcional | usuario |
| ~~H7~~ | ~~Falso positivo de `seguridad`: un correo `@subdominio.example.org` de una prueba contaba como dato de una persona.~~ ✅ 24/11: los dominios `example.com/org/net` con subdominio (reservados para ejemplos) ya no se cuentan. | bajo | Claude |
| H8 | Dato: **«¿Está arriba la página?»** (cada 6 horas) corre 2 veces por día y **Calendar** (diario, a las 6) corre entre las 10 y las 13 de Argentina; **Copia de seguridad** del domingo corrió a las 12 en vez de a las 4. Todas en verde. Es lo mismo que H1 (GitHub no garantiza la hora); no hay nada que arreglar si nadie espera la hora exacta. | dato | — |
| ~~H9~~ | ~~**Ningún recorrido de pantallas pasaba por Brújula** (ni recortes, ni nombres para el lector de pantalla, ni letra mínima, ni oscuro, ni hebreo): la regla «una pantalla nueva se suma a `recorrerApp`» no se cumplió el 23/11 y nadie lo notó; tampoco pasaba por Administración › Problemas.~~ ✅ 24/11: `recorrerApp` visita Brújula (la lista, las carpetas, invitar, la ficha de una persona; con la función y las tablas de mentira, `brujulaDeMentira`) y Problemas, y una revisión nueva (`cobertura`, en `barrido_compu_test`) **falla si una sección del menú de Administración no tiene su parada**. Al sumarlas aparecieron cuatro cosas reales, arregladas: en hebreo, las etiquetas de Brújula (Todo, 1 de 2, Pendiente, Error) y las solapas de Problemas medían 11 y 11,5 px (ahora 12); en el celular chico (320 px), los campos del formulario de invitar y los de pegar un link de carpeta o de planilla quedaban **cortados** (un `fieldset` no se achica solo: `min-width:0`); y, ya en GitHub (que tiene la letra Inter, más ancha que la de este sandbox), las dos solapas de Problemas también se cortaban en 320 px (`.um-segmented button` no dejaba bajar de renglón). Para no volver a depender de eso, `barrido_variantes_test` ahora pasa el celular chico **también con letra ancha**. | medio | Claude |
| ~~H10~~ | ~~**Usar Toldot solo con el teclado, de punta a punta**: el botón «+» (crear) estaba **después de toda la lista** en el HTML (115 Tab para llegar desde que se abre la página); sus acciones («Nueva actividad», «Nuevo evento») estaban invisibles pero con Tab (el foco paraba en un botón que no se ve); al abrirlo con Enter el foco no entraba al menú (había que adivinar un Shift+Tab); y cerrado el formulario de un evento que se abrió desde ese menú, el foco caía al `<body>`.~~ ✅ 24/11: el «+» está **antes del contenido** (se llega en 11 Tab; el menú se arma de abajo hacia arriba con `column-reverse` para que se vea igual), las acciones cerradas son `visibility:hidden` (ni se ven ni se alcanzan), Enter abre el menú y el foco pasa a la primera acción, salir del menú con Tab lo cierra y el foco vuelve al «+» al cerrar el formulario. Prueba nueva, `teclado_flujo_test` (35 comprobaciones): **crear un evento y una actividad (rutina) de punta a punta con solo Tab, escribir y Enter**, cancelar con Escape (con y sin texto escrito) y que el foco no se pierda nunca. Y una revisión nueva en los barridos, `alcanzable`: **falla si un control que se usa con el mouse no se puede alcanzar con el teclado** (dos excepciones anotadas a propósito: `cal-new`, tocar un hueco del calendario para crear un evento ahí —con el teclado se crea desde el «+» y se escribe la fecha—, y `fp-cerrar`, el velo oscuro del panel de filtros —con el teclado están el botón de cerrar y Escape—). Y otra, `ordenTab`: **en cada ventana el Tab sigue el orden en que se lee** (no salta hacia atrás —un control entero por encima del anterior, o del lado de donde se viene en la misma fila—, ni usa `tabindex` positivo); se midió en las 12 paradas con ventana del recorrido (nuevo evento, editar, filtros, ir a una fecha, la Agenda y sus formularios, un gasto), en compu, celular, celular chico y hebreo, y **no encontró nada que arreglar** (lo que parecía, el «+ Otra institución» y el «+ Otro teléfono» de la Agenda, queda después del campo a propósito; el ✕ de la esquina va primero, como en toda ventana). Prueba que falla contra una copia con los botones de las ventanas al revés. **Y un defecto real en el anillo del foco, causado por D29 (25/11)**: en modo oscuro, lo elegido (las solapas del Inicio, los chips de filtros, Reportes, Agenda, Brújula, Gastos…) se rellena con el celeste de la marca, y el anillo del foco del teclado era **del mismo celeste y va hacia adentro**: contraste 1 a 1, **invisible** justo en el botón donde estás parado. Ahora ese anillo es oscuro (3 a 1 o más). La revisión `seleccion` de los barridos mide el anillo de cada grupo de botones elegidos (falla contra el CSS de antes con 1,00 a 1). | medio | Claude |
| ~~H11~~ | ~~**¿Las pruebas de lo más delicado se darían cuenta de que el código se rompe?** (el rompe-código, `herramientas/auditoria/herramientas/mutaciones.mjs`, a pedido: le hace roturas chicas al código —un `===` a `!==`, un `&&` a `||`, una línea borrada— y cuenta cuántas detecta cada prueba; lo que sobrevive es un lugar a mirar). Se aplicó a las dos partes donde un error cuesta más: **lo que da y quita permisos en Drive** (Brújula) y **la plata** (la cuenta corriente de Gastos).~~ ✅ 24/11, con sus pruebas: **la función de Brújula** (`_compartido/brujula.mjs`, la que habla con Drive): de **255 de 301 roturas detectadas (85 %) a 300 de 301**, con 54 comprobaciones más (122 → 176); lo que no se cuidaba eran los límites justos (40 carpetas, 200 letras de correo, la fila 5001), cómo se clasifica lo que contesta Google (404, 429, 403, 400, «quota», «inherited»), el recuento de «sacar a todos», que la planilla nombre solo lo que se quitó y que cada pedido a Drive lleve `supportsAllDrives=true`; el que queda es equivalente (un lote vacío de más). **La llave de la cuenta de servicio y el permiso de una hora** (`google.mjs`, líneas 24–99): de 15 % a 94 % (el que queda no se puede observar: que la llave importada no sea extraíble). **La pantalla de Brújula**: de 38 de 60 (63 %) a **82 de 95 (86 %)** en las partes que dan y quitan (las 13 que quedan son protecciones repetidas o avisos de consola que no cambian nada, y el refresco cada 15 minutos, que no se probó); lo que **nadie apretaba**: «Agregar/Quitar carpeta» a varias personas (se podía cambiar «dar» por «quitar» sin que ninguna prueba se enterara), «Reenviar el mail», «Sacar a todos» (solo se probaba que el botón se prendiera), elegir un paquete al invitar, los bordes de ordenar carpetas, el aviso de carpeta repetida y el de Google caído (`brujula_test`: 146 → 204 comprobaciones). **Un defecto real salió de ahí**: «Agregar» (carpeta nueva), «Guardar» (carpeta) y «Guardar» (paquete) se calculaban solo al dibujar la pantalla, no al escribir: con el nombre borrado seguían prendidos, la base lo rechaza (el nombre tiene que tener de 1 a 120 letras) y la pantalla decía «No se pudo leer Drive», que no era el motivo. Ahora se apagan en el lugar y el manejador tampoco manda un nombre vacío. **La cuenta corriente de Gastos** (`cuentaDe`): de 20 de 27 (74 %) a **25 de 26 (96 %)** con `gastos_cuenta_test` (12 comprobaciones; antes la cuenta se miraba con un solo juego de datos «feliz»: ahora cada renglón tiene su caso —lo de otra moneda, lo «en revisión», lo histórico, un gasto sin monto o sin rendición, lo anotado sin confirmar, la frase del saldo—). **Queda uno, y es un hallazgo**: `f.pendiente` (la suma con signo de lo anotado sin confirmar) **se calcula pero no se lee en ningún lado** (la pantalla usa los tres por tipo desde el 19/11, X5): es código muerto de Gastos; no se tocó porque el módulo está en construcción (se saca con tu OK cuando se pase la próxima parte a `main`). Y las sumas que usa toda la pantalla de Gastos (`rendidoDe`, `sumarPorMoneda`, el orden de las monedas): **9 de 10 (90 %)** con las pruebas que ya había (la que queda no cambia nada). **El SQL de Gastos** (`27-gastos.sql`, las reglas que deciden quién ve y toca la plata, 866 roturas): de **609 detectadas (71 %) a 822 (95 %)**, con cuatro archivos de prueba nuevos (`71-gastos-limites`, `71-gastos-quien-puede`, `71-gastos-funciones`, `71-gastos-avisos`; la base pasó de 1.363 a **1.925 comprobaciones**): el límite de cada campo (el valor justo pasa, el primero que se pasa se rechaza), quién puede tocar qué (de otra persona, con Gastos cerrado al equipo, siendo administradora por rol o Finanzas, con la rendición ya mandada o aprobada), cada «no» de las funciones con su mensaje, y los avisos por correo (el tope de 30 por hora, las ventanas de tiempo, a quién le llegan). **Lo que no se cuidaba**: casi todas las reglas de forma (un `<= 140` pasado a `< 140` o un `is null` dado vuelta no lo notaba nadie), el «con Gastos cerrado, no» de cada política (la base lo frenaba por otra razón), el administrador por rol (solo se probaba con el admin fijo) y cada tope de las funciones de importar. **Dos hallazgos de método**: (1) una política de insertar «se probaba» pidiendo la fila de vuelta con `returning`, y la frenaba la política de leer, no la de escribir; (2) la base de pruebas se armaba **una sola vez**, y el `revoke` de las tablas de Gastos solo se nota desde la segunda aplicación (como en GitHub y en la base de verdad, que aplican todo de nuevo en cada despliegue): `levantar.sh` y la herramienta ahora aplican **dos veces**. Las 44 que sobreviven son equivalentes (13 `grant` que repiten el permiso que ya viene de fábrica, 5 `security definer` que no se distinguen en el laboratorio, 5 comparaciones de tiempo justo en el instante, 7 de una corrección de datos viejos que corre una sola vez, el peso exacto de la lectura del comprobante y protecciones repetidas). Lo que **no** se midió: la mitad de Calendar de `google.mjs`. | alto | Claude |

### Para el usuario

| # | Qué | Opciones (la recomendada primero) |
|---|---|---|
| D28 | ✅ 24/11: **A** (la recomendada). **¿Cómo resolvemos la hora de los resúmenes por correo?** (H1) | **A**: decir la verdad en la pantalla («llega durante el día, desde la hora que elijas») y dejar el resto igual. **B**: que el reloj sea el de Supabase (pg_cron), que sí es puntual: la hora elegida se cumple; hay que prender una extensión en el panel de Supabase (pasos para vos) y mover el envío a una función. **C**: dejarlo así. |
| D29 | ✅ 24/11: **A** (la recomendada). **¿Hacemos más visible lo elegido en modo oscuro?** (H5) | **A**: el botón elegido se rellena con el celeste de la marca y letra oscura (se ve la diferencia a primera vista; en claro no cambia nada). **B**: dejarlo como está. |

### Lo que se miró y está bien

- **Brújula**: las cuatro tablas solo las toca el administrador (RLS, y la función `puede_gestionar_brujula()` decide con la sesión de quien llama, antes de hablar con
  Google); `descartar` solo escribe en las planillas del catálogo y solo si el correo de esa fila coincide; el nombre de una persona con HTML (`<img onerror=…>`) sale
  como texto; vacía, sin Google conectado, con errores y con una sola persona se entiende; el mail de bienvenida sale bien en español y en hebreo (de derecha a izquierda,
  con la flecha espejada).
- **Los workflows de las pruebas** (`app.yml`, `pages.yml`) no usan secretos y corren con permiso de solo lectura, también cuando se empujan desde una rama `claude/…`.
- **Las corridas programadas** terminan siempre en verde (copia, Calendar, «¿Está arriba?», «Base de datos», resúmenes), con los horarios corridos de H1/H8.
- **El recorrido de bienvenida** cuenta el sistema de hoy; Administración (y con él Brújula) queda afuera a propósito (`TOUR_SIN_PASO`).
- **La carga**: 535 KB comprimidos (bajo el límite de 600); en un celular 4 veces más lento el primer posteo aparece a 1,2 s.

---

## Agregado: auditoría completa (30/11/2026) — código K

Pedido del usuario (30/11): «una revisión completa del sistema». Sobre `c6421bf` de `main` (47 commits desde la anterior, `68f9966`: **Gastos etapa 2** —la copia de los comprobantes a Drive—, **viajes con varios
destinos**, un solo botón para subir en el celular, la ventana del gasto en el iPhone y sus flechas, la **limpieza del bucket** con «borrar para siempre», el rompe-código del SQL de Gastos y el teclado).
El detalle de cómo se midió cada cosa: `docs/informes/2026-11-30-completa.md`.

**Las herramientas completas:** **6.182 comprobaciones de la app** (2 en rojo, las dos del sandbox: faltaba bajar `esbuild`, que GitHub baja solo; ya instalado, `achicar_test` y `csp_publicada_test` dan
verde, 28 comprobaciones más), **2.181 de la base**, Calendar y copias en verde; **734 pantallas en 13 combinaciones** de tamaño, idioma y oscuro **sin un solo recorte**; datos variados con dos semillas (1.500 y
800 actividades: el Inicio se dibuja en 19 a 43 ms); la carga: el primer posteo aparece a los **0,24 s** (compu), **0,97 s** (celular 4 veces más lento) y **1,5 s** (6 veces); lo que se publica pesa **553 KB**
comprimidos (límite 600; el 24/11 eran 535); masa crítica sin hallazgos (la app se abrió 29 veces para medir). A mano, porque lo nuevo toca la base, una función de Supabase, un workflow y la limpieza que usa la llave
de servicio: la base nueva (`31` y `32`), la función `gastos-drive` entera, la limpieza con «borrar para siempre», cada dato nuevo que entra al HTML, los workflows y sus corridas, las ramas, el recorrido de
bienvenida y capturas de Gastos (compu, celular de 390 y de 320 px, en hebreo y en oscuro). Todo con la app de mentira; ningún dato real salió de acá.

**Nada urgente.** La seguridad no cambió para mal: las tres tablas nuevas y las diez funciones nuevas de la base deciden con la sesión de quien llama, la función `gastos-drive` no usa llave de servicio y la
limpieza solo borra de verdad lo que se le confirma. Lo encontrado:

| # | Qué | Nivel | Quién |
|---|---|---|---|
| K1 | **En Gastos › Copia a Drive, un comprobante que queda en «Sin copiar» no se puede volver a copiar.** «Reintentar ahora» y «Copiar también lo anterior» piden a la base solo los «pendientes» (`gastos_drive_por_copiar`: `coalesce(d.estado,'pendiente') = 'pendiente'`); el «error» (lo que alguien tiene que arreglar) se queda así para siempre. Y el error más probable del primer uso —la cuenta de Gastos todavía sin permiso de Editor en «Registro»— es justo de los que **no** se reintentan solos (403 y 404 marcan «error», no «pendiente»). Además la tarjeta «Cómo va» dice siempre lo mismo («Revisá que la cuenta de Gastos sea Editor de «Registro»») aunque el motivo sea otro (un archivo de más de 25 MB, un gasto sin fecha…), y la marca de cada gasto solo dice «☁ Sin copiar». **Hoy no debería pasar nada**: según los documentos el interruptor sigue apagado (de fábrica lo está) y todavía no se copió ningún comprobante (no lo puedo mirar en la base real); pasa en la primera prueba real. ✅ 30/11 (D30-A, **hecho en la rama, sin subir a `main` hasta tu OK con capturas: Gastos**): `gastos_drive_con_error()` en la base (solo un admin; los intentados hace más tiempo primero), el botón «Reintentar» al lado de «sin copiar», cada motivo en palabras (once, en cuatro idiomas; también al pasar el mouse por la marca «☁ Sin copiar» de cada gasto). 14 comprobaciones nuevas de la base (probadas rompiendo la función de cinco maneras: todas detectadas) y 6 de pantalla | importante | Claude (con tu OK por ser Gastos) |
| K2 | **Gastos: si la ventana del gasto se vuelve a dibujar con el cursor en un campo que el lector marcó como dudoso, la marca amarilla se pierde sola** (se da por revisado el campo sin que nadie lo toque), y en el Chromium de GitHub el mismo cruce tiró un error de página (`NotFoundError … innerHTML … blur`): `gastos_test` dio rojo solo en `main` y **«Publicar el sitio» no publicó `d616602`** (29/11; el commit siguiente salió verde, sin que nadie arreglara nada). Reproducido acá: con el cursor en el monto dudoso y la lectura del comprobante terminando después, la marca desaparece. ~~Era del aviso de «salió del campo» del formulario, que tomaba por la persona lo que hacía el propio dibujado.~~ ✅ 30/11, **subido a `main` con tu OK (D33-A)**: una bandera (`gastoDibujando`, con `try/finally`) hace que el aviso ignore lo que causa el dibujado. `gastos_test` (415 comprobaciones; falla contra el código de antes: «un re-dibujado con el foco en el monto dudoso deja la marca y el aviso») | medio | Claude |
| K3 | ~~**Ficha de un país (escritorio): una ciudad o una institución de la Agenda de una sola palabra larguísima estira la columna del costado y le suma una barra de desplazamiento de costado** (529 px dentro de 320; el nombre se cortaba contra el borde de la tarjeta «Ciudades» y el «2 ›» quedaba escondido). La encontró `datos` con la segunda semilla (la primera no lo tenía). Es la causa de siempre: `.fl-hijo` es una grilla `1fr auto` y `1fr` no baja del ancho de la palabra más larga.~~ ✅ 30/11: `minmax(0,1fr)` y `overflow-wrap:anywhere` en esas filas. `ficha_palabra_larga_test` (de 15 a 37 comprobaciones; falla contra el código de antes en 8, en 1280, 1024 y hebreo) | medio | Claude |
| K4 | Código muerto: ~~`driveActivo` (una línea de la copia a Drive que nadie usaba)~~ ✅ 30/11, borrada (en `main` con K2); y **`f.pendiente` de `cuentaDe`** sigue como lo dejó H11 (se calcula y no se lee; se saca con tu OK, junto con lo de K1) | bajo | Claude |
| K5 | ~~`npm ci` avisa en cada publicación «**1 moderate severity vulnerability**»: es `esbuild` 0.24.2, la herramienta que achica la página (aviso GHSA-67mh-4wv8-2f99). **No nos afecta:** el aviso es de su servidor de desarrollo (`esbuild --serve`), que no usamos (solo lo corremos para achicar). Pero queda un aviso amarillo permanente, y arreglarlo es subir de versión (npm propone 0.28.2), cambiando lo que arma el sitio: lo cubren `achicar_test` (recorre las 52 pantallas con las dos versiones) y `csp_publicada_test`~~ ✅ 30/11 (D31-A): `esbuild` **0.28.2** (versión exacta, `package-lock.json` con la huella de cada paquete, `npm ci --ignore-scripts` como antes): `npm audit` da 0 avisos y la página achicada pesa lo mismo (562.369 bytes comprimidos antes, 562.364 ahora); `achicar_test`, `csp_publicada_test` y `workflows_test` en verde | bajo | Claude |
| K6 | ~~**El registro público de la limpieza lista hasta 30 rutas de archivos cuando frena por el tope** (el domingo 29/11 lo hizo: 114 de 175 archivos). Son identificadores y la hora de subida, **sin nombres de nadie**, y el bucket es privado; pero la propia herramienta dice «el registro de esta corrida es público» y evita listar. Ahora que `resumen()` ya cuenta por carpeta, por día y por si la fila existe, la lista de rutas sobra~~ ✅ 30/11 (D32-A): al frenar, el registro cuenta (por carpeta, por día, si el gasto existe) y **no lista archivos**; para verlos, a mano, «en seco» junto con «sin tope». La prueba de la limpieza (62 comprobaciones) falla contra el `limpiar.mjs` de antes | bajo | Claude |
| K7 | **Los documentos de Gastos dicen «en la rama, sin subir a `main` hasta el OK» en cinco lugares** (etapa 2, viajes con varios destinos, las estadísticas, el análisis y el importador), pero la copia a Drive (`31-gastos-drive.sql`, la función `gastos-drive` y la pantalla) y los viajes (`32-gastos-destinos.sql`) **ya están en `main` desde el 28/11** (esa noche corrieron «Base de datos» y «Funciones de Supabase» sobre `479f6d3`, en verde; ese trabajo aplica el SQL a la base real después de probarlo). **No encuentro anotado tu OK para esas dos partes** (sí el del 30/11 para la ventana del iPhone). Si lo diste en el chat, hay que corregir el texto; si no, es la regla fija del módulo. ✅ 30/11: el usuario respondió que **no recuerda** haber dado ese OK; queda anotado así, y `docs/rendicion-gastos/README.md` ya dice que esas dos partes están en `main` desde el 28/11 (las otras tres menciones de «en la rama» —estadísticas, análisis e importador— no se tocaron: no las verifiqué) ~~`docs/ESTADO.md` decía de la auditoría y del módulo cosas de hace diez días~~ ✅ 30/11: al día | medio | **usuario** (confirmar) |
| K8 | ~~Herramientas: nueve falsas alarmas de «teléfono» (los UUID de las pruebas de Gastos), tres de «el foco no vuelve» (el foco vuelve al «+», que es lo correcto desde H10), dos correos inventados, un «1 destinos» imposible (un viaje tiene 2 o más) y `masa` sin un dato de lo que midió~~ ✅ 30/11: `seguridad` ignora lo que cae en un UUID (y sigue viendo teléfonos con forma de teléfono), `pantallas` acepta `#fabMain` como retorno del menú «+», `masa` deja cuántas veces abrió la app, y lo demás en `conocidos.json` | bajo | Claude |
| K9 | Dato: **la limpieza programada del domingo 29/11 salió en rojo** (el freno del tope: 114 de 175 archivos de las pruebas del lector, 15 al 20/11, de gastos que ya no existen) y el mismo día lo resolviste con «borrar para siempre» (varias corridas a mano): el bucket pasó de **175 a 61 archivos** y la última corrida en seco (29/11, 16:34 en Argentina) dice 0 sobrantes. La cuenta de lo que borra de verdad (la cantidad exacta, que todo sea de Gastos y que la fila de todos ya no exista) está bien hecha; no hay nada que cambiar | dato | — |
| K11 | ~~**«Publicar el sitio» no publicó `2ca6fbc` (el commit de esta auditoría en `main`) aunque la misma suite había pasado en la rama**: `movimiento_reducido_test` dio «abrir un hito pide un desplazamiento: esperado 1, obtenido 0» en GitHub. La prueba abría un hito, esperaba 0,6 s fijos y leía los pedidos de scroll; GitHub es más lento que este sandbox y, una vez, el pedido llegó después (la misma causa que `gastos_test` el 20/11 y `pasos_responsable_test` el 24/11, RECURRENTES).~~ ✅ 30/11: la prueba espera (hasta 5 s) a que aparezca el pedido de ese elemento, en los tres casos del archivo; sigue en rojo si el ayudante ignora «menos movimiento» (3 fallos contra una copia rota) | bajo | Claude |
| K12 | ~~**«Verificar los permisos» contra la base de verdad dio rojo** (lo corriste vos el 30/11, 03:20 UTC, como pedía esta auditoría): de los 12 controles, **11 dieron BIEN** (todas las tablas con seguridad por filas, `anon` sin permisos, las funciones que se pueden llamar son exactamente las de la lista y las 8 con permisos de dueño llevan el camino de búsqueda fijo, el bucket es privado con tope) y el **6 dio MAL**: «en vivo (Realtime) van solo las dieciséis tablas de siempre», obtenido **dieciocho** (`gastos_cambios` y `gastos_destinos` de más).~~ **La base está bien, la lista del verificador era vieja**: esas dos tablas las suman `27-gastos.sql` (el cambio de moneda) y `32-gastos-destinos.sql` (los viajes), las dos con sus políticas por fila, y la prueba de la base (`88-tiempo-real.sql`) ya contaba las dieciocho. ✅ 30/11 (en la rama): `supabase/verificar/permisos.sql` espera las dieciocho, y `verificar_realtime_test` compara su lista con la de `88-tiempo-real.sql` (falla contra la lista vieja en 3 comprobaciones) para que no vuelvan a separarse. De paso, que los otros 11 controles den BIEN confirma que las funciones de `31` y `32` están en la base de verdad como las espera la lista | bajo | Claude |
| K13 | **La primera copia real a Drive no pudo subir el archivo** (30/11, la hizo el usuario con un gasto de verdad): creó las carpetas del viaje (dos, repetidas) y el gasto quedó «pendiente». **Una cuenta de servicio no puede subir archivos a una carpeta común de «Mi unidad»** (Google: no tiene espacio propio; pide una Unidad compartida) y «Registro» está en «Mi unidad» de una cuenta de Gmail, que no tiene Unidades compartidas. Crear carpetas sí se puede; subir un archivo, no. **Nadie lo vio antes porque el Drive de mentira de las pruebas aceptaba cualquier subida**; el 24/11 el diseño ya decía «la cuenta de servicio es la que escribe» sin haber subido un solo archivo de verdad. Las dos carpetas repetidas: dos copias arrancaron a la vez y las dos crearon la del viaje. ✅ 30/11 (D34-A, **en la rama, falta tu OK para `main`**): un «puente», un Google Apps Script de la cuenta dueña de «Registro» (`supabase/functions/_puente_gastos/puente.gs`) que crea las carpetas y sube el archivo como esa cuenta, con un cerrojo (una copia a la vez: no se repiten carpetas), sin repetir un gasto, solo adentro de su «Registro» y con una clave; la función de Supabase se lo manda si están cargados `GASTOS_PUENTE_URL` y `GASTOS_PUENTE_CLAVE` (y, si no, intenta como antes). `puente_gastos.mjs` (100 comprobaciones; el programita corre tal cual, en un Drive de mentira, y un servidor de verdad imita la redirección de Apps Script —POST que contesta 302 y la respuesta se pide con GET—, con el fetch de verdad; se probó rompiéndolo de 30 maneras) y 40 más en `gastos_drive_funcion.mjs` (148; 8 roturas, todas detectadas). **Instalado y verificado de punta a punta el 2/12/2026**: 9 comprobantes copiados a una sola carpeta «Quito y Guayaquil», a nombre de la cuenta dueña de «Registro» (se vio en su Drive), con su marca de gasto y el « (2)» cuando dos tenían el mismo nombre. Tropiezo de la instalación: se publicó con «Cualquier persona con cuenta de Google» y los pedidos de Toldot y de GitHub recibían la pantalla de inicio de sesión (401); la prueba del navegador en incógnito engañó porque se había iniciado sesión. Se arregló con «Cualquier persona» y una nueva versión de la implementación; el aviso de «Funciones de Supabase» ahora cuenta qué contesta Google, y ahí se vio. Instrucciones: `_puente_gastos/LEEME.md` | **importante** | **usuario** (D34, A elegida) |
| K10 | Dato: **ocho ramas de sesiones anteriores** (`claude/…`, de entre el 19 y el 30/11) siguen en GitHub, y **ninguna tiene un solo commit que `main` no tenga** (comprobado una por una con la historia completa): se pueden borrar todas. La de esta sesión se suma a la lista | dato | **usuario** (borrarlas: https://github.com/team-latam/registro-acciones/branches) |

### Seguridad, a mano

| Qué se miró | Resultado |
|---|---|
| **La base nueva** (`31-gastos-drive.sql`, `32-gastos-destinos.sql`) | Las tres tablas nuevas con RLS y sin permisos de escritura directos; los ajustes solo del admin (el fijo o el de rol; Finanzas no); de las diez funciones, las ocho que corren con permisos de la base (`security definer`) tienen `search_path` fijo, y ninguna se puede llamar sin sesión (`anon` sin `execute`); `gastos_drive_marcar` comprueba que quien llama pueda ver ese gasto; un viaje solo se arma desde la rendición propia y abierta. La suite SQL entera en verde (2.181). Sin cambios que hacer |
| **La función `gastos-drive`** | Lee la sesión de quien llama y le pregunta a la base qué puede hacer (devuelve «no existe» si el gasto no es suyo ni de un gestor); lee el comprobante del bucket con **esa misma sesión**; el destino sale de la base, no del navegador; cada texto que va a una consulta de Drive está validado o escapado (el ID de carpeta y el del gasto, por patrón; los nombres, con comilla escapada); 25 MB de tope; la cuenta de servicio es solo de Gastos. `verify_jwt = false` está bien porque la base decide |
| **Lo que sale a la pantalla** | Cada interpolación nueva de `index.html` sin `esc()` es un número, un texto fijo traducido o una lista de nombres que se escapa al armarse (`opciones()`, `unirNombres` → `esc()` en cada uso) |
| **La limpieza del bucket** (`borrar_para_siempre`) | Solo `main` y el entorno `produccion`; lo que se escribe a mano entra por una variable (no queda pegado en el comando); exige la cantidad exacta, que todos los archivos sean de Gastos y que la fila de **todos** ya no exista; si no se pudo comprobar, no toca nada. La gracia de 2 días la decide la base, así que un archivo recién subido no se confunde con un huérfano |
| **Los workflows** | `funciones.yml` suma la llave `GOOGLE_CUENTA_GASTOS` con el mismo cuidado que las otras (se enmascara, se revisa sin imprimirla, se publica `gastos-drive` y se comprueba que no atienda a cualquiera); permisos de solo lectura; llaves solo desde `main` |
| **Lo que sale a servicios de afuera** | Nada nuevo en la página (ni servidores, ni scripts, ni almacenamiento). Lo nuevo es que los comprobantes de Gastos se copian a **Google Drive** del equipo con una cuenta de servicio propia: ya decidido por el usuario (25 y 28/11), apagado hasta que un admin lo prenda |
| **Decisiones de diseño que quedan anotadas** (no son defectos) | (a) cualquier persona con Gastos abierto puede leer el ID de la carpeta «Registro» llamando a `gastos_drive_destino` con un gasto suyo (la función no usa llave de servicio, así que el ID tiene que pasar por la sesión; sin permiso en Drive el ID no abre nada). (b) una persona puede marcar su **propio** gasto como «copiado» con un ID cualquiera por la función `gastos_drive_marcar`; la app no lee ese ID para nada. (c) si dos aparatos abren Gastos a la vez, un mismo comprobante podría subirse dos veces (la revisión de «ya está» y la subida no son un solo paso); cada archivo lleva marcado de qué gasto es, así que se ve |
| **Privacidad** | Nada guarda más de las personas. El registro público de la limpieza no trae nombres (K6) |

### Lo que se midió y está bien

- **La app a cualquier escala** (equipo vacío, chico y de 45 personas con 3.000 actividades), con dos personas editando lo mismo, «Atrás», borradores, buscador y toques: `masa` sin hallazgos.
- **Las pantallas nuevas**: la tarjeta «Copia a Drive» (compu y celular, claro, oscuro y hebreo), la ventana del gasto con las flechas abajo y el nombre entero (390, 661 de alto y 320 px, en hebreo y oscuro: sin barra de costado, flechas espejadas), el recorrido de bienvenida (el paso de Gastos ya cuenta los viajes con varios destinos).
- **Publicación**: «Publicar el sitio» salió verde para `fbc6564` (cuatro partes de ~2,5 min cada una, 4 minutos en total), con «Pages publica con: workflow»; «Base de datos», «Funciones de Supabase», Calendar y copias en verde; la limpieza, ya limpia.
- **Lo que el rompe-código ya midió** (hoy no se volvió a correr): Brújula (99 %), la cuenta de Gastos (96 %), el SQL de Gastos (95 %), la copia a Drive (97 % la pieza, 99 % la función).

### Para el usuario

| # | Qué | Opciones (la recomendada primero) |
|---|---|---|
| D30 | ✅ 30/11: **A** (la recomendada; en la rama, falta tu OK para `main`). **¿Cómo volvemos a copiar lo que quedó «sin copiar»?** (K1) | **A**: un botón «Reintentar» al lado de «sin copiar» (vuelve a pedir esos gastos) y que cada «sin copiar» diga **su motivo** («falta el permiso de Editor en «Registro»», «el archivo pesa más de 25 MB», «falta la fecha»…). **B**: lo de A, y además que lo de permisos se reintente solo cada hora. **C**: dejar como está (se arreglaría a mano en la base) |
| D31 | ✅ 30/11: **A** (la recomendada; hecho). **¿Subimos `esbuild` para que desaparezca el aviso de seguridad?** (K5) | **A**: sí: versión nueva, exacta, con la huella del `package-lock.json` y las dos pruebas de lo publicado. **B**: dejarlo (no nos afecta) |
| D32 | ✅ 30/11: **A** (la recomendada; hecho). **¿Dejamos solo cantidades en el registro público de la limpieza?** (K6) | **A**: sí, sin la lista de rutas (el informe ya cuenta cuántos hay por carpeta, por día y si el gasto existe). **B**: dejar como está |
| D34 | ✅ 30/11: **A** (la recomendada). **¿Cómo guardamos los comprobantes en «Registro», que está en «Mi unidad» de una cuenta de Gmail?** (K13) | **A**: un puente con Google Apps Script en esa cuenta. **B**: permiso OAuth de esa cuenta (acceso a todo su Drive; hay que renovarlo o publicarlo). **C**: mover «Registro» a una Unidad compartida (hay que sacar «LatAm» de la cuenta de Gmail). **D**: esperar |
| D33 | ✅ 30/11: **A** (la recomendada; hecho). **¿Subimos a `main` lo de Gastos que está en la rama?** (K2 y `driveActivo`; sin cambios que se vean) | **A**: sí, subilo (K2 está probado y falla sin el arreglo). **B**: esperar y subirlo junto con lo de D30. Y confirmame si diste el OK para subir la copia a Drive y los viajes el 28/11 (K7) |

### Lo que no pude verificar desde acá

- **La base real**: ~~«Verificar los permisos» todavía no se corrió contra `28`, `29`, `31` ni `32`~~ ✅ la corriste vos el 30/11: 11 de 12 controles BIEN y el que falló era una lista vieja del verificador (K12). Desde acá la base de verdad no se toca.
- **Una copia real a Drive**: según los documentos el interruptor sigue apagado; la primera es la prueba que sigue (pegar «Registro», mirar «Así se copiaría», prender). **Conviene hacerla recién cuando K1 esté resuelto**, porque el primer fallo de permisos queda sin salida.
- **Los Settings de GitHub**: Pages → Source en «GitHub Actions» (el registro de la última publicación dice «Pages publica con: workflow»: está bien); Actions → Workflow permissions en «Read»; Code security → Secret scanning y Push protection prendidos.
- **Los avisos amarillos de las corridas**: GitHub no deja bajar los registros completos desde acá; leí el de la última publicación (el módulo `punycode` en desuso, de la acción `deploy-pages`, y el de `npm`, K5). Tampoco pude mirar si hay versiones nuevas de las acciones fijadas.
- **Las traducciones**: 3.665 textos en cuatro idiomas (391 más que el 20/11: Gastos, la copia a Drive, los viajes y el celular) sin lectura de una persona. Vale lo mismo que antes: alguien que lea hebreo y portugués, antes de que el equipo vea Gastos entero.
- **Un teléfono de verdad** (D8): el botón único de subir, la hoja de Android y el iPhone se probaron con teléfonos imitados.

### Lo que sigue abierto

**R12** (el ensayo completo de restauración), **D8**, el pedido a GitHub de borrar las copias sueltas del 24/10 (ticket 4899727), **T9**, el logo en el video y en las diapositivas, **H6** (los puntos de cada
persona en Brújula: «no, por ahora») y **un solo admin** (conviene un segundo; lo decide el usuario, sin código).

### Cómo quedó

Esta auditoría se subió a `main` el 30/11 en dos tandas, con tus decisiones D31 a D33 (todas la opción recomendada): **K3** (la ficha del país), las herramientas, **K2** y el código muerto (Gastos, con tu OK), **K5**
(`esbuild` 0.28.2), **K6** (la limpieza sin lista de archivos) y **K11** (una prueba con una espera fija que frenó una publicación). **K1** (el botón «Reintentar») está hecho y probado **en la rama**: espera tu
OK con capturas para subirse a `main`, porque es de Gastos y trae un cambio en la base real (`gastos_drive_con_error`). Nuevas pruebas: `ficha_palabra_larga_test` (ciudades), `gastos_test` (el re-dibujado con el cursor
en un campo dudoso), la de la limpieza (62), `gastos_drive_ui_test` (el botón, los motivos) y `71-gastos-drive` (la función nueva). Herramientas: `seguridad` (UUID), `pantallas` (`RETORNO`) y `masa` (deja un dato);
`conocidos.json` con tres entradas más; cuatro patrones nuevos en `RECURRENTES.md`, y una línea en `METODO.md` (bajar `esbuild` antes de correr en una máquina nueva).
