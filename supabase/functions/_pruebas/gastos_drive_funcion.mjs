/* ======================================================================
   La función `gastos-drive` (supabase/functions/_compartido/gastos_drive_funcion.mjs): copiar los comprobantes de
   Gastos a Drive con la cuenta de servicio de Gastos. Todo contra un Supabase (la base y el bucket), un Drive y un
   Google de mentira, con personas inventadas (@example.org) y una llave RSA armada en el momento.
   ====================================================================== */
import { generateKeyPairSync } from "node:crypto";
import { atender, ALCANCE_LECTURA } from "../_compartido/gastos_drive_funcion.mjs";
import { ALCANCE_DRIVE, MESES, nombreDeMes } from "../_compartido/gastos_drive.mjs";
import { olvidarPermisos } from "../_compartido/google.mjs";
import { drive, REGISTRO } from "./_drive_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const CUENTA = JSON.stringify({ type: "service_account", client_email: "gastos@proyecto.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://oauth2.googleapis.com/token" });
const de64 = s => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const BASE = "https://proyecto.supabase.co";
const ENV = { SUPABASE_URL: BASE, GOOGLE_CUENTA_GASTOS: CUENTA };
const GASTO = "11111111-2222-3333-4444-555555555555";
const SESION = { authorization: "Bearer jwt-de-ana", apikey: "anon-key-de-prueba" };
const PDF = new TextEncoder().encode("%PDF-1.4 un comprobante de mentira");

// Lo que contesta la base (gastos_drive_destino) para un viaje, y variantes.
const destino = (extra = {}, gasto = {}) => ({ activo: true, listo: true,
  gasto: { id: GASTO, fecha: "2026-09-05", concepto: "Taxi", archivo: `gastos/${GASTO}/ticket.pdf`, archivo_nombre: "ticket.pdf", archivo_tipo: "application/pdf", ...gasto },
  autor: "ana@example.org", registro: REGISTRO, nombres: ["Persona A"], rutina: false, mes_rutina: null, desde: "2026-09-04", lugar: "Curazao", de_quien: null, ...extra });
// «Registro» con el 2026, su «Control de Gastos», la carpeta de «Persona A» y sus doce meses, como los tiene el equipo.
function anioArmado(){
  const d = drive();
  const anio = d.carpeta("2026", REGISTRO), control = d.carpeta("Control de Gastos", anio.id), p = d.carpeta("Persona A", control.id);
  const meses = Object.fromEntries(MESES.map((m, i) => [i + 1, d.carpeta(nombreDeMes(i + 1), p.id)]));
  return Object.assign(d, { anio, control, persona: p, meses });
}
const arbol = (d, padre, nivel = 0) => d.hijos(padre).flatMap(c => [`${"  ".repeat(nivel)}${c.name}`, ...arbol(d, c.id, nivel + 1)]);

function mundo(o = {}){
  olvidarPermisos();
  const { admin = true, almacen = {} } = o;
  const d = o.drive || anioArmado();
  const dest = "destino" in o ? o.destino : destino();
  const reg = { base: [], marcas: [], tokens: [], scopes: [], almacen: [], google: 0, puente: [] };
  const json = (v, estado = 200) => new Response(JSON.stringify(v), { status: estado });
  const traer = async (url, op = {}) => {
    const u = String(url);
    if(u === "https://oauth2.googleapis.com/token"){
      if(o.tokenNiega) return json({ error: "invalid_grant", error_description: "gastos@proyecto.iam…" }, 400);
      const [, datos] = new URLSearchParams(op.body).get("assertion").split(".");
      reg.scopes.push(JSON.parse(de64(datos)).scope); reg.tokens.push(1);
      return json({ access_token: "permiso-" + reg.tokens.length, expires_in: 3600 });
    }
    if(u.startsWith(`${BASE}/rest/v1/rpc/`)){
      const nombre = u.split("/rpc/")[1], args = op.body ? JSON.parse(op.body) : {};
      reg.base.push({ nombre, auth: op.headers.Authorization, apikey: op.headers.apikey, args });
      if(o.rpc401) return json({}, 401);
      if(o.rpcCae) throw new Error("sin red");
      if(nombre === "puede_gestionar_gastos_drive") return json(admin);
      if(nombre === "gastos_drive_destino"){ if(o.destinoFalla) return json({}, 500); return json(typeof dest === "function" ? dest(args) : dest); }
      if(nombre === "gastos_drive_marcar"){ reg.marcas.push(args); if(o.marcarFalla) return json({}, 500); return json(true); }
      throw new Error("función inesperada: " + nombre);
    }
    if(u.startsWith(`${BASE}/storage/v1/object/authenticated/adjuntos/`)){
      reg.almacen.push({ u, auth: op.headers.Authorization, apikey: op.headers.apikey });
      if(almacen.tira) throw new Error("sin red del bucket");
      const cuerpo = almacen.estado && almacen.estado >= 400 ? "{}" : (almacen.bytes || PDF);
      return new Response(cuerpo, { status: almacen.estado || 200, headers: almacen.largo ? { "content-length": String(almacen.largo) } : {} });
    }
    if(u.startsWith("https://www.googleapis.com/")){
      reg.google++;
      if(op.headers?.Authorization !== "Bearer permiso-" + reg.tokens.length) return json({}, 401);
      return d.fetch(u, op);
    }
    if(u.startsWith("https://script.google.com/macros/s/")){
      // El puente (Google Apps Script de la cuenta dueña de «Registro»): lo que le llega, y lo que contesta la prueba.
      reg.puente.push({ u, metodo: op.method, redirect: op.redirect, tipo: op.headers?.["Content-Type"], conSenal: !!op.signal, cuerpo: JSON.parse(op.body) });
      if(o.puenteCae) throw new Error("se cortó la red hacia el puente de Ana Pérez <ana@example.org>");
      const r = typeof o.puente === "function" ? o.puente(JSON.parse(op.body), reg.puente.length) : o.puente;
      return r instanceof Response ? r : json(r ?? { ok: true, id: "ArchivoDelPuente0001", ya: false, creadas: [0, 3, 4] });
    }
    throw new Error("pedido inesperado: " + u);
  };
  return { traer, reg, d };
}
async function llamar(m, cuerpo, { sesion = true, origen, metodo = "POST", env = ENV } = {}){
  const headers = { ...(sesion ? SESION : {}), ...(origen ? { origin: origen } : {}), "content-type": "application/json" };
  const req = new Request(`${BASE}/functions/v1/gastos-drive`, { method: metodo, headers, body: metodo === "POST" ? (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)) : undefined });
  const r = await atender(req, { env: k => env[k], fetch: m.traer, ahora: () => 1_700_000_000_000 });
  const texto = await r.text(); let c = null; try{ c = JSON.parse(texto); }catch(e){ /* sin cuerpo */ }
  return { estado: r.status, cuerpo: c, cab: r.headers };
}
const copiar = (m, extra = {}, opc) => llamar(m, { accion: "copiar", gasto: GASTO, ...extra }, opc);
const previsualizar = (m, opc) => llamar(m, { accion: "previsualizar", gasto: GASTO }, opc);
const resumen = r => [r.estado, r.cuerpo];

/* ---------- Quién puede llamar ---------- */
{
  const m = mundo();
  eq("OPTIONS: contesta 204 con los permisos de la página de verdad", (await (async () => { const r = await llamar(m, "", { metodo: "OPTIONS", origen: "https://team-latam.github.io" }); return [r.estado, r.cab.get("access-control-allow-origin")]; })()), [204, "https://team-latam.github.io"]);
  eq("OPTIONS: de otra página, 204 pero sin permiso", (await (async () => { const r = await llamar(m, "", { metodo: "OPTIONS", origen: "https://mala.example.org" }); return [r.estado, r.cab.get("access-control-allow-origin")]; })()), [204, null]);
  eq("GET: no", (await llamar(m, "", { metodo: "GET" })).estado, 405);
  eq("sin sesión: 401", resumen(await copiar(m, {}, { sesion: false })), [401, { error: "sin-sesion" }]);
  eq("con un «Authorization» que no es Bearer: 401", (await (async () => { const req = new Request(`${BASE}/x`, { method: "POST", headers: { authorization: "Basic abc", apikey: "k" }, body: "{}" }); return (await atender(req, { env: k => ENV[k], fetch: m.traer })).status; })()), 401);
  eq("sin apikey: 401", (await (async () => { const req = new Request(`${BASE}/x`, { method: "POST", headers: { authorization: "Bearer jwt" }, body: "{}" }); return (await atender(req, { env: k => ENV[k], fetch: m.traer })).status; })()), 401);
  eq("sin la llave de la cuenta: «sin-configurar»", resumen(await copiar(m, {}, { env: { SUPABASE_URL: BASE } })), [503, { error: "sin-configurar" }]);
  eq("sin la dirección de Supabase: «sin-configurar»", resumen(await copiar(m, {}, { env: { GOOGLE_CUENTA_GASTOS: CUENTA } })), [503, { error: "sin-configurar" }]);
  eq("un cuerpo que no es JSON: 400", resumen(await llamar(m, "esto no es json")), [400, { error: "pedido" }]);
  eq("una acción que no existe: 400", resumen(await llamar(m, { accion: "borrar-todo" })), [400, { error: "pedido" }]);
  eq("las acciones de antes (elegir carpetas de personas o de años) ya no existen: 400", [resumen(await llamar(m, { accion: "carpetas", anio: 2026 }))[0], resumen(await llamar(m, { accion: "comprobar-anio", link: "x" }))[0]], [400, 400]);
  eq("sin acción: 400", resumen(await llamar(m, {})), [400, { error: "pedido" }]);
  eq("un cuerpo «null»: 400", resumen(await llamar(m, "null")), [400, { error: "pedido" }]);
  eq("copiar sin decir qué gasto: 400", resumen(await llamar(m, { accion: "copiar" })), [400, { error: "pedido" }]);
  eq("copiar con algo que no es un id de gasto: 400", resumen(await llamar(m, { accion: "copiar", gasto: "../../etc/passwd" })), [400, { error: "pedido" }]);
  eq("copiar con un id en mayúsculas: 400 (los de la base son en minúscula)", resumen(await llamar(m, { accion: "copiar", gasto: "AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE" })), [400, { error: "pedido" }]);
  eq("previsualizar con un id raro: 400", resumen(await llamar(m, { accion: "previsualizar", gasto: "x" })), [400, { error: "pedido" }]);
  eq("nada de eso llegó a la base ni a Google", [m.reg.base.length, m.reg.google, m.reg.tokens.length], [0, 0, 0]);
}

/* ---------- Copiar: lo que sale bien ---------- */
{
  const m = mundo();
  const r = await copiar(m);
  const hoja = m.d.hijos(m.d.meses[9].id)[0];
  eq("copiar un viaje: queda copiado", resumen(r), [200, { estado: "copiado", ya: false, creadas: ["hoja"] }]);
  eq("copiar: el archivo queda en persona › mes › viaje, con su nombre y su marca", [hoja && hoja.name, hoja && m.d.nombres(hoja.id), hoja && m.d.hijos(hoja.id)[0].appProperties.toldot_gasto], ["Curazao", ["5-9-2026 - Taxi - Curazao.pdf"], GASTO]);
  eq("copiar: el contenido llega entero", Buffer.from(m.d.hijos(hoja.id)[0].bytes).toString("latin1"), "%PDF-1.4 un comprobante de mentira");
  eq("copiar: pregunta a la base a dónde va, con la sesión de quien llama y solo el id del gasto", m.reg.base.filter(b => b.nombre === "gastos_drive_destino").map(b => [b.auth, b.apikey, b.args]), [["Bearer jwt-de-ana", "anon-key-de-prueba", { p_gasto: GASTO }]]);
  eq("copiar: el comprobante se lee del bucket con esa misma sesión", m.reg.almacen.map(a => [a.u, a.auth, a.apikey]), [[`${BASE}/storage/v1/object/authenticated/adjuntos/gastos/${GASTO}/ticket.pdf`, "Bearer jwt-de-ana", "anon-key-de-prueba"]]);
  eq("copiar: lo anota como copiado, con el ID del archivo en Drive", m.reg.marcas, [{ p_gasto: GASTO, p_estado: "copiado", p_drive_id: m.d.hijos(hoja.id)[0].id, p_motivo: null }]);
  eq("copiar: anota con la sesión de quien llama", m.reg.base.filter(b => b.nombre === "gastos_drive_marcar").map(b => b.auth), ["Bearer jwt-de-ana"]);
  eq("copiar: pide a Google el permiso de escribir en Drive, y uno solo", m.reg.scopes, [ALCANCE_DRIVE]);
  eq("copiar: lo de Drive va con el permiso de un rato", m.reg.google > 0, true);
  eq("copiar: la respuesta no trae ningún ID de carpeta de Drive", JSON.stringify(r.cuerpo).includes(REGISTRO), false);
  const otra = await copiar(m);
  eq("copiar otra vez: no sube nada de nuevo y lo anota de nuevo", [resumen(otra), m.d.hijos(hoja.id).length, m.reg.marcas.length], [[200, { estado: "copiado", ya: true, creadas: [] }], 1, 2]);
  eq("copiar otra vez: reusa el permiso de Google", m.reg.tokens.length, 1);
}
{
  const m = mundo({ destino: destino({ rutina: true, mes_rutina: "2026-09-01", desde: null, lugar: "Rutina de septiembre" }, { fecha: "2026-09-12", concepto: "Cena", archivo_nombre: "cena.jpg", archivo_tipo: "image/jpeg" }) });
  const r = await copiar(m);
  const rutina = m.d.hijos(m.d.meses[9].id)[0];
  eq("copiar la rutina: va a persona › mes › Rutina", [r.cuerpo.estado, rutina && rutina.name, rutina && m.d.nombres(rutina.id)], ["copiado", "Rutina", ["12-9-2026 - Cena - Rutina.jpg"]]);
}
{
  // Un viaje con varios destinos (32-gastos-destinos.sql): una sola carpeta con los lugares juntos, en el mes en que empieza el primero.
  const m = mundo({ destino: destino({ desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita", "Visita a Quito"], nombre_viaje: null }, { fecha: "2026-11-19" }) });
  const r = await copiar(m);
  eq("copiar un viaje de varios destinos: una carpeta con los lugares juntos, en el mes del primero, y el archivo con el mismo nombre", [r.cuerpo.estado, m.d.hijos(m.d.meses[11].id).map(c => c.name),
    m.d.nombres(m.d.hijos(m.d.meses[11].id)[0].id)], ["copiado", ["Guayaquil, Montañita y Quito"], ["19-11-2026 - Taxi - Guayaquil, Montañita y Quito.pdf"]]);
}
{
  const m = mundo({ destino: destino({ desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"], nombre_viaje: "Viaje a Ecuador" }, { fecha: "2026-11-19" }) });
  await copiar(m);
  eq("copiar un viaje con nombre puesto a mano: la carpeta lleva ese nombre", m.d.hijos(m.d.meses[11].id).map(c => c.name), ["Viaje a Ecuador"]);
}
{
  // Dos comprobantes del mismo viaje, de dos destinos, van a la MISMA carpeta (no una por destino).
  const m = mundo({ destino: destino({ desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"] }, { fecha: "2026-11-16" }) });
  await copiar(m);
  m.reg.destino = destino({ desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"] }, { id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", fecha: "2026-11-20", concepto: "Cena", archivo: "gastos/dddddddd-dddd-4ddd-8ddd-dddddddddddd/c.pdf" });
  eq("copiar: dos comprobantes de un mismo viaje caen en la misma carpeta", m.d.hijos(m.d.meses[11].id).length, 1);
}
{
  const m = mundo({ destino: destino({ desde: "2026-03-28", lugar: "La Paz" }, { fecha: "2026-04-02" }) });
  const r = await copiar(m);
  eq("copiar un viaje que cruza de mes: va en el mes en que empieza", [r.cuerpo.estado, m.d.hijos(m.d.meses[3].id).map(c => c.name), m.d.hijos(m.d.meses[4].id).length], ["copiado", ["La Paz"], 0]);
}
{
  const m = mundo({ destino: destino({}, { archivo: `gastos/${GASTO}/mi factura ñandú.pdf`, archivo_nombre: "mi factura ñandú.pdf" }) });
  await copiar(m);
  eq("copiar: el nombre del archivo en el bucket se codifica en el pedido", m.reg.almacen[0].u, `${BASE}/storage/v1/object/authenticated/adjuntos/gastos/${GASTO}/mi%20factura%20%C3%B1and%C3%BA.pdf`);
}
{
  const m = mundo({ destino: destino({ de_quien: "Persona B" }) });
  await copiar(m);
  eq("copiar un viaje de otra persona: la carpeta lleva «Lugar - Persona»", m.d.hijos(m.d.meses[9].id).map(c => c.name), ["Curazao - Persona B"]);
}
{
  // Quien copia lo suyo no es admin: copiar no le pregunta si lo es (lo que decide es la base, con gastos_drive_destino).
  const m = mundo({ admin: false });
  eq("copiar sin ser admin: se copia y no se le pregunta a la base si es admin", [resumen(await copiar(m)), m.reg.base.map(b => b.nombre)], [[200, { estado: "copiado", ya: false, creadas: ["hoja"] }], ["gastos_drive_destino", "gastos_drive_marcar"]]);
}

/* ---------- Copiar: lo que se crea solo ---------- */
{
  const m = mundo({ drive: drive(), destino: destino({ nombres: ["Lola", "lola.m", "Dolores Martínez"] }) });
  const r = await copiar(m);
  eq("la primera vez que alguien rinde, con «Registro» vacío: se crea todo el camino", [r.estado, r.cuerpo.estado, r.cuerpo.creadas], [200, "copiado", ["año", "control", "persona", "mes", "hoja"]]);
  eq("el árbol queda armado con los nombres de siempre y la persona con su nombre de pila", arbol(m.d, REGISTRO), ["2026", "  Control de Gastos", "    Lola", "      09. Septiembre", "        Curazao", "          5-9-2026 - Taxi - Curazao.pdf"]);
}
{
  const m = mundo({ destino: destino({ desde: "2025-11-20", lugar: "Quito" }, { fecha: "2025-11-21" }) });
  const r = await copiar(m);
  eq("rendir algo de un año anterior: se crea el 2025 y todo lo de adentro", [r.cuerpo.estado, r.cuerpo.creadas, arbol(m.d, REGISTRO).slice(-6)], ["copiado", ["año", "control", "persona", "mes", "hoja"],
    ["2025", "  Control de Gastos", "    Persona A", "      11. Noviembre", "        Quito", "          21-11-2025 - Taxi - Quito.pdf"]]);
}
{
  const m = mundo({ destino: destino({ rutina: true, mes_rutina: "2027-01-01", desde: null, lugar: "Rutina" }, { fecha: "2027-01-04" }) });
  const r = await copiar(m);
  eq("rendir en el año que viene: se crea el 2027 sin que nadie lo cargue", [r.cuerpo.estado, r.cuerpo.creadas.slice(0, 2)], ["copiado", ["año", "control"]]);
}
{
  const d = anioArmado(); d.carpeta("Iván", d.control.id);
  const m = mundo({ drive: d, destino: destino({ nombres: ["Ivan", "Iván Gómez"] }) });
  const r = await copiar(m);
  eq("una persona cuya carpeta ya existe con tilde usa esa y no crea «Ivan»", [r.cuerpo.creadas.includes("persona"), d.nombres(d.control.id)], [false, ["Persona A", "Iván"]]);
}

/* ---------- Copiar: lo que todavía no se puede ---------- */
{
  const m = mundo({ destino: { activo: false } });
  eq("apagado: no se copia nada", resumen(await copiar(m)), [200, { estado: "apagado" }]);
  eq("apagado: ni se anota nada ni se llama a Google ni al bucket", [m.reg.marcas.length, m.reg.google, m.reg.tokens.length, m.reg.almacen.length], [0, 0, 0, 0]);
}
{
  const m = mundo({ destino: null });
  eq("un gasto que no es de quien llama (o no existe): 404", resumen(await copiar(m)), [404, { error: "no-encontrado" }]);
  eq("…y no se llama a nadie más", [m.reg.marcas.length, m.reg.google, m.reg.almacen.length], [0, 0, 0]);
}
for(const motivo of ["borrador", "sin-archivo", "sin-vincular"]){
  const m = mundo({ destino: { activo: true, listo: false, motivo } });
  eq(`todavía no: ${motivo}`, [resumen(await copiar(m)), m.reg.marcas.length, m.reg.google], [[200, { estado: "todavia", motivo }], 0, 0]);
}

/* ---------- Copiar: lo que falta cargar (lo arregla un admin) ---------- */
{
  const m = mundo({ destino: destino({ registro: null }) });
  eq("sin la carpeta «Registro» cargada: error, sin tocar Drive ni el bucket", [resumen(await copiar(m)), m.reg.marcas, m.reg.google, m.reg.almacen.length],
    [[200, { estado: "error", motivo: "sin-registro" }], [{ p_gasto: GASTO, p_estado: "error", p_drive_id: null, p_motivo: "sin-registro" }], 0, 0]);
}
{
  const m = mundo({ destino: destino({ desde: null, mes_rutina: null }, { fecha: null }) });
  eq("sin fecha de dónde sacar el mes: error", [resumen(await copiar(m)), m.reg.marcas[0].p_estado, m.reg.marcas[0].p_motivo, m.reg.google], [[200, { estado: "error", motivo: "sin-fecha" }], "error", "sin-fecha", 0]);
}
{
  const m = mundo({ destino: destino({ nombres: [] }) });
  eq("sin ningún nombre para la carpeta de la persona: error, y no se crea nada", [resumen(await copiar(m)), m.reg.marcas[0].p_motivo, m.d.llamadas.filter(l => l.metodo === "POST").length], [[200, { estado: "error", motivo: "sin-nombre" }], "sin-nombre", 0]);
}

/* ---------- Copiar: lo que falla del bucket ---------- */
for(const [estado, quedaComo, motivo] of [[404, "error", "archivo"], [403, "error", "archivo"], [400, "error", "archivo"], [500, "pendiente", "archivo"], [503, "pendiente", "archivo"]]){
  const m = mundo({ almacen: { estado } });
  eq(`bucket ${estado}: queda ${quedaComo} (${motivo}) y no llega a Google`, [resumen(await copiar(m)), m.reg.marcas.map(x => x.p_estado), m.reg.tokens.length], [[200, { estado: quedaComo, motivo }], [quedaComo], 0]);
}
{
  const m = mundo({ almacen: { tira: true } });
  eq("el bucket no contesta: pendiente, para reintentar", [resumen(await copiar(m)), m.reg.marcas.map(x => x.p_estado)], [[200, { estado: "pendiente", motivo: "archivo" }], ["pendiente"]]);
}
{
  const m = mundo({ almacen: { estado: 401 } });
  eq("el bucket dice que la sesión no vale: 401", [resumen(await copiar(m)), m.reg.marcas.length], [[401, { error: "sin-sesion" }], 0]);
}
{
  const m = mundo({ almacen: { largo: 25 * 1024 * 1024 + 1 } });
  eq("un comprobante de más de 25 MB: error, sin leerlo ni subirlo", [resumen(await copiar(m)), m.reg.google], [[200, { estado: "error", motivo: "muy-grande" }], 0]);
}
{
  const m = mundo({ almacen: { largo: 25 * 1024 * 1024 } });
  eq("uno de justo 25 MB según el bucket sí pasa a leerse", resumen(await copiar(m)), [200, { estado: "copiado", ya: false, creadas: ["hoja"] }]);
}
{
  const m = mundo({ almacen: { bytes: new Uint8Array(0) } });
  eq("un archivo vacío: error", [resumen(await copiar(m)), m.reg.marcas[0].p_estado], [[200, { estado: "error", motivo: "sin-archivo" }], "error"]);
}

/* ---------- Copiar: lo que falla de Google ---------- */
{
  const m = mundo({ tokenNiega: true });
  const r = await copiar(m);
  eq("Google no da el permiso: pendiente, para reintentar", [resumen(r), m.reg.marcas.map(x => [x.p_estado, x.p_motivo])], [[200, { estado: "pendiente", motivo: "google" }], [["pendiente", "google"]]]);
  eq("…y no se devuelve lo que dijo Google (traía el correo de la cuenta)", JSON.stringify(r.cuerpo).includes("proyecto"), false);
}
for(const [nombre, falla, estado, motivo] of [
  ["403 sin permiso de escribir", { estado: 403, cuerpo: { error: { message: "The user does not have sufficient permissions for file xyz" } } }, "error", "permiso"],
  ["404 la carpeta no se compartió", { estado: 404, cuerpo: { error: { message: "File not found: Id001" } } }, "error", "carpeta"],
  ["429 límite de pedidos", { estado: 429, cuerpo: {} }, "pendiente", "limite"],
  ["403 por cuota", { estado: 403, cuerpo: { error: { message: "User Rate Limit Exceeded" } } }, "pendiente", "limite"],
  ["500 un corte de Google", { estado: 500, cuerpo: {} }, "pendiente", "google"],
  ["una caída de la red", { cortar: true }, "pendiente", "google"],
]){
  const m = mundo();
  m.d.fallas.push({ cuando: (met, u) => u.pathname.startsWith("/upload") || met === "POST", ...falla });
  const r = await copiar(m);
  eq(`Drive: ${nombre}`, [resumen(r), m.reg.marcas.map(x => [x.p_estado, x.p_motivo])], [[200, { estado, motivo }], [[estado, motivo]]]);
  eq(`Drive: ${nombre}: lo que dijo Google no sale`, [JSON.stringify(r.cuerpo).includes("xyz"), JSON.stringify(r.cuerpo).includes("Id001"), JSON.stringify(r.cuerpo).includes("example")], [false, false, false]);
}
{
  const m = mundo();
  m.d.fallas.push({ cuando: (met, u) => u.pathname.startsWith("/upload"), estado: 500, cuerpo: {}, una: true });
  const a = await copiar(m);
  const b = await copiar(m);
  eq("reintento: la primera queda pendiente y la segunda copia", [a.cuerpo.estado, b.cuerpo.estado, m.reg.marcas.map(x => x.p_estado)], ["pendiente", "copiado", ["pendiente", "copiado"]]);
}

/* ---------- Copiar: cuando falla la base ---------- */
{
  const m = mundo({ rpc401: true });
  eq("la base dice que la sesión no vale (al preguntar el destino): 401", resumen(await copiar(m)), [401, { error: "sin-sesion" }]);
}
{
  const m = mundo({ destinoFalla: true });
  eq("la base falla al preguntar el destino: 502", [resumen(await copiar(m)), m.reg.google], [[502, { error: "base" }], 0]);
}
{
  const m = mundo({ rpcCae: true });
  eq("la base no contesta: 502", resumen(await copiar(m)), [502, { error: "base" }]);
}
{
  const m = mundo({ marcarFalla: true });
  const r = await copiar(m);
  const hoja = m.d.hijos(m.d.meses[9].id)[0];
  eq("la base falla al anotar la copia: 502, pero el archivo ya está en Drive", [resumen(r), m.d.nombres(hoja.id)], [[502, { error: "base" }], ["5-9-2026 - Taxi - Curazao.pdf"]]);
  const m2 = mundo({ drive: m.d });
  const otra = await copiar(m2);
  eq("…y al reintentar no se sube de nuevo: se anota la que ya estaba", [resumen(otra), m.d.hijos(hoja.id).length], [[200, { estado: "copiado", ya: true, creadas: [] }], 1]);
}
{
  const m = mundo({ destino: destino({ registro: null }), marcarFalla: true });
  eq("un error que no se pudo anotar tampoco rompe la respuesta: 502", resumen(await copiar(m)), [502, { error: "base" }]);
}

/* ---------- Comprobar el link de «Registro» (solo un admin) ---------- */
for(const cuerpo of [{ accion: "previsualizar", gasto: GASTO }, { accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" }]){
  const m = mundo({ admin: false });
  eq(`${cuerpo.accion}: quien no es admin, no (403) y sin llamar a Google`, [resumen(await llamar(m, cuerpo)), m.reg.google, m.reg.tokens.length], [[403, { error: "no-admin" }], 0, 0]);
  const m2 = mundo({ rpc401: true });
  eq(`${cuerpo.accion}: con una sesión que no vale, 401`, resumen(await llamar(m2, cuerpo)), [401, { error: "sin-sesion" }]);
}
{
  const m = mundo();
  const d = m.d; d.raizDe = id => id === "AbCdEfGhIjKlMnOp" ? { id, name: "Registro", mimeType: "application/vnd.google-apps.folder", trashed: false } : null;
  d.raices.push("AbCdEfGhIjKlMnOp");
  const r = await llamar(m, { accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp?usp=sharing" });
  eq("comprobar-registro: una carpeta compartida con la cuenta", resumen(r), [200, { caso: "ok", id: "AbCdEfGhIjKlMnOp", nombre: "Registro" }]);
  eq("comprobar-registro: pide solo el permiso de leer", m.reg.scopes, [ALCANCE_LECTURA]);
  eq("comprobar-registro: algo que no es un link de Drive", [resumen(await llamar(m, { accion: "comprobar-registro", link: "la carpeta de gastos" })), m.reg.tokens.length], [[200, { caso: "link" }], 1]);
  eq("comprobar-registro: sin link", resumen(await llamar(m, { accion: "comprobar-registro" })), [200, { caso: "link" }]);
  eq("comprobar-registro: una carpeta que la cuenta no ve", resumen(await llamar(m, { accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/NoLaVeNadieAbCd" })), [200, { caso: "sinpermiso" }]);
  m.d.fallas.push({ cuando: () => true, estado: 500, cuerpo: {}, una: true });
  eq("comprobar-registro: Drive falla", resumen(await llamar(m, { accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" })), [502, { error: "google" }]);
}
{
  const m = mundo({ tokenNiega: true });
  eq("comprobar-registro: Google no da el permiso", resumen(await llamar(m, { accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" })), [502, { error: "google-permiso" }]);
}

/* ---------- Ver a dónde iría un comprobante, sin crear nada ---------- */
{
  const m = mundo();
  const r = await previsualizar(m);
  eq("previsualizar: el camino, paso por paso, con lo que existe y lo que se crearía", resumen(r), [200, { listo: true, activo: true, plan: { anio: 2026, mes: "09. Septiembre", hoja: "Curazao", nombre: "5-9-2026 - Taxi - Curazao.pdf", ruta: [
    { nivel: "año", nombre: "2026", existe: true }, { nivel: "control", nombre: "Control de Gastos", existe: true }, { nivel: "persona", nombre: "Persona A", existe: true },
    { nivel: "mes", nombre: "09. Septiembre", existe: true }, { nivel: "hoja", nombre: "Curazao", existe: false }] }, falta: null }]);
  eq("previsualizar: no crea ni sube nada, ni lee el bucket, ni anota", [m.d.llamadas.filter(l => l.metodo === "POST").length, m.reg.almacen.length, m.reg.marcas.length], [0, 0, 0]);
  eq("previsualizar: pide solo el permiso de leer", m.reg.scopes, [ALCANCE_LECTURA]);
  eq("previsualizar: no trae ningún ID de carpeta", JSON.stringify(r.cuerpo).includes(REGISTRO), false);
}
{
  const m = mundo({ drive: drive(), destino: destino({ nombres: ["Lola", "Dolores"] }) });
  const r = await previsualizar(m);
  eq("previsualizar: con «Registro» vacío, todo se crearía (con el primer nombre)", [r.cuerpo.plan.ruta.map(x => x.existe), r.cuerpo.plan.ruta[2].nombre], [[false, false, false, false, false], "Lola"]);
  eq("previsualizar: y no crea nada", m.d.llamadas.filter(l => l.metodo === "POST").length, 0);
}
{
  const d = anioArmado(); d.carpeta("Iván", d.control.id);
  const m = mundo({ drive: d, destino: destino({ nombres: ["Ivan"] }) });
  eq("previsualizar: «Ivan» se reconoce como la carpeta «Iván»", resumen(await previsualizar(m))[1].plan.ruta[2], { nivel: "persona", nombre: "Iván", existe: true });
}
{
  const m = mundo({ destino: destino({ registro: null }) });
  eq("previsualizar: sin «Registro» cargado, lo dice y no llama a Google", [resumen(await previsualizar(m))[1].falta, m.reg.google], ["sin-registro", 0]);
  eq("previsualizar: sin «Registro» cargado, la respuesta sigue siendo «listo» (el gasto está bien; falta la carpeta) y trae el nombre del archivo", resumen(await previsualizar(m)),
    [200, { listo: true, activo: true, plan: null, falta: "sin-registro", nombre: "5-9-2026 - Taxi - Curazao.pdf" }]);
  const m3 = mundo({ destino: destino({ desde: null }, { fecha: null }) });
  eq("previsualizar: sin fecha, lo dice y no hay ruta", [resumen(await previsualizar(m3))[1].falta, resumen(await previsualizar(m3))[1].plan], ["sin-fecha", null]);
  const m4 = mundo({ destino: { activo: true, listo: false, motivo: "sin-vincular" } });
  eq("previsualizar: uno que todavía no está listo", resumen(await previsualizar(m4)), [200, { listo: false, motivo: "sin-vincular" }]);
  const m5 = mundo({ destino: null });
  eq("previsualizar: un gasto que no existe", resumen(await previsualizar(m5)), [404, { error: "no-encontrado" }]);
  const m6 = mundo({ destino: destino({ activo: false }) });
  eq("previsualizar: con la copia apagada el admin igual lo ve (para mirar antes de prenderla)", [resumen(await previsualizar(m6))[1].activo, resumen(await previsualizar(m6))[1].plan.hoja], [false, "Curazao"]);
}
{
  const m = mundo();
  m.d.fallas.push({ cuando: () => true, estado: 500, cuerpo: {} });
  const r = await previsualizar(m);
  eq("previsualizar: si Drive falla dice la ruta que se espera pero no si existe, y por qué", [r.cuerpo.plan.mes, r.cuerpo.plan.ruta, r.cuerpo.falta], ["09. Septiembre", null, "google"]);
  const m2 = mundo({ tokenNiega: true });
  const r2 = await previsualizar(m2);
  eq("previsualizar: si Google no da el permiso, lo mismo", [r2.cuerpo.plan.ruta, r2.cuerpo.falta], [null, "google"]);
}

/* ---------- El puente (30/11/2026): el archivo lo sube un Google Apps Script de la cuenta dueña de «Registro» ---------- */
{
  const PUENTE = "https://script.google.com/macros/s/AKfycbxUnaDireccionInventadaDeApps0123456789/exec", CLAVE_P = "UnaClaveLargaInventadaParaLasPruebas2026";
  const ENV_P = { ...ENV, GASTOS_PUENTE_URL: PUENTE, GASTOS_PUENTE_CLAVE: CLAVE_P };
  const con = (o = {}) => mundo({ ...o });
  const m = con();
  const r = await copiar(m, {}, { env: ENV_P });
  eq("puente: copiar lo manda al puente y anota el ID que contesta", [resumen(r), m.reg.marcas], [[200, { estado: "copiado", ya: false, creadas: ["año", "mes", "hoja"] }],
    [{ p_gasto: GASTO, p_estado: "copiado", p_drive_id: "ArchivoDelPuente0001", p_motivo: null }]]);
  const q = m.reg.puente[0];
  eq("puente: un solo pedido, a la dirección del puente, como POST que sigue la redirección y con tiempo máximo", [m.reg.puente.length, q.u, q.metodo, q.redirect, q.tipo, q.conSenal], [1, PUENTE, "POST", "follow", "text/plain;charset=utf-8", true]);
  eq("puente: el pedido lleva la clave, la acción, el «Registro» de la base y el gasto", [q.cuerpo.clave, q.cuerpo.accion, q.cuerpo.registro, q.cuerpo.gasto], [CLAVE_P, "subir", REGISTRO, GASTO]);
  eq("puente: el camino es año › Control de Gastos › persona (con sus nombres) › mes › viaje", q.cuerpo.ruta, [["2026"], ["Control de Gastos"], ["Persona A"], ["09. Septiembre"], ["Curazao"]]);
  eq("puente: el nombre y el tipo del archivo, y el archivo entero en base64", [q.cuerpo.nombre, q.cuerpo.tipo, Buffer.from(q.cuerpo.datos, "base64").toString("latin1")], ["5-9-2026 - Taxi - Curazao.pdf", "application/pdf", "%PDF-1.4 un comprobante de mentira"]);
  eq("puente: no le pide a Google el permiso de escribir ni toca Drive con la cuenta de servicio", [m.reg.scopes, m.reg.google, m.d.llamadas.length], [[], 0, 0]);
  eq("puente: la respuesta al navegador no trae el ID de «Registro» ni la clave", [JSON.stringify(r.cuerpo).includes(REGISTRO), JSON.stringify(r.cuerpo).includes(CLAVE_P)], [false, false]);
  eq("puente: sigue preguntándole a la base con la sesión de quien llama, y leyendo el comprobante del bucket con ella", [m.reg.base.map(b => b.nombre), m.reg.almacen.length], [["gastos_drive_destino", "gastos_drive_marcar"], 1]);

  // Con varios nombres de la persona, van todos (el primero crea; los otros reconocen una carpeta que ya está).
  const v = con({ destino: destino({ nombres: ["Ana", "anita", "Ana Pérez"] }) });
  await copiar(v, {}, { env: ENV_P });
  eq("puente: los nombres de la persona van todos, en su orden", v.reg.puente[0].cuerpo.ruta[2], ["Ana", "anita", "Ana Pérez"]);
  const rutina = con({ destino: destino({ rutina: true, mes_rutina: "2026-09-01", desde: null, lugar: "Rutina de septiembre" }, { fecha: "2026-09-12", concepto: "Cena", archivo_nombre: "cena.jpg", archivo_tipo: "image/jpeg" }) });
  await copiar(rutina, {}, { env: ENV_P });
  eq("puente: una rutina va a persona › mes › «Rutina»", [rutina.reg.puente[0].cuerpo.ruta.slice(3), rutina.reg.puente[0].cuerpo.tipo], [[["09. Septiembre"], ["Rutina"]], "image/jpeg"]);
  const viaje = con({ destino: destino({ desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Quito"], nombre_viaje: null }, { fecha: "2026-11-19" }) });
  await copiar(viaje, {}, { env: ENV_P });
  eq("puente: un viaje de varios destinos va en una sola carpeta con los lugares juntos", viaje.reg.puente[0].cuerpo.ruta.slice(3), [["11. Noviembre"], ["Guayaquil y Quito"]]);

  // Lo que contesta el puente → lo que se anota.
  const casos = [
    [{ ok: false, motivo: "clave" }, "error", "permiso"], [{ ok: false, motivo: "carpeta" }, "error", "carpeta"], [{ ok: false, motivo: "permiso" }, "error", "permiso"],
    [{ ok: false, motivo: "pedido" }, "error", "rechazado"], [{ ok: false, motivo: "muy-grande" }, "error", "muy-grande"],
    [{ ok: false, motivo: "ocupado" }, "pendiente", "google"], [{ ok: false, motivo: "limite" }, "pendiente", "limite"], [{ ok: false, motivo: "google" }, "pendiente", "google"],
    [{ ok: false, motivo: "algo-raro" }, "pendiente", "google"], [{ ok: false }, "pendiente", "google"],
  ];
  for(const [cuerpo, estado, motivo] of casos){
    const c = con({ puente: cuerpo });
    const x = await copiar(c, {}, { env: ENV_P });
    eq(`puente: contesta ${JSON.stringify(cuerpo)} → «${estado}» por «${motivo}»`, [resumen(x), c.reg.marcas], [[200, { estado, motivo }], [{ p_gasto: GASTO, p_estado: estado, p_drive_id: null, p_motivo: motivo }]]);
  }
  const ya = con({ puente: { ok: true, id: "ArchivoQueYaEstaba01", ya: true, creadas: [] } });
  eq("puente: si el gasto ya estaba, lo dice y lo anota con el ID que ya tenía", [resumen(await copiar(ya, {}, { env: ENV_P })), ya.reg.marcas[0].p_drive_id], [[200, { estado: "copiado", ya: true, creadas: [] }], "ArchivoQueYaEstaba01"]);
  const raro = con({ puente: { ok: true, id: "../no es un id", ya: false, creadas: [] } });
  eq("puente: un ID que no parece de Drive se toma como un fallo (la base no lo aceptaría)", [resumen(await copiar(raro, {}, { env: ENV_P })), raro.reg.marcas.map(x => x.p_estado)], [[200, { estado: "pendiente", motivo: "google" }], ["pendiente"]]);
  const niveles = con({ puente: { ok: true, id: "ArchivoDelPuente0002", ya: false, creadas: [0, 1, 2, 3, 4, 9, -1] } });
  eq("puente: dice qué carpetas se crearon (y no inventa niveles que no existen)", (await copiar(niveles, {}, { env: ENV_P })).cuerpo.creadas, ["año", "control", "persona", "mes", "hoja"]);

  // Cuando el puente no contesta como debe: se reintenta solo.
  const html = con({ puente: new Response("<html>Inicia sesión</html>", { status: 200 }) });
  eq("puente: si contesta una página y no datos (Google pide iniciar sesión): «pendiente» por «google»", resumen(await copiar(html, {}, { env: ENV_P })), [200, { estado: "pendiente", motivo: "google" }]);
  const e500 = con({ puente: new Response("{}", { status: 500 }) });
  eq("puente: un error 500: «pendiente» por «google»", resumen(await copiar(e500, {}, { env: ENV_P })), [200, { estado: "pendiente", motivo: "google" }]);
  const cae = con({ puenteCae: true });
  const xc = await copiar(cae, {}, { env: ENV_P });
  eq("puente: si se corta la red o tarda de más: «pendiente» por «google», y no se devuelve el texto del error", [resumen(xc), JSON.stringify(xc.cuerpo).includes("example.org"), cae.reg.marcas.map(x => x.p_estado)], [[200, { estado: "pendiente", motivo: "google" }], false, ["pendiente"]]);

  // Lo que se revisa antes de mandarle nada al puente.
  const sinReg = con({ destino: destino({ registro: null }) }), sinNombre = con({ destino: destino({ nombres: [] }) }), grande = con({ almacen: { largo: 26 * 1024 * 1024 } });
  eq("puente: sin «Registro» cargado en Toldot, no se le manda nada al puente", [resumen(await copiar(sinReg, {}, { env: ENV_P })), sinReg.reg.puente.length], [[200, { estado: "error", motivo: "sin-registro" }], 0]);
  eq("puente: un archivo de más de 25 MB no se manda", [resumen(await copiar(grande, {}, { env: ENV_P })), grande.reg.puente.length], [[200, { estado: "error", motivo: "muy-grande" }], 0]);
  const apagado = con({ destino: destino({ activo: false }) });
  eq("puente: con la copia apagada, no se llama al puente", [resumen(await copiar(apagado, {}, { env: ENV_P })), apagado.reg.puente.length], [[200, { estado: "apagado" }], 0]);

  // Una configuración que no es la del puente: no se manda el comprobante a cualquier lado.
  for(const [n, env] of [
    ["una dirección que no es de Apps Script", { ...ENV, GASTOS_PUENTE_URL: "https://ejemplo.org/macros/s/AKfycbxUnaDireccionInventadaDeApps0123456789/exec", GASTOS_PUENTE_CLAVE: CLAVE_P }],
    ["una dirección sin https", { ...ENV, GASTOS_PUENTE_URL: PUENTE.replace("https", "http"), GASTOS_PUENTE_CLAVE: CLAVE_P }],
    ["una dirección que no termina en /exec", { ...ENV, GASTOS_PUENTE_URL: PUENTE.replace("/exec", "/dev"), GASTOS_PUENTE_CLAVE: CLAVE_P }],
    ["una dirección con algo de más", { ...ENV, GASTOS_PUENTE_URL: PUENTE + "?x=1", GASTOS_PUENTE_CLAVE: CLAVE_P }],
    ["una clave de menos de 20 letras", { ...ENV, GASTOS_PUENTE_URL: PUENTE, GASTOS_PUENTE_CLAVE: "corta" }],
    ["sin clave", { ...ENV, GASTOS_PUENTE_URL: PUENTE }],
    ["sin dirección", { ...ENV, GASTOS_PUENTE_CLAVE: CLAVE_P }],
  ]){
    const c = con();
    await copiar(c, {}, { env });
    eq(`puente: con ${n}, no se usa el puente (se sigue con la cuenta de servicio)`, [c.reg.puente.length, c.reg.scopes], [0, [ALCANCE_DRIVE]]);
  }
  const prev = con();
  await previsualizar(prev, { env: ENV_P });
  eq("puente: «previsualizar» sigue siendo de solo leer, con la cuenta de servicio, y no llama al puente", [prev.reg.puente.length, prev.reg.scopes], [0, [ALCANCE_LECTURA]]);
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
