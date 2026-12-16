# Lo que suele fallar

El catálogo de los problemas que ya aparecieron más de una vez (o que
tienen pinta de volver). Cada auditoría empieza leyendo esto, y suma lo
nuevo al final de su sección. Para cada uno: cómo se ve, por qué pasa,
cómo se detecta y la regla que lo evita.

## Diseño y pantallas

**Algo cortado por el borde de una zona que se desplaza.** El anillo de
foco de un campo o un botón que va de punta a punta queda cortado (el
cuadro de comentarios del formulario, las pestañas, el mes del
Calendario). *Por qué:* el anillo se dibujaba por fuera del borde y toda
zona con `overflow` recorta. *Se detecta:* `pantallas`, y
`herramientas/pruebas/barrido_*_test.mjs` (la revisión de recortes) en cada corrida. *Regla:* el anillo va hacia
adentro (`outline-offset:-2px`); los enlaces de texto, afuera.

**Un desplegable que se sale de la pantalla.** El menú ⋯ de una tarjeta,
los filtros del Inicio, el panel de filtros de Reportes. *Por qué:* se
abre hacia un lado fijo desde su botón, y el botón a veces está en el
borde (cuando la fila de abajo de la tarjeta no entra y el ⋯ baja solo).
*Se detecta:* `pantallas`. *Regla:* todo desplegable nuevo se suma a
`acomodarDesplegable` (o `fitDropdownPanels`), que lo corre lo justo para
entrar, medido sin la animación de entrada.

**En hebreo, la página corrida de costado.** *Por qué:* en un idioma de
derecha a izquierda, si algo asoma por la izquierda aunque sea un
instante, Chrome agranda la página hacia ese lado y la deja corrida.
*Se detecta:* `pantallas` y `datos` en hebreo; la medición nombra lo que
asoma. *Regla:* en RTL, un panel se cuelga del borde de su barra (que
ocupa todo el ancho), no del botón.

**Una palabra larga estira la página.** Un nombre larguísimo, una ciudad
escrita a mano, un link pegado: un chip, un botón con un nombre o una
lista no lo cortan y empujan todo de costado (chips de lugar y de
proyecto, participantes, «Lugares», el nombre en la ficha, la «Lectura rápida» del país el 23/11/2026). *Por qué:*
`white-space:nowrap` o un elemento flexible sin `min-width:0`. *Se
detecta:* `datos` (palabras de 60 letras sin espacios). *Regla:* todo lo
que muestra texto escrito por alguien lleva `max-width:100%; min-width:0;
overflow-wrap:anywhere`. El `body` ya tiene `overflow-wrap:break-word`.

**Un select se estira hasta su opción más larga.** *Por qué:* el ancho de
un select es el de su opción más larga. *Se detecta:* `datos`. *Regla:*
`select{max-width:100%; min-width:0}` (ya global) y que su contenedor
también pueda achicarse.

**El iPhone agranda la página al tocar un campo.** *Por qué:* Safari hace
zoom en todo campo con letra de menos de 16 px. *Se detecta:*
`app_dom_test.mjs` (celular táctil). *Regla:* en pantallas táctiles los
campos van a 16 px (ya global).

**Una fila que no entra y deja algo solo en un renglón.** Los tipos del
formulario en tres renglones, el ⋯ solo abajo. *Se detecta:* a mano, con
capturas de celular. *Regla:* en el celular, grilla de columnas iguales.

**Una zona con barra propia adentro de la página, en el celular.** La
tarjeta «Ciudades» desplegada tenía un recuadro de 380 px que se
desplazaba por dentro (así se pidió para la compu, 6/10); en el celular
quedaban dos barras, una adentro de la otra, mientras «Contactos en …»
(sin recuadro) se movía con una sola (captura del usuario, 9/10). *Por
qué:* una regla pensada para la compu, donde el costado es una columna
que se desplaza, se heredó tal cual en el celular, donde esa columna no
existe. *Se detecta:* `ficha_celular_test.mjs` (esta tarjeta); en general,
a mano con capturas del celular. *Regla:* en el celular una lista que
crece va entera y se baja con la página; la barra propia, solo en la
compu y solo donde reemplaza a la de la columna
(`@media (min-width:761px)`). Las ventanas y los desplegables sí llevan
barra propia.

**Una ventana a pantalla completa con poco adentro, en el celular.** Una
ficha o un formulario de la Agenda ocupaba toda la pantalla y dejaba un
blanco abajo, que se agrandaba al desplazarse (captura del iPhone del
usuario, 9/10). *Por qué:* el navegador esconde sus barras al bajar, lo
visible crece (de unos 660 a unos 760 px) y la ventana, atada a ese alto
(`--vvh`), crece con él. *Se detecta:* `pantallas` (agranda la pantalla 100
px con la ventana abierta y avisa si crece sin que nada adentro se
desplace) y `agenda_ventanas_test.mjs` (con 661 y con 760). *Regla:* en el
celular solo lo largo (una lista) ocupa la pantalla entera; lo demás mide
lo que necesita, hasta la pantalla, y queda en el medio.

**Un formulario que entra en la prueba y no en el celular de verdad.** Con
844 px de alto «Sumar a alguien» entraba; en el iPhone del usuario, con la
barra del navegador a la vista, quedan unos 660 y había que desplazarse.
*Por qué:* las pruebas y la auditoría usaban un alto de pantalla que ningún
celular tiene con el navegador abierto. *Regla:* lo que tiene que entrar sin
desplazarse en el celular se prueba con unos 660 px de alto (`390 × 661`).

**Un botón que se parte en dos renglones.** «Ver más» al lado de un título
largo («Contactos en Buenos Aires (CABA)») quedaba «Ver / más». *Por qué:* un
botón dentro de un renglón flexible se achica y parte su texto. *Se
detecta:* `ficha_celular_test.mjs` (con 390 y con 320 de ancho). *Regla:* el
botón de una sola palabra o dos lleva `white-space:nowrap; flex:none`; lo
que se parte es el título.

**Una ventana que se desplaza hacia abajo y se corre de costado.** La ventana
del gasto en el iPhone del usuario (30/11/2026): los rótulos cortados a la
izquierda («CHA», «E QUÉ DESTINO?»). *Por qué:* dos cosas que asomaban unos
px y la caja, que se desplaza hacia abajo, también lo hacía de costado: el
campo de fecha del sistema (Safari en el iPhone le impone `content-box`, y
con `width:100%` medía 25 px de más; Chromium no lo hace) y, en 320 px,
«Tarjeta | Efectivo | Transferencia». La revisión de recortes tomaba
cualquier caja que se corre de costado por un carrusel a propósito y no lo
veía. *Se detecta:* la revisión de recortes (`revisarRecortes`, en todos los
barridos) ahora marca la caja que se desplaza para los dos lados (salvo la
semana del Calendario), y `herramientas/pruebas/fecha_iphone_test.mjs` imita
lo del iPhone. *Regla:* un campo de fecha del sistema va con
`appearance:none` (ya está para todos); una caja que se desplaza hacia
abajo, en el celular, lleva `overflow-x:hidden`; un renglón de botones
pegados se mide en 320 px con letra ancha.

## Datos

**Fechas corridas un día.** *Por qué:* `toISOString()` da la fecha en UTC;
en Buenos Aires después de las 21 ya es mañana. *Se detecta:*
`herramientas/pruebas/zonas_test.mjs`. *Regla:* `isoLocalDe()` / `todayISO()`, nunca
`toISOString().slice(0,10)` para «hoy».

**Datos con forma rara.** Un lugar de tipo desconocido, un hito sin
nombre, un responsable que no es texto. *Por qué:* `scopes` y `milestones`
son jsonb sin forma fija. *Se detecta:* `datos`. *Regla:* todo lo jsonb se
ordena al leerlo (`formaDeLugares`, `formaDeHitos`).

**Lo que todavía no pasó, contado como hecho.** *Se detecta:* a mano y
`reportes_test.mjs`. *Regla:* lo que mide actividad corta en hoy; lo
planificado va aparte.

**Una fecha de la base que cambia sola.** Al restaurar o devolver algo, la
base le ponía la hora de ahora. *Por qué:* los disparadores de «hora del
servidor» actúan cuando hay sesión de una persona. *Se detecta:*
`supabase/pruebas/80-restaurar.sql`, `87-revisar-calendar.sql`.

## Idiomas

**Un texto sin sus cuatro idiomas, o con un {marcador} de menos.** *Se
detecta:* `textos`. *Regla:* todo texto visible por `t(es, en, pt, he)`.

**Un rótulo chico «de mayúsculas» se ve mal en hebreo** (24/11/2026, menú de Administración; docs/AUDITORIA.md, V4,
arreglado ese mismo día). *Por qué:* los rótulos de grupo y de tarjeta están pensados para el alfabeto latino (11 px,
negrita fuerte, `letter-spacing`, `uppercase`); en hebreo no existen las mayúsculas, separar las letras estorba y 11 px es
muy poco. *Se detecta:* `herramientas/pruebas/barrido_compu_test.mjs` y `barrido_variantes_test.mjs` (recorren toda la app en hebreo). *Regla:* en hebreo, esos
rótulos van sin `letter-spacing` ni mayúsculas, a 12,5 px o más y en negrita común (700); un rótulo nuevo de ese estilo se suma
a la lista «Hebreo» del CSS de `index.html`.

**Escape que hace dos cosas (o ninguna) en un formulario con desplegables** (24/11/2026; docs/AUDITORIA.md, V5, arreglado ese
día). *Por qué:* hay dos manejadores de Escape —el del formulario («¿Descartar?») y el de cada campo que autocompleta— y el del
formulario tiene que saber qué desplegables hay abiertos para dejarles ese Escape; la «Dirección exacta» no estaba en esa lista.
Y un campo con texto sin coincidencias no hacía nada con Escape. *Se detecta:* `herramientas/pruebas/teclado_autocompletar_test.mjs`
(↑ ↓ con vuelta, Enter, Tab y Escape en lugar, mención, participante, dirección, rutina, respuesta y buscador de personas del
proyecto). *Regla:* un desplegable nuevo se suma a la guarda de Escape del formulario (`postModalOverlay`, al final del manejador
de Escape) y a la prueba del teclado; un Escape o cierra el desplegable o cierra el formulario, nunca los dos.

**Un texto con cantidad que no sabe decir «uno»** (24/11/2026; docs/AUDITORIA.md, H2; ya había pasado con «hace 1 días» el 13/10). Las pantallas
nuevas de Brújula y de Importar historial decían «1 personas», «1 carpetas», «1 gastos», «1 movimientos de plata», «1 filas…», y en hebreo «1 אנשים».
*Por qué:* con los datos de prueba (varias personas, varias carpetas) nunca se ve el caso de uno; y las pruebas **escribieron lo que salía** («CARE 1
personas», «1 gastos · USD 25.00»): una prueba que guarda el comportamiento malo. *Se detecta:* `herramientas/auditoria/herramientas/textos.mjs` (marca
`t("{n} cosas…")` sin una rama para 1 en los tres renglones de arriba; se verifica a mano) y `singular_plural_test`. *Regla:* todo texto con cantidad es
`n === 1 ? t(singular…) : t(plural…)` (o un ayudante como `bjCuantasPersonas`), y una prueba de la pantalla nueva arma el caso de **exactamente uno**.

## Seguridad y privacidad

**Lo escrito por alguien que entra al HTML sin escapar.** *Se detecta:*
`seguridad` (candidatos) y `datos` (un XSS de verdad, con HTML metido en
cada campo). *Regla:* `esc()` en todo dato.

**Datos personales en el repo, que es público.** Un correo real en un
comentario, nombres con su ciudad. *Se detecta:* `seguridad`. *Regla:* en
el código y las pruebas, correos de mentira (`@x.com`, `ejemplo`).

**Un servicio de afuera que recibe datos.** (Lo de la IP en cada login,
la traducción.) *Se detecta:* `seguridad` lista los servicios. *Regla:*
cada servicio nuevo se decide con el usuario.

## Pruebas y herramientas

**Una prueba que pasa aunque el código esté roto.** *Regla:* toda prueba
nueva se corre contra una copia rota (`INDEX=...`) y tiene que fallar.

**Una comprobación vacía.** «Sin un solo error en la página» que nunca
recibía los errores. *Regla:* al revisar una prueba, ver que lo que
compara se llene.

**Un armado de prueba al que le falta una función nueva.** Las pruebas que
sacan una función del index.html (`diferencial.mjs`, `sb_test.mjs`, los
`armar_*.py`) fallan cuando esa función empieza a usar otra nueva. *Regla:*
al agregar una función que usan otras, buscar quién las arma
(`grep -rn nombreDeLaQueLaUsa herramientas/pruebas/ supabase/`) y correr también
`supabase/sync-calendar/pruebas/correr.sh`.

**Lo que entra justo acá y en GitHub no.** Las pruebas no cargan
Montserrat (los pedidos afuera se cortan): acá la letra de reemplazo es
Inter, en GitHub una más ancha. El 8/10/2026 los cuatro botones de la
tarjeta de «Próximos eventos» entraban en una fila acá (376 de 376 px) y
en GitHub el ⋯ bajó de renglón y su menú se salió de la tarjeta.
*Regla:* lo que depende del ancho del texto se mide con Montserrat
(bajarla de fonts.gstatic.com y cargarla con `@font-face` en `data:`), se
deja margen, y la prueba fuerza el caso apretado con una letra ancha
(`font-family:monospace`, ver `proximos_tarjeta_test.mjs`).
**Volvió el 9/10/2026:** el WhatsApp chico de la Agenda quedó al pie de
la lista en el celular con la letra de GitHub, y su anillo de foco (hacia
afuera, por ser un enlace) se cortaba: «Publicar el sitio» no publicó.
Acá pasaba con `DejaVu Sans` o `monospace`. Ahora `pantallas` mide una
combinación con letra ancha (`390x844:es:ancha`), y un enlace con forma de
botón lleva el anillo hacia adentro, como los botones.

**Una pantalla nueva que ningún recorrido visita** (24/11/2026; docs/AUDITORIA.md, H9). Brújula (23/11) y Administración › Problemas no tenían parada en
`recorrerApp`, así que ni recortes, ni nombres para el lector, ni letra mínima, ni oscuro, ni hebreo las miraban; al sumarlas aparecieron campos cortados a 320 px
y etiquetas de 11 px en hebreo. *Por qué:* la regla estaba escrita en el README, pero nada la hacía cumplir. *Se detecta:* la revisión `cobertura` de
`herramientas/pruebas/barrido.mjs` compara el menú de Administración con las paradas y falla si falta una. *Regla:* en el celular chico (320 px) se mira también con **letra ancha** (`ancha: true` en `barrer`: lo que entra justo con la letra de este sandbox no entra con Inter, la de GitHub y la del celular; el 24/11/2026 se cortaron así las solapas de Problemas). Una pantalla o ventana nueva se suma a `recorrerApp`
**en la misma tanda** (con sus datos de mentira si lee algo de afuera: `brujulaDeMentira`); la prueba avisa si es del menú de Administración, y a mano si no (el menú de usuario, las ventanas).

**Un botón flotante que está al final del HTML** (24/11/2026; docs/AUDITORIA.md, H10). El «+» de crear estaba **después de toda la lista**: con el teclado, 115 Tab
para llegar desde que se abre la página (con 1.500 actividades, más); sus acciones cerradas se veían invisibles pero con Tab, y al abrir el menú con Enter el foco no
entraba. *Por qué:* un botón con `position:fixed` se ve igual en cualquier lugar del HTML, y por eso se lo deja «donde cayó»; el orden del teclado sale del HTML, no de la
pantalla. *Se detecta:* `teclado_flujo_test` (cuántos Tab hacen falta, que lo cerrado no se alcance, crear de punta a punta sin mouse) y la revisión `alcanzable` de los
barridos (un control que solo responde al mouse). *Regla:* **lo que está siempre a mano en la pantalla (botón flotante, barra fija) va antes del contenido en el HTML**, y
se acomoda a la vista con CSS (`column-reverse`, `position`); lo que se abre y se cierra se oculta con `visibility:hidden` (no solo con `opacity:0` y `pointer-events:none`,
que lo dejan con Tab); al abrir con el teclado el foco entra al menú, al salir con Tab se cierra y al cerrar vuelve a quien lo abrió. Un control que se toca con el mouse y no
tiene forma de usarse con el teclado se anota en `SOLO_MOUSE_CONOCIDO` de `barrido.mjs` **con el motivo** (hoy dos: `cal-new` y `fp-cerrar`), nunca en silencio. Y lo que se acomoda con CSS en una ventana (`order`, `row-reverse`, posiciones) no cambia el orden del Tab: la revisión `ordenTab` falla si, dentro de una ventana, el siguiente control queda entero por encima del anterior o del lado de donde se viene; hoy ninguna ventana la dispara (el «+ Otro…» de la Agenda y el ✕ de la esquina están anotados a propósito).

**Un cambio de color que se lleva puesto el anillo del foco** (25/11/2026; docs/AUDITORIA.md, H10). Al pintar lo elegido de celeste en modo oscuro (D29) se midió que se distinguiera de lo no elegido (3 a 1), pero no que el anillo del foco, que también es celeste y va hacia adentro, se viera sobre ese relleno: quedó 1 a 1, invisible. *Por qué:* el anillo de siempre usa un color fijo y se apoya en lo que tiene detrás; cambiar el fondo de un estado cambia contra qué se apoya. *Se detecta:* la revisión `seleccion` mide, además del relleno, el anillo con el foco puesto: aprieta antes una tecla suelta (Shift) y hace `focus()` común, porque un foco puesto por programa después de un clic NO muestra el anillo (`:focus-visible`) y `focus({focusVisible:true})` solo lo entiende el Chromium de esta máquina, no el de GitHub (el primer intento pasó acá y falló allá con 9 grupos «sin anillo»). *Regla:* **cada vez que un estado cambia el color de fondo de un control, se mide también su anillo del foco contra ese fondo**; y un estado nuevo con relleno propio trae su `:focus-visible` en el mismo bloque de CSS.

**Un botón que da o quita algo afuera y que ninguna prueba aprieta** (24/11/2026; docs/AUDITORIA.md, H11). En Brújula, «Agregar carpeta» y «Quitar de una carpeta» a varias personas, «Reenviar el mail» y
«Sacar a todos» estaban «probados» solo hasta que el botón se prende; el rompe-código cambió «dar» por «quitar» y ninguna prueba se enteró. *Por qué:* probar que un botón se prende o dice lo correcto es fácil;
apretarlo obliga a armar la respuesta del servidor y mirar el pedido que sale (qué acción, a quién, con qué carpeta). *Se detecta:* el rompe-código (`mutaciones.mjs`), no la lectura. *Regla:* todo botón que
**da o quita acceso, o mueve plata**, tiene una prueba que lo **aprieta** y comprueba (1) el pedido que sale —acción, a quién, con qué datos— y (2) lo que la pantalla cuenta después; y si tiene una versión
«forzada» (un borde que la pantalla ya apaga: subir la primera carpeta), también se prueba que la función se niega aunque se lo fuerce.

**Un botón que depende de lo escrito y se calcula solo al dibujar** (24/11/2026; H11). En los formularios de Brújula, «Agregar» y «Guardar» (carpeta, paquete) se prendían o apagaban cuando se dibujaba la
pantalla, no al escribir (porque escribir no la vuelve a dibujar: así no se pierde el cursor); con el nombre borrado seguían prendidos y la base rechazaba el pedido con un mensaje que no era el motivo.
*Se detecta:* un `eq` sobre `disabled` después de **vaciar** el campo (no solo después de llenarlo); la prueba que solo llenaba nunca lo vio. *Regla:* si un campo manda en un botón, el manejador de `input`
actualiza ese botón **en el lugar**, y la prueba vacía el campo. Y el manejador del botón tampoco confía: rechaza lo que el botón ya debería haber apagado.

**Una suma de plata probada con un solo juego de datos «feliz»** (24/11/2026; H11). `cuentaDe` (la cuenta corriente de Gastos) se miraba con un caso con todo en orden: 7 de 27 roturas sobrevivían (qué
cuenta como «gastado» y qué como «en revisión», lo histórico, un gasto sin monto, el tipo de lo anotado sin confirmar). *Regla:* una cuenta se prueba **renglón por renglón**: cada condición de la suma tiene
un dato que la hace entrar y otro que la deja afuera (otra moneda, otro estado, otra persona, sin monto, sin rendición, histórico), y el resultado se compara con el que se calculó **a mano** (no con lo que
dio la pantalla). `gastos_cuenta_test.mjs` es el modelo.

**Una prueba de permisos que pasa por la razón equivocada** (24–25/11/2026; docs/AUDITORIA.md, H11, SQL de Gastos). «Con Gastos cerrado, Ana no puede anotar un cambio de moneda» daba verde, pero no
por la política de insertar: la frenaba otra (el disparador no encontraba la rendición, o la política de LEER impedía el `returning` de la propia sentencia de prueba). Se vio porque al romper la
política de insertar a propósito la prueba seguía en verde. *Regla:* una prueba de «no puede escribir» (1) **no pide la fila de vuelta** (`returning`: eso prueba el permiso de leer), (2) cuenta las filas
tocadas (`get diagnostics … row_count`: «0» es la política que dejó la fila afuera) y (3) cuando política y disparador frenan con el mismo código, **compara el mensaje** (qué `raise exception` fue). Además,
cada «no» tiene su «sí» al lado (quien sí puede, con el mismo escenario): si ninguno puede, la prueba también pasaba.

**El permiso que un `revoke` saca solo existe desde la segunda vez que se aplica el esquema** (25/11/2026). `02-politicas.sql` le da a `authenticated` todos los permisos de todas las tablas **que ya
existen**, y los archivos de después los sacan; en una base armada una sola vez, las tablas de Gastos todavía no existían cuando corrió el 02, así que el `revoke all` de `27-gastos.sql` no cambiaba nada
y borrarlo no hacía fallar ninguna prueba. GitHub aplica todo dos veces («Aplicarlo DE NUEVO») y la base de verdad, en cada despliegue; `levantar.sh` armaba la local una sola vez. *Regla:* la base
de pruebas se arma **igual que la de verdad** (dos veces); si una prueba nueva depende de un permiso o de un orden de aplicación, se la prueba también con la base armada dos veces (`levantar.sh` ya lo hace).
Y una prueba de SQL que se hace `\ir` de un archivo de la base no sirve para el rompe-código: lee el archivo de verdad, no la copia rota.

## GitHub

**Las acciones de los workflows quedan viejas sin que nadie se entere.**
El 6/10/2026 cada corrida avisaba «Node.js 20 is deprecated» en amarillo,
con todo en verde: GitHub las forzaba a andar y un día deja de hacerlo.
*Por qué:* una acción fijada (por etiqueta o por huella) no se actualiza
sola, y el aviso solo se ve abriendo la corrida. *Se detecta:* `github`
(versiones nuevas) y los avisos de la última corrida, a mano. *Regla:*
cada acción por huella con su versión en un comentario
(`herramientas/pruebas/workflows_test.mjs`); al subirla, leer qué cambia entre
versiones mayores y probar los workflows con actionlint.

**Un punto tachado que no estaba hecho del todo.** B4 decía «acciones
fijadas por SHA» y estaba tachado, pero eso se había dejado a propósito
para después. *Regla:* tachar solo lo hecho; lo que se decide dejar se
escribe al lado, en la misma fila.

**«Publicar el sitio» se cae en el último paso aunque todas las pruebas den verde** (24/11/2026, 3 corridas seguidas).
*Por qué:* `deploy-pages` pide el sitio recién subido en el mismo instante y GitHub todavía no lo muestra («Found 0
artifact(s)»); antes andaba por un margen de azar y al achicarse todo el tiempo dejó de alcanzar. Volver a correr solo ese
paso empeora: sube otra copia con el mismo nombre y `deploy-pages` se niega a elegir entre dos («Artifact count is 2»); lo
que sirve es una corrida nueva (Actions → «Publicar el sitio» → Run workflow). *Se detecta:* en Actions, el paso «Publicar en
GitHub Pages». *Regla:* entre `upload-pages-artifact` y `deploy-pages` va una pausa (`sleep 20`, ya puesta en `pages.yml`).

**Un trabajo programado que corre mucho menos de lo que dice** (24/11/2026; docs/AUDITORIA.md, H1). «Resúmenes por correo» está programado cada hora
(`7 * * * *`) y GitHub lo corrió **3,2 veces por día** entre el 15 y el 24/11 (huecos de 6 a 12 horas): quien elige recibir su resumen a las 9 lo recibe,
de mediana, ~8 horas después. Pasa lo mismo con «¿Está arriba?» (cada 6 h, corre 2 veces por día) y con Calendar (todos los días a las 6, corre entre las 10 y las
13 de Argentina). *Por qué:* GitHub no garantiza la hora de los trabajos que corren solos, y en un repositorio con poco movimiento los espacia más.
*Se detecta:* mirar cuántas corridas «schedule» hay por día en Actions (no una corrida suelta). *Regla:* nada promete una hora exacta si depende de ese reloj;
si importa la hora, el reloj es de Supabase (pg_cron) y no de GitHub, o la pantalla lo dice.

## Código

**Código muerto después de reemplazar algo.** El selector de lugar paso a
paso quedó entero al pasar al buscador. *Se detecta:* `codigo`. *Regla:*
al reemplazar, borrar lo viejo en el mismo cambio.

## Agregado en la auditoría del 7/10/2026

**Una función de la base que le devuelve a quien la llama más de lo que
le toca.** `pedir_aviso_al_admin()` y `preparar_aviso()` estaban hechas
para la función de Supabase, pero cualquiera con sesión las podía llamar
directo y recibía los correos de los destinatarios. *Por qué:* se pensó
en quién la llama «de verdad» (la función), no en quién PUEDE llamarla
(todo `authenticated`). *Se detecta:* a mano, leyendo qué devuelve cada
función `grant … to authenticated`. *Regla:* lo que el que llama no
debería ver queda detrás de la llave de servicio (un turno y
`tomar_aviso()`); una función abierta devuelve solo lo suyo.

**Lo que todavía no pasó, contado como hecho — otra vez.** (Ya estaba en
«Datos».) Volvió en las personas sin cuenta y en «Quiénes trabajaron
acá». *Regla:* toda pantalla nueva que diga «N actividades», «estuvo» o
«trabajó» corta en `todayISO()` (`yaPaso`) y muestra lo que viene aparte.
Sube de nivel la próxima vez.

**Un trabajo programado que tiene que caer justo en su hora.** GitHub
atrasa (o se saltea) los que corren solos, sobre todo a la hora en punto.
*Regla:* lo que corre «a la hora de cada uno» toca si la hora ya pasó
hace menos de un margen y todavía no salió (`leToca` en
`supabase/avisos/resumen.mjs`), nunca «si es exactamente esta hora».

**Una prueba que guarda el comportamiento malo.** `personas_test` daba
por bueno vincular aunque el admin dijo «No es», y la herramienta de
capturas sacaba «la ficha de una persona» de otra pantalla sin que nadie
lo notara. *Regla:* al revisar una prueba, preguntarse si lo que espera
es lo que el usuario querría; en un recorrido, que cada paso llegue a
donde dice (si el botón no está, decirlo, no seguir de largo).

**Una herramienta que se marca a sí misma.** La de seguridad buscaba el
prefijo de las llaves de pago de Stripe y su propia línea lo contenía (y
este mismo archivo, al contarlo). *Regla:* el patrón que busca una
herramienta se escribe de forma que no se encuentre a sí mismo, y al
documentarlo no se copia literal.

**Un paso de CI sin tiempo propio.** `playwright install --with-deps`
quedó 20 minutos esperando un servidor de paquetes y se comió el trabajo
entero. *Regla:* todo paso que baja cosas de afuera lleva su
`timeout-minutes` y reintento.

## Agregado en la auditoría de la Agenda (9/10/2026)

**Una ventana nueva que en el celular abre el teclado sola.** La Agenda
mandaba el foco al buscador al abrirse: en un celular el teclado tapaba
media ventana antes de que la persona hiciera nada. La app ya tenía la
regla (el formulario de un evento, el selector de fecha, los colores) y
la ventana nueva no la siguió. *Se detecta:* `pantallas` lo revisa en
cada ventana (nivel importante). *Regla:* al abrir algo, el foco va a un
campo solo si `!isTouchDevice()`; en una pantalla táctil, a la ✕ o a
«Volver». Lo que la persona pidió escribir (tocó «+ Otro teléfono», un
error al guardar) sí lleva el foco al campo.

**Una ventana que cambia de tamaño con cada paso.** La Agenda pasaba de
1040 a 620 px de ancho y de una altura a otra (centrada, saltaba) al ir
de la lista a una ficha; en el celular la lista ocupaba la pantalla y la
ficha era una tarjeta flotando. *Por qué:* el tamaño salía de la vista de
ahora, no de cómo se abrió. *Se detecta:* a mano, midiendo la ventana en
cada paso (`agenda_ventanas_test.mjs` lo cuida). *Regla:* una ventana con
pasos adentro decide su tamaño al abrirse; entre paso y paso cambia el
alto, no el centro (colgarla de arriba para que no se mueva se probó y el
usuario prefirió el medio: ver la siguiente). En el celular, pantalla
completa.

**Una ventana que abre pegada arriba.** La Agenda (a 40 px del borde) y la
ficha de un posteo (a 24 px) abrían arriba, mientras el evento del
Calendario, el perfil y «Nuevo evento» abren en el medio (dos capturas del
usuario, 9/10). *Por qué:* un margen fijo en la ventana (`margin:16px 0
auto`, `margin:24px 0`) le gana al `margin:auto` con que se centran todas
las `.modal`; uno se puso para que una ventana con pasos no se moviera, el
otro para dejar un respiro cuando la ficha es más alta que la pantalla.
*Se detecta:* `pantallas` (si una ventana entra con 24 px de respiro, tiene
que estar a la misma distancia de arriba y de abajo; mide en 1440×1000
para las altas), `agenda_ventanas_test.mjs` y `app_dom_test.mjs`.
*Regla:* una ventana nueva usa el centrado de `.modal` (`margin:auto 0`);
si además necesita un respiro mínimo y desplazarse entera, va con dos
separadores flexibles arriba y abajo (`flex:1 0 24px`), no con un margen
fijo.

**Una prueba que mira la tarjeta equivocada.** `ficha_celular_test`
contaba las ciudades con `.fl-hijos .fl-hijo`, y la tarjeta nueva de
contactos usa las mismas clases. *Regla:* en una pantalla con varias
tarjetas, la prueba se limita a la suya (`.fl-card:has(...)`).

**Un recorrido que no llega a lo plegado.** En el celular la tarjeta
«Ciudades» viene plegada; el clic de Playwright no toca lo que no se ve y
el recorrido seguía de largo sin la ficha de la ciudad (ya estaba la
regla de «que cada paso llegue a donde dice»). *Regla:* para llegar a
algo que puede estar plegado, el clic es de la página
(`p.evaluate(() => el.click())`), y el paso se mide solo si llegó.

**Una espera sin tope.** Un ayudante de prueba le pasaba a
`waitForFunction` su argumento en el lugar del tiempo máximo; a veces
esperaba para siempre y el corredor lo daba por colgado a los 5 minutos.
*Regla:* los ayudantes que esperan llevan su tope escrito
(`{ timeout: 4000 }`) y devuelven `false` al vencer.

## Agregado en la auditoría completa (10/10/2026)

**Lo que todavía no pasó, contado como hecho — tercera vez.** Volvió en la
ficha de un lugar: «N registros en 12 meses» y las barras del Ritmo suman
lo planificado de este mes; «N visitas en los últimos 12 meses» y «Última
visita» de la lectura rápida toman fechas futuras. *Regla:* la de siempre,
y ahora con nivel importante de entrada (METODO.md: lo que se repite sube).
*Se detecta:* a mano; falta una herramienta: buscar en el JS los
`startsWith(mes)` y `diasDesde(...) <= N` que no van precedidos de un
corte en `todayISO()`.

**La repetición «más cercana» no es la próxima.** «Próximos eventos» usaba
`occurrenceOf()` (la repetición más cercana a hoy en valor absoluto, que
puede ser la de ayer) y la descartaba por pasada: una rutina de los lunes
desaparecía de martes a jueves. *Regla:* para «lo que viene» se toma la
primera repetición con fecha `>= hoy` de `postOccurrenceList()`;
`occurrenceOf()` es para pararse en una tarjeta, no para listar lo próximo.

**Un punto tachado que no estaba hecho del todo — volvió.** I6 (6/10)
quedó tachado con «`editors` … solo autor/editor/admin» y el disparador
nunca controló quién cambia `editors`: un integrante se suma como editor y
cancela un evento ajeno. *Regla:* al tachar algo de la base, la prueba SQL
que lo demuestra va en el mismo commit; sin prueba no se tacha.

**Un trabajo que tiene que caer justo en su hora — volvió.** La limpieza
de las marcas de avisos (`resumen.mjs`) corre «si `reloj.hora === 4`», y
con el atraso de GitHub (5–7 horas, medido) nunca cayó a las 4. La regla
del 7/10 se escribió para los resúmenes y no se aplicó al resto del mismo
archivo. *Regla:* en un trabajo programado nada depende de la hora exacta;
lo periódico se hace en cada corrida si es idempotente, o «si hace más de
N horas que no se hizo».

**Un color de marca usado como texto.** El celeste `--celeste-dark`
(#1a9fb8) sirve para fondos y bordes, pero como color de letra chica sobre
blanco da 3,1 de contraste (mínimo 4,5), y la Agenda, la ficha de un lugar
y las solapas lo usan para «Ver la ficha ›», «Volver», el teléfono, los
contadores. *Se detecta:* a mano con el cálculo WCAG; conviene sumarlo a
`codigo` (cada par color/fondo de las variables). *Regla:* el texto lleva
un token propio (`--link`) con contraste calculado en claro y oscuro; los
colores de marca, solo en fondos y bordes.

**Una herramienta que solo mira lo que ya mira.** `seguridad` revisaba
`<script src>` y `cargarScript()`, y el `import()` de supabase-js (la
librería que maneja la sesión) entraba sin huella desde el 6/10 sin que
nadie lo viera; el 6/10 se había propuesto el `modulepreload` y quedó sin
hacer ni anotar. *Regla:* cada forma nueva de traer código de afuera se
suma a la herramienta el mismo día; lo que se propone y no se hace se
anota en `docs/AUDITORIA.md` como abierto, nunca se deja implícito.

**Una medición que no se repite.** `pantallas` marcó que en el visor de
archivos (390) Tab se escapaba y el foco no volvía; reproducido dos veces
a mano, no pasa. *Regla:* un hallazgo de una herramienta que no se
reproduce dos veces va a «dudas» con lo que se intentó, no a la lista; y
la herramienta anota el camino del foco (qué elemento en cada Tab) para
que la próxima vez se vea qué pasó.

**Lo que GitHub cambia por debajo.** `ubuntu-latest` pasa a Ubuntu 26 el
19/10/2026, y lo avisa solo en una anotación de cada corrida. Lo mismo que
las acciones (6/10): lo que no se fija, cambia solo. *Regla:* `runs-on` con
versión (`ubuntu-24.04`), `herramientas/pruebas/workflows_test.mjs` lo exige, y subirla
es una decisión con prueba, como subir una acción.

**Tres cuentas que no cierran entre dos pantallas.** Reportes → Inicio
prometía «la lista da lo mismo que la fila» y falla con la preferencia
«+ Región», con un alcance puesto en un comentario y con las repeticiones.
*Regla:* cuando dos pantallas cuentan lo mismo, cuentan con la misma
función (una sola regla de «alcances efectivos» y una sola de «cuántas
veces»); la prueba que compara los números incluye una preferencia
distinta de la de fábrica, un alcance en una respuesta y una rutina.

**Un dato personal real copiado a un documento al anotar un hallazgo.**
Al documentar que un teléfono real había quedado en un comentario del
código retirado del Mapeo, se copió entero a `docs/AUDITORIA.md` y al
detalle (que están en el repo público), y después otra vez al comentario
de la herramienta que lo busca: el hallazgo sobre el dato filtró el dato.
*Por qué:* anotar «qué hay» se hace pegando lo que hay. *Se detecta:*
`seguridad` mira ahora también el formato `(NNN) NNN-NNNN` (el 10/10/2026
no lo veía) y no marca los inventados (con 555). *Regla:* en un
documento, en una página, en un comentario o en un mensaje de commit, un
dato personal real se escribe **siempre recortado** («1 (929) …»,
«+54 11 …»); lo que se necesita para encontrarlo es el archivo y el
commit, no el valor. Si se filtró: se saca de los archivos, se reescribe
el historial (los commits cambian de código), se revisan todas las
revisiones y los pull requests, y se le pide a GitHub que borre las
copias sueltas.

**Una huella (SRI) hay que poder calcularla sin el CDN.** Desde el sandbox
no se llega a jsDelivr, y una huella puesta a ciegas sobre una dirección que
el servidor arma al pedirla (la «+esm») puede dejar a la app entera sin
entrar. *Regla:* una librería de afuera entra como un archivo fijo de su
paquete de npm (los de /npm/ de jsDelivr se sirven tal cual), con la
huella calculada de ese archivo y una prueba que baja el paquete de esa
versión y compara (`supabase_integridad_test`). Al subir una versión se
cambia la huella en el mismo commit; la prueba lo exige. Se validó con
JSZip y docx-preview: las huellas que ya andan en producción coinciden con
las calculadas desde npm.

## Agregado en la auditoría de seguridad (24/10/2026)

**Un dato personal real copiado a un documento — tercera vez.** Al contar
en `docs/REDISENO.md` cómo se corrigió el Excel del Mapeo (17/10), se puso
como ejemplo el teléfono entero de una persona del Excel. La regla del 10/10
existía («siempre recortado») y no alcanzó: se escribió en una tanda, no en
una auditoría. `seguridad` lo vio, pero en nivel «bajo», y nadie corrió la
auditoría en esa semana. *Regla:* la de siempre, en cualquier documento o
mensaje de commit, no solo al auditar; un ejemplo de formato se escribe con
un número inventado (con 555). *Se detecta:* `seguridad`, ahora en nivel
«importante» y con el número recortado en su propio informe (para que el
informe no sea la próxima filtración).
Y en la misma auditoría: las pruebas de la Agenda usaban **ocho nombres con
su teléfono, ciudad y cargo** con toda la pinta de reales (filas como las del
Mapeo, y rabinos del directorio). El 10/10 uno de esos teléfonos se dio por
«inventado» en `conocidos.json` mirando solo el número. *Regla:* un dato de
prueba se inventa entero (nombre, teléfono, cargo); al aceptar un hallazgo
de datos personales, se mira la fila completa, no solo lo marcado. `seguridad`
ahora ve los celulares con «9» («+54 9 351 …»), que antes se le escapaban.

**Una prueba que solo corre cuando cambia su carpeta.** La prueba de las
copias exige que la copia conozca cada tabla del esquema, y estuvo en rojo
once días: la tabla nueva (`problemas`) estaba en `supabase/22-…sql`, y el
workflow de las copias corría sus pruebas solo si cambiaba
`supabase/respaldo/`. *Regla:* el `paths:` de un workflow de pruebas
incluye todo lo que esas pruebas LEEN, no solo su carpeta (las del
respaldo leen los `.sql` y `index.html`). *Se detecta:* la auditoría corre
todas las suites enteras; a mano, al sumar una prueba que lee otra carpeta,
mirar el `paths:` de su workflow. Y al ensanchar el `paths:`, mirar el
`concurrency:` de ese workflow: si es del workflow entero, las corridas
nuevas entran en la fila de las importantes, y GitHub cancela lo que espera
(pasó el mismo 24/10 con «Copia de seguridad»).

**Una herramienta que da «0 hallazgos» sin decir qué midió.** `pantallas`
devolvió una lista vacía y no había forma de distinguir «todo bien» de «no
llegó a ninguna pantalla» (ya estaba «Una comprobación vacía», para las
pruebas). *Regla:* toda herramienta deja un «dato» con cuánto midió, y si
midió cero lo marca como importante.

**Lo que se carga de afuera sin huella porque «no está en npm».** SheetJS
quedó sin huella el 6/10 por eso, y la decisión se anotó en `conocidos.json`
y no se volvió a mirar. Pero un archivo fijo de cualquier servidor tiene
huella. *Regla:* una excepción de `conocidos.json` sobre seguridad se
revisa en cada auditoría; y si desde el sandbox no se llega al servidor, la
huella la calcula GitHub (la prueba falla en GitHub mostrando la huella que
sirve el archivo).

**El tiempo de las pruebas se acerca al tope sin que nadie lo vea.** La
suite pasó de ~6 a ~24 minutos en dos semanas y el trabajo tenía tope de 30:
un poco más y «Publicar el sitio» se cortaba por tiempo. *Regla:* el
corredor dice cuánto tardó; si pasa de la mitad del tope del workflow, se
anota en la auditoría.

## Agregado en la crítica de diseño (28/10/2026)

**El celeste de la marca usado como letra, otra vez.** R6 (10/10) cambió a
`--link` los enlaces de la Agenda, la ficha de un lugar, las solapas y el
Calendario, y se dio por resuelto, pero `--celeste-dark` (3,1 sobre blanco,
2,9 sobre el fondo) siguió como `color:` en 57 reglas: «Filtros», los cinco
botones de Reportes, «+ Agregar…», «Traer de Google Calendar» y la fecha de
cada posteo en el celular. Además, seis reglas ponían letra blanca sobre el
relleno celeste (el número de hoy del Calendario, «Se repite» elegido, los
estados `:hover`): 3,1 en claro y 1,7 en oscuro, donde el celeste es claro.
Lo nuevo que se sumó después usó el celeste porque estaba a mano. *Regla:*
la letra va con `--link`; `--celeste-dark` es para bordes, rellenos y anillos
de foco; y sobre un relleno celeste la letra es `--petroleo-dark`.
*Se detecta:* `accesibilidad_test` lee el CSS entero (ninguna regla con
`color:var(--celeste-dark)` ni con blanco sobre `background:var(--celeste…)`)
y mide el contraste en la app, en claro y en oscuro. Al sumar una clase con
color propio, sumarle su sonda en esa prueba.

**Un «resuelto» sin una prueba que lo cuide.** R6 se tachó con una prueba
que miraba unas pocas clases a mano; las demás reglas del mismo problema
nunca tuvieron quién las vigilara. *Regla:* si el defecto es de un valor
(un color, un tamaño), la prueba tiene que mirar **todas las reglas** que
lo usan, no solo las que se arreglaron.

**Lo que entra justo acá y en GitHub no — volvió (28/10/2026).** La tanda
104 subió letras de 8–11 px a 11–12 y la suite de acá (con la letra de
reemplazo angosta) dio verde; en GitHub fallaron dos pruebas: el número
planificado de «Mes a mes» ya no entraba en su barra de 10 px con la letra
ancha, y el primer posteo del Inicio (360 px) arrancó en 311 y no en 296.
«Publicar el sitio» no publicó y `main` quedó en rojo ocho minutos más de lo
necesario. *Regla:* subir un tamaño de letra o una medida que depende del
texto se verifica **con una letra ancha** (`DejaVu Sans`, ver
`reportes_planificadas_test`) antes de empujar, no después; y una prueba de
posición o de tamaño lleva margen para la letra de GitHub (+15 px de
alto en un renglón que se parte).

**Un tamaño de letra sin piso.** El CSS llegó a 202 tamaños por debajo de
12 px (8, 9, 10, 10,5, 11…): cada pantalla nueva trajo su 11 o su 10,5
«porque era una nota». Y un `<small>` sin tamaño propio lo achica el navegador
(10 px dentro de un texto de 12). *Regla:* el texto que se lee, 12 px o más;
etiquetas en mayúsculas, píldoras y números dentro de un círculo o una celda,
11; los dibujos hechos con letra y lo impreso, aparte. *Se detecta:*
`barrido_compu_test` lee el CSS y los `barrido_*` miden el texto en cada pantalla.

**Lo que existe solo en la compu.** El buscador general se escondía con 900 px
o menos (`display:none`, «ahí sigue el buscador del Feed») y en el teléfono no
se podía buscar personas, lugares ni proyectos; nadie lo vio porque las
pruebas corren a 1440. *Regla:* al esconder algo en angosto, dejar el camino
a lo mismo (un botón, un menú), no solo una versión más pobre. *Se detecta:*
buscar `display:none` dentro de `@media (max-width…)` en un control que no es
un duplicado; y la prueba de cada cosa nueva corre también a 390 px.

**Un selector que se achica hasta recortar su valor.** `flex:1 1 150px` con
`min-width:0` repartía el ancho sin mirar el texto: «Todo el añ». *Regla:* un
`<select>` no se achica por debajo de su opción más larga (`flex:1 0 auto`);
si no entra, baja de renglón. *Se detecta:* `reportes_celular_test` compara
cada selector con una copia suya sin límites.


## Agregado en la auditoría completa (28/10/2026)

**Un texto en hebreo escrito «como se ve» y no «como se lee».** 112 textos
tenían el signo (`? . : …`) o las partes en el orden en que se ven, no en el
que se leen: «?מה עשית היום» (lo primero que veía quien usa la app en hebreo),
«{error} :הפרסום נכשל», «(עיר) ?מה ההיקף», «{d}-לא מתקיים ב», «שימוש ב-» al
final. En un párrafo de derecha a izquierda, un signo guardado primero se pinta
en el borde derecho, al principio de la frase. Pasó en las tandas de siempre
porque nadie que lea hebreo mira cada pantalla y el texto «se ve» bien en el
editor. *Regla:* un texto se guarda en orden de lectura: la primera palabra que
se lee es la primera que se escribe, el signo va al final, `{dato}` donde cae en
la frase («frase: {dato}», no «{dato} :frase»). Un trozo que sigue a otro texto
(«, por…», «: una está…», «… ועוד N») empieza con su signo a propósito.
*Se detecta:* `hebreo_signos_test` lee todos los `t(es, en, pt, he)`. Al
arreglar, mirar los textos nuevos **dibujados** de derecha a izquierda, no
leerlos en el código.

**El error de la base, tal cual, delante de quien no es técnico.** «Failed to
fetch» (sin internet), «new row violates row-level security policy for table
"posts"» (sin permiso), «JWT expired»; y la carga fallida dejaba el reloj de
arena girando sin salida. *Regla:* un error que llega a una pantalla pasa por
`detalleDeError()` (sin conexión, sin permiso, sesión vencida en palabras de
la persona; lo demás, lo que dijo la base) y una pantalla de espera que falló
ofrece **una salida** (Reintentar, Cerrar sesión). *Se detecta:*
`errores_amables_test`, con los interruptores `fallo`, `falloLectura` y
`falloRpc` de la base de mentira. Si un aviso nuevo muestra `err.message` a
mano, es lo mismo.

**Un aviso que nadie anuncia.** «Escribí un título.» salía abajo de todo, en
letra chica, sin `role` y sin que el cursor fuera al campo: con un lector de
pantalla no se oía y en el celular quedaba fuera de la vista. *Regla:* todo
`.form-error` lleva `role="alert"`; si el aviso es de un campo, el campo se
marca (`aria-invalid`, `aria-describedby`) y recibe el cursor
(`htmlFormError`, `falloEnFormulario`). *Se detecta:* `errores_formulario_test`.

**Dos cosas fijas que no se conocen.** El aviso flotante (`bottom:24px`) cayó
sobre la barra de abajo del celular (`bottom:10px`, 62 px) y tapó el «+»; el de
error no se va solo. *Regla:* lo que flota fijo al borde de abajo en angosto se
ubica mirando a lo demás que también está fijo ahí. *Se detecta:*
`aviso_celular_test` (con letra ancha).

**Un control nuevo que el recorrido no cuenta.** La lupa del celular entró en la
tanda 104 sin su paso en `tourSteps()`: CLAUDE.md lo pide y `tour_test` solo
compara las pantallas del menú, no los controles de la barra de arriba.
*Regla:* al sumar un control del cascarón fijo (buscador, campana, cuenta) se
revisa el recorrido en la misma tanda. *Se detecta:* a mano; `tour_test` ahora
espera el paso «buscar» y mide que el agujero caiga sobre el buscador.

**Un control sin nombre que no se ve en el DOM.** Un `<label>` al lado de un
campo no lo nombra si no está atado (`for`, `aria-labelledby`, envolviéndolo):
14 campos de Administración y Mis preferencias se anunciaban como «cuadro de
texto». *Regla:* todo control tiene nombre en el **árbol de accesibilidad**, no
solo «algo de texto cerca». *Se detecta:* los `barrido_*` recorren las
45 pantallas con `Accessibility.getFullAXTree` (el recuento por tipo de control
subestima: 9 tipos eran 14 campos).

**El foco que se pierde con el menú.** Elegir algo de un menú «⋯» cierra el menú
antes de la acción; si la acción abre un cartel, al cerrarlo el foco no tiene
adónde volver (cae en `<body>`). *Regla:* quien cierra un menú para abrir un
cartel anota a qué botón volver y se busca en vivo. *Se detecta:*
`foco_confirmar_test`.

**La copia que no corre si su prueba falla.** `needs: probar` sin `!cancelled()`
saltó la copia del domingo 18/10 (la prueba estaba en rojo por otra tabla) y
nada lo avisó más que un tilde. *Regla:* un trabajo de respaldo no espera a que
algo salga en verde: corre y deja la corrida en rojo si algo falló. *Se
detecta:* `workflows_test`.

**Las pruebas que arman su página con funciones de `index.html`.** Al sumar una
función nueva que usan otras (`detalleDeError`, `prefRowSeq`, `fatalError`),
las nueve pruebas que sacan funciones del archivo (`armar_*.py`, `build_*.mjs`,
`acceso_test`) dieron «no está definida». *Regla:* una dependencia nueva en una
función ya extraída se suma a la lista de cada armador; la suite entera lo
dice. Y **antes de crear un archivo de prueba, `ls`**: un `Write` sobre un
nombre que ya existe lo pisa sin preguntar (pasó con `nombres_accesibles_test`;
se recuperó de git).

## Agregado al ponerle Toldot al sistema (14/11/2026)

**Tocar el árbol de trabajo mientras corre la suite.** Las pruebas leen `index.html`
(y los armadores, el resto) **en vivo, en cada archivo**: un `git stash` de dos
segundos para «probar contra lo de antes» hizo que algunas leyeran la app vieja y
hubo que tirar la corrida entera. *Regla:* mientras corre `correr.sh` no se hace
`stash`, `checkout` ni se edita nada que ella lea; la prueba contra lo roto se hace
con `INDEX=` o con una copia aparte (para lo que no tiene `INDEX`, un directorio
de la copia vieja con `git show HEAD:…`).

**Un nombre que vive en muchos lugares.** Renombrar el sistema tocó la pestaña, el
encabezado, la portada, el pie, los informes impresos, «Presentar», «Mi año», la
planilla, los correos (remitente, encabezado y prosa), «¿Está arriba?», las pruebas
y los documentos. *Regla:* el nombre y dónde está puesto quedan en una lista
(`herramientas/publicar/marca/README.md`, «Dónde está puesta»), y lo que no se
cambió se anota con el motivo (el video, el nombre del repositorio, el marcador
interno `app` de la copia de seguridad).

## Agregado al probar Gastos como tester (19/11/2026)

**Un despachador nuevo que la herramienta no ve.** Pasó con la Agenda (8/10) y otra
vez con Gastos: `codigo.mjs` busca las ramas con una forma fija y `GASTOS_ACCIONES`
las escribe `"x": async el => …` (sin paréntesis): salieron 34 botones «sin quién los
atienda». *Regla:* una tabla de acciones nueva se suma a la búsqueda de `codigo.mjs`
en la misma tanda, y su prueba es correr `node herramientas/auditoria/herramientas/codigo.mjs`
y ver que no aparezcan sus botones.

**Un estilo que otro pisa.** `.gx-selpie{ margin-bottom:14px }` no hizo nada porque
`.gx-lpie{ margin:14px 0 0 }` (el mismo peso) viene después en la hoja. *Regla:* un
ajuste a algo que ya tiene clase propia va junto a esa regla, o con un selector más
fuerte; y se mira en una captura (o se mide) que el cambio se vea.


## Agregado en la auditoría completa (20/11/2026): lo que esconde la poca masa

Todo esto lo mide `herramientas/auditoria/herramientas/masa.mjs`. Lo que une a los
cinco es lo mismo: quien arma el sistema lo usa **solo y con pocos datos**, y lo que
depende de *cuántos son* o de *que haya otros* no se ve.

**Algo que sale con un dato de largo normal y no con el de las pruebas.** Un título de
79 letras en «Próximos eventos» estiró la columna del costado de 276 a 565 px y apretó
el Feed (Y1). Las pruebas tenían un título largo, pero a 40 días: fuera de la ventana de
30. *Por qué:* un hijo flexible tiene de mínimo su contenido (`min-width:auto`), y una
línea en `nowrap` no se achica. *Se detecta:* `masa` (un evento largo a 5 días, en 1024
y 1440) y `datos` (los «cortados» de 1280 con la misma causa). *Regla:* todo hijo de un
`display:flex` que muestra texto de alguien lleva `min-width:0`; y las pruebas con datos
largos los ponen **donde se ven** (dentro de la ventana de lo próximo, lo vencido, lo de
este mes), no a cualquier fecha.

**Un formulario que guarda todo con lo que tenía al abrirse.** Dos personas editando el
mismo evento: la segunda pisa la fecha, el lugar y el archivo de la primera, sin rastro
(Y2). *Por qué:* `parcheDeEdicion` escribe todos los campos y su «original» es una foto
del momento de abrir. Lo mismo con las listas que se reescriben enteras (`milestones`,
`resumen`). *Se detecta:* `masa` (la base de mentira no entrega el tiempo real, así que
mide el formulario abierto). *Regla:* guardar solo lo que esa persona cambió; y avisar si
otra persona tocó lo mismo desde que se abrió.

**Una cifra o una frase que se dice con datos que no alcanzan.** «Tendencias» mostró
«se apagó» y «▲ +4» en 12 de 12 equipos con actividades puestas al azar (Y5); «Sugerencias»
mandó a «planificar enero a agosto» a un equipo que empezó en octubre (Y6). *Por qué:* los
mínimos y las ventanas se pensaron con los datos de prueba, no con 2 a 6 actividades por
mes ni con «desde cuándo se usa». *Se detecta:* `masa` (24 actividades al azar). *Regla:*
todo lo que **interpreta** (sube, baja, se apagó, sin actividad, inactivo) se prueba con
datos puestos al azar y con un equipo que empezó hace poco: si «descubre» algo donde no hay
nada, el mínimo está mal.

**Algo derivado de una ventana de lo reciente.** «Nunca entró» sale de las últimas 1.000
acciones del registro: con 1.500 más nuevas, alguien que entró hace 12 días figura como que
nunca entró (Y7). *Por qué:* un `limit` que era comodidad se volvió la fuente de un dato.
*Se detecta:* `masa`. *Regla:* si un dato se saca de una lista recortada, se pregunta aparte
(una función de la base) o se dice «desde…» en la pantalla; nunca se afirma «nunca».

**Lo que solo pasa en un teléfono, fuera de la oficina.** «Atrás» sale de la app (Y8), un texto
a medio escribir no sobrevive a una recarga (Y9), el buscador no llega a lo que dice un hilo,
un Cierre o un hito (Y10), no hay enlace para mandar un evento (Y11), sin conexión no hay
nada (Y12). *Por qué:* quien la arma la usa en la compu, con wifi y sin cortar. *Se detecta:*
`masa` (Atrás, borrador, buscador). *Regla:* cada pedido de «cargar algo» se prueba **con una
recarga en el medio**, y cada pantalla de «ver algo» con el botón Atrás.

**Un botón que no responde al primer toque porque el diseño cambia cuando el campo pierde el
foco.** «Publicar» de «Nuevo evento» en el celular: al apoyar el dedo, el campo suelta el foco,
`html.teclado` se apaga, el cuadro cambia de relleno, de alto y de lugar, y el botón sube 29 a
46 px antes de que el dedo se levante: el toque cae en otra parte y no pasa nada (Z1; era el
T10 del 28/10). *Por qué:* el modo teclado cambia la disposición del diálogo, y las pruebas
hacen clic con un mouse (que no mueve nada entre apoyar y levantar) y miden «entra sin
desplazarse», no «responde». *Se detecta:* `masa` (un toque simulado con
`page.touchscreen.tap`). *Regla:* lo que se toca en un celular se prueba **con un toque**, con el
foco en un campo de texto; y nada de lo que está en el diálogo se mueve al soltar el foco (el
modo teclado se apaga cuando el toque terminó, no antes).

**Controles que nadie midió.** Hay una prueba del tamaño de la letra (los `barrido_*`) y
ninguna del tamaño de lo que se toca: «Me gusta» mide 19×36 y «Responder» 17×36, uno al lado
del otro en cada tarjeta, y el nombre de una persona, 92×15 (Z2). *Por qué:* un botón de
solo-ícono se achica al ancho del ícono, y el área de toque es el botón. *Se detecta:* `masa`.
*Regla:* todo control del celular mide 24×24 como piso (WCAG 2.2) y apunta a 44; si el dibujo es
más chico, el área de toque se agranda con relleno o un `::after` invisible.

**Un armador de páginas de prueba con una lista fija de nombres.** `armar_reportes.py` arma la
página de `reportes_dom_test` sacando del `index.html` las funciones que nombra a mano. Al sumar
al código de Reportes y Tendencias cuatro nombres nuevos (`TENDENCIAS_Z`, `zDeLugaresYTipos`,
`TEXTO_SIN_TENDENCIAS`, `TEXTO_POCOS_DATOS`), la página de prueba dejó de dibujar
(`ReferenceError`) y recién se vio al correr la suite entera (20/11/2026). *Por qué:* la lista es
una copia a mano de lo que la app usa. *Se detecta:* `reportes_dom_test` (rojo con «is not
defined»). *Regla:* al agregar un nombre a lo que usa Reportes o Tendencias, se suma a esa lista
en el mismo cambio, y se corre `correr.sh reportes` antes de seguir.

**Comparar dos corridas completas (fuente contra achicada, antes contra después).** Tres
trampas que se pisaron armando `achicar_test` (D21): (1) leer la salida de un proceso hijo
pedazo por pedazo corta los caracteres de varios bytes (hebreo, emoji) y aparecen «�» que parecen
una diferencia de la página; hay que leer con `setEncoding("utf8")`. (2) Una pantalla que se
está asentando (una lista que termina de dibujarse, un color a mitad de una transición) da
diferencias que no son de nada: se apagan las animaciones y se espera a que el texto y la
cantidad de elementos dejen de cambiar. (3) Una prueba de comparación se prueba **rompiendo a
propósito** lo que compara, y la rotura tiene que tocar algo que esas pantallas dibujan (la
primera, sobre un selector de un contexto que no se ve, «no se detectó» y era la prueba, no el
código). *Regla:* antes de confiar en una comparación, se le mete un daño de JavaScript y otro de
CSS y se ve que cada uno la pone en rojo.

**Un «sin uso» improvisado.** `codigo.mjs` marca las funciones sin llamador (el 20/11 dio dos:
`diasEntre` y `csvDeTabla`, muertas de verdad). Una búsqueda improvisada de todos los nombres de
nivel superior con una sola aparición dio cinco, y tres sí se usan (`getCitiesWithoutCoord`,
`datosDeAsignacion`, `proximaFecha`): las llamaban como `...datosDeAsignacion(p)`, con un punto
delante que el patrón no entendía. *Regla:* un «sin uso» se verifica con `grep -n` antes de
borrar, y se mira también quién lo usa afuera de `index.html` (`diasEntre` figuraba en la lista
de nombres de `armar_reportes.py`; `csvDeTabla`, en `xlsx_test`).

**Una prueba que mira el estado en el mismo instante en que algo se guarda.** `gastos_test`
(«la ventana se cierra y el foco vuelve a la lista») pasó 5 veces en el sandbox y falló en GitHub, el
20/11/2026, en la primera publicación de la tanda: la app devuelve el foco cuando la lista terminó de
volver a dibujarse, y la prueba lo miró apenas apareció el dato en la base de mentira. *Por qué:* GitHub
es más lento que el sandbox, y un celular lento también; lo que anda «en el mismo cuadro» acá, allá
tarda unos cientos de milisegundos. *Se detecta:* solo en GitHub (no se reproduce ni con cuatro
corridas a la vez). *Regla:* una comprobación sobre algo que la app hace **después** de guardar (el foco,
un aviso, la lista) espera a que ocurra (`hasta(...)`), no lo exige en el acto; y si la espera revela
que la app no se recupera sola cuando tarda, la app también reintenta (`cerrarGasto` ahora lo hace). Pasó también con la posición de la ventanita de «+ Responsable» en el celular (24/11/2026, `pasos_responsable_test`: se medía apenas abierta, con la página todavía desplazándose): se volvió a medir hasta que quedara quieta, y **volvió a fallar (25/11/2026, commit 518fcbd): no era la medición sino la app** —si la página se movía justo después de abrirla, la ventanita quedaba donde se había ubicado y el botón se iba—; ahora, dentro de esos 400 ms, la ventanita sigue al botón (`pasos_responsable_test`, bloque «Un desplazamiento que termina justo después de abrirla», falla con el código de antes con el mismo `[false,12,12]` de GitHub). *Regla:* un fallo que solo aparece en GitHub y que arreglar la espera no cura, es una carrera de la app: se la reproduce moviendo la página a propósito. Y con las tres invitaciones seguidas de Brújula (`brujula_test`, mismo día: una pausa fija de 0,7 s; ahora espera de verdad hasta que aparece «Listo en 2 de 3»).

## Agregado en la auditoría completa (30/11/2026)

**Un aviso de «salió del campo» que toma por la persona lo que hizo un re-dibujado** (docs/AUDITORIA.md, K2). En la ventana del gasto, el campo que el lector marcó como dudoso se da por revisado
cuando la persona pasa por él y sale sin cambiarlo (un `focusout` del formulario). Pero cuando la ventana se vuelve a dibujar sola (`innerHTML`) con el cursor en ese campo, el navegador también
avisa que el campo perdió el foco, y el formulario lo tomaba como la persona: la marca amarilla se perdía **en el dibujado siguiente** (el nuevo ya se había armado con la marca) y, en el Chromium de
GitHub, el aviso tocaba el DOM en medio del `innerHTML` y tiraba «NotFoundError … innerHTML … blur»: `gastos_test` dio rojo solo en `main` y «Publicar el sitio» no publicó `d616602` (29/11). *Por qué:*
una pantalla que se re-dibuja entera y un manejador de foco que cuenta como acción lo que es un efecto del dibujado; con los datos de prueba nunca hay un dibujado asíncrono con el cursor en un
campo. *Se detecta:* un fallo que aparece una vez en GitHub y no en la rama es una carrera: se reproduce con el cursor puesto **antes** de provocar el dibujado (`click()` de JavaScript no mueve el
foco) y con la respuesta lenta (`p.route` con demora) para que el dibujado caiga después; hay que mirar el **segundo** dibujado, no el primero. *Regla:* todo manejador de `focusout`/`blur` de una
zona que se re-dibuja con `innerHTML` ignora los avisos que causa el propio dibujado (una bandera `gastoDibujando` con `try/finally`) y nunca toca el DOM de la zona mientras la están cambiando.

**…y el mismo error, otra vez, por «change» y en toda la vista** (3/12/2026; `gastos_test` rojo en `main`: «Publicar el sitio» no publicó `943f6c1`; en la rama, el mismo commit salió verde). Sacar de la pantalla un
campo que tiene el foco y un valor sin confirmar (la «moneda» de «Revisar en lista», escrita a medias cuando llega un dato) hace que el navegador dispare **«change»** ahí mismo, en medio del `innerHTML` de
`viewRoot`; el manejador de «change» redibujaba de nuevo (`render()`) y rompía el reemplazo de afuera con `NotFoundError … blur`. Es de antes de la etapa 3 (se reproduce con el `index.html` del 1/12) y solo
aparece con la compu muy cargada: acá, 8 corridas a la vez en 4 núcleos. *Se detecta:* las corridas en paralelo, y una prueba determinista: `fill` en el campo (queda con el foco) y un `click()` de JavaScript sobre
un botón que redibuja (no mueve el foco). *Regla:* **todo reemplazo de `viewRoot` pasa por `ponerVista()`**, que levanta `vistaDibujando`; el manejador de «change» deja esos avisos para un instante después
(`cambiosEnDibujado`) y los aplica al campo que quedó en su lugar. Un manejador de foco o de «change» nuevo nunca redibuja ni toca la vista mientras `vistaDibujando` esté en alto.

**Una palabra larga, otra vez — y por la misma causa de siempre: `1fr`** (K3; antes: chips, «Lugares», «Lectura rápida», V1). La tarjeta «Ciudades» de la ficha de un país es una grilla `1fr auto`: `1fr`
es `minmax(auto, 1fr)` y no baja del ancho de la palabra más larga, así que una ciudad o una institución de la Agenda escrita como una sola palabra empujaba la columna del costado de 320 a 529 px y le
sumaba una barra de desplazamiento horizontal. La encontró `datos` con la segunda semilla (la primera no la tenía: **el azar de cada semilla destapa cosas distintas, por eso se corren dos**).
*Regla:* en una grilla con texto escrito por alguien, `minmax(0,1fr)` (nunca `1fr` solo) y `min-width:0; overflow-wrap:anywhere` en el texto; en `flex`, `min-width:0`. Al buscar «dónde más», mirar todo
`grid-template-columns` que lleve `1fr` con texto de alguien adentro.

**Un estado de error sin salida** (K1). La copia de un comprobante a Drive que falla por algo que alguien tiene que arreglar queda en «error» (la base lo dice: «lo arregla un admin y lo reintenta a
mano»), pero **ningún botón lo reintenta**: «Reintentar ahora» y «Copiar también lo anterior» piden solo los «pendientes». Y el error más probable del primer uso (la cuenta de Gastos sin permiso de
Editor en «Registro») es justo de los que no se reintentan solos. *Por qué:* cada estado se probó por separado (el error se marca, el pendiente se reintenta); nadie probó el camino **error → se arregla la causa
→ vuelve a andar**. *Regla:* todo estado final que «lo arregla una persona» trae el botón que lo vuelve a intentar, y la prueba hace el camino entero: provoca el error, arregla la causa, reintenta, y comprueba
que sale. Y el mensaje dice el motivo que guardó la base, no uno solo para todos.

**Una herramienta que lee un identificador como teléfono** (nueve falsas alarmas el 30/11: los UUID de las pruebas de Gastos, que son grupos de cifras separados por guiones). *Regla:* lo que cae
adentro de un UUID (o del principio de uno: algunas pruebas lo arman por partes) no se mira (`seguridad.mjs`); el teléfono con la forma de teléfono («+54 9 351 …») sigue saltando.

**Un cambio de dónde cae el foco que la herramienta toma por un defecto** (3 falsas alarmas el 30/11). Desde el 24/11 (H10) el menú del «+» tiene sus acciones escondidas (`visibility:hidden`) cuando está cerrado;
al cerrar «Nuevo evento» el foco vuelve al «+» (`#fabMain`), que es lo correcto, y `pantallas` esperaba el ítem del menú. *Regla:* cuando se mueve a dónde vuelve el foco, se actualiza la herramienta en la misma
tanda (`RETORNO` en `pantallas.mjs`).

**Una herramienta con cero hallazgos y sin un dato** (`masa`, 30/11: «0 hallazgos» en 25 segundos, sin nada que diga qué midió; era verdad, pero no se podía saber). Se verificó rompiendo a propósito la columna del costado
(`INDEX=` con una copia rota: dio los 2 hallazgos) y ahora `masa` deja un dato con cuántas veces abrió la app (29) y un «importante» si fueron cero. *Regla:* ya estaba («Una herramienta que da “0 hallazgos” sin decir qué midió»);
faltaba cumplirla en `masa`.

**Un servicio de afuera probado solo con un doble que acepta todo** (30/11/2026; docs/AUDITORIA.md, K13). La copia de los comprobantes a Drive estuvo «hecha y probada» con 300 comprobaciones y 97–99 % de roturas
detectadas, y la primera copia real falló: una cuenta de servicio no puede subir archivos a una carpeta común de «Mi unidad» (no tiene espacio propio), y el Drive de mentira dejaba subir a cualquiera. *Por qué:* el
doble se armó con lo que la documentación del servicio permite, no con lo que **rechaza**, y la primera prueba real se dejó para el final. *Regla:* (1) antes de construir sobre un servicio de afuera, **un archivo de verdad
de punta a punta con la cuenta y la carpeta de verdad** (acá: un archivo subido por la cuenta de servicio a «Registro»), aunque sea a mano; (2) el doble rechaza lo que el servicio real rechaza (cuotas, permisos de la cuenta que
llama, dueño del archivo), y una prueba arma ese caso; y lo que depende de **cómo habla** el servicio (una redirección, una página de inicio de sesión en vez de un JSON) se prueba contra un servidor de verdad que se porta igual (`puente_gastos.mjs`), no contra una función que contesta todo de una; (3) lo que depende de *quién es dueño de qué* (una cuenta de servicio, una carpeta compartida, un correo) se mira con la captura del panel de verdad, no se supone.
Y dos copias a la vez de lo mismo (dos pestañas, dos aparatos) se prueban con un cerrojo de por medio, no «una detrás de otra»: el 30/11 crearon dos carpetas iguales.


**Una prueba que solo falla ciertos días del mes** (1/12/2026). `gastos_test` esperaba un orden de rendiciones que valía todos los días salvo el 1 y el 2 de cada mes: los datos de mentira ponen la rutina «del mes» en el día 1 y la visita de ejemplo en «hace 2 días», y esos dos días la rutina queda más nueva. La app ordenaba bien; el que estaba mal era el orden esperado. Pasó a GitHub con la suite en verde el 30/11 y falló el 1/12. *Regla:* cuando un dato de prueba se arma con «el primer día de este mes», «el mes pasado» o «hace N días», la prueba que lo compara con otro dato relativo calcula lo esperado con la misma regla (o fija el «ahora»: `AHORA_FIJO` en `app_de_mentira.mjs`), y al cambiar de mes se corre la suite entera, no solo la rápida. **Volvió con el fin de año** (16/12/2026): `presentacion_test` ponía una visita planeada «dentro de 20 días» y la buscaba en el «Mes a mes» del año en curso; del 11 al 31 de diciembre caía en enero y fallaba (también en `main`). Ahora va a 20 días sin pasarse del 31/12. Un «dentro de N días» que se compara con «este año» o «este mes» tiene el mismo problema que «hace N días».
Y una cosa más de la misma tanda (2/12): **una prueba hecha con la sesión iniciada no prueba lo que verá un servidor.** La URL del puente «andaba» en una ventana de incógnito porque se había iniciado sesión ahí; Toldot y GitHub recibían la pantalla de inicio de sesión (401). Lo que debe andar para un servidor se prueba como un servidor (sin cookies ni sesión: `curl`, o la revisión del workflow), y cuando no hay forma de probarlo desde la sesión, se hace que el propio paso cuente qué le contestaron (códigos y tipos, nunca la clave): así se encontró en un solo intento.


## Agregado al arreglar «la app se traba» en el iPhone (10/12/2026)

**La página trabada en el celular: toques que se juntan y llegan de golpe.** Pasó el 10/10/2026 (el menú «Más» se quedaba abierto sin
pasar nada: dibujar la pantalla nueva tardaba cientos de milisegundos, `PANTALLA_PESADA`) y otra vez el 10/12/2026: en la grabación del
usuario el menú «Más» se abría y se cerraba solo, a veces en un solo cuadro (30 ms: ningún dedo toca dos veces tan rápido). *Por qué:* el
iPhone corta la conexión al pasar a otra app y el wifi falla un segundo; al volver, los 19 canales en vivo se suscriben de nuevo y cada
tabla se recarga. Cada recarga entregaba la lista entera **aunque llegara igual**, y la vista se redibujaba: con mil actividades y el
procesador de un celular, once dibujados en 2,4 s. *Se detecta:* no con los datos de prueba de siempre (pocos y sin reconexiones): se
mide con mil actividades, `cpu: 4` y volviendo a avisar `SUBSCRIBED` a todos los canales (`PerformanceObserver` de `longtask`). *Regla:*
lo que llega del servidor sin cambios no redibuja nada (`enVivo` compara con la última carga entregada; `sb_test`, «Volver a conectarse
sin que nada haya cambiado»). Un parpadeo o un «no responde» en una grabación de celular se mira cuadro por cuadro (`ffmpeg -vf fps=30`):
un cambio que dura un cuadro es una fila de toques, no un toque.

**Un error de red que deja algo a medias y lo «repetido» que lo esconde.** Subir un comprobante es crear la fila y después subir el
archivo; si la red se cortaba en el medio, borrar la fila también fallaba y quedaba un gasto sin archivo. Volver a subir el mismo
archivo decía «ya estaba cargado» (la huella ya estaba) y nunca lo completaba. *Regla:* una operación en dos pasos con un control de
«ya existe» tiene que reconocer su propia mitad y completarla, y un corte de red se reintenta antes de darlo por perdido
(`gastos_subida_cortada_test`, con `falloSubida` y `falloRed` del Supabase de mentira).

**Lo que vive solo en la pantalla y un dibujado que llega en el medio** (10/12/2026, tres veces el mismo día en GitHub). Lo escrito en
«La misma moneda a todos», la moneda elegida con la lista abierta (se elegía en el campo viejo, ya fuera de la página) y la marca del día
al «Ver calendario» (una clase puesta a mano después de dibujar) se perdían si un aviso de la base redibujaba la vista justo ahí. Ya había
pasado con la ventana del gasto (K2, 30/11) y con «Ver calendario» el 2/12 (se le alargó la espera a la prueba: no alcanzaba). *Regla:* lo
que la persona escribió o eligió, y lo que la app marca «por un momento», vive en el estado y se vuelve a poner al dibujar; un control que
guarda un elemento (`selEstado.el`) lo busca de nuevo (`vigente`). *Se detecta:* la prueba manda un `__sb.emitir(...)` y espera dos cuadros
**en el momento justo** (entre escribir y tocar, con la lista abierta, después de saltar a la fecha): así falla siempre con el código roto,
no solo cuando GitHub va lento.
