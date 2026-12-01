/* ======================================================================
   El puente de Gastos (supabase/functions/_puente_gastos/puente.gs, Google Apps Script)

   Guarda los comprobantes en «Registro» como si los subiera la cuenta dueña de la carpeta (una cuenta de servicio no puede subir
   archivos a una carpeta común de «Mi unidad»: la primera copia real, el 30/11/2026, creó las carpetas y no pudo subir el archivo).
   Acá se corre el programita tal cual está escrito, en un «Apps Script» de mentira (DriveApp, LockService, PropertiesService…),
   con personas inventadas.
   ====================================================================== */
import fs from "node:fs";
import http from "node:http";
import vm from "node:vm";
import { copiarPorPuente, planDeDestino, nombreDelArchivo } from "../_compartido/gastos_drive.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const FUENTE = fs.readFileSync(new URL("../_puente_gastos/puente.gs", import.meta.url), "utf8");
const CLAVE = "UnaClaveLargaInventadaParaLasPruebas2026";
const REGISTRO = "RegistroDeLaOrg0AbCd";
const GASTO = "c1000000-0000-4000-8000-000000000001", OTRO_GASTO = "c1000000-0000-4000-8000-000000000002";
const b64 = s => Buffer.from(s).toString("base64");
const PDF = b64("%PDF-1.4 un comprobante de mentira");

/* ---------- Un Drive y un Apps Script de mentira ---------- */
function armar({ propiedades = { CLAVE, REGISTRO }, registroExiste = true } = {}){
  const m = { reloj: 1_700_000_000_000, n: 0, fallas: {}, bloqueado: false, soltado: 0, tomado: 0, log: [], decodificaciones: 0, aperturas: 0 };
  const id = () => "FakeId" + String(++m.n).padStart(4, "0") + "AbCdEf";
  const iterador = lista => { let i = 0; return { hasNext: () => i < lista.length, next: () => lista[i++] }; };
  const archivo = (nombre, tipo, bytes) => {
    const a = { id: id(), nombre, tipo, bytes, descripcion: "", creado: ++m.reloj };
    a.obj = { getId: () => a.id, getName: () => a.nombre, getDescription: () => a.descripcion, setDescription: d => { a.descripcion = d; return a.obj; } };
    return a;
  };
  const carpeta = (nombre, padre, idFijo) => {
    const c = { id: idFijo || id(), nombre, padre, hijas: [], archivos: [], creada: ++m.reloj };
    c.obj = {
      getId: () => c.id, getName: () => c.nombre, getDateCreated: () => new Date(c.creada),
      getFolders: () => { if(m.fallas.listar) throw new Error(m.fallas.listar); return iterador(c.hijas.slice().reverse().map(h => h.obj)); },   // Drive no promete ningún orden: acá viene al revés
      getFiles: () => iterador(c.archivos.map(a => a.obj)),
      createFolder: n => { if(m.fallas.crearCarpeta) throw new Error(m.fallas.crearCarpeta); const h = carpeta(n, c); c.hijas.push(h); return h.obj; },
      createFile: blob => { if(m.fallas.crearArchivo) throw new Error(m.fallas.crearArchivo); const a = archivo(blob.nombre, blob.tipo, blob.bytes); c.archivos.push(a); return a.obj; },
    };
    return c;
  };
  m.registro = carpeta("Registro", null, REGISTRO);
  m.raiz = carpeta("Mi unidad", null, "root");   // «Mi unidad › LatAm › Registro», como en la cuenta del equipo
  m.latam = carpeta("LatAm", m.raiz); m.raiz.hijas.push(m.latam); m.latam.hijas.push(m.registro);
  m.hijas = c => c.hijas.map(h => h.nombre);
  m.carpeta = (nombre, padre = m.registro) => { const c = carpeta(nombre, padre); padre.hijas.push(c); return c; };
  m.buscar = (...camino) => camino.reduce((c, n) => c && c.hijas.find(h => h.nombre === n), m.registro);
  m.arbol = (c = m.registro, nivel = 0) => c.hijas.flatMap(h => ["  ".repeat(nivel) + h.nombre, ...h.archivos.map(a => "  ".repeat(nivel + 1) + "· " + a.nombre), ...m.arbol(h, nivel + 1)]);

  const props = { ...propiedades };
  const contexto = {
    ContentService: { createTextOutput: s => ({ texto: s, setMimeType(t){ this.tipo = t; return this; } }), MimeType: { JSON: "JSON" } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { m.tomado++; return !m.bloqueado; }, releaseLock: () => { m.soltado++; } }) },
    DriveApp: { getRootFolder: () => { if(m.fallas.raiz) throw new Error(m.fallas.raiz); return m.raiz.obj; }, getFolderById: i => { m.aperturas++; if(m.fallas.registro) throw new Error(m.fallas.registro); if(i === REGISTRO && registroExiste) return m.registro.obj; throw new Error("No se encontró el elemento con ID: " + i); } },
    Utilities: {
      base64Decode: s => { m.decodificaciones++; if(!/^[A-Za-z0-9+/=]+$/.test(s)) throw new Error("Invalid argument: base64"); return Array.from(Buffer.from(s, "base64")); },
      newBlob: (bytes, tipo, nombre) => ({ bytes, tipo, nombre }),
      getUuid: () => crypto.randomUUID(),
    },
    Logger: { log: t => m.log.push(String(t)) },
  };
  vm.createContext(contexto);
  const script = vm.runInContext(FUENTE + "\n;({ doPost, doGet, revisar, preparar })", contexto);
  m.post = cuerpo => JSON.parse(script.doPost({ postData: { contents: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) } }).texto);
  m.get = () => JSON.parse(script.doGet().texto);
  m.revisar = () => script.revisar();
  m.preparar = () => script.preparar();
  m.props = props;
  return m;
}
const RUTA = [["2026"], ["Control de Gastos"], ["Ana", "anita", "Ana Pérez"], ["11. Noviembre"], ["Quito y Guayaquil"]];
const subir = (m, extra = {}) => m.post({ clave: CLAVE, accion: "subir", registro: REGISTRO, ruta: RUTA, nombre: "22-11-2026 - Pasaje - Quito y Guayaquil.pdf", tipo: "application/pdf", gasto: GASTO, datos: PDF, ...extra });

/* ---------- Quién puede llamar ---------- */
{
  const m = armar();
  eq("sin clave: «clave», y no se toca nada", [m.post({ accion: "subir", ruta: RUTA, nombre: "a.pdf", gasto: GASTO, datos: PDF }), m.arbol()], [{ ok: false, motivo: "clave" }, []]);
  eq("con una clave que no es: «clave»", [subir(m, { clave: CLAVE + "x" }), subir(m, { clave: CLAVE.slice(0, -1) }), subir(m, { clave: "" }), subir(m, { clave: 12345 }), m.arbol()],
    [{ ok: false, motivo: "clave" }, { ok: false, motivo: "clave" }, { ok: false, motivo: "clave" }, { ok: false, motivo: "clave" }, []]);
  eq("con la clave bien, anda", subir(m).ok, true);
  eq("un pedido que no es JSON, o que no es un objeto: «pedido»", [m.post("esto no es json"), m.post("[1, 2]"), m.post("null"), m.post("5")], [{ ok: false, motivo: "pedido" }, { ok: false, motivo: "clave" }, { ok: false, motivo: "pedido" }, { ok: false, motivo: "pedido" }]);
  eq("una acción que no existe: «pedido» (con la clave bien)", m.post({ clave: CLAVE, accion: "borrar" }), { ok: false, motivo: "pedido" });
  eq("entrar por una dirección del navegador (GET) no hace nada", m.get(), { ok: false, motivo: "pedido" });
}
{
  // Sin la clave cargada en el programita (o muy corta) nadie entra, ni mandando la misma vacía.
  const sin = armar({ propiedades: { REGISTRO } }), corta = armar({ propiedades: { CLAVE: "corta", REGISTRO } });
  eq("sin CLAVE cargada, nadie entra (ni con una clave vacía)", [subir(sin, { clave: "" }).motivo, subir(sin).motivo, sin.arbol()], ["clave", "clave", []]);
  eq("con una CLAVE de menos de 20 letras, tampoco", [subir(corta, { clave: "corta" }).motivo, corta.arbol()], ["clave", []]);
}

/* ---------- «ping» ---------- */
{
  eq("ping con la clave y el «Registro» a la vista: ok", armar().post({ clave: CLAVE, accion: "ping" }), { ok: true });
  eq("ping con la clave mal: «clave»", armar().post({ clave: "otra", accion: "ping" }), { ok: false, motivo: "clave" });
  eq("ping si esta cuenta no encuentra «Registro»: «carpeta»", armar({ registroExiste: false }).post({ clave: CLAVE, accion: "ping" }), { ok: false, motivo: "carpeta" });
  eq("ping sin REGISTRO cargado: «carpeta»", armar({ propiedades: { CLAVE } }).post({ clave: CLAVE, accion: "ping" }), { ok: false, motivo: "carpeta" });
}

/* ---------- Subir: lo que crea y lo que reconoce ---------- */
{
  const m = armar();
  const r = subir(m);
  eq("la primera copia crea las cinco carpetas y sube el archivo", [r.ok, r.ya, r.creadas, m.arbol()],
    [true, false, [0, 1, 2, 3, 4], ["2026", "  Control de Gastos", "    Ana", "      11. Noviembre", "        Quito y Guayaquil", "          · 22-11-2026 - Pasaje - Quito y Guayaquil.pdf"]]);
  const hoja = m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil"), f = hoja.archivos[0];
  eq("el archivo lleva sus bytes, su tipo y de qué gasto es (para no repetirlo)", [Buffer.from(f.bytes).toString(), f.tipo, f.descripcion, r.id === f.id],
    ["%PDF-1.4 un comprobante de mentira", "application/pdf", "toldot_gasto:" + GASTO, true]);
  eq("todo queda adentro de «Registro» (nada en otra parte)", [m.registro.hijas.map(h => h.nombre), m.registro.archivos.length], [["2026"], 0]);

  const otra = subir(m);
  eq("el mismo gasto otra vez: no se sube de nuevo, devuelve el mismo archivo", [otra.ok, otra.ya, otra.id === f.id, otra.creadas, hoja.archivos.length], [true, true, true, [], 1]);

  const dos = subir(m, { gasto: OTRO_GASTO });
  eq("otro gasto con el mismo nombre de archivo: lleva « (2)»", [dos.ok, dos.ya, hoja.archivos.map(a => a.nombre)],
    [true, false, ["22-11-2026 - Pasaje - Quito y Guayaquil.pdf", "22-11-2026 - Pasaje - Quito y Guayaquil (2).pdf"]]);
  const tres = subir(m, { gasto: "c1000000-0000-4000-8000-000000000003" });
  eq("y un tercero, « (3)»", hoja.archivos.map(a => a.nombre).pop(), "22-11-2026 - Pasaje - Quito y Guayaquil (3).pdf");
}
{
  // Las carpetas que ya están, sin fijarse en mayúsculas ni tildes, y con cualquiera de los nombres de la persona.
  const m = armar();
  const a = m.carpeta("2026"), c = m.carpeta("CONTROL DE GASTOS", a), p = m.carpeta("ANA PÉREZ", c), mes = m.carpeta("11. noviembre", p), viaje = m.carpeta("quito y guayaquil", mes);
  const r = subir(m);
  eq("reconoce las de siempre: no crea ninguna y sube a la que ya está", [r.ok, r.creadas, viaje.archivos.length, m.arbol().length], [true, [], 1, 6]);
  const m2 = armar(); const p2 = m2.carpeta("Iván"); m2.carpeta("2026"); // «Iván» suelta en «Registro» no es de la persona: el camino manda
  const r2 = subir(m2, { ruta: [["2026"], ["Control de Gastos"], ["Ivan"], ["11. Noviembre"], ["Viaje"]] });
  eq("«Ivan» sin tilde se crea con ese nombre (el primero) si no existe la carpeta de la persona en su lugar", [r2.ok, r2.creadas], [true, [1, 2, 3, 4]]);
  const m3 = armar(); const a3 = m3.carpeta("2026"), c3 = m3.carpeta("Control de Gastos", a3); m3.carpeta("Iván", c3);
  eq("«Ivan» reconoce a «Iván» (otra tilde)", [subir(m3, { ruta: [["2026"], ["Control de Gastos"], ["Ivan"], ["11. Noviembre"], ["V"]] }).creadas, c3.hijas.map(h => h.nombre)], [[3, 4], ["Iván"]]);
  const m4 = armar(); const a4 = m4.carpeta("2026"), c4 = m4.carpeta("Control de Gastos", a4); m4.carpeta("Ana Pérez", c4);
  eq("reconoce a la persona por su segundo nombre posible (el apodo o el nombre entero)", [subir(m4, { ruta: [["2026"], ["Control de Gastos"], ["Ana", "anita", "Ana Pérez"], ["11. Noviembre"], ["V"]] }).creadas, c4.hijas.map(h => h.nombre)], [[3, 4], ["Ana Pérez"]]);
  const mt = armar(); const at = mt.carpeta("2026"), ct = mt.carpeta("Control de Gastos", at); mt.carpeta("Peña Müller García", ct);
  eq("reconoce la eñe, la diéresis y el resto de las marcas (no solo la tilde): «Pena Muller Garcia»", [subir(mt, { ruta: [["2026"], ["Control de Gastos"], ["Pena Muller Garcia"], ["11. Noviembre"], ["V"]] }).creadas, ct.hijas.map(h => h.nombre)], [[3, 4], ["Peña Müller García"]]);
  const m5 = armar(); const a5 = m5.carpeta("2026"), c5 = m5.carpeta("Control de Gastos", a5), vieja = m5.carpeta("Ana", c5), nueva = m5.carpeta("ana", c5);
  const r5 = subir(m5, { ruta: [["2026"], ["Control de Gastos"], ["Ana"], ["11. Noviembre"], ["V"]] });
  eq("si hay dos carpetas con el mismo nombre (una repetida), usa la más vieja y la otra no se toca", [r5.ok, vieja.hijas.length, nueva.hijas.length], [true, 1, 0]);
}

/* ---------- Nombres y límites ---------- */
{
  const m = armar();
  const r = subir(m, { ruta: [["2026"], ["../afuera"], ["C:\\Windows"], ["a/b"], ["x".repeat(300).slice(0, 150)]], nombre: "con/barras\\y:raros?.pdf" });
  eq("las barras y los caracteres raros no arman caminos ni salen de «Registro»", [r.ok, m.registro.hijas.map(h => h.nombre), m.arbol().join("|").includes("/"), m.registro.hijas[0].hijas.map(h => h.nombre)], [true, ["2026"], false, [".. afuera"]]);
  eq("el nombre del archivo queda limpio", m.buscar("2026", ".. afuera", "C Windows", "a b", "x".repeat(100)).archivos[0].nombre, "con barras y raros .pdf");
  eq("un tipo que no parece un tipo se guarda como binario", [subir(armar(), { tipo: "<script>" }).ok, (() => { const q = armar(); subir(q, { tipo: "<script>" }); return q.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos[0].tipo; })()], [true, "application/octet-stream"]);
  eq("una foto se guarda como foto", (() => { const q = armar(); subir(q, { tipo: "IMAGE/JPEG" }); return q.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos[0].tipo; })(), "image/jpeg");
}
{
  const malos = {
    "sin camino": { ruta: undefined }, "camino vacío": { ruta: [] }, "camino de 9 pasos": { ruta: Array.from({ length: 9 }, () => ["a"]) },
    "un paso vacío": { ruta: [["a"], []] }, "un paso con 6 nombres": { ruta: [["a", "b", "c", "d", "e", "f"]] }, "un nombre que no es texto": { ruta: [[5]] }, "un nombre en blanco": { ruta: [["  "]] },
    "un nombre de 201 letras": { ruta: [["x".repeat(201)]] }, "sin nombre de archivo": { nombre: "" }, "un nombre de archivo de 251 letras": { nombre: "x".repeat(251) },
    "un gasto que no es un UUID": { gasto: "no-es-un-uuid" }, "sin gasto": { gasto: undefined }, "sin archivo": { datos: "" }, "un archivo que no es texto": { datos: 5 },
  };
  for(const [n, cambio] of Object.entries(malos)){
    const m = armar();
    eq(`un pedido con ${n}: «pedido» y no se crea nada`, [subir(m, cambio), m.arbol()], [{ ok: false, motivo: "pedido" }, []]);
  }
  eq("un camino de 8 pasos justo, entra", subir(armar(), { ruta: Array.from({ length: 8 }, (_, i) => ["p" + i]) }).ok, true);
  eq("un paso con 5 nombres justo, entra", subir(armar(), { ruta: [["a", "b", "c", "d", "e"]] }).ok, true);
  eq("un nombre de 200 letras justo, entra", subir(armar(), { ruta: [["x".repeat(200)]] }).ok, true);
  const m = armar();
  eq("un archivo que no es base64: «pedido» (y ya se crearon las carpetas, que son del camino)", [subir(m, { datos: "!!!no es base64!!!" }).motivo], ["pedido"]);
}
{
  const MAX = 25 * 1024 * 1024;
  const justo = Buffer.alloc(MAX, 1).toString("base64"), pasado = Buffer.alloc(MAX + 1, 1).toString("base64");
  const m = armar();
  eq("un archivo de 25 MB justo entra", [subir(m, { datos: justo }).ok, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos[0].bytes.length], [true, MAX]);
  const q = armar();
  eq("uno de 25 MB y un byte: «muy-grande»", subir(q, { datos: pasado }).motivo, "muy-grande");
  const enorme = armar();
  eq("uno enorme se rechaza antes de decodificarlo (no se gasta memoria)", [subir(enorme, { datos: "A".repeat(Math.ceil(MAX * 4 / 3) + 100) }).motivo, enorme.decodificaciones, enorme.tomado], ["muy-grande", 0, 0]);
}

/* ---------- Una sola copia a la vez ---------- */
{
  const m = armar();
  m.bloqueado = true;
  eq("con otra copia en curso (el cerrojo ocupado): «ocupado» y no se crea nada", [subir(m), m.arbol()], [{ ok: false, motivo: "ocupado" }, []]);
  m.bloqueado = false;
  const r = subir(m), r2 = subir(m, { gasto: OTRO_GASTO });
  eq("y se suelta siempre el cerrojo que se tomó (con éxito)", [m.tomado - 1, m.soltado, r.ok && r2.ok], [2, 2, true]);
  const f = armar(); f.fallas.crearCarpeta = "Exception: Service invoked too many times for one day: drive.";
  subir(f);
  eq("…y también cuando falla", [f.tomado, f.soltado], [1, 1]);
  const v = armar();
  eq("un pedido mal hecho no toma el cerrojo", [subir(v, { gasto: "no" }).motivo, v.tomado], ["pedido", 0]);
  // Dos copias seguidas del mismo viaje (lo que antes hacía dos carpetas): una sola carpeta del viaje.
  const d = armar();
  subir(d, { gasto: GASTO, nombre: "uno.pdf" }); subir(d, { gasto: OTRO_GASTO, nombre: "dos.pdf" });
  eq("dos gastos del mismo viaje, uno detrás del otro: UNA carpeta de viaje con los dos archivos", [d.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre").hijas.length, d.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos.map(a => a.nombre)], [1, ["uno.pdf", "dos.pdf"]]);
}

/* ---------- Cuando Drive se queja: una palabra, nunca su texto ---------- */
{
  const casos = [
    ["Exception: Service invoked too many times for one day: drive.", "limite"],
    ["Exception: Rate Limit Exceeded", "limite"],
    ["Service Accounts do not have storage quota (ana@example.org)", "limite"],
    ["Exception: You do not have permission to call DriveApp.getFolderById", "permiso"],
    ["Exception: Access denied: DriveApp", "permiso"],
    ["Exception: No se encontró el elemento con ID: abc", "carpeta"],
    ["Exception: algo que nadie vio venir con ana@example.org", "google"],
  ];
  for(const [texto, esperado] of casos){
    const m = armar(); m.fallas.crearCarpeta = texto;
    const r = subir(m);
    eq(`Drive dice «${texto.slice(0, 40)}…» → «${esperado}»`, [r.ok, r.motivo, JSON.stringify(r).includes("example.org")], [false, esperado, false]);
  }
  const m = armar(); m.fallas.crearArchivo = "Exception: Limit Exceeded: DriveApp (quota)";
  eq("si falla subir el archivo (cuota de la cuenta dueña): «limite»", subir(m).motivo, "limite");
  const l = armar(); l.fallas.listar = "Exception: Service error: Drive";
  eq("si falla leer una carpeta: «google» (se reintenta)", subir(l).motivo, "google");
  const r = armar(); r.fallas.registro = "Exception: Unexpected error while getting the method or property getFolderById";
  eq("si «Registro» no se puede abrir: «carpeta»", [subir(r).motivo, r.arbol()], ["carpeta", []]);
  eq("sin REGISTRO cargado: «carpeta»", subir(armar({ propiedades: { CLAVE } })).motivo, "carpeta");
  const raro = armar({ propiedades: { CLAVE, REGISTRO: "../../otra" } });
  eq("con un REGISTRO que no parece un ID: «carpeta», y ni se le pide a Drive", [subir(raro).motivo, raro.aperturas], ["carpeta", 0]);
  const cambiado = armar();
  eq("si Toldot habla de otro «Registro» (se cambió el link allá y no acá) o no dice cuál, no se guarda nada en ninguna parte", [subir(cambiado, { registro: "OtroRegistroQueNoEsEste1" }).motivo, subir(cambiado, { registro: undefined }).motivo, subir(cambiado, { registro: 5 }).motivo, cambiado.arbol()], ["carpeta", "carpeta", "carpeta", []]);
  eq("con un REGISTRO de otra carpeta que esta cuenta no encuentra: «carpeta»", subir(armar({ propiedades: { CLAVE, REGISTRO: "OtraCarpetaQueNoEs0000" } })).motivo, "carpeta");
}

/* ---------- «revisar» (el que corre a mano quien lo instala) ---------- */
{
  const ok = armar(); ok.revisar();
  eq("revisar, todo bien: dice que están la clave y la carpeta", ok.log, ["✓ CLAVE: cargada (" + CLAVE.length + " caracteres)", "✓ REGISTRO: encontré la carpeta «Registro»"]);
  const sin = armar({ propiedades: {} }); sin.revisar();
  eq("revisar sin nada cargado: dice qué falta", sin.log, ["✗ CLAVE: falta o es corta (hacen falta 30 caracteres o más)", "✗ REGISTRO: falta o no parece el ID de una carpeta"]);
  const otra = armar({ registroExiste: false }); otra.revisar();
  eq("revisar desde una cuenta que no ve «Registro»: lo dice", otra.log[1], "✗ REGISTRO: esta cuenta no encuentra esa carpeta (¿es la cuenta dueña de «Registro»?)");
  eq("revisar no cuenta la clave", ok.log.some(l => l.includes(CLAVE)), false);
}

/* ---------- «preparar» (lo que corre una vez quien lo instala: inventa la clave y encuentra «Registro») ---------- */
{
  const m = armar({ propiedades: {} }); m.preparar();
  const clave = m.props.CLAVE;
  eq("preparar, con todo vacío: guarda una clave larga y el ID de «LatAm › Registro»", [/^[0-9a-f]{64}$/.test(clave), m.props.REGISTRO], [true, REGISTRO]);
  eq("…dice qué hizo y, al final, la clave para copiarla a GitHub", [m.log.slice(0, 2), m.log[m.log.length - 1] === clave, m.log.length], [["✓ CLAVE: la inventé y quedó guardada acá", "✓ REGISTRO: encontré «LatAm › Registro» y la guardé"], true, 4]);
  eq("…y con eso ya queda andando: contesta «ping» y sube un comprobante", [m.post({ clave, accion: "ping" }), subir(m, { clave }).ok, m.arbol().length], [{ ok: true }, true, 6]);
  const otra = armar({ propiedades: {} }); otra.preparar();
  eq("cada instalación inventa su propia clave (no es la misma de siempre)", [otra.props.CLAVE === clave, otra.props.CLAVE.length], [false, 64]);
  m.log.length = 0; m.preparar();
  eq("correrlo otra vez no cambia nada: ni la clave ni la carpeta (y vuelve a mostrar la clave)", [m.props.CLAVE === clave, m.props.REGISTRO, m.log[0], m.log[1], m.log[m.log.length - 1] === clave], [true, REGISTRO, "✓ CLAVE: ya estaba guardada", "✓ REGISTRO: ya estaba cargada", true]);

  const corta = armar({ propiedades: { CLAVE: "corta", REGISTRO } }); corta.preparar();
  eq("una clave demasiado corta se cambia por una buena", [corta.props.CLAVE.length, corta.props.CLAVE === "corta"], [64, false]);
  const buena = armar({ propiedades: { CLAVE, REGISTRO: "OtraCarpetaCargadaAMano123" } }); buena.preparar();
  eq("una clave y una carpeta que ya estaban bien cargadas no se pisan", [buena.props.CLAVE, buena.props.REGISTRO], [CLAVE, "OtraCarpetaCargadaAMano123"]);
  const mal = armar({ propiedades: { REGISTRO: "no es un id" } }); mal.preparar();
  eq("un REGISTRO que no parece un ID se vuelve a buscar", mal.props.REGISTRO, REGISTRO);

  const minus = armar({ propiedades: {} }); minus.latam.nombre = "latam"; minus.registro.nombre = "REGISTRO"; minus.preparar();
  eq("«latam» y «REGISTRO» en otras mayúsculas también se encuentran", minus.props.REGISTRO, REGISTRO);

  const noLog = (m2, texto, extra) => [m2.props.REGISTRO === undefined, m2.log.some(l => l.includes(m2.props.CLAVE)), m2.log.pop(), ...(extra || [])];
  const sinLatam = armar({ propiedades: {} }); sinLatam.raiz.hijas.length = 0; sinLatam.preparar();
  eq("sin «LatAm» en esta cuenta: lo dice, no guarda ninguna carpeta y no muestra la clave", noLog(sinLatam), [true, false, "✗ REGISTRO: esta cuenta no tiene una carpeta «LatAm» en Mi unidad (¿entraste con la cuenta dueña de «LatAm»?)"]);
  const suelta = armar({ propiedades: {} }); suelta.raiz.hijas.length = 0; suelta.carpeta("Registro", suelta.raiz); suelta.preparar();
  eq("una «Registro» suelta en Mi unidad (sin «LatAm») no se toma", [suelta.props.REGISTRO, suelta.log.pop().includes("no tiene una carpeta «LatAm»")], [undefined, true]);
  const dosLatam = armar({ propiedades: {} }); dosLatam.carpeta("LatAm", dosLatam.raiz); dosLatam.preparar();
  eq("con dos «LatAm»: no adivina, pide cargarla a mano", [dosLatam.props.REGISTRO, dosLatam.log.pop().includes("hay más de una carpeta «LatAm»")], [undefined, true]);
  const dosConReg = armar({ propiedades: {} }); dosConReg.carpeta("Registro", dosConReg.carpeta("LatAm", dosConReg.raiz)); dosConReg.preparar();   // las dos «LatAm» con su «Registro»: tampoco elige una
  eq("con dos «LatAm», cada una con su «Registro»: no elige ninguna", [dosConReg.props.REGISTRO, dosConReg.log.pop().includes("hay más de una carpeta «LatAm»")], [undefined, true]);
  const sinReg = armar({ propiedades: {} }); sinReg.latam.hijas.length = 0; sinReg.preparar();
  eq("«LatAm» sin «Registro» adentro: lo dice", [sinReg.props.REGISTRO, sinReg.log.pop()], [undefined, "✗ REGISTRO: «LatAm» no tiene una carpeta «Registro» adentro"]);
  const dosReg = armar({ propiedades: {} }); dosReg.carpeta("Registro", dosReg.latam); dosReg.preparar();
  eq("con dos «Registro» en «LatAm»: no adivina", [dosReg.props.REGISTRO, dosReg.log.pop().includes("tiene más de una carpeta «Registro»")], [undefined, true]);
  const caido = armar({ propiedades: {} }); caido.fallas.raiz = "Servicio no disponible"; caido.preparar();
  eq("si Drive no deja mirar la raíz: lo dice y no inventa nada", [caido.props.REGISTRO, caido.log.some(l => l.includes("Servicio no disponible"))], [undefined, false]);
}

/* ---------- De punta a punta: la función de Supabase (copiarPorPuente) hablando con este programita ---------- */
{
  const PUENTE = { url: "https://script.google.com/macros/s/AKfycbxUnaDireccionInventadaDeApps0123456789/exec", clave: CLAVE };
  const conectar = m => async (url, op) => new Response(m.crudo(op.body), { status: 200 });
  const entrada = (extra = {}, gasto = GASTO, nombreArchivo = "Taxi.pdf") => {
    const plan = planDeDestino({ rutina: false, desde: "2026-11-16", fechaGasto: "2026-11-22", lugar: "Visita a Quito", destinos: ["Visita a Quito", "Visita a Guayaquil"], nombreViaje: null });
    return { gastoId: gasto, registroId: REGISTRO, nombres: ["Ana", "anita", "Ana Pérez"], destino: plan,
      archivo: { nombre: nombreDelArchivo({ fecha: "2026-11-22", concepto: "Pasaje de Quito a Guayaquil", actividad: plan.actividad, nombreOriginal: nombreArchivo, tipo: "application/pdf" }), tipo: "application/pdf", bytes: new TextEncoder().encode("%PDF-1.4 de mentira") }, ...extra };
  };
  const m = armar();
  m.crudo = cuerpo => JSON.stringify(m.post(cuerpo));
  const traer = conectar(m);
  const a = await copiarPorPuente(traer, PUENTE, entrada());
  eq("punta a punta: la primera copia crea las carpetas del viaje y sube el archivo (lo que la cuenta de servicio no podía)", [a.ok, a.ya, a.creadas, m.arbol()],
    [true, false, ["año", "control", "persona", "mes", "hoja"], ["2026", "  Control de Gastos", "    Ana", "      11. Noviembre", "        Quito y Guayaquil", "          · 22-11-2026 - Pasaje de Quito a Guayaquil - Quito y Guayaquil.pdf"]]);
  const b = await copiarPorPuente(traer, PUENTE, entrada({}, OTRO_GASTO, "Taxi2.pdf"));
  const c = await copiarPorPuente(traer, PUENTE, entrada({}, "c1000000-0000-4000-8000-000000000003", "Taxi3.pdf"));
  eq("punta a punta: los tres pasajes de un mismo viaje caen en UNA sola carpeta (no dos, como la primera vez)", [b.ok, c.ok, b.creadas, c.creadas, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre").hijas.length, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos.length], [true, true, [], [], 1, 3]);
  const otra = await copiarPorPuente(traer, PUENTE, entrada());
  eq("punta a punta: copiar el mismo gasto otra vez no lo repite", [otra.ok, otra.ya, otra.id === a.id, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos.length], [true, true, true, 3]);
  const mala = await copiarPorPuente(traer, { ...PUENTE, clave: "UnaClaveQueNoEsLaDelProgramita00" }, entrada({}, "c1000000-0000-4000-8000-000000000004"));
  eq("punta a punta: con una clave que no es, el puente no guarda nada y la función lo anota como falta de permiso (no se reintenta solo)", [mala, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos.length], [{ ok: false, motivo: "permiso", reintentar: false }, 3]);
  const otroRegistro = await copiarPorPuente(traer, PUENTE, entrada({ registroId: "OtroRegistroQueNoEsEste1" }, "c1000000-0000-4000-8000-000000000005"));
  eq("punta a punta: si en Toldot se cambió el link de «Registro» y el puente sigue con el viejo: «carpeta», y no se guarda en ninguna parte", [otroRegistro, m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil").archivos.length], [{ ok: false, motivo: "carpeta", reintentar: false }, 3]);
  const ocupado = armar(); ocupado.crudo = cuerpo => JSON.stringify(ocupado.post(cuerpo)); ocupado.bloqueado = true;
  eq("punta a punta: con otra copia en curso, la función la deja pendiente para más tarde", await copiarPorPuente(conectar(ocupado), PUENTE, entrada()), { ok: false, motivo: "google", reintentar: true });
  // Con una carpeta de la persona que ya existía con otro nombre posible.
  const viejo = armar(); const a2 = viejo.carpeta("2026"), c2 = viejo.carpeta("Control de Gastos", a2); viejo.carpeta("Ana Pérez", c2);
  viejo.crudo = cuerpo => JSON.stringify(viejo.post(cuerpo));
  const d = await copiarPorPuente(conectar(viejo), PUENTE, entrada());
  eq("punta a punta: la carpeta de la persona que ya está con su nombre entero se reconoce (no se crea «Ana» al lado)", [d.ok, d.creadas, c2.hijas.map(h => h.nombre)], [true, ["mes", "hoja"], ["Ana Pérez"]]);
}

/* ---------- Con una conexión de verdad: la redirección de Apps Script ---------- */
{
  // Apps Script no contesta el POST en la misma dirección: devuelve una redirección (302) a otra, y la respuesta está ahí; esa se
  // pide con GET (si se le repite el POST, da 405). El doble de arriba lo contesta todo de una, y por eso no podía ver si la
  // función sigue bien la redirección. Acá hay un servidor de verdad que se porta como Apps Script y el fetch de verdad.
  const PUENTE = { url: "https://script.google.com/macros/s/AKfycbxUnaDireccionInventadaDeApps0123456789/exec", clave: CLAVE };
  const m = armar(), guardadas = new Map(), vistas = []; let n = 0, modo = "json";
  const servidor = http.createServer((req, res) => {
    const partes = []; req.on("data", d => partes.push(d));
    req.on("end", () => {
      const cuerpo = Buffer.concat(partes).toString("utf8"), ruta = req.url.split("?")[0];
      vistas.push(req.method + " " + ruta.replace(/\/s\/.*\/exec/, "/s/…/exec") + (req.method === "POST" ? " " + req.headers["content-type"] : ""));
      if(ruta === "/macros/s/AKfycbxUnaDireccionInventadaDeApps0123456789/exec" && req.method === "POST"){
        const id = "k" + (++n);
        guardadas.set(id, modo === "html" ? "<!DOCTYPE html><html><body>Iniciar sesión – Cuentas de Google</body></html>" : JSON.stringify(m.post(cuerpo)));
        res.writeHead(302, { Location: `http://127.0.0.1:${servidor.address().port}/macros/echo?user_content_key=${id}` }); return res.end();
      }
      if(ruta === "/macros/echo" && req.method === "GET"){
        const t = guardadas.get(new URL(req.url, "http://x").searchParams.get("user_content_key"));
        res.writeHead(t ? 200 : 404, { "Content-Type": modo === "html" ? "text/html; charset=utf-8" : "application/json; charset=utf-8" }); return res.end(t || "no hay");
      }
      res.writeHead(req.method === "GET" ? 404 : 405); res.end("no");
    });
  });
  await new Promise(ok => servidor.listen(0, "127.0.0.1", ok));
  const traer = (url, op) => fetch(url.replace("https://script.google.com", "http://127.0.0.1:" + servidor.address().port), op);
  try{
    const plan = planDeDestino({ rutina: false, desde: "2026-11-16", fechaGasto: "2026-11-22", lugar: "Visita a Quito", destinos: ["Visita a Quito", "Visita a Guayaquil"], nombreViaje: null });
    const entrada = (gasto, bytes) => ({ gastoId: gasto, registroId: REGISTRO, nombres: ["Ana"], destino: plan, archivo: { nombre: "Pasaje.pdf", tipo: "application/pdf", bytes } });
    const grande = new Uint8Array(3 * 1024 * 1024).map((_, i) => (i * 31 + 7) % 256);
    const a = await copiarPorPuente(traer, PUENTE, entrada(GASTO, grande));
    const hoja = m.buscar("2026", "Control de Gastos", "Ana", "11. Noviembre", "Quito y Guayaquil");
    eq("conexión de verdad: sigue la redirección (un POST a la dirección del puente y un GET a la de la respuesta) y sube un archivo de 3 MB entero",
      [a.ok, a.ya, hoja && hoja.archivos.length, hoja && Buffer.compare(Buffer.from(hoja.archivos[0].bytes), Buffer.from(grande)) === 0, vistas],
      [true, false, 1, true, ["POST /macros/s/…/exec text/plain;charset=utf-8", "GET /macros/echo"]]);
    const b = await copiarPorPuente(traer, PUENTE, entrada(GASTO, grande));
    eq("conexión de verdad: el mismo gasto otra vez no se repite", [b.ok, b.ya, hoja.archivos.length], [true, true, 1]);
    const mala = await copiarPorPuente(traer, { ...PUENTE, clave: "UnaClaveQueNoEsLaDelProgramita00" }, entrada(OTRO_GASTO, grande));
    eq("conexión de verdad: con otra clave, «permiso» y no se reintenta solo", [mala.ok, mala.motivo, mala.reintentar, hoja.archivos.length], [false, "permiso", false, 1]);
    // Publicado mal («Quién tiene acceso» distinto de «Cualquier persona»), Google contesta la página para iniciar sesión, no un JSON.
    modo = "html";
    const html = await copiarPorPuente(traer, PUENTE, entrada(OTRO_GASTO, grande));
    eq("conexión de verdad: si Google contesta una página para iniciar sesión en vez de un JSON: queda para reintentar, no se rompe ni se guarda nada", [html, hoja.archivos.length], [{ ok: false, motivo: "google", reintentar: true }, 1]);
    modo = "json";
    const sinRuta = await copiarPorPuente((url, op) => traer(url.replace("/exec", "/otra"), op), PUENTE, entrada(OTRO_GASTO, grande));
    eq("conexión de verdad: una dirección que no existe (404): queda para reintentar", [sinRuta, hoja.archivos.length], [{ ok: false, motivo: "google", reintentar: true }, 1]);
  } finally {
    servidor.closeAllConnections(); await new Promise(ok => servidor.close(ok));
  }
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
