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

// Usa la carpeta que ya está (la más vieja que se llame así) o la crea con el primer nombre.
function buscarOCrearCarpeta(padre, nombres) {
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
    for (let j = 0; j < hijas.length; j++) if (hijas[j].norma === n) return { carpeta: hijas[j].carpeta, creada: false };
  }
  return { carpeta: padre.createFolder(lista[0]), creada: true };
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
