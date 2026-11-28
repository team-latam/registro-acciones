/* ======================================================================
   La copia de los comprobantes de Gastos a Drive (supabase/functions/_compartido/gastos_drive.mjs):
   cómo se llaman las carpetas y el archivo, a qué carpeta va cada uno, y que se use lo que ya
   existe y se cree solo lo que falta. Todo contra un Drive de mentira (que sabe listar,
   crear carpetas y subir archivos) y con nombres inventados.
   ====================================================================== */
import {
  limpiarNombre, nombreDeMes, nombreDelViaje, nombreDelArchivo, planDeDestino, motivoDe,
  carpetasDe, buscarOCrearCarpeta, subirComprobante, comprobarCarpeta, copiarComprobante, MESES,
} from "../_compartido/gastos_drive.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

/* ---------- Nombres ---------- */
eq("limpiar: las barras y los dos puntos no van", limpiarNombre("a/b\\c:d*e?f\"g<h>i|j"), "a b c d e f g h i j");
eq("limpiar: espacios de más y de los costados", limpiarNombre("   Taxi   al   aeropuerto  "), "Taxi al aeropuerto");
eq("limpiar: saltos de línea y tabulaciones", limpiarNombre("uno\ndos\ttres"), "uno dos tres");
eq("limpiar: vacío, solo espacios o ausente es «Sin nombre»", [limpiarNombre(""), limpiarNombre("   "), limpiarNombre(null), limpiarNombre(undefined), limpiarNombre("///")], ["Sin nombre", "Sin nombre", "Sin nombre", "Sin nombre", "Sin nombre"]);
eq("limpiar: las tildes se conservan", limpiarNombre("São Paulo, Neuquén"), "São Paulo, Neuquén");
eq("limpiar: una «e» con tilde armada con dos signos queda como una sola letra", limpiarNombre("Café").length, 4);
eq("limpiar: se corta al largo pedido, sin espacio al final", limpiarNombre("abcde fghij", 6), "abcde");
eq("limpiar: el largo justo no se corta", limpiarNombre("abcdef", 6), "abcdef");

eq("mes: los doce con su cero y su nombre", Array.from({ length: 12 }, (_, i) => nombreDeMes(i + 1)),
  ["01. Enero", "02. Febrero", "03. Marzo", "04. Abril", "05. Mayo", "06. Junio", "07. Julio", "08. Agosto", "09. Septiembre", "10. Octubre", "11. Noviembre", "12. Diciembre"]);
eq("mes: fuera de 1 a 12 no hay carpeta", [nombreDeMes(0), nombreDeMes(13), nombreDeMes(-1), nombreDeMes(1.5), nombreDeMes("x"), nombreDeMes(null)], [null, null, null, null, null, null]);
eq("mes: llegan como texto también", nombreDeMes("09"), "09. Septiembre");
eq("mes: hay doce nombres", MESES.length, 12);

eq("viaje: solo el lugar", nombreDelViaje("La Paz", null), "La Paz");
eq("viaje: de otra persona, «Lugar - Persona»", nombreDelViaje("Chile", "Persona B"), "Chile - Persona B");
eq("viaje: una persona vacía o en blanco es solo el lugar", [nombreDelViaje("Chile", ""), nombreDelViaje("Chile", "   "), nombreDelViaje("Chile", undefined)], ["Chile", "Chile", "Chile"]);
eq("viaje: sin lugar es «Sin nombre»", nombreDelViaje("", null), "Sin nombre");
eq("viaje: las barras del lugar no rompen la carpeta", nombreDelViaje("Buenos Aires / Rosario", null), "Buenos Aires Rosario");
eq("viaje: lugar de más de 80 letras se corta", nombreDelViaje("x".repeat(100), null).length, 80);
eq("viaje: la persona de más de 40 letras se corta", nombreDelViaje("Chile", "y".repeat(60)), "Chile - " + "y".repeat(40));

eq("archivo: el nombre acordado, con el día y el mes sin cero", nombreDelArchivo({ fecha: "2026-09-05", concepto: "Taxi", actividad: "Curazao", nombreOriginal: "IMG_1.PDF" }), "5-9-2026 - Taxi - Curazao.pdf");
eq("archivo: un día de dos cifras", nombreDelArchivo({ fecha: "2026-11-25", concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "25-11-2026 - Cena - Rutina.jpg");
eq("archivo: sin fecha", nombreDelArchivo({ fecha: null, concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "Sin fecha - Cena - Rutina.jpg");
eq("archivo: una fecha mal escrita también es «Sin fecha»", nombreDelArchivo({ fecha: "5/9/2026", concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "Sin fecha - Cena - Rutina.jpg");
eq("archivo: la extensión sale del tipo si el nombre no la trae", nombreDelArchivo({ fecha: "2026-09-05", concepto: "Taxi", actividad: "X", nombreOriginal: "foto", tipo: "image/png" }), "5-9-2026 - Taxi - X.png");
eq("archivo: cada tipo conocido", ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].map(t => nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "sin", tipo: t })),
  ["2-1-2026 - c - a.pdf", "2-1-2026 - c - a.jpg", "2-1-2026 - c - a.png", "2-1-2026 - c - a.webp", "2-1-2026 - c - a.heic", "2-1-2026 - c - a.heif"]);
eq("archivo: un tipo desconocido y sin extensión queda sin extensión", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "sin", tipo: "text/plain" }), "2-1-2026 - c - a");
eq("archivo: la extensión del nombre original gana al tipo y va en minúscula", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "x.JPEG", tipo: "application/pdf" }), "2-1-2026 - c - a.jpeg");
eq("archivo: una «extensión» demasiado larga no se toma", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "x.estoesmuylargo", tipo: "image/png" }), "2-1-2026 - c - a.png");
eq("archivo: las barras del concepto no lo parten", nombreDelArchivo({ fecha: "2026-01-02", concepto: "Taxi/Uber", actividad: "a", nombreOriginal: "x.pdf" }), "2-1-2026 - Taxi Uber - a.pdf");
{
  const n = nombreDelArchivo({ fecha: "2026-01-02", concepto: "z".repeat(400), actividad: "Rutina", nombreOriginal: "x.pdf" });
  eq("archivo: con un concepto larguísimo el nombre no pasa de 150 letras", n.length <= 150, true);
  eq("archivo: …y conserva la fecha, la actividad y la extensión", [n.startsWith("2-1-2026 - z"), n.endsWith(" - Rutina.pdf")], [true, true]);
}
eq("archivo: la actividad se limpia y se corta a 60", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a".repeat(90) + "/", nombreOriginal: "x.pdf" }), "2-1-2026 - c - " + "a".repeat(60) + ".pdf");

/* ---------- A dónde va ---------- */
eq("destino: la rutina va en su mes", planDeDestino({ rutina: true, mesRutina: "2026-09-01", fechaGasto: "2026-10-03" }),
  { anio: 2026, mes: 9, carpetaMes: "09. Septiembre", carpetaHoja: "Rutina", actividad: "Rutina" });
eq("destino: un viaje va en el mes en que EMPIEZA, no en el de cada gasto", planDeDestino({ rutina: false, desde: "2026-03-28", fechaGasto: "2026-04-02", lugar: "La Paz" }),
  { anio: 2026, mes: 3, carpetaMes: "03. Marzo", carpetaHoja: "La Paz", actividad: "La Paz" });
eq("destino: un viaje que cruza de año va en el año en que empieza", planDeDestino({ rutina: false, desde: "2026-12-29", fechaGasto: "2027-01-03", lugar: "Quito" }).anio, 2026);
eq("destino: sin fecha de inicio se usa la del gasto", planDeDestino({ rutina: false, desde: null, fechaGasto: "2026-05-10", lugar: "Lima" }),
  { anio: 2026, mes: 5, carpetaMes: "05. Mayo", carpetaHoja: "Lima", actividad: "Lima" });
eq("destino: un viaje de otra persona lleva su nombre en la carpeta pero no en el archivo", planDeDestino({ rutina: false, desde: "2026-03-09", lugar: "Chile", deQuien: "Persona B" }),
  { anio: 2026, mes: 3, carpetaMes: "03. Marzo", carpetaHoja: "Chile - Persona B", actividad: "Chile" });
eq("destino: sin ninguna fecha, no se puede ubicar", planDeDestino({ rutina: false, lugar: "Lima" }), null);
eq("destino: la rutina sin su mes, no se puede ubicar (no se usa la fecha del gasto)", planDeDestino({ rutina: true, mesRutina: null, fechaGasto: "2026-05-10" }), null);
eq("destino: un mes que no existe, no", planDeDestino({ rutina: true, mesRutina: "2026-13-01" }), null);
eq("destino: una fecha mal escrita, no", planDeDestino({ rutina: false, desde: "marzo", lugar: "Lima" }), null);
eq("destino: un viaje sin lugar va a «Sin nombre»", planDeDestino({ rutina: false, desde: "2026-02-01", lugar: "" }).carpetaHoja, "Sin nombre");

/* ---------- Un Drive de mentira ---------- */
const TOKEN = "token-de-prueba";
const ANIO = "ControlDeGastos2026Ab", PERSONA = "CarpetaPersonaAAAA", OTRA_RAIZ = "OtraRaizDeDriveXYZ";
const GASTO = "11111111-2222-3333-4444-555555555555", GASTO2 = "66666666-7777-8888-9999-000000000000", GASTO3 = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const CARPETA = "application/vnd.google-apps.folder";
function drive({ pagina = 100 } = {}){
  const d = { archivos: new Map(), llamadas: [], fallas: [], n: 0, tiempo: 0, trasCrear: null };
  const nuevo = (nombre, tipo, padres, extra = {}) => { const id = "Id" + String(++d.n).padStart(3, "0") + "AbCdEfGhIj"; const a = { id, name: nombre, mimeType: tipo, parents: padres, createdTime: String(++d.tiempo).padStart(6, "0"), trashed: false, appProperties: {}, ...extra }; d.archivos.set(id, a); return a; };
  d.carpeta = (nombre, padre) => nuevo(nombre, CARPETA, [padre]);
  d.archivo = (nombre, padre, extra) => nuevo(nombre, "application/pdf", [padre], extra);
  d.hijos = padre => [...d.archivos.values()].filter(a => a.parents.includes(padre) && !a.trashed);
  d.nombres = padre => d.hijos(padre).map(a => a.name);
  d.raices = [ANIO, OTRA_RAIZ];
  const desescapar = t => t.replace(/\\'/g, "'").replace(/\\\\/g, "\\");
  d.fetch = async (url, init = {}) => {
    const u = new URL(url), metodo = init.method || "GET";
    d.llamadas.push({ metodo, ruta: u.pathname, q: u.searchParams.get("q"), todos: u.searchParams.get("supportsAllDrives"), incluye: u.searchParams.get("includeItemsFromAllDrives"), auth: init.headers && init.headers.Authorization, tipo: init.headers && init.headers["Content-Type"] });
    const falla = d.fallas.find(f => f.cuando(metodo, u));
    if(falla){ if(falla.una) d.fallas.splice(d.fallas.indexOf(falla), 1); if(falla.cortar) throw new Error("se cayó la red de Ana Pérez <ana@example.org>"); return resp(falla.estado, falla.cuerpo || {}); }
    if(metodo === "GET" && u.pathname === "/drive/v3/files"){
      const q = u.searchParams.get("q") || "";
      const padre = (/'([^']+)' in parents/.exec(q) || [])[1];
      const soloCarpetas = q.includes(`mimeType = '${CARPETA}'`);
      const nom = /name = '((?:[^'\\]|\\.)*)'/.exec(q); // «name contains» no se usa más
      const marca = /appProperties has \{ key='([^']+)' and value='([^']+)' \}/.exec(q);
      let r = [...d.archivos.values()].filter(a => (!padre || a.parents.includes(padre)));
      if(q.includes("trashed = false")) r = r.filter(a => !a.trashed);
      if(q.includes("trashed = true")) r = r.filter(a => a.trashed);
      if(soloCarpetas) r = r.filter(a => a.mimeType === CARPETA);
      if(nom) r = r.filter(a => a.name.toLowerCase() === desescapar(nom[1]).toLowerCase());
      if(marca) r = r.filter(a => a.appProperties[marca[1]] === marca[2]);
      r.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
      const desde = Number(u.searchParams.get("pageToken") || 0), tam = Math.min(Number(u.searchParams.get("pageSize") || 100), pagina);
      const files = r.slice(desde, desde + tam).map(a => ({ id: a.id, name: a.name, createdTime: a.createdTime }));
      return resp(200, { files, ...(desde + tam < r.length ? { nextPageToken: String(desde + tam) } : {}) });
    }
    const unoSolo = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
    if(metodo === "GET" && unoSolo){
      const a = d.archivos.get(unoSolo[1]) || (d.raices.includes(unoSolo[1]) ? d.raizDe && d.raizDe(unoSolo[1]) : null);
      return a ? resp(200, { id: a.id, name: a.name, mimeType: a.mimeType, trashed: a.trashed, capabilities: a.capabilities || { canAddChildren: true } }) : resp(404, { error: { message: "File not found" } });
    }
    if(metodo === "POST" && u.pathname === "/drive/v3/files"){
      const c = JSON.parse(init.body);
      if(![...d.archivos.keys(), ...d.raices].includes(c.parents[0])) return resp(404, { error: { message: "File not found" } });
      const a = d.carpeta(c.name, c.parents[0]);
      if(d.trasCrear) d.trasCrear(a);
      return resp(200, { id: a.id });
    }
    if(metodo === "POST" && u.pathname === "/upload/drive/v3/files"){
      const texto = Buffer.from(init.body).toString("latin1");
      const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n--/s.exec(texto)[1]);
      const inicio = texto.indexOf("\r\n\r\n", texto.indexOf("\r\n\r\n") + 4) + 4, fin = texto.lastIndexOf("\r\n--");
      const a = d.archivo(meta.name, meta.parents[0], { appProperties: meta.appProperties || {} });
      a.bytes = Buffer.from(texto.slice(inicio, fin), "latin1"); a.tipo = /Content-Type: ([^\r]+)\r\n\r\n/.exec(texto.slice(texto.indexOf("--", 5)))?.[1];
      return resp(200, { id: a.id, name: a.name });
    }
    return resp(500, {});
  };
  const resp = (estado, cuerpo) => ({ status: estado, ok: estado >= 200 && estado < 300, json: async () => cuerpo });
  return d;
}
const PDF = new TextEncoder().encode("%PDF-1.4 contenido de mentira");
const ARCHIVO = { nombre: "5-9-2026 - Taxi - Curazao.pdf", tipo: "application/pdf", bytes: PDF };
const VIAJE = planDeDestino({ rutina: false, desde: "2026-09-04", lugar: "Curazao" });
const RUTINA = planDeDestino({ rutina: true, mesRutina: "2026-09-01" });
const ent = (extra = {}) => ({ gastoId: GASTO, anioId: ANIO, persona: "Persona A", destino: VIAJE, archivo: ARCHIVO, ...extra });
// Un año con la carpeta de «Persona A» y sus doce meses ya armados, como los tiene el equipo.
function anioArmado(opciones){
  const d = drive(opciones);
  const p = d.carpeta("Persona A", ANIO);
  const meses = Object.fromEntries(MESES.map((m, i) => [i + 1, d.carpeta(nombreDeMes(i + 1), p.id)]));
  return { d, p, meses };
}

/* ---------- Buscar y crear carpetas ---------- */
{
  const { d, p, meses } = anioArmado();
  d.carpeta("Persona A", OTRA_RAIZ);
  eq("buscar: la carpeta de la persona, la de ese año y no la de otra raíz", (await carpetasDe(d.fetch, TOKEN, ANIO, "Persona A")).map(c => c.id), [p.id]);
  eq("buscar: sin nombre trae todas las de adentro, de la más vieja a la más nueva", (await carpetasDe(d.fetch, TOKEN, p.id)).map(c => c.name).slice(0, 3), ["01. Enero", "02. Febrero", "03. Marzo"]);
  eq("buscar: el nombre se compara sin importar mayúsculas", (await carpetasDe(d.fetch, TOKEN, ANIO, "persona a")).length, 1);
  eq("buscar: pero una letra distinta (con y sin tilde) es otra carpeta", (await carpetasDe(d.fetch, TOKEN, ANIO, "Persóna A")).length, 0);
  eq("buscar: una carpeta que no está", (await carpetasDe(d.fetch, TOKEN, ANIO, "Persona Z")).length, 0);
  d.carpeta("D'Angelo \\ casa", ANIO);
  eq("buscar: un nombre con comilla y barra se busca bien", (await carpetasDe(d.fetch, TOKEN, ANIO, "D'Angelo \\ casa")).length, 1);
  eq("buscar: no trae archivos, solo carpetas", (d.archivo("Persona A", ANIO), (await carpetasDe(d.fetch, TOKEN, ANIO, "Persona A")).length), 1);
  const papelera = d.carpeta("En la papelera", ANIO); papelera.trashed = true;
  eq("buscar: lo que está en la papelera no cuenta", (await carpetasDe(d.fetch, TOKEN, ANIO, "En la papelera")).length, 0);
  let falla; try{ await carpetasDe(d.fetch, TOKEN, "malo", "x"); }catch(e){ falla = e; }
  eq("buscar: un ID que no parece de Drive ni se pregunta", [!!falla, d.llamadas.some(l => /malo/.test(l.q || ""))], [true, false]);
  eq("buscar: toda pregunta lleva el permiso de la cuenta y «todas las unidades»", d.llamadas.every(l => l.auth === `Bearer ${TOKEN}` && l.todos === "true" && l.incluye === "true"), true);
}
{
  const { d, p, meses } = anioArmado();
  const ya = await buscarOCrearCarpeta(d.fetch, TOKEN, p.id, "09. Septiembre");
  eq("crear: la que ya está se usa, no se crea otra", [ya.id, ya.creada, d.nombres(p.id).length], [meses[9].id, false, 12]);
  const nueva = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  eq("crear: la que falta se crea adentro de su carpeta", [nueva.creada, d.nombres(meses[9].id)], [true, ["Curazao"]]);
  const otra = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  eq("crear: pedirla otra vez trae la misma", [otra.id === nueva.id, otra.creada, d.nombres(meses[9].id).length], [true, false, 1]);
  const mismoNombreAfuera = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[10].id, "Curazao");
  eq("crear: el mismo nombre en otro mes es otra carpeta", [mismoNombreAfuera.id !== nueva.id, mismoNombreAfuera.creada], [true, true]);
  let falla; try{ await buscarOCrearCarpeta(d.fetch, TOKEN, "malo", "x"); }catch(e){ falla = e; }
  eq("crear: con un ID malo no hace nada", [!!falla, d.llamadas.filter(l => l.metodo === "POST").length], [true, 2]);
  eq("crear: lo que se manda a Drive va como JSON y sin pedir nada raro", d.llamadas.filter(l => l.metodo === "POST").every(l => l.tipo === "application/json"), true);
  eq("crear: las preguntas (GET) no llevan tipo de contenido", d.llamadas.filter(l => l.metodo === "GET").every(l => l.tipo === undefined), true);
}
{
  // Dos copias a la vez crean la misma carpeta: las dos tienen que quedarse con la más vieja.
  const { d, p, meses } = anioArmado();
  d.trasCrear = a => { d.trasCrear = null; const rival = d.carpeta(a.name, meses[9].id); rival.createdTime = "000000"; };
  const r = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  const mas = d.hijos(meses[9].id).sort((a, b) => a.createdTime.localeCompare(b.createdTime))[0];
  eq("crear: si dos crean a la vez, se queda con la más vieja", [r.id, r.creada], [mas.id, true]);
}
{
  const d = drive({ pagina: 3 });
  for(let i = 0; i < 8; i++) d.carpeta("Otra " + i, ANIO);
  const buscada = d.carpeta("Persona A", ANIO);
  eq("buscar: una carpeta que está en la página 3 también se encuentra", (await carpetasDe(d.fetch, TOKEN, ANIO, "Persona A")).map(c => c.id), [buscada.id]);
  eq("buscar: sin nombre trae todas, de todas las páginas, en orden", (await carpetasDe(d.fetch, TOKEN, ANIO)).map(c => c.name), [...Array.from({ length: 8 }, (_, i) => "Otra " + i), "Persona A"]);
}
{
  const d = drive({ pagina: 1 });
  for(let i = 0; i < 8; i++) d.carpeta("Otra " + i, ANIO);
  const antes = d.llamadas.length;
  const r = await carpetasDe(d.fetch, TOKEN, ANIO);
  eq("buscar: no sigue pidiendo páginas para siempre (tope de 5)", [r.length, d.llamadas.length - antes], [5, 5]);
}

/* ---------- Subir un comprobante ---------- */
{
  const { d, p, meses } = anioArmado();
  const dest = d.carpeta("Curazao", meses[9].id);
  const r = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  const f = d.hijos(dest.id)[0];
  eq("subir: queda el archivo con su nombre, adentro de la carpeta y marcado con su gasto", [r.ya, f.name, f.appProperties.toldot_gasto, f.parents], [false, ARCHIVO.nombre, GASTO, [dest.id]]);
  eq("subir: el contenido llega entero", [Buffer.from(f.bytes).toString("latin1"), f.tipo], ["%PDF-1.4 contenido de mentira", "application/pdf"]);
  const otra = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  eq("subir: repetir la copia del mismo gasto no sube otro archivo", [otra.ya, otra.id === r.id, d.hijos(dest.id).length], [true, true, 1]);
  const choque = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO2 });
  eq("subir: otro gasto con el mismo nombre de archivo lleva « (2)»", [choque.nombre, choque.ya], ["5-9-2026 - Taxi - Curazao (2).pdf", false]);
  const tercero = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO3 });
  eq("subir: y el siguiente « (3)»", tercero.nombre, "5-9-2026 - Taxi - Curazao (3).pdf");
  const sinTipo = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: "sin extension", tipo: "", bytes: PDF, gastoId: "12121212-1212-1212-1212-121212121212" });
  eq("subir: sin tipo sube como archivo cualquiera", d.archivos.get(sinTipo.id).tipo, "application/octet-stream");
  d.archivo(".oculto", dest.id);
  const oculto = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ".oculto", tipo: "text/plain", bytes: PDF, gastoId: "34343434-3434-3434-3434-343434343434" });
  eq("subir: un nombre que empieza con punto y no tiene extensión lleva « (2)» al final", oculto.nombre, ".oculto (2)");
  eq("subir: lo que se sube va con su tipo de contenido propio (multipart)", d.llamadas.filter(l => l.ruta.startsWith("/upload")).every(l => /^multipart\/related; boundary=toldot/.test(l.tipo)), true);
  const otraCarpeta = d.carpeta("Otra", meses[9].id);
  const afuera = await subirComprobante(d.fetch, TOKEN, { padreId: otraCarpeta.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  eq("subir: la marca del gasto se busca solo en la carpeta donde se sube", [afuera.ya, d.hijos(otraCarpeta.id).length], [false, 1]);
  let falla; try{ await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: "x.pdf", tipo: "application/pdf", bytes: PDF, gastoId: "no es un id" }); }catch(e){ falla = e; }
  eq("subir: un identificador de gasto raro no pasa a Drive", [!!falla, d.llamadas.filter(l => /no es un id/.test(l.q || "")).length], [true, 0]);
  eq("subir: toda subida lleva el permiso y «todas las unidades»", d.llamadas.filter(l => l.ruta.startsWith("/upload")).every(l => l.auth === `Bearer ${TOKEN}` && l.todos === "true"), true);
}

/* ---------- La copia entera ---------- */
{
  const { d, p, meses } = anioArmado();
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  const hoja = d.hijos(meses[9].id)[0];
  eq("copiar: un viaje queda en persona › mes › viaje", [r.ok, r.ya, r.creadas, hoja.name, d.nombres(hoja.id)], [true, false, ["hoja"], "Curazao", [ARCHIVO.nombre]]);
  eq("copiar: el mes que ya estaba no se vuelve a crear", d.nombres(p.id).length, 12);
  const otra = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("copiar: repetirla no sube nada de nuevo", [otra.ok, otra.ya, otra.creadas, d.nombres(hoja.id).length, d.hijos(meses[9].id).length], [true, true, [], 1, 1]);
  const rutina = await copiarComprobante(d.fetch, TOKEN, ent({ gastoId: GASTO2, destino: RUTINA, archivo: { ...ARCHIVO, nombre: "12-9-2026 - Cena - Rutina.pdf" } }));
  eq("copiar: la rutina queda en persona › mes › Rutina", [rutina.ok, d.nombres(meses[9].id)], [true, ["Curazao", "Rutina"]]);
  const deOtra = await copiarComprobante(d.fetch, TOKEN, ent({ gastoId: GASTO3, destino: planDeDestino({ rutina: false, desde: "2026-03-09", lugar: "Chile", deQuien: "Persona B" }) }));
  eq("copiar: un viaje de otra persona va a «Lugar - Persona» en el mes de su inicio", [deOtra.ok, d.nombres(meses[3].id)], [true, ["Chile - Persona B"]]);
}
{
  const { d, p, meses } = anioArmado();
  d.archivos.delete(meses[9].id);
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  const mes = d.hijos(p.id).find(c => c.name === "09. Septiembre");
  eq("copiar: si falta la carpeta del mes, la crea con su nombre", [r.ok, r.creadas, !!mes, d.nombres(mes.id)], [true, ["mes", "hoja"], true, ["Curazao"]]);
}
{
  const d = drive();
  const r = await copiarComprobante(d.fetch, TOKEN, ent({ persona: "Persona Z" }));
  eq("copiar: si la carpeta de la persona no está, se avisa y NO se crea", [r.ok, r.motivo, r.reintentar, d.hijos(ANIO).length], [false, "sin-carpeta-de-persona", false, 0]);
  eq("copiar: la carpeta de la persona se busca con su nombre, sin barras", (await copiarComprobante(d.fetch, TOKEN, ent({ persona: "Persona/A" }))).motivo, "sin-carpeta-de-persona");
}
{
  const { d } = anioArmado();
  const sin = async extra => (await copiarComprobante(d.fetch, TOKEN, ent(extra)));
  eq("copiar: sin fecha de dónde sacar el mes", await sin({ destino: null }), { ok: false, motivo: "sin-fecha", reintentar: false });
  eq("copiar: sin la carpeta «Control de Gastos» del año", [await sin({ anioId: null }), await sin({ anioId: "corto" })],
    [{ ok: false, motivo: "sin-carpeta-del-año", reintentar: false }, { ok: false, motivo: "sin-carpeta-del-año", reintentar: false }]);
  eq("copiar: sin archivo", [await sin({ archivo: null }), await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(0) } }), await sin({ archivo: { ...ARCHIVO, bytes: "texto" } })],
    Array(3).fill({ ok: false, motivo: "sin-archivo", reintentar: false }));
  eq("copiar: un archivo de más de 25 MB no se sube", await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(25 * 1024 * 1024 + 1) } }), { ok: false, motivo: "muy-grande", reintentar: false });
  eq("copiar: uno de justo 25 MB sí", (await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(25 * 1024 * 1024) } })).ok, true);
  eq("copiar: lo rechazado antes de hablar con Drive no gasta ni una pregunta", d.llamadas.length > 0, true);
}
{
  const d = drive();
  const r1 = await copiarComprobante(d.fetch, TOKEN, ent({ anioId: null })), r2 = await copiarComprobante(d.fetch, TOKEN, ent({ destino: null }));
  eq("copiar: sin datos suficientes no se le pregunta nada a Drive", [r1.ok, r2.ok, d.llamadas.length], [false, false, 0]);
}

/* ---------- Cuando Drive dice que no ---------- */
const fallaEn = (estado, cuerpo, cuando = () => true, extra = {}) => ({ cuando, estado, cuerpo, ...extra });
const caso = async (n, falla, esperado) => {
  const { d } = anioArmado();
  d.fallas.push(falla);
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  eq(n, [r.ok, r.motivo, r.reintentar], [false, ...esperado]);
};
await caso("error: 404 es que la carpeta no existe o no se compartió; que lo arregle alguien", fallaEn(404, { error: { message: "File not found: xyz" } }), ["carpeta", false]);
await caso("error: 403 sin permiso de escribir: que lo arregle alguien", fallaEn(403, { error: { message: "The user does not have sufficient permissions" } }), ["permiso", false]);
await caso("error: 403 por límite de pedidos: se reintenta", fallaEn(403, { error: { message: "User Rate Limit Exceeded" } }), ["limite", true]);
await caso("error: 403 por cuota: se reintenta", fallaEn(403, { error: { message: "Quota exceeded" } }), ["limite", true]);
await caso("error: 429: se reintenta", fallaEn(429, {}), ["limite", true]);
await caso("error: 401 (el permiso de un rato venció): se reintenta", fallaEn(401, {}), ["google", true]);
await caso("error: 400: lo rechazó Drive, no se reintenta", fallaEn(400, { error: { message: "Invalid value" } }), ["rechazado", false]);
await caso("error: 500: se reintenta", fallaEn(500, {}), ["google", true]);
await caso("error: 503: se reintenta", fallaEn(503, {}), ["google", true]);
await caso("error: la subida falla, se reintenta", fallaEn(500, {}, (m, u) => u.pathname.startsWith("/upload")), ["google", true]);
await caso("error: la subida sin permiso, que lo arregle alguien", fallaEn(403, { error: { message: "Insufficient permissions" } }, (m, u) => u.pathname.startsWith("/upload")), ["permiso", false]);
await caso("error: crear una carpeta sin permiso, que lo arregle alguien", fallaEn(403, { error: { message: "Insufficient permissions" } }, (m, u) => m === "POST" && u.pathname === "/drive/v3/files"), ["permiso", false]);
{
  const { d } = anioArmado();
  d.fallas.push(fallaEn(0, null, () => true, { cortar: true }));
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("error: un corte de red se reintenta y no devuelve lo que dijo el error (traía un nombre y un correo)", [r.ok, r.motivo, r.reintentar, JSON.stringify(r).includes("example.org"), JSON.stringify(r).includes("Ana")], [false, "google", true, false, false]);
}
{
  const { d, meses } = anioArmado();
  d.fallas.push(fallaEn(500, {}, (m, u) => u.pathname.startsWith("/upload"), { una: true }));
  const primera = await copiarComprobante(d.fetch, TOKEN, ent());
  const hoja = d.hijos(meses[9].id)[0];
  eq("reintento: tras una subida caída quedó la carpeta pero no el archivo", [primera.ok, d.hijos(hoja.id).length], [false, 0]);
  const segunda = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("reintento: la segunda vez usa la carpeta que ya está y sube el archivo", [segunda.ok, segunda.creadas, d.hijos(meses[9].id).length, d.nombres(hoja.id)], [true, [], 1, [ARCHIVO.nombre]]);
}
eq("motivo: sin cuerpo no se rompe", motivoDe({ estado: 500 }), { motivo: "google", reintentar: true });
eq("motivo: lo que dice Google nunca sale", JSON.stringify(motivoDe({ estado: 403, cuerpo: { error: { message: "correo@example.org no puede" } } })).includes("example"), false);

/* ---------- Elegir la carpeta de un año ---------- */
{
  const d = drive(); d.raizDe = () => ({ id: ANIO, name: "Control de Gastos", mimeType: CARPETA, trashed: false });
  eq("carpeta del año: una carpeta compartida con la cuenta", await comprobarCarpeta(d.fetch, TOKEN, ANIO), { caso: "ok", id: ANIO, nombre: "Control de Gastos" });
  eq("carpeta del año: un ID que no parece de Drive", await comprobarCarpeta(d.fetch, TOKEN, "corto"), { caso: "link" });
  eq("carpeta del año: ni preguntar si el ID no parece de Drive", d.llamadas.length, 1);
  eq("carpeta del año: una que no existe o no se compartió", await comprobarCarpeta(d.fetch, TOKEN, "NoExisteNiSeVeAbc"), { caso: "sinpermiso" });
  const archivo = d.archivo("planilla", ANIO); archivo.mimeType = "application/vnd.google-apps.spreadsheet";
  eq("carpeta del año: una planilla no es una carpeta", (await comprobarCarpeta(d.fetch, TOKEN, archivo.id)).caso, "nocarpeta");
  const vieja = d.carpeta("Vieja", ANIO); vieja.trashed = true;
  eq("carpeta del año: una en la papelera, no", (await comprobarCarpeta(d.fetch, TOKEN, vieja.id)).caso, "papelera");
  const lectura = d.carpeta("Solo lectura", ANIO); lectura.capabilities = { canAddChildren: false };
  eq("carpeta del año: si la cuenta no puede crear cosas adentro, no", (await comprobarCarpeta(d.fetch, TOKEN, lectura.id)).caso, "sinpermiso");
  d.fallas.push(fallaEn(403, { error: {} }, () => true, { una: true }));
  eq("carpeta del año: 403 es que no tiene permiso", (await comprobarCarpeta(d.fetch, TOKEN, ANIO)).caso, "sinpermiso");
  d.fallas.push(fallaEn(500, {}, () => true, { una: true }));
  eq("carpeta del año: un error de Google es un error de Google", (await comprobarCarpeta(d.fetch, TOKEN, ANIO)).caso, "google");
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
