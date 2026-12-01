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

## Instalarlo, una sola vez (unos 15 minutos)

Tené a mano: la cuenta de Gmail dueña de la carpeta «LatAm» y tu cuenta de GitHub.

1. **Inventá la clave.** Una sola línea de 30 letras y números o más, sin espacios (por ejemplo, mezclá letras y números al azar). **No la pegues en ningún chat.** La vas a usar en
   dos lugares (pasos 4 y 7); guardala en un lugar privado.
2. **Abrí https://script.google.com** con la cuenta dueña de «LatAm» → **Nuevo proyecto**. Arriba, donde dice «Proyecto sin título», ponele **Puente de Gastos de Toldot**.
3. **Pegá el programita.** Borrá todo lo que viene escrito en el editor y pegá, **entero**, el contenido de `puente.gs` (el que te pasó Claude en el chat, o el de esta carpeta). Tocá el
   disquito (Guardar).
4. **Cargá las dos propiedades.** A la izquierda, el engranaje **Configuración del proyecto** → abajo, **Propiedades de la secuencia de comandos** → **Agregar propiedad**:
   - `CLAVE` = la clave del paso 1.
   - `REGISTRO` = el ID de la carpeta «Registro»: abrila en Drive; en la dirección del navegador, lo que va después de `/folders/` (hasta un `?` si hay). Guardá.
5. **Revisalo.** Volvé al editor (el ícono `< >` de la izquierda). Arriba, en el selector de funciones, elegí **revisar** → **Ejecutar**. Google pide permisos:
   **Revisar permisos** → elegí la cuenta → «Google no verificó esta aplicación» → **Avanzado** → **Ir a Puente de Gastos de Toldot (no seguro)** → **Permitir**. (Es el programita
   que acabás de pegar: es tu propia cuenta dándole permiso a tu propio programita.) Abajo tiene que decir `✓ CLAVE: cargada` y `✓ REGISTRO: encontré la carpeta «Registro»`.
6. **Publicalo.** Arriba a la derecha **Implementar** → **Nueva implementación** → la ruedita de «Seleccionar tipo» → **Aplicación web**. Descripción: `v1`. **Ejecutar como: Yo.**
   **Quién tiene acceso: Cualquier persona.** → **Implementar**. Copiá la **URL de la aplicación web** (termina en `/exec`).
7. **Cargala en GitHub**, igual que la llave de la cuenta de Gastos: el repositorio → **Settings → Secrets and variables → Actions → New repository secret**, dos veces:
   - `GASTOS_PUENTE_URL` = la URL del paso 6.
   - `GASTOS_PUENTE_CLAVE` = la clave del paso 1.
8. **Publicá la función.** En GitHub → **Actions** → **Funciones de Supabase** → **Run workflow**. Al terminar, en el resumen de esa corrida tiene que decir
   `✓ El puente de Gastos está cargado` y `✓ El puente contesta, reconoce la clave y ve «Registro»`. Si dice otra cosa, esa línea dice qué revisar.
9. **Probalo.** En Drive, borrá las carpetas vacías que dejó la primera prueba (las que creó `registro-gastos` y no tienen nada adentro). En Toldot, Administración › Gastos › Copia a
   Drive → **Reintentar ahora**. «Cómo va» tiene que pasar a «1 copiado» y el archivo tiene que estar en `Registro › año › Control de Gastos › persona › mes › viaje`.

## Después

- **Si cambia el programita** (una versión nueva de `puente.gs`): se pega de nuevo y **Implementar → Administrar implementaciones → ✏ → Versión: Nueva versión → Implementar**. La URL no cambia.
- **Si cambia la carpeta «Registro»**: hay que cambiarla en los dos lados (el link en Toldot y la propiedad `REGISTRO` del script); si no coinciden, el puente se niega y el motivo sale «carpeta».
- **Si se filtra la clave**: cambiar `CLAVE` en el script y `GASTOS_PUENTE_CLAVE` en GitHub (y volver a correr «Funciones de Supabase»). Con la clave, alguien podría guardar archivos
  dentro de «Registro» (nada más: no lee ni borra nada y no sale de esa carpeta).
- **Para apagarlo**: **Implementar → Administrar implementaciones → Archivar**, o borrar los dos secretos de GitHub. Sin los dos secretos, la función vuelve a intentar con la cuenta de servicio.
- Los archivos que sube el puente quedan a nombre de la cuenta de Gmail dueña de la carpeta. Las carpetas que ya había creado la cuenta de servicio las sigue usando (si se llaman igual).
