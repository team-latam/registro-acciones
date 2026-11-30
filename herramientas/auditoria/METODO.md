# Cómo se hace una auditoría del Registro

Una auditoría busca lo que está mal o se puede mejorar, lo explica en
palabras simples y lo ordena por prioridad. No arregla nada sola: lo que se
arregla después lleva su prueba en `herramientas/pruebas/` (o `supabase/pruebas/`) para
que no vuelva.

Esto es el método fijo. Lo armó el usuario el 6/10/2026, a partir de su
pedido original («bugs, código muerto, seguridad, diseño, sobrecarga y
sobredimensionamiento de los objetos visuales, problemas estéticos, en
escritorio y celular, almacenamiento, uso de funcionalidades, y una crítica
completa del uso, con las mejoras por urgente, importante, medio, bajo y
opcional») y de lo que se fue sumando. **Queda abierto**: cada auditoría
suma lo que aprendió (ver «Cómo sumar algo nuevo», al final).

Tres principios, siempre:

- **Seguro.** Nunca contra la base ni el proyecto de verdad: todo corre
  contra el Supabase de mentira (`herramientas/pruebas/app_de_mentira.mjs`) o una base
  descartable. Ningún dato real sale del sandbox. Las reglas fijas del
  usuario (CLAUDE.md) valen también acá.
- **Ágil.** Lo que se puede medir lo miden las herramientas; a mano queda
  solo lo que pide criterio. Una corrida rápida tarda unos 5 minutos.
- **Dinámico.** Datos al azar (con semilla, para poder repetir), todos los
  tamaños, los cuatro idiomas, claro y oscuro: lo que se repite se vuelve
  herramienta.

## Dos niveles (desde el 24/10/2026, decisión D13)

Cada auditoría cuesta: lo que se lee, lo que se corre y cada vuelta de la
sesión. Por eso hay dos, y se elige según el pedido:

- **De lo nuevo** — la de siempre cuando el usuario pide «revisá esto» o
  después de una tanda grande. Mira solo lo que cambió desde la última
  auditoría (`git log` y `git diff` desde el commit que nombra
  `docs/AUDITORIA.md`): `RAPIDO=1 ./herramientas/auditoria/correr.sh`, y a
  mano solo las áreas que ese cambio toca. La revisión de seguridad a mano
  va **solo si el cambio toca** la base (`supabase/*.sql`), las funciones de
  Supabase, los workflows, cómo se carga código de afuera (CDN, huellas,
  CSP) o datos de personas. El resultado se suma a la `docs/AUDITORIA.md`
  vigente (con su propio código de letra), no la reemplaza.
- **Completa** — una vez por mes, antes de algo grande, o cuando el usuario
  dice «auditoría completa» o «revisá todo». Es lo que sigue: todos los
  pasos, todas las áreas, `correr.sh` entero.

En las dos: nada se reporta sin verificar, y lo que ya decidió el usuario
no se vuelve a proponer.

## Los pasos

1. **Ponerse al día.** Traer `main`. Leer `RECURRENTES.md` (lo que suele
   fallar), la última `docs/AUDITORIA.md` (qué quedó abierto y qué decidió
   el usuario: no se vuelve a proponer lo que ya descartó) y
   `conocidos.json` (lo ya revisado y aceptado).
2. **Correr las herramientas.** `./herramientas/auditoria/correr.sh` (o `RAPIDO=1`).
   Deja `herramientas/auditoria/salida/<fecha>/informe.md`.
   **Antes, en una máquina nueva** (el sandbox de Claude Code lo es en cada sesión): `cd herramientas/publicar && npm ci --ignore-scripts`. Sin `esbuild`,
   `achicar_test` y `csp_publicada_test` dan «no llegó a dar un resultado» (rojo del entorno, no de la app) y `codigo` no puede medir el peso de lo que se publica.
3. **Verificar cada hallazgo.** Una herramienta marca candidatos, no
   verdades. Cada uno se mira en el código o en una captura. Si es un
   falso positivo: o se mejora la herramienta (lo mejor), o se anota en
   `conocidos.json` con el porqué. Nunca se reporta algo sin verificar.
4. **Revisar a mano** las áreas de abajo marcadas «a mano».
5. **Mirar la app.** Capturas de cada vista en escritorio y celular, claro
   y oscuro, y en hebreo (`herramientas/pruebas/app_de_mentira.mjs` sirve para armarlas).
   Lo que se ve raro se mide.
6. **Clasificar** cada mejora (criterios abajo) y decir de quién es: Claude
   la hace, o el usuario decide.
7. **Escribir.** `docs/AUDITORIA.md` con la tabla de mejoras por prioridad
   (código, qué, por qué importa, esfuerzo, quién decide). El detalle
   técnico en `docs/informes/<área>.md`. La anterior pasa a
   `docs/informes/historial/AUDITORIA-<fecha>.md`. Y una página
   (artefacto) para el usuario, con capturas y en palabras simples.
8. **Las decisiones del usuario** se le presentan con opciones y una
   recomendación. Si está con el celular, como preguntas para tocar
   (AskUserQuestion), de a cuatro.
9. **Al arreglar** cada punto: la prueba que lo protege, verificada en rojo
   contra el código de antes; `./herramientas/pruebas/correr.sh` en verde; push a
   `main`; tacharlo en `docs/AUDITORIA.md` y en la página.
10. **Al terminar**: sumar a `RECURRENTES.md` lo nuevo que se repitió, y
    convertir en herramienta lo que se pudo medir a mano.

## Las áreas

Cada una con qué se mira y quién lo mide. «Herramienta» = sale en el
informe; «a mano» = criterio de quien audita.

| Área | Qué se mira | Quién |
|---|---|---|
| **Errores (bugs)** | Errores de la página en cualquier vista; texto roto («undefined», «NaN», «{n}»); fechas corridas (UTC contra hora local); cuentas que no cierran (lo planificado contado como hecho) | `pantallas`, `datos`; a mano: la lógica |
| **Código muerto** | Funciones, ramas del despachador y clases de CSS que nadie usa; reglas que se pisan. Antes de borrar, `grep -n` y mirar quién lo usa afuera de `index.html` (las pruebas y `armar_reportes.py` sacan funciones por su nombre) | `codigo` |
| **Seguridad** | Lo escrito por alguien que entra al HTML sin escapar; un XSS de verdad (datos envenenados en cada campo); librerías sin SRI; CSP; servicios de afuera; llaves en el repo; workflows con llaves fuera de main; **lo que se le suma a la cadena de publicación** (desde el 20/11/2026, `esbuild` en `herramientas/publicar/`: versión exacta, `package-lock.json` con huella, `npm ci --ignore-scripts`); las funciones de Supabase (la base decide con la sesión de quien llama y recién después se leen los datos con la llave de servicio; CORS con lista exacta) | `seguridad`, `datos`; a mano: `supabase/02-politicas.sql`, `supabase/functions/_compartido/` y cada interpolación nueva en HTML (`git diff -U0 -- index.html \| grep '\${' \| grep -v 'esc('`) |
| **Permisos en la base** | Cada política de `02-politicas.sql` y validación de `03-validacion.sql`: ¿un integrante puede hacer algo de admin? ¿alguien de afuera lee algo? | a mano + `supabase/pruebas/` |
| **Diseño en escritorio y celular** | Lo cortado, lo que se sale de la pantalla, la página corrida de costado, el anillo de foco cortado; cinco tamaños | `pantallas` (y `herramientas/pruebas/barrido_*_test.mjs` en cada corrida) |
| **Sobrecarga y tamaño de los objetos** | Pantallas con demasiado; botones de más; filas que no entran; objetos sobredimensionados para lo que muestran | a mano, con capturas |
| **Estética** | Alineación, espaciado, coherencia entre vistas, modo oscuro, cómo se ve lo vacío | a mano, con capturas |
| **Idiomas** | Cuatro idiomas en cada texto; hebreo en hebreo; {marcadores} iguales; texto suelto sin t(); RTL: lo espejado y lo que asoma por la izquierda | `textos`, `pantallas` (en, pt, he) |
| **Ventanas** | role="dialog", aria-modal, nombre; el foco entra, Tab no se escapa, Escape cierra, el foco vuelve | `pantallas` |
| **Datos variados** | Títulos largos y cortos, palabras sin espacios, emojis, hebreo dentro de un texto en español, campos vacíos, formas raras de la base, mucho volumen | `datos` (semilla en el informe) |
| **Masa crítica** | Lo que solo se nota con poca o con mucha gente: un equipo vacío, uno chico, uno de 45 personas y 3.000 actividades; cifras o frases que «descubren» algo con datos al azar; dos personas editando lo mismo; el registro de actividad lleno; el botón «Atrás», un texto a medio escribir y el buscador en el celular; títulos largos de verdad donde se ven | `masa`; a mano: ¿qué función depende de cuántos somos? |
| **Rendimiento** | Tamaño del archivo (el que se publica, ya achicado: `node herramientas/publicar/achicar.mjs index.html \| gzip -9 \| wc -c`; límite que nos pusimos: 600 KB comprimido); cuánto tarda en dibujar con mucho cargado; dibujados de más | `codigo`, `datos`, `carga` (el procesador de un celular lento, 4 y 6 veces); a mano: red lenta |
| **Almacenamiento** | Cuánto ocupa el bucket contra el plan gratis; huérfanos; miniaturas; la papelera | a mano: Administración › Copia de seguridad, `supabase/limpieza/` |
| **Copias y restauración** | Que la copia del domingo corra; que se pueda restaurar (`docs/RESTAURAR.md`); cuándo vence el token | a mano: Actions |
| **Integraciones** | Sincronización con Calendar; workflows en verde; «¿Está arriba?» | a mano: Actions; `supabase/sync-calendar/pruebas/` |
| **GitHub** | Acciones fijadas por huella y con versión nueva (sobre todo una mayor: suele venir porque la anterior quedó vieja); avisos amarillos en las corridas («deprecated»); sintaxis (actionlint); permisos, tiempos máximos, llaves solo desde main, nada pegado en un `run:`; lo que corre solo y cuándo; Settings: Pages, permisos de Actions, escaneo de secretos | `github`, `herramientas/pruebas/workflows_test.mjs`; a mano: los avisos de la última corrida y los Settings |
| **Privacidad** | Datos personales en el repo público; qué se manda a servicios de afuera; qué se guarda de cada persona y por cuánto | `seguridad`; a mano |
| **Accesibilidad** | Teclado en todo; foco visible; contraste; movimiento reducido; lectores de pantalla; **tamaño de lo que se toca** (24×24 de piso, 44 recomendado) y que un toque con el foco en un campo llegue | `pantallas`, `arbol_accesibilidad_test` (el árbol de Chrome: todo control con nombre), `masa` (toques); a mano: Tab por el Inicio y una ventana, avisos de error |
| **Recorrido de bienvenida** | Lo primero que ve una cuenta nueva: ¿cuenta el sistema de hoy? Pantallas y menús sin paso; pasos que explican algo que cambió de función; que en el celular señale lo que de verdad hay | `herramientas/pruebas/tour_test.mjs` (pantallas sin paso y pasos de pantallas que ya no están); a mano: que lo que dice cada paso siga siendo cierto |
| **Uso de las funciones** | Qué se usa y qué no (en los datos de la base, sin sacar datos: solo cantidades); lo que confunde; duplicados | a mano |
| **Crítica del uso** | Recorrer la app como alguien del equipo: cargar, buscar, revisar, reportar. Qué cuesta, qué sobra, qué falta | a mano |
| **Fuerza de las pruebas** | Si las comprobaciones de una prueba se darían cuenta de que el código se rompe: el rompe-código le hace roturas chicas a un tramo de `index.html` (un `===` que pasa a `!==`, un `&&` a `||`, una línea borrada) y cuenta cuántas detecta la prueba; lo que sobrevive es una lista de lugares a mirar (a veces la rotura no cambia nada: un «equivalente»). A pedido, sobre un tramo y una o dos pruebas: cada rotura cuesta una corrida. **Se usa primero donde un error cuesta más**: lo que da o quita permisos (la función de Brújula) y lo que mueve plata (la cuenta corriente de Gastos); también rompe archivos que no son `index.html` (`--archivo`, `--script`) y, con `mutaciones_sql.mjs`, **el SQL de la base** (las reglas de quién ve y escribe: roturas en las políticas, las funciones `security definer`, los `grant`/`revoke` y los bordes de las validaciones; cada una contra una copia de la base de pruebas). Se usó el 24/11/2026 (docs/AUDITORIA.md, H11) | `mutaciones` |
| **Operación** | Tokens y llaves que vencen; cuotas del plan gratis; Settings de Pages; dominio (`docs/DOMINIO.md`) | a mano |

**Los flujos de error y de carga, a mano.** La base de mentira de las pruebas
(`herramientas/pruebas/app_dom_test.mjs`) sabe fallar a pedido, y `entrar()` lo
acepta con `falla:` (o la prueba lo pone con `window.__sb`): `fallo` rechaza las
escrituras (el valor es el código; `mensajeFallo`, su texto), `falloLectura`
corta las lecturas como si no hubiera red, `falloRpc` hace fallar las funciones
y `demora` retrasa cada pedido. Con eso se mira, en compu y celular: publicar
una rutina y un evento que la base rechaza (¿se conserva el texto?, ¿qué dice el
aviso?), la carga que falla o tarda (¿hay salida?), borrar con teclado y volver
del cartel (¿adónde cae el foco?), perder internet con la app abierta, y la
sesión que vence. Un recorrido de bienvenida se mira paso por paso con
`entrar(...)` y una cuenta con `approved_at` de ayer y `tour_seen_at: null`.

## Los niveles

- **Urgente**: se pierden o se filtran datos, alguien hace lo que no
  debería, o la app no anda para todos. Se arregla ya.
- **Importante**: afecta a cada persona en su uso diario, o es un riesgo
  real que todavía no pasó.
- **Medio**: molesta o confunde, tiene arreglo razonable.
- **Bajo**: prolijidad, cuando se toque esa parte.
- **Opcional**: decisiones de producto o mejoras que cuestan más de lo que
  dan hoy.

Un mismo hallazgo sube de nivel si se repite (ver `RECURRENTES.md`).

## Lo que se revisa a mano

- [ ] Las políticas de la base (`supabase/02-politicas.sql`) con un rol por vez: afuera, observador, integrante, admin.
- [ ] Capturas de cada vista en escritorio y celular, claro y oscuro, y en hebreo: ¿algo se ve raro, desalineado o sobrecargado?
- [ ] El recorrido de bienvenida (`tourSteps()`): abrirlo como una cuenta nueva en compu y celular y leer cada paso contra la pantalla real — ¿algo cambió de función desde la última vez? (La prueba avisa de pantallas nuevas sin paso; no puede saber que Reportes, por ejemplo, ahora hace otra cosa.)
- [ ] Masa crítica: ¿qué pantalla o función **interpreta** datos (sube, baja, inactivo, sin actividad) o necesita que haya otra persona? Probarla con un equipo vacío, con uno chico (3 personas, ~7 actividades) y con datos puestos al azar; leer lo que dice «masa» del informe.
- [ ] Sobrecarga: ¿qué pantalla tiene más de lo que se usa? ¿Qué botón sobra?
- [ ] La crítica del uso: cargar un evento, una rutina, buscar algo viejo, armar un reporte, mirar el Calendario.
- [ ] Almacenamiento: el medidor del bucket y la última limpieza.
- [ ] Las corridas de Actions: copia del domingo, Calendar, «¿Está arriba?», «Base de datos». Y los avisos amarillos (*annotations*) de la última de cada una: ahí GitHub avisa lo que va a dejar de andar.
- [ ] Settings de GitHub (los mira el usuario, con los pasos): Pages → Source en «GitHub Actions»; Actions → Workflow permissions en «Read»; Code security → Secret scanning y Push protection prendidos.
- [ ] Lo que vence: el token de las copias (5/10/2027) y cualquier llave nueva.
- [ ] Privacidad: ¿algo nuevo manda datos afuera o guarda algo de las personas?
- [ ] Lo que quedó abierto en la auditoría anterior y lo que el usuario decidió.

## Cómo sumar algo nuevo

- **Algo que se repitió** → una entrada en `RECURRENTES.md` (síntoma,
  causa, cómo se detecta, regla para evitarlo).
- **Algo que se pudo medir** → a la herramienta que corresponda en
  `herramientas/`, o una nueva (devuelve hallazgos con `hallazgo()` y los
  entrega con `entregar()`, ver `comun.mjs`), y una línea en `correr.sh`.
- **Algo que ya se revisó y está bien** → `conocidos.json`, con el porqué.
- **Un área nueva** → una fila en la tabla de arriba.
- **Lo que se arregló** → una prueba en `herramientas/pruebas/` que falle sin el arreglo.
