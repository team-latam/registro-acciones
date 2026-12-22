# El puente de Gastos (30/11/2026)

**Para qué sirve.** La copia de los comprobantes a Drive (`supabase/functions/gastos-drive`) necesita guardar archivos en la carpeta «Registro». Una cuenta de servicio
(`registro-gastos`) **no puede subir archivos a una carpeta común de «Mi unidad»**: Google dice que no tiene espacio propio y pide una Unidad compartida (que una cuenta de
Gmail común no tiene). Lo vio la primera copia real (30/11): las carpetas se crearon y el archivo no subió. Este programita (`puente.gs`, un Google Apps Script) vive en la
**cuenta de Gmail dueña de «Registro»** y guarda los comprobantes como si los subiera esa cuenta (el archivo queda a su nombre y usa su espacio).

**Cómo funciona.** Toldot (la función de Supabase) le manda al puente el camino (año › Control de Gastos › persona › mes › viaje), el nombre y el archivo, con una clave. El
puente usa las carpetas que ya están, crea las que faltan y sube el archivo. Una copia a la vez (así no se repiten las carpetas), un gasto no se sube dos veces, y si algo sale
mal contesta una palabra (`clave`, `carpeta`, `limite`…), nunca lo que dijo Google. Solo escribe adentro de «Registro» (el ID está en las propiedades del script, no se lo
manda nadie) y solo con la clave. Todo está probado en `supabase/functions/_pruebas/puente_gastos.mjs` (el programita corre tal cual, en un Drive de mentira) y
`gastos_drive_funcion.mjs` (la función hablándole).

## Instalarlo, una sola vez (unos 10 minutos)

Tené a mano: la cuenta de Gmail dueña de la carpeta «LatAm» y tu cuenta de GitHub. La clave y el ID de «Registro» los arma el programita solo (`preparar`): no hay que inventar ni buscar nada.

1. **Abrí https://script.google.com/home/projects/create** con la cuenta dueña de «LatAm» (arriba a la derecha, en la foto, tiene que ser esa cuenta). Arriba, donde dice «Proyecto sin título», ponele **Puente de Gastos de Toldot**.
2. **Pegá el programita.** Borrá todo lo que viene escrito en el editor y pegá, **entero**, el contenido de `puente.gs` (el que te pasó Claude en el chat, o el de esta carpeta). Tocá el disquito (Guardar).
3. **Prepararlo.** Arriba, en el selector de funciones, elegí **preparar** → **Ejecutar**. Google pide permisos: **Revisar permisos** → elegí la cuenta → «Google no verificó esta aplicación» → **Avanzado** →
   **Ir a Puente de Gastos de Toldot (no seguro)** → **Permitir**. (Es el programita que acabás de pegar: tu propia cuenta dándole permiso a tu propio programita.) Si no arrancó solo después de aceptar, tocá **Ejecutar** de nuevo.
   Abajo, en el «Registro de ejecución», tiene que decir `✓ CLAVE: la inventé…`, `✓ REGISTRO: encontré «LatAm › Registro»…` y, en la última línea, **la clave** (una fila de 64 letras y números). **Copiá esa última línea** y guardala: la vas a usar en el paso 5.
   Si dice `✗ REGISTRO…`, esa línea cuenta qué falta (por ejemplo, que esa cuenta no tiene «LatAm»).
4. **Publicalo.** Arriba a la derecha **Implementar** → **Nueva implementación** → la ruedita de «Seleccionar tipo» → **Aplicación web**. Descripción: `v1`. **Ejecutar como: Yo.**
   **Quién tiene acceso: Cualquier persona** (a secas: **no** «Cualquier persona con cuenta de Google», que pide iniciar sesión y deja afuera a Toldot y a GitHub). → **Implementar**. Copiá la **URL de la aplicación web** (termina en `/exec`).
5. **Cargala en GitHub**, igual que la llave de la cuenta de Gastos: https://github.com/team-latam/registro-acciones/settings/secrets/actions/new, dos veces (una por secreto):
   - `GASTOS_PUENTE_URL` = la URL del paso 4.
   - `GASTOS_PUENTE_CLAVE` = la clave del paso 3.
6. **Publicá la función.** En GitHub: https://github.com/team-latam/registro-acciones/actions/workflows/funciones.yml → **Run workflow**. Al terminar, en el resumen de esa corrida tiene que decir
   `✓ El puente de Gastos está cargado` y `✓ El puente contesta, reconoce la clave y ve «Registro»`. Si dice otra cosa, esa línea dice qué revisar.
7. **Probalo.** En Drive, borrá las carpetas vacías que dejó la primera prueba (las que creó `registro-gastos` y no tienen nada adentro). En Toldot, Administración › Gastos › Copia a
   Drive → **Reintentar ahora**. «Cómo va» tiene que pasar a «1 copiado» y el archivo tiene que estar en `Registro › año › Control de Gastos › persona › mes › viaje`.

## Si ya lo tenías instalado: sumar la carga a la planilla (etapa 3, 3/12/2026)

El puente ahora también abre la planilla «Rendición de gastos» de cada persona (y una copia de prueba) y le agrega filas. Eso necesita un permiso más («Hojas de cálculo») y la versión nueva
del programita. Son unos 3 minutos, una sola vez:

1. En Apps Script (la cuenta dueña de «LatAm»), borrá lo que hay en el editor y pegá, **entero**, el `puente.gs` nuevo. Guardá (el disquito).
2. Elegí **revisar** → **Ejecutar**. Google pide un permiso nuevo: **Revisar permisos** → la cuenta → **Avanzado** → **Ir a Puente de Gastos de Toldot (no seguro)** → **Permitir**. Tiene que seguir diciendo `✓ CLAVE` y `✓ REGISTRO`.
3. **Implementar → Administrar implementaciones → ✏ → Versión: Nueva versión → Implementar.** La URL y la clave no cambian: no hay que tocar GitHub.

Qué hace con las planillas, y qué no: solo abre un Sheet que se llame **exactamente** «Rendición de gastos», dentro de `Registro › año › Control de Gastos › persona` (el Excel del sueldo, que está en esa misma carpeta,
no se abre nunca); en modo **prueba** escribe solo en una copia, en `Registro › Pruebas de Toldot` (la crea ella); agrega las filas después de la última con datos (con una fila en blanco de por medio) y nunca pisa celdas
con algo escrito; no escribe Cuenta, Procesado, Cotización ni Subtotal ARS; deja una columna oculta al final («Toldot») con el ID del gasto, para no repetir una fila y para poder deshacer la carga. Está probado en
`supabase/functions/_pruebas/puente_planilla.mjs`.

## La versión 2 del puente: las listas desplegables de la planilla (22/12/2026)

La primera carga de prueba (22/12) se cortó a la mitad: la planilla tiene listas desplegables estrictas («Quién pagó ?» solo acepta el nombre de la persona,
la organización u «Otro»; «Factura», «Si» o «No» sin tilde…) y Toldot mandaba otra cosa. Google cortaba en esa columna y quedaban filas a medio escribir.
La versión 2 escribe la opción de la lista que corresponde, revisa **todas** las filas antes de escribir (si algo no entra, no escribe nada y Toldot dice qué
y en qué columna) y, si Google corta igual, borra lo que alcanzó a escribir. Toldot no deja cargar con un puente más viejo (dice «Falta pegar el puente nuevo»).
Se actualiza como dice «Después» (pegar entero, Nueva versión); no pide permisos nuevos. Las copias de prueba hechas con el puente viejo se borran a mano en
`Registro › Pruebas de Toldot`: la próxima carga de prueba hace una nueva.

## Si algo no anda

- **El resumen de «Funciones de Supabase» dice «La dirección contestó una página…»** (o, en el detalle, `HTTP 401` y una dirección de `accounts.google.com`): la publicación pide iniciar sesión. Pasó en la primera instalación (2/12/2026): estaba en «Cualquier persona con cuenta de Google». Se arregla en
  Implementar › Administrar implementaciones › ✏ › **Quién tiene acceso: Cualquier persona** y **Versión: Nueva versión** › Implementar (la URL no cambia), y se vuelve a correr «Funciones de Supabase».
- **No lo pruebes abriendo la URL en una ventana de incógnito sin mirar si te pidió iniciar sesión:** si entraste a tu cuenta ahí, ves la respuesta del puente aunque Toldot y GitHub no puedan verla (el 2/12 engañó). La prueba que vale es el resumen de GitHub y, en Apps Script, la lista de **Ejecuciones**: cada
  pedido de Toldot aparece como `doPost`. Si no hay ningún `doPost`, los pedidos no están llegando.
- **«Cómo va» en Toldot dice «Google tardó o falló. Se reintentan solos»** y en Ejecuciones no hay `doPost`: lo de arriba. Si hay `doPost` con «Error», tocalo: el mensaje dice qué falló.

## Después

- **Si cambia el programita** (una versión nueva de `puente.gs`): se pega de nuevo y **Implementar → Administrar implementaciones → ✏ → Versión: Nueva versión → Implementar**. La URL no cambia.
- **Si cambia la carpeta «Registro»**: hay que cambiarla en los dos lados (el link en Toldot y la propiedad `REGISTRO` del script: se borra la propiedad y se corre `preparar` de nuevo, o se carga a mano); si no coinciden, el puente se niega y el motivo sale «carpeta».
- **Si se filtra la clave** (o se perdió): se borra la propiedad `CLAVE` del script, se corre `preparar` (inventa otra y la muestra), se cambia `GASTOS_PUENTE_CLAVE` en GitHub y se vuelve a correr «Funciones de Supabase». Con la clave, alguien podría guardar archivos
  dentro de «Registro» (nada más: no lee ni borra nada y no sale de esa carpeta).
- **Para apagarlo**: **Implementar → Administrar implementaciones → Archivar**, o borrar los dos secretos de GitHub. Sin los dos secretos, la función vuelve a intentar con la cuenta de servicio.
- Los archivos que sube el puente quedan a nombre de la cuenta de Gmail dueña de la carpeta. Las carpetas que ya había creado la cuenta de servicio las sigue usando (si se llaman igual).
