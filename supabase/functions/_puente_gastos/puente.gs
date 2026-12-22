/* ======================================================================
   Puente de Gastos para Toldot (Google Apps Script)

   Guarda los comprobantes de Gastos en la carpeta «Registro» de Drive COMO SI LOS SUBIERA LA CUENTA DUEÑA DE LA CARPETA.
   Hace falta porque una cuenta de servicio no puede subir archivos a una carpeta común de «Mi unidad» (Google dice que no
   tiene espacio propio), y «Registro» está en la cuenta de Gmail del equipo.

   Cómo se usa: LEEME.md, al lado de este archivo. Se pega entero en script.google.com, con la cuenta dueña de «Registro»,
   y se publica como «Aplicación web» (Ejecutar como: Yo · Quién tiene acceso: Cualquier persona).

   Qué hace (y nada más):
   - Recibe de Toldot (la función `gastos-drive` de Supabase) un pedido con la clave, el camino de carpetas (año › Control
     de Gastos › persona › mes › viaje), el nombre del archivo y el archivo.
   - Usa las carpetas que ya están y crea las que faltan, sin fijarse en mayúsculas ni tildes, siempre adentro de «Registro».
   - Sube el archivo. Si ese gasto ya se subió, no lo sube de nuevo; si el nombre ya existe, le suma « (2)».
   - Una sola copia a la vez (así no se crean carpetas repetidas).
   - Contesta con una palabra cuando algo sale mal; nunca con lo que dijo Google.

   Desde el 3/12/2026 (etapa 3 de Gastos, docs/rendicion-gastos/README.md) también CARGA LA PLANILLA «Rendición de gastos» de cada persona
   (la que está en «Registro › año › Control de Gastos › persona»): la lee, dice en qué fila seguiría y escribe las filas que Toldot le manda
   (planilla_ver, planilla_cargar, planilla_deshacer, planilla_buscar). Con estas reglas, que no se pueden saltear:
   - Solo abre un archivo de Google «Hojas de cálculo» que se llame EXACTAMENTE «Rendición de gastos» y esté adentro de «Registro» (la planilla de sueldos
     que hay en la misma carpeta nunca se abre), o la copia de prueba que hizo ella misma en «Registro › Pruebas de Toldot».
   - En modo «prueba» no toca la planilla de la persona: hace una copia en «Registro › Pruebas de Toldot» y escribe ahí.
   - Solo AGREGA filas al final (después de una fila en blanco) y solo en las columnas que conoce; no pisa nada: si las celdas donde iría una fila ya
     tienen algo escrito, no escribe y avisa. No toca «Cuenta», «Procesado», «Cotización» ni «Subtotal ARS».
   - Cada fila lleva en una columna oculta («Toldot») el ID del gasto: así no se carga dos veces y «Deshacer» borra solo lo que cargó Toldot.
   - Un texto que empiece con «=», «+», «-» o «@» se escribe como texto (nunca como fórmula).
   - Desde el 22/12/2026 (versión 2): si una columna tiene una lista desplegable, escribe la opción de la lista que corresponde («Sí» → «Si»,
     la persona → su nombre en la lista, «Organización» → la opción de la organización, otra persona → «Otro»). Antes de escribir revisa TODAS las
     filas: si alguna tiene algo que una lista estricta no acepta, no escribe nada y dice qué y en qué columna. Y si Google corta a la mitad,
     borra lo que alcanzó a escribir: nunca quedan filas a medias.
   Para esto el programita pide, una vez, el permiso de «Hojas de cálculo de Google» (LEEME.md, «Si ya lo tenías instalado»).

   Propiedades del script (Configuración del proyecto › Propiedades del script). Las carga sola la función `preparar`
   (Ejecutar › preparar, una vez); a mano, serían:
     CLAVE     una clave larga inventada (30 letras y números o más); la misma que se carga en GitHub como GASTOS_PUENTE_CLAVE
     REGISTRO  el ID de la carpeta «Registro» (lo que va después de /folders/ en su link)
   ====================================================================== */

const PREFIJO_GASTO = "toldot_gasto:";
const MAX_BYTES = 25 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID_DRIVE = /^[A-Za-z0-9_-]{10,100}$/;
const TIPO_OK = /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/i;

function salida(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

// Comparar claves sin delatar con el tiempo cuántas letras salieron bien.
function igual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Sin mayúsculas, sin tildes y con los espacios juntos: «Iván» = «ivan».
function normalizar(t) {
  return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

// Un nombre de carpeta o de archivo: sin barras ni caracteres que Drive no quiere, y con un largo razonable.
function limpiarNombre(texto, max) {
  let t = String(texto == null ? "" : texto).normalize("NFC").replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  if (t.length > (max || 100)) t = t.slice(0, max || 100).trim();
  return t || "Sin nombre";
}

// Lo que dijo Drive, en una palabra que Toldot sabe explicar (nunca el texto: puede traer nombres o correos).
function motivoDeError(err) {
  const m = String(err && err.message ? err.message : err);
  if (/too many times|rate limit|quota|limit exceeded|usage limit|storage/i.test(m)) return "limite";
  if (/permission|permiso|access denied|authoriz|not have access/i.test(m)) return "permiso";
  if (/not found|no se encontr|no existe|invalid argument.*id/i.test(m)) return "carpeta";
  return "google";
}

// La carpeta que ya está (la más vieja que se llame así; con el primer nombre que coincida de la lista), o null.
function buscarCarpeta(padre, nombres) {
  const lista = nombres.map(function (n) { return limpiarNombre(n); });
  const hijas = [];
  const it = padre.getFolders();
  while (it.hasNext()) {
    const c = it.next();
    hijas.push({ carpeta: c, norma: normalizar(c.getName()), creada: c.getDateCreated().getTime() });
  }
  hijas.sort(function (a, b) { return a.creada - b.creada; });
  for (let i = 0; i < lista.length; i++) {
    const n = normalizar(lista[i]);
    for (let j = 0; j < hijas.length; j++) if (hijas[j].norma === n) return hijas[j].carpeta;
  }
  return null;
}

// Usa la carpeta que ya está (la más vieja que se llame así) o la crea con el primer nombre.
function buscarOCrearCarpeta(padre, nombres) {
  const hallada = buscarCarpeta(padre, nombres);
  if (hallada) return { carpeta: hallada, creada: false };
  return { carpeta: padre.createFolder(limpiarNombre(nombres[0])), creada: true };
}

// «Nombre.pdf» → «Nombre (2).pdf» si ya hay uno igual en esa carpeta.
function nombreLibre(carpeta, nombre) {
  const usados = {};
  const it = carpeta.getFiles();
  while (it.hasNext()) usados[normalizar(it.next().getName())] = true;
  const punto = nombre.lastIndexOf(".");
  const base = punto > 0 ? nombre.slice(0, punto) : nombre;
  const ext = punto > 0 ? nombre.slice(punto) : "";
  let final = nombre;
  for (let n = 2; usados[normalizar(final)] && n < 30; n++) final = base + " (" + n + ")" + ext;
  return final;
}

function pedidoValido(p) {
  if (!Array.isArray(p.ruta) || p.ruta.length < 1 || p.ruta.length > 8) return false;
  for (let i = 0; i < p.ruta.length; i++) {
    const paso = p.ruta[i];
    if (!Array.isArray(paso) || paso.length < 1 || paso.length > 5) return false;
    for (let j = 0; j < paso.length; j++) if (typeof paso[j] !== "string" || !paso[j].trim() || paso[j].length > 200) return false;
  }
  if (typeof p.nombre !== "string" || !p.nombre.trim() || p.nombre.length > 250) return false;
  if (typeof p.gasto !== "string" || !UUID.test(p.gasto)) return false;
  if (typeof p.datos !== "string" || !p.datos.length) return false;
  return true;
}

function subir(p) {
  const idRegistro = PropertiesService.getScriptProperties().getProperty("REGISTRO") || "";
  if (!ID_DRIVE.test(idRegistro)) return { ok: false, motivo: "carpeta" };
  // Toldot dice a qué «Registro» va el archivo: si no es el de este programita (se cambió la carpeta en Toldot y no acá), no se guarda en otra parte.
  if (p.registro !== idRegistro) return { ok: false, motivo: "carpeta" };
  if (!pedidoValido(p)) return { ok: false, motivo: "pedido" };
  if (p.datos.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) return { ok: false, motivo: "muy-grande" };

  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(60000)) return { ok: false, motivo: "ocupado" };
  try {
    let registro;
    try { registro = DriveApp.getFolderById(idRegistro); } catch (err) { return { ok: false, motivo: "carpeta" }; }

    const creadas = [];
    let actual = registro;
    for (let i = 0; i < p.ruta.length; i++) {
      const r = buscarOCrearCarpeta(actual, p.ruta[i]);
      if (r.creada) creadas.push(i);
      actual = r.carpeta;
    }

    // ¿Ese gasto ya está en esa carpeta? (un reintento después de que Toldot no alcanzó a anotarlo)
    const marca = PREFIJO_GASTO + p.gasto;
    const ya = actual.getFiles();
    while (ya.hasNext()) {
      const f = ya.next();
      if (f.getDescription() === marca) return { ok: true, id: f.getId(), ya: true, creadas: creadas };
    }

    let bytes;
    try { bytes = Utilities.base64Decode(p.datos); } catch (err) { return { ok: false, motivo: "pedido" }; }
    if (!bytes.length) return { ok: false, motivo: "pedido" };
    if (bytes.length > MAX_BYTES) return { ok: false, motivo: "muy-grande" };

    const tipo = TIPO_OK.test(String(p.tipo || "")) ? String(p.tipo).toLowerCase() : "application/octet-stream";
    const nombre = nombreLibre(actual, limpiarNombre(p.nombre, 150));
    const archivo = actual.createFile(Utilities.newBlob(bytes, tipo, nombre));
    archivo.setDescription(marca);
    return { ok: true, id: archivo.getId(), ya: false, creadas: creadas };
  } catch (err) {
    return { ok: false, motivo: motivoDeError(err) };
  } finally {
    cerrojo.releaseLock();
  }
}

/* ======================================================================
   La planilla «Rendición de gastos» (etapa 3)
   ====================================================================== */
const SHEETS = "application/vnd.google-apps.spreadsheet";
const NOMBRE_PLANILLA = "rendicion de gastos";   // normalizado: el nombre EXACTO del archivo, ni más ni menos (la de sueldos tiene otro nombre)
const NOMBRE_CONTROL = "Control de Gastos";
const CARPETA_PRUEBAS = "Pruebas de Toldot";
const PREFIJO_PRUEBA = "toldot_prueba:";
const ETIQUETA_TOLDOT = "Toldot";
const SOLAPA = /^(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|OCT|NOV|DIC)\d\d$/;
const ACTIVIDADES = ["Rutina", "Visita", "Curso", "Seminario"];
const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_FILAS = 200;
const VERSION_PLANILLA = 2;   // la función de Supabase no deja cargar con un puente más viejo (el de antes del 22/12/2026 dejaba filas a medias con las listas)
const PAGOS = ["persona", "organizacion", "otro"];
// Las columnas que Toldot llena, con los títulos con que se las reconoce (sin mayúsculas, tildes ni signos). Las demás no se tocan.
const CAMPOS = [["fecha", ["fecha"]], ["concepto", ["concepto"]], ["actividad", ["actividad"]], ["tipo", ["tipo"]], ["moneda", ["moneda"]], ["monto", ["monto"]],
  ["forma", ["forma de pago"]], ["quien", ["quien pago"]], ["factura", ["factura"]], ["obs", ["observaciones"]]];

// «¿Quién pagó?» → «quien pago»
function etiqueta(t) {
  return normalizar(t).replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

// Un texto que empieza con «=», «+», «-» o «@» no puede entrar como fórmula: se escribe como texto (el apóstrofe no se ve).
function comoTexto(t) {
  const x = String(t == null ? "" : t).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim();
  return /^[=+\-@]/.test(x) ? "'" + x : x;
}

function fechaDeIso(iso) {
  const m = FECHA_ISO.exec(String(iso));
  if (!m) return null;
  const a = Number(m[1]), me = Number(m[2]), d = Number(m[3]);
  const f = new Date(Date.UTC(a, me - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === me - 1 && f.getUTCDate() === d && a >= 2000 && a <= 2100 ? f : null;
}

function filaValida(f) {
  if (!f || typeof f !== "object") return false;
  if (typeof f.id !== "string" || !UUID.test(f.id)) return false;
  if (!fechaDeIso(f.fecha)) return false;
  if (typeof f.concepto !== "string" || !f.concepto.trim() || f.concepto.length > 200) return false;
  if (ACTIVIDADES.indexOf(f.actividad) < 0) return false;
  if (typeof f.tipo !== "string" || !f.tipo.trim() || f.tipo.length > 80) return false;
  if (typeof f.moneda !== "string" || !f.moneda.trim() || f.moneda.length > 8) return false;
  if (typeof f.monto !== "number" || !isFinite(f.monto) || Math.abs(f.monto) >= 1e10) return false;
  if (typeof f.forma !== "string" || f.forma.length > 40) return false;
  if (typeof f.quien !== "string" || f.quien.length > 200) return false;
  if (f.factura !== "Sí" && f.factura !== "No") return false;
  if (typeof f.obs !== "string" || f.obs.length > 1000) return false;
  if (f.pago !== undefined && PAGOS.indexOf(f.pago) < 0) return false;
  return true;
}

function planillaPedidoValido(p, conSolapa) {
  if (typeof p.anio !== "number" || p.anio % 1 !== 0 || p.anio < 2000 || p.anio > 2100) return false;
  if (!Array.isArray(p.persona) || p.persona.length < 1 || p.persona.length > 5) return false;
  for (let i = 0; i < p.persona.length; i++) if (typeof p.persona[i] !== "string" || !p.persona[i].trim() || p.persona[i].length > 200) return false;
  if (conSolapa && (typeof p.solapa !== "string" || !SOLAPA.test(p.solapa))) return false;
  return true;
}

// La carpeta de una persona (Registro › año › Control de Gastos › persona), SIN crear nada: null si falta alguna.
function carpetaDeLaPersona(registro, anio, nombres) {
  const pasos = [[String(anio)], [NOMBRE_CONTROL], nombres];
  let actual = registro;
  for (let i = 0; i < pasos.length; i++) {
    actual = buscarCarpeta(actual, pasos[i]);
    if (!actual) return null;
  }
  return actual;
}

// Las hojas de cálculo de esa carpeta que se llaman EXACTAMENTE «Rendición de gastos».
function planillasDe(carpeta) {
  const halladas = [];
  const it = carpeta.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.getMimeType() === SHEETS && normalizar(f.getName()) === NOMBRE_PLANILLA) halladas.push(f);
  }
  return halladas;
}

// { ok: true, archivo } o { ok: false, motivo: «sin-carpeta» | «sin-planilla» | «varias» }
function ubicarPlanilla(registro, p) {
  const carpeta = carpetaDeLaPersona(registro, p.anio, p.persona);
  if (!carpeta) return { ok: false, motivo: "sin-carpeta" };
  const lista = planillasDe(carpeta);
  if (!lista.length) return { ok: false, motivo: "sin-planilla" };
  if (lista.length > 1) return { ok: false, motivo: "varias" };
  return { ok: true, archivo: lista[0] };
}

// ¿Ese archivo está adentro de «Registro»? (sube por las carpetas madre, hasta 12 niveles)
function estaEnRegistro(archivo, idRegistro) {
  let actuales = [archivo];
  for (let nivel = 0; nivel < 12; nivel++) {
    const siguientes = [];
    for (let i = 0; i < actuales.length; i++) {
      const it = actuales[i].getParents();
      while (it.hasNext()) {
        const padre = it.next();
        if (padre.getId() === idRegistro) return true;
        siguientes.push(padre);
      }
    }
    if (!siguientes.length) return false;
    actuales = siguientes;
  }
  return false;
}

// La copia de prueba de una planilla, en «Registro › Pruebas de Toldot» (se la reconoce por la marca que lleva en la descripción).
// Con crear = false no crea nada: contesta null si todavía no hay.
function copiaDePrueba(registro, original, persona, crear) {
  const hallada = crear ? buscarOCrearCarpeta(registro, [CARPETA_PRUEBAS]).carpeta : buscarCarpeta(registro, [CARPETA_PRUEBAS]);
  if (!hallada) return null;
  const marca = PREFIJO_PRUEBA + original.getId();
  const it = hallada.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.getDescription() === marca) return { archivo: f, creada: false };
  }
  if (!crear) return null;
  const copia = original.makeCopy(limpiarNombre("Prueba de Toldot - " + persona + " - " + original.getName(), 150), hallada);
  copia.setDescription(marca);
  return { archivo: copia, creada: true };
}

function vacio(v) {
  return v === "" || v === null || v === undefined || (typeof v === "string" && !v.trim());
}

// Una fecha de la planilla (de verdad o escrita a mano) como «AAAA-MM-DD», o "".
function fechaComoIso(v, zona) {
  if (Object.prototype.toString.call(v) === "[object Date]") return isNaN(v.getTime()) ? "" : Utilities.formatDate(v, zona, "yyyy-MM-dd");
  const t = String(v == null ? "" : v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
  m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(t);
  return m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : "";
}

function montoComoNumero(v) {
  if (typeof v === "number") return v;
  const n = Number(String(v == null ? "" : v).replace(/[^0-9.\-]/g, ""));
  return isFinite(n) && String(v).trim() ? n : NaN;
}

function claveDeFila(fechaIso, monto, concepto) {
  return fechaIso + "|" + (isNaN(monto) ? "?" : monto.toFixed(2)) + "|" + normalizar(concepto);
}

// Mira una solapa: dónde está la cabecera, en qué columna va cada cosa, cuál es la última fila con datos (por «Fecha» y «Concepto», no por el
// largo de la hoja: una columna con fórmulas en filas vacías la alargaría) y qué hay ya cargado.
// { ok: true, hoja, cabeceraFila, mapa, colToldot, ultima, filaIni, datos, zona, etiquetas } o { ok: false, motivo: «solapa» | «cabecera», … }
function mirarSolapa(ss, nombre) {
  const hoja = ss.getSheetByName(nombre);
  if (!hoja) {
    const nombres = ss.getSheets().map(function (h) { return h.getName(); }).filter(function (n) { return SOLAPA.test(n); });
    return { ok: false, motivo: "solapa", solapas: nombres };
  }
  const ultimaCol = hoja.getLastColumn(), ultimaFila = hoja.getLastRow();
  if (ultimaCol < 1 || ultimaFila < 1) return { ok: false, motivo: "cabecera", faltan: CAMPOS.map(function (c) { return c[0]; }) };
  const tope = Math.min(ultimaFila, 15);
  const primeras = hoja.getRange(1, 1, tope, ultimaCol).getValues();
  let cabeceraFila = 0, mapa = null, etiquetas = null, faltan = null;
  for (let i = 0; i < primeras.length && !cabeceraFila; i++) {
    const et = primeras[i].map(etiqueta);
    const m = {};
    const f = [];
    CAMPOS.forEach(function (c) {
      let col = 0;
      for (let k = 0; k < c[1].length && !col; k++) col = et.indexOf(c[1][k]) + 1;
      if (col) m[c[0]] = col; else f.push(c[0]);
    });
    // Es la cabecera si tiene al menos tres de las columnas conocidas (Fecha, Concepto, Monto…); si le falta alguna, se dice cuál.
    if (Object.keys(m).length >= 3) { cabeceraFila = i + 1; mapa = m; etiquetas = primeras[i]; faltan = f; }
  }
  if (!cabeceraFila) return { ok: false, motivo: "cabecera", faltan: CAMPOS.map(function (c) { return c[0]; }) };
  if (faltan.length) return { ok: false, motivo: "cabecera", faltan: faltan };
  const colToldot = etiquetas.map(etiqueta).indexOf(normalizar(ETIQUETA_TOLDOT)) + 1;
  const filaIni = cabeceraFila + 1;
  const n = ultimaFila - cabeceraFila;
  const datos = n > 0 ? hoja.getRange(filaIni, 1, n, ultimaCol).getValues() : [];
  let ultima = cabeceraFila;
  for (let k = datos.length - 1; k >= 0; k--) {
    if (vacio(datos[k][mapa.fecha - 1]) && vacio(datos[k][mapa.concepto - 1])) continue;
    ultima = filaIni + k;
    break;
  }
  return { ok: true, hoja: hoja, cabeceraFila: cabeceraFila, mapa: mapa, colToldot: colToldot, ultima: ultima, filaIni: filaIni, datos: datos, zona: ss.getSpreadsheetTimeZone(), etiquetas: etiquetas };
}

// En qué fila empezaría lo nuevo: una fila en blanco después de la última con datos (o la primera de abajo de la cabecera si todavía no hay nada).
function filaDeInicio(a) {
  return a.ultima > a.cabeceraFila ? a.ultima + 2 : a.cabeceraFila + 1;
}

// Qué pasaría con cada fila: «nueva», «toldot» (su ID ya está en la columna oculta) o «parecida» (la planilla ya tiene una con la misma fecha, monto y concepto).
function estadosDeFilas(a, filas) {
  const ids = {}, claves = {};
  a.datos.forEach(function (r) {
    if (a.colToldot && !vacio(r[a.colToldot - 1])) ids[String(r[a.colToldot - 1]).trim()] = true;
    if (vacio(r[a.mapa.fecha - 1]) && vacio(r[a.mapa.concepto - 1])) return;
    claves[claveDeFila(fechaComoIso(r[a.mapa.fecha - 1], a.zona), montoComoNumero(r[a.mapa.monto - 1]), r[a.mapa.concepto - 1])] = true;
  });
  return filas.map(function (f) {
    if (ids[f.id]) return "toldot";
    return claves[claveDeFila(f.fecha, Number(f.monto), f.concepto)] ? "parecida" : "nueva";
  });
}

/* ---------- Las listas desplegables de la planilla ---------- */
// Las columnas de texto que pueden tener una lista (la fecha y el monto no se cambian nunca).
const CON_LISTA = ["concepto", "actividad", "tipo", "moneda", "forma", "quien", "factura"];
const MONEDAS = [["usd", "us$", "u$s", "u$d", "dolar", "dolares"], ["ars", "ar$", "$", "peso", "pesos"]];

// Las opciones de una regla de validación, si es una lista (escrita a mano o tomada de unas celdas). null si no es una lista.
function listaDeRegla(g) {
  if (!g) return null;
  const tipo = String(g.getCriteriaType()), v = g.getCriteriaValues() || [];
  let crudas;
  if (tipo === "VALUE_IN_LIST") crudas = v[0] || [];
  else if (tipo === "VALUE_IN_RANGE") crudas = v[0] && v[0].getValues ? [].concat.apply([], v[0].getValues()) : [];
  else return null;
  const opciones = [];
  crudas.forEach(function (x) { const t = String(x == null ? "" : x).trim(); if (t && opciones.indexOf(t) < 0) opciones.push(t); });
  return opciones.length ? { opciones: opciones, estricta: !g.getAllowInvalid() } : null;
}

// Las listas de cada columna que Toldot llena: las de la fila de la que se copia el formato (si hay una con datos, sus listas se copian a las
// nuevas) y las de la primera fila nueva. { campo: [lista, …] }. Si Google no deja leerlas, como si no hubiera: escribir y, si corta, se limpia.
function listasDe(a, desde) {
  const hoja = a.hoja, listas = {};
  try {
    const filas = [];
    if (a.ultima > a.cabeceraFila) filas.push(a.ultima);
    if (desde <= hoja.getMaxRows() && filas.indexOf(desde) < 0) filas.push(desde);
    const ancho = Math.max.apply(null, CON_LISTA.map(function (c) { return a.mapa[c]; }));
    filas.forEach(function (fila) {
      const reglas = hoja.getRange(fila, 1, 1, ancho).getDataValidations()[0] || [];
      CON_LISTA.forEach(function (c) {
        const l = listaDeRegla(reglas[a.mapa[c] - 1]);
        if (l) (listas[c] = listas[c] || []).push(l);
      });
    });
  } catch (err) { return {}; }
  return listas;
}

// La opción de la lista que es ese valor: la misma, sin mayúsculas ni tildes («Sí» → «Si»), la única que empieza igual («Comida» → «Comidas»)
// o, en «Moneda», la misma moneda dicha de otra forma («USD» → «U$S»). "" si ninguna.
function opcionPara(valor, opciones, campo) {
  if (opciones.indexOf(valor) >= 0) return valor;
  const v = etiqueta(valor), vn = normalizar(valor);
  let una = opciones.filter(function (o) { return normalizar(o) === vn || (v && etiqueta(o) === v); });
  if (una.length) return una[0];
  if (campo === "moneda") {
    const grupo = MONEDAS.filter(function (g) { return g.indexOf(vn) >= 0; })[0];
    una = grupo ? opciones.filter(function (o) { return grupo.indexOf(normalizar(o)) >= 0; }) : [];
    if (una.length === 1) return una[0];
  }
  if (v.length >= 3) {
    una = opciones.filter(function (o) { const e = etiqueta(o); return e.length >= 3 && (e.indexOf(v) === 0 || v.indexOf(e) === 0); });
    if (una.length === 1) return una[0];
  }
  return "";
}

// «¿Quién pagó?»: la persona que rinde, la organización u otra persona, con las palabras de la lista de la planilla.
// { valor, otro } («otro»: el nombre de quien pagó, cuando la lista solo tiene «Otro» y se anota en Observaciones), o null si no hay opción.
function opcionDeQuien(f, opciones, persona) {
  const directa = opciones.filter(function (o) { return o === f.quien || normalizar(o) === normalizar(f.quien); })[0];
  if (directa) return { valor: directa };
  const primera = function (t) { return etiqueta(t).split(" ")[0]; };
  const nombres = persona.concat(f.pago === "persona" || !f.pago ? [f.quien] : []);
  const esOtro = function (o) { return /^otr[oa]s?( |$)/.test(etiqueta(o)); };
  const esDeLaPersona = function (o) { return nombres.some(function (n) { return etiqueta(n) === etiqueta(o) || (primera(n) && primera(n) === primera(o)); }); };
  const esLaOrg = function (o) { return /^(la )?(organizacion|empresa|org)$/.test(etiqueta(o)); };
  let pago = f.pago;
  if (!pago) pago = persona.some(function (n) { return normalizar(n) === normalizar(f.quien); }) ? "persona" : /^(la )?organizacion$/.test(etiqueta(f.quien)) ? "organizacion" : "otro";
  let una;
  if (pago === "persona") {
    una = opciones.filter(function (o) { return nombres.some(function (n) { return etiqueta(n) === etiqueta(o); }); });
    if (!una.length) una = opciones.filter(esDeLaPersona);
  } else if (pago === "organizacion") {
    una = opciones.filter(esLaOrg);
    // La lista dice la organización por su nombre o su sigla: es la única opción que no es la persona ni «Otro».
    if (!una.length) una = opciones.filter(function (o) { return !esOtro(o) && !esDeLaPersona(o); });
  } else {
    una = opciones.filter(esOtro);
  }
  if (una.length !== 1) return null;
  const generico = !f.quien || /^otr[oa]s?( |$)/.test(etiqueta(f.quien));
  return { valor: una[0], otro: pago === "otro" && !generico ? f.quien : "" };
}

// Una fila con lo que aceptan las listas de la planilla: { fila (lista para escribir), cambios (solo lo que cambió), problemas ([{ campo, valor, opciones }]) }.
// Una lista que no es estricta («Mostrar advertencia») no frena nada: si no hay una opción que corresponda, se escribe tal cual.
function ajustarFila(f, listas, persona) {
  const fila = {}, cambios = {}, problemas = [];
  Object.keys(f).forEach(function (k) { fila[k] = f[k]; });
  CON_LISTA.forEach(function (c) {
    const ls = listas[c];
    if (!ls || !ls.length || !String(f[c]).trim()) return;   // vacío se puede siempre
    const principal = ls[0];
    let valor = "", otro = "";
    if (c === "quien") { const q = opcionDeQuien(f, principal.opciones, persona); if (q) { valor = q.valor; otro = q.otro; } }
    else valor = opcionPara(f[c], principal.opciones, c);
    // La opción tiene que estar también en las otras listas estrictas de esa columna (la de la fila de arriba y la de la nueva).
    const entra = function (x) { return ls.every(function (l) { return !l.estricta || l.opciones.indexOf(x) >= 0; }); };
    if (valor && entra(valor)) {
      if (valor !== f[c]) { fila[c] = valor; cambios[c] = valor; }
      if (otro) {
        const nota = "Pagó: " + otro;
        fila.obs = (f.obs ? f.obs + "\n" + nota : nota).slice(0, 1000);
        cambios.obs = fila.obs;
      }
    } else if (!entra(f[c])) {
      problemas.push({ campo: c, valor: String(f[c]).slice(0, 80), opciones: principal.opciones.slice(0, 40).map(function (o) { return o.slice(0, 60); }) });
    }
  });
  return { fila: fila, cambios: cambios, problemas: problemas };
}

// Los problemas de todas las filas, juntos por columna y valor: [{ campo, valor, opciones, filas: [índices] }].
function juntarProblemas(ajustadas) {
  const lista = [], porClave = {};
  ajustadas.forEach(function (x, i) {
    x.problemas.forEach(function (p) {
      const k = p.campo + "|" + p.valor;
      if (!porClave[k]) { porClave[k] = { campo: p.campo, valor: p.valor, opciones: p.opciones, filas: [] }; lista.push(porClave[k]); }
      porClave[k].filas.push(i);
    });
  });
  return lista.slice(0, 20);
}

// Abre la planilla que corresponde a un pedido (la de la persona o, en «prueba», su copia). { ok: true, ss, archivo, nombre, copia } o { ok: false, motivo }
// En «prueba» y sin crear (planilla_ver) se mira la copia si ya hay, y si no, la original (es lo que se copiaría).
function abrirPlanilla(registro, p, crear) {
  const ub = ubicarPlanilla(registro, p);
  if (!ub.ok) return ub;
  let archivo = ub.archivo, copia = "no-aplica";
  if (p.modo === "prueba") {
    const c = copiaDePrueba(registro, ub.archivo, p.persona[0], crear);
    if (c) { archivo = c.archivo; copia = c.creada ? "creada" : "existe"; } else copia = "se-crea";
  }
  return { ok: true, ss: SpreadsheetApp.openById(archivo.getId()), archivo: archivo, nombre: archivo.getName(), copia: copia };
}

function abrirRegistro(p) {
  const idRegistro = PropertiesService.getScriptProperties().getProperty("REGISTRO") || "";
  if (!ID_DRIVE.test(idRegistro) || p.registro !== idRegistro) return null;
  try { return { id: idRegistro, carpeta: DriveApp.getFolderById(idRegistro) }; } catch (err) { return null; }
}

function planillaVer(p) {
  const reg = abrirRegistro(p);
  if (!reg) return { ok: false, motivo: "carpeta" };
  if (p.modo !== "prueba" && p.modo !== "real") return { ok: false, motivo: "pedido" };
  if (!planillaPedidoValido(p, true) || !Array.isArray(p.filas) || p.filas.length > MAX_FILAS) return { ok: false, motivo: "pedido" };
  for (let i = 0; i < p.filas.length; i++) if (!filaValida(p.filas[i])) return { ok: false, motivo: "pedido" };
  try {
    const ab = abrirPlanilla(reg.carpeta, p, false);
    if (!ab.ok) return ab;
    const a = mirarSolapa(ab.ss, p.solapa);
    if (!a.ok) return a;
    const hasta = Math.max.apply(null, [1].concat(Object.keys(a.mapa).map(function (k) { return a.mapa[k]; })));
    const desde = filaDeInicio(a), listas = listasDe(a, desde);
    const ajustadas = p.filas.map(function (f) { return ajustarFila(f, listas, p.persona); });
    return { ok: true, version: VERSION_PLANILLA, nombre: ab.nombre, copia: ab.copia, cabecera: a.etiquetas.slice(0, hasta).map(function (e) { return String(e == null ? "" : e).trim(); }),
      columnas: a.mapa, ultima: a.ultima, desde: desde, estados: estadosDeFilas(a, p.filas),
      ajustes: ajustadas.map(function (x) { return Object.keys(x.cambios).length ? x.cambios : null; }), problemas: juntarProblemas(ajustadas) };
  } catch (err) {
    return { ok: false, motivo: motivoDeError(err) };
  }
}

function planillaCargar(p) {
  const reg = abrirRegistro(p);
  if (!reg) return { ok: false, motivo: "carpeta" };
  if (p.modo !== "prueba" && p.modo !== "real") return { ok: false, motivo: "pedido" };
  if (!planillaPedidoValido(p, true) || !Array.isArray(p.filas) || !p.filas.length || p.filas.length > MAX_FILAS) return { ok: false, motivo: "pedido" };
  for (let i = 0; i < p.filas.length; i++) if (!filaValida(p.filas[i])) return { ok: false, motivo: "pedido" };

  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(60000)) return { ok: false, motivo: "ocupado" };
  try {
    const ab = abrirPlanilla(reg.carpeta, p, true);
    if (!ab.ok) return ab;
    const a = mirarSolapa(ab.ss, p.solapa);
    if (!a.ok) return a;
    // Lo que ya está cargado (un reintento después de que Toldot no alcanzó a anotarlo) no se escribe otra vez.
    const estados = estadosDeFilas(a, p.filas);
    const nuevas = p.filas.filter(function (f, i) { return estados[i] !== "toldot"; });
    const saltadas = p.filas.length - nuevas.length;
    const hoja = a.hoja;
    if (!nuevas.length) return { ok: true, planilla: ab.archivo.getId(), nombre: ab.nombre, copia: ab.copia, solapa: p.solapa, desde: 0, hasta: 0, n: 0, saltadas: saltadas, escritas: [] };

    const desde = filaDeInicio(a), n = nuevas.length, hasta = desde + n - 1;
    // Que las celdas de esas filas estén vacías: no se pisa nada (por ejemplo, una fila de totales debajo de los datos).
    const columnas = Object.keys(a.mapa).map(function (k) { return a.mapa[k]; }).concat(a.colToldot ? [a.colToldot] : []);
    if (hoja.getMaxRows() >= desde) {
      const tope = Math.min(hasta, hoja.getMaxRows());
      for (let i = 0; i < columnas.length; i++) {
        const celdas = hoja.getRange(desde, columnas[i], tope - desde + 1, 1).getValues();
        for (let k = 0; k < celdas.length; k++) if (!vacio(celdas[k][0])) return { ok: false, motivo: "filas-ocupadas" };
      }
    }
    // Lo que aceptan las listas desplegables, para TODAS las filas, antes de tocar nada: si una no entra, no se escribe ninguna.
    const listas = listasDe(a, desde);
    const ajustadas = nuevas.map(function (f) { return ajustarFila(f, listas, p.persona); });
    const problemas = juntarProblemas(ajustadas);
    if (problemas.length) return { ok: false, motivo: "lista", problemas: problemas };
    const filas = ajustadas.map(function (x) { return x.fila; });

    let colToldot = a.colToldot, escribiendo = false;
    try {
      if (!colToldot) {
        colToldot = hoja.getLastColumn() + 1;
        if (hoja.getMaxColumns() < colToldot) hoja.insertColumnsAfter(hoja.getMaxColumns(), colToldot - hoja.getMaxColumns());
        hoja.getRange(a.cabeceraFila, colToldot).setValue(ETIQUETA_TOLDOT);
        hoja.hideColumns(colToldot);
      }
      if (hoja.getMaxRows() < hasta) hoja.insertRowsAfter(hoja.getMaxRows(), hasta - hoja.getMaxRows());
      // Que se vean como las de arriba (formato y validaciones de la última fila con datos).
      if (a.ultima > a.cabeceraFila) {
        const ancho = Math.max(hoja.getLastColumn(), colToldot);
        hoja.getRange(a.ultima, 1, 1, ancho).copyTo(hoja.getRange(desde, 1, n, ancho), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      }
      const valor = {
        fecha: function (f) { return Utilities.parseDate(f.fecha, a.zona, "yyyy-MM-dd"); }, monto: function (f) { return f.monto; },
      };
      escribiendo = true;
      CAMPOS.forEach(function (c) {
        hoja.getRange(desde, a.mapa[c[0]], n, 1).setValues(filas.map(function (f) { return [valor[c[0]] ? valor[c[0]](f) : comoTexto(f[c[0]])]; }));
      });
      hoja.getRange(desde, colToldot, n, 1).setValues(filas.map(function (f) { return [f.id]; }));
      SpreadsheetApp.flush();
    } catch (err) {
      // Google cortó a la mitad (una regla que no se pudo prever, un corte): se borra lo que se alcanzó a escribir en esas filas, que estaban vacías.
      if (escribiendo) {
        try {
          CAMPOS.map(function (c) { return a.mapa[c[0]]; }).concat([colToldot]).forEach(function (col) { hoja.getRange(desde, col, n, 1).clearContent(); });
          SpreadsheetApp.flush();
        } catch (err2) { Logger.log("No se pudo limpiar: " + err2); }
      }
      return { ok: false, motivo: /validation|validaci|valida[çc]/i.test(String(err && err.message ? err.message : err)) ? "lista" : motivoDeError(err) };
    }
    return { ok: true, planilla: ab.archivo.getId(), nombre: ab.nombre, copia: ab.copia, solapa: p.solapa, desde: desde, hasta: hasta, n: n, saltadas: saltadas,
      escritas: nuevas.map(function (f) { return f.id; }) };
  } catch (err) {
    return { ok: false, motivo: motivoDeError(err) };
  } finally {
    cerrojo.releaseLock();
  }
}

// Borra de una planilla (la que Toldot anotó) las filas que cargó, y la fila en blanco que las separaba si queda sola. Solo toca filas con el ID de esos gastos.
function planillaDeshacer(p) {
  const reg = abrirRegistro(p);
  if (!reg) return { ok: false, motivo: "carpeta" };
  if (typeof p.planilla !== "string" || !ID_DRIVE.test(p.planilla) || typeof p.solapa !== "string" || !SOLAPA.test(p.solapa)) return { ok: false, motivo: "pedido" };
  if (!Array.isArray(p.ids) || !p.ids.length || p.ids.length > MAX_FILAS) return { ok: false, motivo: "pedido" };
  const buscados = {};
  for (let i = 0; i < p.ids.length; i++) { if (typeof p.ids[i] !== "string" || !UUID.test(p.ids[i])) return { ok: false, motivo: "pedido" }; buscados[p.ids[i]] = true; }

  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(60000)) return { ok: false, motivo: "ocupado" };
  try {
    let archivo;
    try { archivo = DriveApp.getFileById(p.planilla); } catch (err) { return { ok: false, motivo: "carpeta" }; }
    // Solo una planilla de «Registro»: la «Rendición de gastos» de una persona o la copia de prueba que hizo este mismo programita.
    const esPlanilla = archivo.getMimeType() === SHEETS && (normalizar(archivo.getName()) === NOMBRE_PLANILLA || String(archivo.getDescription()).indexOf(PREFIJO_PRUEBA) === 0);
    if (!esPlanilla || !estaEnRegistro(archivo, reg.id)) return { ok: false, motivo: "carpeta" };
    const a = mirarSolapa(SpreadsheetApp.openById(p.planilla), p.solapa);
    if (!a.ok) return a;
    if (!a.colToldot) return { ok: true, borradas: 0 };

    const filas = [];   // número de fila de cada gasto cargado por Toldot, de arriba hacia abajo
    a.datos.forEach(function (r, k) { if (buscados[String(r[a.colToldot - 1]).trim()]) filas.push(a.filaIni + k); });
    if (!filas.length) return { ok: true, borradas: 0 };
    const enBlanco = function (fila) {
      const r = a.datos[fila - a.filaIni];
      return !r || (vacio(r[a.mapa.fecha - 1]) && vacio(r[a.mapa.concepto - 1]));
    };
    // Una tanda de filas seguidas se lleva también la fila en blanco de arriba si, sin ella, quedarían dos en blanco juntas (o una sola al final).
    const borrar = {};
    filas.forEach(function (f) { borrar[f] = true; });
    filas.forEach(function (f) {
      if (borrar[f - 1] || f - 1 <= a.cabeceraFila || !enBlanco(f - 1)) return;
      let fin = f;
      while (borrar[fin + 1]) fin++;
      if (fin + 1 > a.ultima || enBlanco(fin + 1)) borrar[f - 1] = true;
    });
    const lista = Object.keys(borrar).map(Number).sort(function (x, y) { return y - x; });
    // De abajo hacia arriba, de a tandas: las filas de arriba no se mueven mientras se borran las de abajo.
    let i = 0;
    while (i < lista.length) {
      let j = i;
      while (j + 1 < lista.length && lista[j + 1] === lista[j] - 1) j++;
      a.hoja.deleteRows(lista[j], lista[i] - lista[j] + 1);
      i = j + 1;
    }
    SpreadsheetApp.flush();
    return { ok: true, borradas: filas.length };
  } catch (err) {
    return { ok: false, motivo: motivoDeError(err) };
  } finally {
    cerrojo.releaseLock();
  }
}

// Para cada persona: ¿está su planilla? Sin crear ni escribir nada (para «Planillas encontradas» en Administración).
function planillaBuscar(p) {
  const reg = abrirRegistro(p);
  if (!reg) return { ok: false, motivo: "carpeta" };
  if (typeof p.anio !== "number" || p.anio % 1 !== 0 || p.anio < 2000 || p.anio > 2100 || !Array.isArray(p.personas) || !p.personas.length || p.personas.length > 100) return { ok: false, motivo: "pedido" };
  for (let i = 0; i < p.personas.length; i++) if (!planillaPedidoValido({ anio: p.anio, persona: p.personas[i] }, false)) return { ok: false, motivo: "pedido" };
  try {
    return { ok: true, resultados: p.personas.map(function (nombres) {
      const carpeta = carpetaDeLaPersona(reg.carpeta, p.anio, nombres);
      if (!carpeta) return { estado: "sin-carpeta" };
      const lista = planillasDe(carpeta);
      if (!lista.length) return { estado: "falta" };
      if (lista.length > 1) return { estado: "varias" };
      try {
        const solapas = SpreadsheetApp.openById(lista[0].getId()).getSheets().map(function (h) { return h.getName(); }).filter(function (n) { return SOLAPA.test(n); });
        return { estado: "ok", solapas: solapas };
      } catch (err) { return { estado: "ilegible" }; }
    }) };
  } catch (err) {
    return { ok: false, motivo: motivoDeError(err) };
  }
}

function doPost(e) {
  let p;
  try { p = JSON.parse(e && e.postData && e.postData.contents); } catch (err) { return salida({ ok: false, motivo: "pedido" }); }
  if (!p || typeof p !== "object") return salida({ ok: false, motivo: "pedido" });

  const clave = PropertiesService.getScriptProperties().getProperty("CLAVE") || "";
  if (clave.length < 20 || !igual(String(p.clave || ""), clave)) return salida({ ok: false, motivo: "clave" });

  if (p.accion === "ping") {
    const idRegistro = PropertiesService.getScriptProperties().getProperty("REGISTRO") || "";
    try { DriveApp.getFolderById(idRegistro); return salida({ ok: true }); } catch (err) { return salida({ ok: false, motivo: "carpeta" }); }
  }
  if (p.accion === "subir") return salida(subir(p));
  if (p.accion === "planilla_ver") return salida(planillaVer(p));
  if (p.accion === "planilla_cargar") return salida(planillaCargar(p));
  if (p.accion === "planilla_deshacer") return salida(planillaDeshacer(p));
  if (p.accion === "planilla_buscar") return salida(planillaBuscar(p));
  return salida({ ok: false, motivo: "pedido" });
}

// Nadie entra por una dirección en el navegador.
function doGet() {
  return salida({ ok: false, motivo: "pedido" });
}

// Las carpetas que se llaman así (sin fijarse en mayúsculas ni tildes) adentro de otra.
function carpetasLlamadas(padre, nombre) {
  const buscado = normalizar(nombre);
  const halladas = [];
  const it = padre.getFolders();
  while (it.hasNext()) {
    const c = it.next();
    if (normalizar(c.getName()) === buscado) halladas.push(c);
  }
  return halladas;
}

// Para correr UNA vez a mano desde el editor (Ejecutar › preparar), con la cuenta dueña de «LatAm»: inventa la clave y encuentra sola
// la carpeta «Registro» (Mi unidad › LatAm › Registro). Lo que ya estaba cargado no se pisa (salvo una clave demasiado corta).
// Al final muestra la clave, para copiarla a GitHub (GASTOS_PUENTE_CLAVE): solo la ve quien puede editar este script.
function preparar() {
  const props = PropertiesService.getScriptProperties();
  let clave = props.getProperty("CLAVE") || "";
  if (clave.length < 30) {
    clave = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    props.setProperty("CLAVE", clave);
    Logger.log("✓ CLAVE: la inventé y quedó guardada acá");
  } else {
    Logger.log("✓ CLAVE: ya estaba guardada");
  }

  if (ID_DRIVE.test(props.getProperty("REGISTRO") || "")) {
    Logger.log("✓ REGISTRO: ya estaba cargada");
  } else {
    let latam = [];
    let registro = [];
    try {
      latam = carpetasLlamadas(DriveApp.getRootFolder(), "LatAm");
      if (latam.length === 1) registro = carpetasLlamadas(latam[0], "Registro");
    } catch (err) { /* se dice abajo */ }
    if (latam.length === 1 && registro.length === 1) {
      props.setProperty("REGISTRO", registro[0].getId());
      Logger.log("✓ REGISTRO: encontré «LatAm › Registro» y la guardé");
    } else {
      if (!latam.length) Logger.log("✗ REGISTRO: esta cuenta no tiene una carpeta «LatAm» en Mi unidad (¿entraste con la cuenta dueña de «LatAm»?)");
      else if (latam.length > 1) Logger.log("✗ REGISTRO: hay más de una carpeta «LatAm» en Mi unidad; hay que cargar REGISTRO a mano (Configuración del proyecto › Propiedades del script)");
      else if (!registro.length) Logger.log("✗ REGISTRO: «LatAm» no tiene una carpeta «Registro» adentro");
      else Logger.log("✗ REGISTRO: «LatAm» tiene más de una carpeta «Registro»; hay que cargar REGISTRO a mano (Configuración del proyecto › Propiedades del script)");
      return;
    }
  }

  Logger.log("Esta es la clave. Copiala y cargala en GitHub como GASTOS_PUENTE_CLAVE (no se la pases a nadie por chat):");
  Logger.log(clave);
}

// Para correr a mano desde el editor (Ejecutar › revisar), también después de publicar: dice si está todo bien puesto. No muestra la clave.
function revisar() {
  const props = PropertiesService.getScriptProperties();
  const clave = props.getProperty("CLAVE") || "";
  const idRegistro = props.getProperty("REGISTRO") || "";
  Logger.log(clave.length >= 30 ? "✓ CLAVE: cargada (" + clave.length + " caracteres)" : "✗ CLAVE: falta o es corta (hacen falta 30 caracteres o más)");
  if (!ID_DRIVE.test(idRegistro)) { Logger.log("✗ REGISTRO: falta o no parece el ID de una carpeta"); return; }
  try {
    const c = DriveApp.getFolderById(idRegistro);
    Logger.log("✓ REGISTRO: encontré la carpeta «" + c.getName() + "»");
  } catch (err) {
    Logger.log("✗ REGISTRO: esta cuenta no encuentra esa carpeta (¿es la cuenta dueña de «Registro»?)");
  }
}
