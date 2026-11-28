/* ======================================================================
   La función `gastos-drive` (supabase/functions/_compartido/gastos_drive_funcion.mjs): copiar los comprobantes de
   Gastos a Drive con la cuenta de servicio de Gastos. Todo contra un Supabase (la base y el bucket), un Drive y un
   Google de mentira, con personas inventadas (@example.org) y una llave RSA armada en el momento.
   ====================================================================== */
import { generateKeyPairSync } from "node:crypto";
import { atender, ALCANCE_LECTURA } from "../_compartido/gastos_drive_funcion.mjs";
import { ALCANCE_DRIVE, MESES, nombreDeMes } from "../_compartido/gastos_drive.mjs";
import { olvidarPermisos } from "../_compartido/google.mjs";
import { drive, ANIO } from "./_drive_de_mentira.mjs";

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
  autor: "ana@example.org", persona: "Persona A", anios: { "2026": ANIO }, rutina: false, mes_rutina: null, desde: "2026-09-04", lugar: "Curazao", de_quien: null, ...extra });
// Un año con la carpeta de «Persona A» y sus doce meses, como los tiene el equipo.
function anioArmado(){
  const d = drive();
  const p = d.carpeta("Persona A", ANIO);
  const meses = Object.fromEntries(MESES.map((m, i) => [i + 1, d.carpeta(nombreDeMes(i + 1), p.id)]));
  return Object.assign(d, { persona: p, meses });
}

function mundo(o = {}){
  olvidarPermisos();
  const { admin = true, anios = [{ carpeta: ANIO }], almacen = {} } = o;
  const d = o.drive || anioArmado();
  const dest = "destino" in o ? o.destino : destino();
  const reg = { base: [], marcas: [], tokens: [], scopes: [], almacen: [], google: 0, anios: [] };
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
    if(u.startsWith(`${BASE}/rest/v1/gastos_drive_anios`)){
      reg.anios.push({ u, auth: op.headers.Authorization });
      if(o.aniosEstado) return json({}, o.aniosEstado);
      return json(anios);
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
  eq("copiar un viaje: queda copiado", resumen(r), [200, { estado: "copiado", ya: false }]);
  eq("copiar: el archivo queda en persona › mes › viaje, con su nombre y su marca", [hoja && hoja.name, hoja && m.d.nombres(hoja.id), hoja && m.d.hijos(hoja.id)[0].appProperties.toldot_gasto], ["Curazao", ["5-9-2026 - Taxi - Curazao.pdf"], GASTO]);
  eq("copiar: el contenido llega entero", Buffer.from(m.d.hijos(hoja.id)[0].bytes).toString("latin1"), "%PDF-1.4 un comprobante de mentira");
  eq("copiar: pregunta a la base a dónde va, con la sesión de quien llama y solo el id del gasto", m.reg.base.filter(b => b.nombre === "gastos_drive_destino").map(b => [b.auth, b.apikey, b.args]), [["Bearer jwt-de-ana", "anon-key-de-prueba", { p_gasto: GASTO }]]);
  eq("copiar: el comprobante se lee del bucket con esa misma sesión", m.reg.almacen.map(a => [a.u, a.auth, a.apikey]), [[`${BASE}/storage/v1/object/authenticated/adjuntos/gastos/${GASTO}/ticket.pdf`, "Bearer jwt-de-ana", "anon-key-de-prueba"]]);
  eq("copiar: lo anota como copiado, con el ID del archivo en Drive", m.reg.marcas, [{ p_gasto: GASTO, p_estado: "copiado", p_drive_id: m.d.hijos(hoja.id)[0].id, p_motivo: null }]);
  eq("copiar: anota con la sesión de quien llama", m.reg.base.filter(b => b.nombre === "gastos_drive_marcar").map(b => b.auth), ["Bearer jwt-de-ana"]);
  eq("copiar: pide a Google el permiso de escribir en Drive, y uno solo", m.reg.scopes, [ALCANCE_DRIVE]);
  eq("copiar: lo de Drive va con el permiso de un rato", m.reg.google > 0, true);
  eq("copiar: la respuesta no trae ningún ID de carpeta de Drive", JSON.stringify(r.cuerpo).includes(ANIO), false);
  const otra = await copiar(m);
  eq("copiar otra vez: no sube nada de nuevo y lo anota de nuevo", [resumen(otra), m.d.hijos(hoja.id).length, m.reg.marcas.length], [[200, { estado: "copiado", ya: true }], 1, 2]);
  eq("copiar otra vez: reusa el permiso de Google", m.reg.tokens.length, 1);
}
{
  const m = mundo({ destino: destino({ rutina: true, mes_rutina: "2026-09-01", desde: null, lugar: "Rutina de septiembre" }, { fecha: "2026-09-12", concepto: "Cena", archivo_nombre: "cena.jpg", archivo_tipo: "image/jpeg" }) });
  const r = await copiar(m);
  const rutina = m.d.hijos(m.d.meses[9].id)[0];
  eq("copiar la rutina: va a persona › mes › Rutina", [r.cuerpo.estado, rutina && rutina.name, rutina && m.d.nombres(rutina.id)], ["copiado", "Rutina", ["12-9-2026 - Cena - Rutina.jpg"]]);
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
  eq("copiar sin ser admin: se copia y no se le pregunta a la base si es admin", [resumen(await copiar(m)), m.reg.base.map(b => b.nombre)], [[200, { estado: "copiado", ya: false }], ["gastos_drive_destino", "gastos_drive_marcar"]]);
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
  const m = mundo({ destino: destino({ persona: null }) });
  eq("sin carpeta de la persona cargada: error, sin tocar Drive ni el bucket", [resumen(await copiar(m)), m.reg.marcas, m.reg.google, m.reg.almacen.length],
    [[200, { estado: "error", motivo: "sin-carpeta-de-persona" }], [{ p_gasto: GASTO, p_estado: "error", p_drive_id: null, p_motivo: "sin-carpeta-de-persona" }], 0, 0]);
}
{
  const m = mundo({ destino: destino({ desde: null, mes_rutina: null }, { fecha: null }) });
  eq("sin fecha de dónde sacar el mes: error", [resumen(await copiar(m)), m.reg.marcas[0].p_estado, m.reg.marcas[0].p_motivo, m.reg.google], [[200, { estado: "error", motivo: "sin-fecha" }], "error", "sin-fecha", 0]);
}
{
  const m = mundo({ destino: destino({ anios: { "2025": ANIO } }) });
  eq("sin la carpeta de ese año cargada: error", [resumen(await copiar(m)), m.reg.marcas[0].p_motivo, m.reg.google], [[200, { estado: "error", motivo: "sin-carpeta-del-año" }], "sin-carpeta-del-año", 0]);
}
{
  const m = mundo({ destino: destino({ anios: {} }) });
  eq("sin ninguna carpeta de año: error", resumen(await copiar(m)), [200, { estado: "error", motivo: "sin-carpeta-del-año" }]);
}
{
  const d = drive();
  const m = mundo({ drive: d });
  eq("la carpeta de la persona está cargada pero no existe en Drive: error y no se crea", [resumen(await copiar(m)), m.reg.marcas[0].p_estado, m.reg.marcas[0].p_motivo, d.hijos(ANIO).length], [[200, { estado: "error", motivo: "sin-carpeta-de-persona" }], "error", "sin-carpeta-de-persona", 0]);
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
  eq("uno de justo 25 MB según el bucket sí pasa a leerse", resumen(await copiar(m)), [200, { estado: "copiado", ya: false }]);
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
  m.reg.marcas.length = 0; m.reg.base.length = 0;
  const m2 = Object.assign(mundo({ drive: m.d }));
  const otra = await copiar(m2);
  eq("…y al reintentar no se sube de nuevo: se anota la que ya estaba", [resumen(otra), m.d.hijos(hoja.id).length], [[200, { estado: "copiado", ya: true }], 1]);
}
{
  const m = mundo({ destino: destino({ persona: null }), marcarFalla: true });
  eq("un error que no se pudo anotar tampoco rompe la respuesta: 502", resumen(await copiar(m)), [502, { error: "base" }]);
}

/* ---------- Lo que es solo de un admin ---------- */
for(const cuerpo of [{ accion: "previsualizar", gasto: GASTO }, { accion: "comprobar-anio", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" }, { accion: "carpetas", anio: 2026 }]){
  const m = mundo({ admin: false });
  eq(`${cuerpo.accion}: quien no es admin, no (403) y sin llamar a Google`, [resumen(await llamar(m, cuerpo)), m.reg.google, m.reg.tokens.length], [[403, { error: "no-admin" }], 0, 0]);
  const m2 = mundo({ rpc401: true });
  eq(`${cuerpo.accion}: con una sesión que no vale, 401`, resumen(await llamar(m2, cuerpo)), [401, { error: "sin-sesion" }]);
}
{
  const m = mundo();
  const d = m.d; d.raizDe = id => id === "AbCdEfGhIjKlMnOp" ? { id, name: "Control de Gastos", mimeType: "application/vnd.google-apps.folder", trashed: false } : null;
  d.raices.push("AbCdEfGhIjKlMnOp");
  const r = await llamar(m, { accion: "comprobar-anio", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp?usp=sharing" });
  eq("comprobar-anio: una carpeta compartida con la cuenta", resumen(r), [200, { caso: "ok", id: "AbCdEfGhIjKlMnOp", nombre: "Control de Gastos" }]);
  eq("comprobar-anio: pide solo el permiso de leer", m.reg.scopes, [ALCANCE_LECTURA]);
  eq("comprobar-anio: algo que no es un link de Drive", [resumen(await llamar(m, { accion: "comprobar-anio", link: "la carpeta de gastos" })), m.reg.tokens.length], [[200, { caso: "link" }], 1]);
  eq("comprobar-anio: sin link", resumen(await llamar(m, { accion: "comprobar-anio" })), [200, { caso: "link" }]);
  eq("comprobar-anio: una carpeta que la cuenta no ve", resumen(await llamar(m, { accion: "comprobar-anio", link: "https://drive.google.com/drive/folders/NoLaVeNadieAbCd" })), [200, { caso: "sinpermiso" }]);
  m.d.fallas.push({ cuando: () => true, estado: 500, cuerpo: {}, una: true });
  eq("comprobar-anio: Drive falla", resumen(await llamar(m, { accion: "comprobar-anio", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" })), [502, { error: "google" }]);
}
{
  const m = mundo({ tokenNiega: true });
  eq("comprobar-anio: Google no da el permiso", resumen(await llamar(m, { accion: "comprobar-anio", link: "https://drive.google.com/drive/folders/AbCdEfGhIjKlMnOp" })), [502, { error: "google-permiso" }]);
}

/* ---------- Las carpetas de adentro de «Control de Gastos» ---------- */
{
  const m = mundo();
  m.d.carpeta("Brian", ANIO); m.d.carpeta("Iván", ANIO); m.d.carpeta("Joana", ANIO); m.d.carpeta("Iván", ANIO); m.d.archivo("Rendición de gastos - Ejemplo", ANIO);
  const r = await llamar(m, { accion: "carpetas", anio: 2026 });
  eq("carpetas: los nombres, ordenados y sin repetir (las carpetas, no los archivos)", resumen(r), [200, { caso: "ok", carpetas: ["Brian", "Iván", "Joana", "Persona A"], hay_mas: false }]);
  eq("carpetas: la carpeta del año sale de la base con la sesión del admin y nunca del pedido", [m.reg.anios.length, m.reg.anios[0].u.includes("anio=eq.2026"), m.reg.anios[0].auth], [1, true, "Bearer jwt-de-ana"]);
  eq("carpetas: pide solo el permiso de leer", m.reg.scopes, [ALCANCE_LECTURA]);
  eq("carpetas: la respuesta no trae ningún ID", JSON.stringify(r.cuerpo).includes(ANIO), false);
  eq("carpetas: un año de texto se toma como número", resumen(await llamar(m, { accion: "carpetas", anio: "2026" }))[1].caso, "ok");
}
{
  const m = mundo();
  for(const anio of [1999, 2101, 2026.5, "x", null, undefined, NaN]){
    eq(`carpetas: el año ${JSON.stringify(anio)} no vale`, resumen(await llamar(m, { accion: "carpetas", anio })), [400, { error: "pedido" }]);
  }
  eq("carpetas: 2000 y 2100 sí se preguntan", [resumen(await llamar(m, { accion: "carpetas", anio: 2000 }))[1].caso, resumen(await llamar(m, { accion: "carpetas", anio: 2100 }))[1].caso], ["ok", "ok"]);
}
{
  const m = mundo({ anios: [] });
  eq("carpetas: un año sin carpeta cargada", [resumen(await llamar(m, { accion: "carpetas", anio: 2026 })), m.reg.google], [[200, { caso: "sin-carpeta" }], 0]);
  const m2 = mundo({ aniosEstado: 500 });
  eq("carpetas: la base falla", resumen(await llamar(m2, { accion: "carpetas", anio: 2026 })), [502, { error: "base" }]);
  const m3 = mundo({ aniosEstado: 401 });
  eq("carpetas: la base dice que la sesión no vale", resumen(await llamar(m3, { accion: "carpetas", anio: 2026 })), [401, { error: "sin-sesion" }]);
  const m4 = mundo({ tokenNiega: true });
  eq("carpetas: Google no da el permiso", resumen(await llamar(m4, { accion: "carpetas", anio: 2026 })), [502, { error: "google-permiso" }]);
}
{
  const m = mundo();
  for(let i = 0; i < 305; i++) m.d.carpeta("Carpeta " + String(i).padStart(3, "0"), ANIO);
  const r = await llamar(m, { accion: "carpetas", anio: 2026 });
  eq("carpetas: con más de 300, trae 300 y avisa que hay más", [r.cuerpo.carpetas.length, r.cuerpo.hay_mas], [300, true]);
}
{
  const m = mundo();
  for(let i = 0; i < 299; i++) m.d.carpeta("Carpeta " + String(i).padStart(3, "0"), ANIO);
  const r = await llamar(m, { accion: "carpetas", anio: 2026 });
  eq("carpetas: con justo 300 trae las 300 y no dice que hay más", [r.cuerpo.carpetas.length, r.cuerpo.hay_mas], [300, false]);
}

/* ---------- Ver a dónde iría un comprobante, sin subir nada ---------- */
{
  const m = mundo();
  const r = await llamar(m, { accion: "previsualizar", gasto: GASTO });
  eq("previsualizar: la ruta y el nombre del archivo", resumen(r), [200, { listo: true, plan: { anio: 2026, persona: "Persona A", mes: "09. Septiembre", hoja: "Curazao", nombre: "5-9-2026 - Taxi - Curazao.pdf" }, falta: null, persona_en_drive: true }]);
  eq("previsualizar: no sube ni crea nada, ni lee el bucket, ni anota", [m.d.llamadas.filter(l => l.metodo === "POST").length, m.reg.almacen.length, m.reg.marcas.length], [0, 0, 0]);
  eq("previsualizar: pide solo el permiso de leer", m.reg.scopes, [ALCANCE_LECTURA]);
  eq("previsualizar: no trae ningún ID de carpeta", JSON.stringify(r.cuerpo).includes(ANIO), false);
}
{
  const m = mundo({ drive: drive() });
  eq("previsualizar: la carpeta de la persona no está en Drive", resumen(await llamar(m, { accion: "previsualizar", gasto: GASTO }))[1].persona_en_drive, false);
  const m2 = mundo();
  m2.d.fallas.push({ cuando: () => true, estado: 500, cuerpo: {} });
  eq("previsualizar: si Drive falla no se sabe (nulo), pero igual dice la ruta", [resumen(await llamar(m2, { accion: "previsualizar", gasto: GASTO }))[1].persona_en_drive, resumen(await llamar(m2, { accion: "previsualizar", gasto: GASTO }))[1].plan.mes], [null, "09. Septiembre"]);
  const m3 = mundo({ tokenNiega: true });
  eq("previsualizar: si Google no da el permiso tampoco se sabe", resumen(await llamar(m3, { accion: "previsualizar", gasto: GASTO }))[1].persona_en_drive, null);
}
{
  const m = mundo({ destino: destino({ persona: null }) });
  eq("previsualizar: sin la carpeta de la persona, lo dice", [resumen(await llamar(m, { accion: "previsualizar", gasto: GASTO }))[1].falta, m.reg.google], ["sin-carpeta-de-persona", 0]);
  const m2 = mundo({ destino: destino({ anios: {} }) });
  eq("previsualizar: sin la carpeta del año, lo dice", resumen(await llamar(m2, { accion: "previsualizar", gasto: GASTO }))[1].falta, "sin-carpeta-del-año");
  const m3 = mundo({ destino: destino({ desde: null }, { fecha: null }) });
  eq("previsualizar: sin fecha, lo dice y no hay ruta", [resumen(await llamar(m3, { accion: "previsualizar", gasto: GASTO }))[1].falta, resumen(await llamar(m3, { accion: "previsualizar", gasto: GASTO }))[1].plan], ["sin-fecha", null]);
  const m4 = mundo({ destino: { activo: true, listo: false, motivo: "sin-vincular" } });
  eq("previsualizar: uno que todavía no está listo", resumen(await llamar(m4, { accion: "previsualizar", gasto: GASTO })), [200, { listo: false, motivo: "sin-vincular" }]);
  const m5 = mundo({ destino: null });
  eq("previsualizar: un gasto que no existe", resumen(await llamar(m5, { accion: "previsualizar", gasto: GASTO })), [404, { error: "no-encontrado" }]);
  const m6 = mundo({ destino: destino({ activo: false }) });
  eq("previsualizar: con la copia apagada el admin igual lo ve (para mirar antes de prenderla)", resumen(await llamar(m6, { accion: "previsualizar", gasto: GASTO }))[1].plan.hoja, "Curazao");
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
