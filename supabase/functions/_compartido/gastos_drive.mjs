/* ======================================================================
   Gastos: la copia de cada comprobante a Google Drive
   ======================================================================
   Etapa 2 del módulo de Gastos (docs/rendicion-gastos/README.md, «Etapa 2»).
   Cada comprobante se guarda primero en Toldot; esta parte lo copia a la carpeta de
   Drive del equipo, con la forma que ya tienen las carpetas (la mostró el usuario el 28/11/2026):

     Registro › <año> › Control de Gastos › <persona> › NN. Mes › <viaje o «Rutina»> › <archivo>

   - Un admin le dice a Toldot UNA carpeta, «Registro»; todo lo demás se usa si existe y se crea si falta (el año, «Control
     de Gastos», la carpeta de la persona la primera vez que rinde, el mes y el viaje). El usuario lo pidió así el 28/11/2026:
     lo menos posible para el admin, y que un año anterior o el del año que viene funcionen sin tocar nada.
   - La carpeta de una persona se reconoce sin fijarse en mayúsculas ni en tildes («Iván» y «Ivan» son la misma) y con
     cualquiera de sus nombres (el de pila, el apodo, el nombre entero); si no hay ninguna, se crea con el primero.
   - Un viaje va en el mes en que EMPIEZA; la rutina, en su mes. El mes y el viaje también se reconocen sin mayúsculas ni tildes.
   - El archivo se llama «D-M-AAAA - Concepto - Actividad.ext». Cada archivo lleva marcado de qué gasto es
     (`appProperties.toldot_gasto`): si la copia se repite (un reintento después de que la base no alcanzó a anotarla),
     no se sube dos veces.

   Dos maneras de guardar el archivo: con la cuenta de servicio (`copiarComprobante`, sirve en una Unidad compartida) o, desde el 30/11/2026, por el
   «puente» (`copiarPorPuente`): un Google Apps Script de la cuenta dueña de «Registro» que crea las carpetas y sube el archivo como esa cuenta. Hace falta
   porque una cuenta de servicio no puede subir archivos a una carpeta común de «Mi unidad» (la primera copia real creó las carpetas y falló al subir).

   Es JavaScript sin nada de Node ni de Deno (como google.mjs y brujula.mjs): se prueba con un
   Drive de mentira en supabase/functions/_pruebas/gastos_drive.mjs.
   ====================================================================== */

// Subir archivos y crear carpetas necesita el permiso de escribir en Drive; la cuenta solo ve lo que se le comparte.
export const ALCANCE_DRIVE = "https://www.googleapis.com/auth/drive";
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const SUBIDA = "https://www.googleapis.com/upload/drive/v3/files";
const CARPETA = "application/vnd.google-apps.folder";
const ID = /^[A-Za-z0-9_-]{10,100}$/;
const GASTO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_PAGINAS = 5;
const MAX_BYTES = 25 * 1024 * 1024;

export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/* ---------- Nombres ---------- */
// Un nombre de carpeta o de archivo: sin las barras ni los caracteres que Drive y los sistemas de archivos no quieren,
// sin espacios de más y con un largo razonable. Lo que queda vacío se llama «Sin nombre».
export function limpiarNombre(texto, max = 100){
  let t = String(texto ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  if(t.length > max) t = t.slice(0, max).trim();
  return t || "Sin nombre";
}
// «09. Septiembre»: así se llaman las doce carpetas de los meses que ya tiene cada persona.
export function nombreDeMes(mes){
  const m = Number(mes);
  if(!Number.isInteger(m) || m < 1 || m > 12) return null;
  return `${String(m).padStart(2, "0")}. ${MESES[m - 1]}`;
}
// «Lugar», o «Lugar - Persona» cuando el viaje es de otra persona (como se ve en las carpetas de hoy).
export function nombreDelViaje(lugar, deQuien){
  const l = limpiarNombre(lugar, 80);
  const q = String(deQuien ?? "").trim();
  return q ? `${l} - ${limpiarNombre(q, 40)}` : l;
}
const EXTENSIONES = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/heic": ".heic", "image/heif": ".heif" };
// «5-9-2026 - Concepto - Actividad.pdf»: el día y el mes sin cero adelante, como en el nombre acordado.
export function nombreDelArchivo({ fecha, concepto, actividad, nombreOriginal, tipo }){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fecha ?? ""));
  const dia = m ? `${Number(m[3])}-${Number(m[2])}-${m[1]}` : "Sin fecha";
  const e = /\.[A-Za-z0-9]{1,8}$/.exec(String(nombreOriginal ?? ""));
  const ext = e ? e[0].toLowerCase() : (EXTENSIONES[String(tipo ?? "").toLowerCase()] || "");
  const act = limpiarNombre(actividad, 60);
  const resto = ` - ${act}`;
  // El concepto se acorta lo justo para que el nombre entero no pase de 150 letras.
  const tope = Math.max(10, 150 - dia.length - 3 - resto.length - ext.length);
  return `${dia} - ${limpiarNombre(concepto, tope)}${resto}${ext}`;
}

/* ---------- A dónde va ---------- */
// De los datos de la rendición, en qué mes va y cómo se llama la carpeta de adentro.
//   rutina: { mesRutina: "AAAA-MM-01" }
//   viaje:  { desde: "AAAA-MM-DD" (o, si falta, la fecha del gasto), lugar, deQuien, destinos (los lugares de un viaje con varios, en orden de fechas), nombreViaje (el nombre a mano) }
// Contesta { anio, mes, carpetaMes, carpetaHoja, actividad } o null si falta de dónde sacar el mes.
// Los nombres de los lugares de un viaje con varios destinos (32-gastos-destinos.sql): se saca lo que todos empiezan igual, pero solo relleno
// (el tipo de actividad y las preposiciones: «Visita a Guayaquil» y «Visita a Montañita» → «Guayaquil» y «Montañita»; «Lima Norte» y «Lima Sur»
// quedan como están), y siempre sobra algo que dice algo. Es el mismo criterio y la misma lista que `sinPrefijoComun` de index.html
// (gastos_viaje_test.mjs los compara).
const RELLENO = new Set(["visita", "visitas", "viaje", "curso", "seminario", "congreso", "reunion", "encuentro", "jornada", "taller", "retiro",
  "a", "al", "de", "del", "en", "la", "el", "los", "las", "con", "para", "visit", "trip", "to", "in", "of", "the", "course", "viagem", "em", "da", "do"]);
export function sinPrefijoComun(nombres){
  const l = nombres.map(n => String(n ?? "").trim()), ps = l.map(n => n.split(/\s+/));
  if(l.length < 2) return l;
  const llano = w => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  let k = 0;
  while(ps.every(p => p.length > k + 1 && llano(p[k]) === llano(ps[0][k])) && RELLENO.has(llano(ps[0][k]))) k++;
  while(k > 0 && ps.some(p => p.slice(k).every(w => RELLENO.has(llano(w))))) k--;
  return k ? ps.map(p => p.slice(k).join(" ")) : l;
}
// «A», «A y B», «A, B y C» (la «y» va siempre en español: así se llaman todas las carpetas). Si no entra en `max` letras, se queda con los
// primeros que entren y dice cuántos quedaron afuera: «A, B y 2 más».
export function unirDestinos(titulos, max = 80){
  const l = sinPrefijoComun((titulos || []).map(x => String(x ?? "").trim()).filter(Boolean));
  if(!l.length) return "";
  const todos = l.length < 2 ? l[0] : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`;
  if(todos.length <= max) return todos;
  for(let k = l.length - 1; k >= 1; k--){
    const c = `${l.slice(0, k).join(", ")} y ${l.length - k} más`;
    if(c.length <= max) return c;
  }
  return limpiarNombre(`${l[0]} y ${l.length - 1} más`, max);
}
// Un viaje con varios destinos: el nombre puesto a mano manda; si no, los lugares juntos; si no (un solo lugar), el lugar.
export function planDeDestino({ rutina, mesRutina, desde, fechaGasto, lugar, deQuien, destinos, nombreViaje }){
  const f = rutina ? mesRutina : (desde || fechaGasto);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f ?? ""));
  if(!m) return null;
  const carpetaMes = nombreDeMes(Number(m[2]));
  if(!carpetaMes) return null;
  const aMano = String(nombreViaje ?? "").trim();
  const unido = !rutina && !aMano && Array.isArray(destinos) && destinos.length >= 2;
  const nombre = aMano || (unido ? unirDestinos(destinos, 80) : lugar);
  const carpetaHoja = rutina ? "Rutina" : nombreDelViaje(nombre, deQuien);
  return { anio: Number(m[1]), mes: Number(m[2]), carpetaMes, carpetaHoja, actividad: rutina ? "Rutina" : unido ? limpiarNombre(unirDestinos(destinos, 60), 60) : limpiarNombre(nombre, 60) };
}

/* ---------- Hablar con Drive ---------- */
const comilla = t => String(t).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
// Para reconocer una carpeta que ya está: sin mayúsculas, sin tildes y con los espacios juntos («Iván» = «ivan»).
export const normalizar = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const mismoNombre = (a, b) => normalizar(a) === normalizar(b);
async function pedir(traer, token, metodo, url, cuerpo, tipo = "application/json"){
  const r = await traer(url, { method: metodo, headers: { Authorization: `Bearer ${token}`, ...(cuerpo !== undefined ? { "Content-Type": tipo } : {}) },
    body: cuerpo === undefined ? undefined : (typeof cuerpo === "string" || cuerpo instanceof Uint8Array ? cuerpo : JSON.stringify(cuerpo)) });
  return { estado: r.status, cuerpo: await r.json().catch(() => ({})) };
}
// Por qué no se pudo, en una palabra que la pantalla explica (nunca lo que dijo Google: puede traer nombres o correos).
// `reintentar`: si vale la pena volver a probar solo (un corte, un límite) o hace falta que alguien arregle algo (un permiso).
export function motivoDe(r){
  const m = String(r && r.cuerpo && r.cuerpo.error && r.cuerpo.error.message || "");
  if(r.estado === 404) return { motivo: "carpeta", reintentar: false };
  if(r.estado === 429 || (r.estado === 403 && /rate|quota|limit/i.test(m))) return { motivo: "limite", reintentar: true };
  if(r.estado === 403) return { motivo: "permiso", reintentar: false };
  if(r.estado === 400) return { motivo: "rechazado", reintentar: false };
  // 401 (el permiso de un rato venció), 5xx y lo demás: un corte de Google, se vuelve a probar solo.
  return { motivo: "google", reintentar: true };
}
class Falla extends Error { constructor(r){ super("drive"); this.r = r; } }
const ok = r => { if(r.estado < 200 || r.estado >= 300) throw new Falla(r); return r.cuerpo; };

const COMUN = { supportsAllDrives: "true", includeItemsFromAllDrives: "true" };
async function listar(traer, token, q, campos){
  const salida = [];
  let pagina = "";
  for(let i = 0; i < MAX_PAGINAS; i++){
    const p = new URLSearchParams({ ...COMUN, q, orderBy: "createdTime", pageSize: "100", fields: `nextPageToken,files(${campos})`, ...(pagina ? { pageToken: pagina } : {}) });
    const c = ok(await pedir(traer, token, "GET", `${DRIVE}?${p}`));
    salida.push(...(c.files || []));
    pagina = c.nextPageToken || "";
    if(!pagina) break;
  }
  return salida;
}
const idValido = id => typeof id === "string" && ID.test(id);

// Las carpetas de adentro de una carpeta (de la más vieja a la más nueva), hasta 500.
export async function carpetasDe(traer, token, padreId){
  if(!idValido(padreId)) throw new Falla({ estado: 400, cuerpo: {} });
  return listar(traer, token, `'${padreId}' in parents and trashed = false and mimeType = '${CARPETA}'`, "id,name,createdTime");
}
// Usa la carpeta que ya está; si no está, la crea. `nombres` son los nombres con los que se reconoce (el primero es con el que se
// crea): se prueba cada uno en orden y se usa la primera carpeta (la más vieja) que se llame así, sin mayúsculas ni tildes. Si dos
// copias a la vez crean la misma, las dos se quedan con la más vieja.
export async function buscarOCrearCarpeta(traer, token, padreId, nombres){
  const lista = (Array.isArray(nombres) ? nombres : [nombres]).map(n => limpiarNombre(n)).filter((n, i, v) => v.findIndex(x => normalizar(x) === normalizar(n)) === i);
  const buscar = async () => {
    const hijas = await carpetasDe(traer, token, padreId);
    for(const n of lista){ const c = hijas.find(h => mismoNombre(h.name, n)); if(c) return c; }
    return null;
  };
  const ya = await buscar();
  if(ya) return { id: ya.id, nombre: String(ya.name), creada: false };
  const c = ok(await pedir(traer, token, "POST", `${DRIVE}?${new URLSearchParams({ ...COMUN, fields: "id" })}`, { name: lista[0], mimeType: CARPETA, parents: [padreId] }));
  const despues = await buscar();
  return { id: despues ? despues.id : c.id, nombre: lista[0], creada: true };
}

// ¿Ese link es de una carpeta donde Toldot puede crear cosas? (para que un admin elija «Control de Gastos» de un año)
export async function comprobarCarpeta(traer, token, id){
  if(!idValido(id)) return { caso: "link" };
  const r = await pedir(traer, token, "GET", `${DRIVE}/${encodeURIComponent(id)}?${new URLSearchParams({ ...COMUN, fields: "id,name,mimeType,trashed,capabilities(canAddChildren)" })}`);
  if(r.estado === 404 || r.estado === 403) return { caso: "sinpermiso" };
  if(r.estado !== 200) return { caso: "google" };
  const c = r.cuerpo;
  if(c.trashed) return { caso: "papelera" };
  if(c.mimeType !== CARPETA) return { caso: "nocarpeta" };
  if(!(c.capabilities && c.capabilities.canAddChildren)) return { caso: "sinpermiso" };
  return { caso: "ok", id: c.id, nombre: String(c.name || "") };
}

/* ---------- Subir el comprobante ---------- */
function multipart(metadatos, tipo, bytes){
  const borde = "toldot" + Math.random().toString(36).slice(2, 12);
  const codificar = s => new TextEncoder().encode(s);
  const a = codificar(`--${borde}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadatos)}\r\n--${borde}\r\nContent-Type: ${tipo}\r\n\r\n`);
  const z = codificar(`\r\n--${borde}--`);
  const todo = new Uint8Array(a.length + bytes.length + z.length);
  todo.set(a, 0); todo.set(bytes, a.length); todo.set(z, a.length + bytes.length);
  return { cuerpo: todo, tipo: `multipart/related; boundary=${borde}` };
}
// Sube el archivo a una carpeta. Si ya hay uno de ese mismo gasto, no sube otro. Si el nombre ya lo usa otro archivo, le suma « (2)», « (3)»…
export async function subirComprobante(traer, token, { padreId, nombre, tipo, bytes, gastoId }){
  if(!idValido(padreId) || !GASTO_ID.test(String(gastoId))) throw new Falla({ estado: 400, cuerpo: {} });
  const yaEsta = await listar(traer, token, `'${padreId}' in parents and trashed = false and appProperties has { key='toldot_gasto' and value='${gastoId}' }`, "id,name");
  if(yaEsta.length) return { id: yaEsta[0].id, nombre: yaEsta[0].name, ya: true };
  const punto = nombre.lastIndexOf(".");
  const base = punto > 0 ? nombre.slice(0, punto) : nombre, ext = punto > 0 ? nombre.slice(punto) : "";
  let final = nombre;
  for(let n = 2; n < 30; n++){
    const hay = await listar(traer, token, `'${padreId}' in parents and trashed = false and name = '${comilla(final)}'`, "id,name");
    if(!hay.some(f => mismoNombre(f.name, final))) break;
    final = `${base} (${n})${ext}`;
  }
  const m = multipart({ name: final, parents: [padreId], appProperties: { toldot_gasto: gastoId } }, tipo || "application/octet-stream", bytes);
  const c = ok(await pedir(traer, token, "POST", `${SUBIDA}?${new URLSearchParams({ uploadType: "multipart", supportsAllDrives: "true", fields: "id,name" })}`, m.cuerpo, m.tipo));
  return { id: c.id, nombre: c.name, ya: false };
}

/* ---------- La copia entera ---------- */
const CONTROL = "Control de Gastos";
// ent: { gastoId, registroId (la carpeta «Registro»), nombres (los de quien cargó el gasto; el primero es con el que se crea su carpeta),
//        destino (planDeDestino), archivo: { nombre, tipo, bytes } }
// Contesta { ok: true, id, ya, creadas: ["año", "control", "persona", "mes", "hoja"] (lo que no estaba) } o { ok: false, motivo, reintentar }.
export async function copiarComprobante(traer, token, ent){
  try{
    if(!idValido(ent.registroId)) return { ok: false, motivo: "sin-registro", reintentar: false };
    if(!ent.destino) return { ok: false, motivo: "sin-fecha", reintentar: false };
    if(!Array.isArray(ent.nombres) || !ent.nombres.some(n => normalizar(n))) return { ok: false, motivo: "sin-nombre", reintentar: false };
    if(!ent.archivo || !(ent.archivo.bytes instanceof Uint8Array) || !ent.archivo.bytes.length) return { ok: false, motivo: "sin-archivo", reintentar: false };
    if(ent.archivo.bytes.length > MAX_BYTES) return { ok: false, motivo: "muy-grande", reintentar: false };
    const anio = await buscarOCrearCarpeta(traer, token, ent.registroId, String(ent.destino.anio));
    const control = await buscarOCrearCarpeta(traer, token, anio.id, CONTROL);
    const persona = await buscarOCrearCarpeta(traer, token, control.id, ent.nombres.filter(n => normalizar(n)));
    const mes = await buscarOCrearCarpeta(traer, token, persona.id, ent.destino.carpetaMes);
    const hoja = await buscarOCrearCarpeta(traer, token, mes.id, ent.destino.carpetaHoja);
    const sub = await subirComprobante(traer, token, { padreId: hoja.id, nombre: ent.archivo.nombre, tipo: ent.archivo.tipo, bytes: ent.archivo.bytes, gastoId: ent.gastoId });
    const creadas = [["año", anio], ["control", control], ["persona", persona], ["mes", mes], ["hoja", hoja]].filter(([, c]) => c.creada).map(([n]) => n);
    return { ok: true, id: sub.id, ya: sub.ya, creadas };
  }catch(e){
    if(e instanceof Falla) return { ok: false, ...motivoDe(e.r) };
    // Un corte de red u otra cosa inesperada: se vuelve a intentar solo. No se devuelve el texto (puede traer nombres).
    return { ok: false, motivo: "google", reintentar: true };
  }
}

/* ---------- El puente (Google Apps Script de la cuenta dueña de «Registro») ---------- */
// La dirección de una aplicación web de Apps Script y nada más (un secreto mal copiado no puede mandar los comprobantes a cualquier lado).
export const PUENTE_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;
// Lo configurado, o null si falta o no parece lo que es.
export function leerPuente(url, clave){
  const u = String(url ?? "").trim(), c = String(clave ?? "").trim();
  return PUENTE_URL.test(u) && c.length >= 20 && c.length <= 200 ? { url: u, clave: c } : null;
}
function aBase64(bytes){
  let t = "";
  for(let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(t);
}
// Lo que contesta el puente cuando algo sale mal (una palabra) → lo que anota la base: [motivo, ¿se reintenta solo?].
const DEL_PUENTE = { clave: ["permiso", false], carpeta: ["carpeta", false], permiso: ["permiso", false], pedido: ["rechazado", false],
  "muy-grande": ["muy-grande", false], ocupado: ["google", true], limite: ["limite", true], google: ["google", true] };
const NIVELES = ["año", "control", "persona", "mes", "hoja"];
// Lo mismo que copiarComprobante (mismas entradas y mismas respuestas), pero el archivo y las carpetas los hace el puente.
export async function copiarPorPuente(traer, puente, ent){
  try{
    if(!idValido(ent.registroId)) return { ok: false, motivo: "sin-registro", reintentar: false };
    if(!ent.destino) return { ok: false, motivo: "sin-fecha", reintentar: false };
    const persona = Array.isArray(ent.nombres) ? ent.nombres.filter(n => normalizar(n)) : [];
    if(!persona.length) return { ok: false, motivo: "sin-nombre", reintentar: false };
    if(!ent.archivo || !(ent.archivo.bytes instanceof Uint8Array) || !ent.archivo.bytes.length) return { ok: false, motivo: "sin-archivo", reintentar: false };
    if(ent.archivo.bytes.length > MAX_BYTES) return { ok: false, motivo: "muy-grande", reintentar: false };
    const ruta = [[String(ent.destino.anio)], [CONTROL], persona, [ent.destino.carpetaMes], [ent.destino.carpetaHoja]];
    const cuerpo = JSON.stringify({ clave: puente.clave, accion: "subir", registro: ent.registroId, ruta, nombre: ent.archivo.nombre, tipo: ent.archivo.tipo || "", gasto: ent.gastoId, datos: aBase64(ent.archivo.bytes) });
    // Apps Script contesta con una redirección: se sigue sola. «text/plain» porque es lo que acepta sin pedir permiso de origen.
    const r = await traer(puente.url, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: cuerpo, signal: AbortSignal.timeout(100_000) });
    const c = await r.json().catch(() => null);
    if(!r.ok || !c || typeof c !== "object") return { ok: false, motivo: "google", reintentar: true };
    if(c.ok !== true){ const [motivo, reintentar] = DEL_PUENTE[c.motivo] || ["google", true]; return { ok: false, motivo, reintentar }; }
    if(!idValido(c.id)) return { ok: false, motivo: "google", reintentar: true };
    const creadas = (Array.isArray(c.creadas) ? c.creadas : []).map(i => NIVELES[i]).filter(Boolean);
    return { ok: true, id: c.id, ya: !!c.ya, creadas };
  }catch(e){
    // Un corte de red, o que Apps Script tardó de más: se vuelve a intentar solo. No se devuelve el texto (puede traer nombres).
    return { ok: false, motivo: "google", reintentar: true };
  }
}

// A dónde iría un comprobante, SIN crear ni subir nada: cada paso del camino con su nombre y si ya existe o se crearía. Cuando
// un paso no existe, los de adentro tampoco (no se les pregunta). Para que un admin mire antes de prender la copia.
// Contesta { ok: true, ruta: [{ nivel, nombre, existe }] } o { ok: false, motivo, reintentar }.
export async function recorrerRuta(traer, token, ent){
  try{
    if(!idValido(ent.registroId)) return { ok: false, motivo: "sin-registro", reintentar: false };
    if(!ent.destino) return { ok: false, motivo: "sin-fecha", reintentar: false };
    const nombresPersona = (ent.nombres || []).filter(n => normalizar(n));
    if(!nombresPersona.length) return { ok: false, motivo: "sin-nombre", reintentar: false };
    const pasos = [["año", [String(ent.destino.anio)]], ["control", [CONTROL]], ["persona", nombresPersona], ["mes", [ent.destino.carpetaMes]], ["hoja", [ent.destino.carpetaHoja]]];
    const ruta = [];
    let padre = ent.registroId;
    for(const [nivel, nombres] of pasos){
      const lista = nombres.map(n => limpiarNombre(n));
      if(padre){
        const hijas = await carpetasDe(traer, token, padre);
        let c = null; for(const n of lista){ c = hijas.find(h => mismoNombre(h.name, n)); if(c) break; }
        ruta.push({ nivel, nombre: c ? String(c.name) : lista[0], existe: !!c });
        padre = c ? c.id : null;
      }else ruta.push({ nivel, nombre: lista[0], existe: false });
    }
    return { ok: true, ruta };
  }catch(e){
    if(e instanceof Falla) return { ok: false, ...motivoDe(e.r) };
    return { ok: false, motivo: "google", reintentar: true };
  }
}
