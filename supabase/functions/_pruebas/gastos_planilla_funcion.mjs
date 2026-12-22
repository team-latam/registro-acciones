/* ======================================================================
   La función `gastos-planilla` (supabase/functions/_compartido/gastos_planilla_funcion.mjs): cargar una rendición aprobada a la planilla
   «Rendición de gastos». Todo contra una base y un puente de mentira, con personas inventadas (@example.org).
   Lo que más se cuida: que solo entre un administrador, que el navegador no decida el modo ni el destino ni las filas que no son de la rendición,
   que «prueba» nunca escriba la planilla de la persona, y que se anote solo lo que el puente dice que escribió.
   ====================================================================== */
import { atender } from "../_compartido/gastos_planilla_funcion.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const BASE = "https://proyecto.supabase.co";
const PUENTE_URL = "https://script.google.com/macros/s/AKfycbxInventadaInventadaInventada01/exec";
const CLAVE = "UnaClaveLargaInventadaParaLasPruebas2026";
const ENV = { SUPABASE_URL: BASE, GASTOS_PUENTE_URL: PUENTE_URL, GASTOS_PUENTE_CLAVE: CLAVE };
const SESION = { authorization: "Bearer jwt-de-ana", apikey: "anon-key-de-prueba" };
const REGISTRO = "RegistroDeLaOrg0AbCd";
const REND = "a0000000-0000-4000-8000-000000000001", CARGA = "b0000000-0000-4000-8000-000000000001";
const G = n => `c1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const COPIA = "PlanillaCopia0001XyZ";
const CAB = ["Fecha", "Concepto", "Actividad", "Tipo", "Cuenta", "Procesado", "Moneda", "Monto", "Cotización", "Subtotal ARS", "Forma de pago", "¿Quién pagó?", "Factura", "Observaciones"];
const COL = { fecha: 1, concepto: 2, actividad: 3, tipo: 4, moneda: 7, monto: 8, forma: 11, quien: 12, factura: 13, obs: 14 };

const fila = (n, extra = {}) => ({ id: G(n), fecha: "2026-12-01", concepto: "Almuerzo " + n, actividad: "Visita", tipo: "Comida", moneda: "USD", monto: 20, forma: "Efectivo", quien: "Persona A", factura: "Sí", obs: "", ...extra });
const destino = (extra = {}, gastos = [1, 2, 3, 4]) => ({ activo: true, modo: "prueba", registro: REGISTRO, listo: true, autor: "ana@example.org", nombres: ["Persona A", "Persona A Apellido"],
  rutina: false, mes_rutina: null, gastos: gastos.map(G), cargados: [], antes: false, ...extra });

// El puente de mentira: contesta como el de verdad, con lo mínimo (los ID que ya tiene escritos y los «parecidos»).
function puenteDeMentira(o = {}){
  return (b, n) => {
    if(b.accion === "planilla_ver") return { ok: true, ...("version" in o ? (o.version === undefined ? {} : { version: o.version }) : { version: 2 }), nombre: "Rendición de gastos", copia: o.copia || "se-crea", cabecera: CAB, columnas: COL, ultima: 4, desde: 6,
      estados: b.filas.map(f => (o.ya || []).includes(f.id) ? "toldot" : (o.parecidas || []).includes(f.id) ? "parecida" : "nueva"),
      ...(o.ajustes ? { ajustes: o.ajustes(b.filas) } : {}), ...(o.problemas ? { problemas: o.problemas(b.filas) } : {}) };
    if(b.accion === "planilla_cargar"){
      const nuevas = b.filas.filter(f => !(o.ya || []).includes(f.id));
      return { ok: true, planilla: COPIA, nombre: "Rendición de gastos (prueba)", copia: "creada", solapa: b.solapa, desde: 6, hasta: 5 + nuevas.length, n: nuevas.length, saltadas: 0,
        escritas: o.escritas ? o.escritas(nuevas) : nuevas.map(f => f.id) };
    }
    if(b.accion === "planilla_deshacer") return { ok: true, borradas: b.ids.length };
    if(b.accion === "planilla_buscar") return { ok: true, resultados: b.personas.map((_, i) => ({ estado: i === 1 ? "falta" : "ok", solapas: ["ENE26", "DIC26"] })) };
    throw new Error("acción inesperada del puente: " + b.accion);
  };
}

function mundo(o = {}){
  const reg = { base: [], puente: [], anotadas: [], deshechas: [] };
  const json = (v, estado = 200) => new Response(JSON.stringify(v), { status: estado });
  const dest = "destino" in o ? o.destino : destino();
  const puente = o.puente || puenteDeMentira(o.mentira);
  const traer = async (url, op = {}) => {
    const u = String(url);
    if(u.startsWith(`${BASE}/rest/v1/`)){
      const ruta = u.slice(`${BASE}/rest/v1/`.length), auth = op.headers.Authorization, apikey = op.headers.apikey;
      reg.base.push({ ruta, auth, apikey, metodo: op.method || "GET" });
      if(o.rpc401) return json({}, 401);
      if(o.rpcCae) throw new Error("sin red hacia la base de Ana Pérez <ana@example.org>");
      if(ruta.startsWith("rpc/")){
        const nombre = ruta.slice(4), args = op.body ? JSON.parse(op.body) : {};
        if(nombre === "puede_gestionar_gastos_planilla") return json(o.admin !== false);
        if(nombre === "gastos_planilla_destino"){ if(o.destinoFalla) return json({}, 500); return json(typeof dest === "function" ? dest(args) : dest); }
        if(nombre === "gastos_planilla_personas") return json(o.personas ?? [{ autor: "ana@example.org", nombres: ["Persona A"] }, { autor: "beto@example.org", nombres: ["Persona B"] }, { autor: "cata@example.org", nombres: ["Persona C"] }]);
        if(nombre === "gastos_planilla_anotar"){ reg.anotadas.push(args); if(o.anotarFalla) return json({}, 500); return json(`d000000${reg.anotadas.length}-0000-4000-8000-000000000000`); }
        if(nombre === "gastos_planilla_deshecha"){ reg.deshechas.push(args); if(o.deshechaFalla) return json({}, 500); return json(true); }
        throw new Error("función inesperada: " + nombre);
      }
      if(ruta.startsWith("gastos_drive_ajustes")) return json("registro" in o ? (o.registro ? [{ registro: o.registro }] : [{ registro: null }]) : [{ registro: REGISTRO }]);
      if(ruta.startsWith("gastos_planilla_cargas")){
        const c = "carga" in o ? o.carga : { id: CARGA, planilla: COPIA, solapa: "DIC26", deshecha_el: null, gastos_planilla_filas: [{ gasto_id: G(1) }, { gasto_id: G(2) }] };
        return json(c ? [c] : []);
      }
      throw new Error("ruta inesperada: " + ruta);
    }
    if(u === PUENTE_URL){
      const cuerpo = JSON.parse(op.body);
      reg.puente.push({ metodo: op.method, redirect: op.redirect, tipo: op.headers["Content-Type"], conSenal: !!op.signal, cuerpo });
      if(o.puenteCae) throw new Error("se cortó la red hacia el puente de Ana Pérez <ana@example.org>");
      const r = puente(cuerpo, reg.puente.length);
      return r instanceof Response ? r : json(r);
    }
    throw new Error("pedido inesperado: " + u);
  };
  return { traer, reg };
}
async function llamar(m, cuerpo, { sesion = true, origen, metodo = "POST", env = ENV } = {}){
  const headers = { ...(sesion ? SESION : {}), ...(origen ? { origin: origen } : {}), "content-type": "application/json" };
  const req = new Request(`${BASE}/functions/v1/gastos-planilla`, { method: metodo, headers, body: metodo === "POST" ? (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)) : undefined });
  const r = await atender(req, { env: k => env[k], fetch: m.traer, ahora: () => Date.parse("2026-12-03T15:00:00Z") });
  const texto = await r.text(); let c = null; try{ c = JSON.parse(texto); }catch(e){ /* sin cuerpo */ }
  return { estado: r.status, cuerpo: c, cab: r.headers };
}
const resumen = r => [r.estado, r.cuerpo];
const vista = (m, extra = {}, filas = [fila(1), fila(2)], opc) => llamar(m, { accion: "vista", rendicion: REND, filas, ...extra }, opc);
const cargar = (m, extra = {}, filas = [fila(1), fila(2)], opc) => llamar(m, { accion: "cargar", rendicion: REND, filas, ...extra }, opc);
const deshacer = (m, extra = {}, opc) => llamar(m, { accion: "deshacer", carga: CARGA, ...extra }, opc);
const acciones = m => m.reg.puente.map(p => p.cuerpo.accion);

/* ---------- Quién puede llamar ---------- */
{
  const m = mundo();
  eq("OPTIONS: 204 con los permisos de la página de verdad", await (async () => { const r = await llamar(m, "", { metodo: "OPTIONS", origen: "https://team-latam.github.io" }); return [r.estado, r.cab.get("access-control-allow-origin")]; })(), [204, "https://team-latam.github.io"]);
  eq("OPTIONS: de otra página, 204 pero sin permiso", await (async () => { const r = await llamar(m, "", { metodo: "OPTIONS", origen: "https://mala.example.org" }); return [r.estado, r.cab.get("access-control-allow-origin")]; })(), [204, null]);
  eq("GET: no", (await llamar(m, "", { metodo: "GET" })).estado, 405);
  eq("sin sesión: 401", resumen(await vista(m, {}, undefined, { sesion: false })), [401, { error: "sin-sesion" }]);
  eq("con un «Authorization» que no es Bearer: 401", await (async () => { const req = new Request(`${BASE}/x`, { method: "POST", headers: { authorization: "Basic abc", apikey: "k" }, body: "{}" }); return (await atender(req, { env: k => ENV[k], fetch: m.traer })).status; })(), 401);
  eq("sin apikey: 401", await (async () => { const req = new Request(`${BASE}/x`, { method: "POST", headers: { authorization: "Bearer jwt" }, body: "{}" }); return (await atender(req, { env: k => ENV[k], fetch: m.traer })).status; })(), 401);
  eq("sin la dirección de Supabase: «sin-configurar»", resumen(await vista(m, {}, undefined, { env: { GASTOS_PUENTE_URL: PUENTE_URL, GASTOS_PUENTE_CLAVE: CLAVE } })), [503, { error: "sin-configurar" }]);
  eq("sin el puente: «sin-puente» (nadie más puede escribir la planilla)", resumen(await vista(m, {}, undefined, { env: { SUPABASE_URL: BASE } })), [503, { error: "sin-puente" }]);
  eq("con una dirección del puente que no es de Apps Script: «sin-puente»", resumen(await vista(m, {}, undefined, { env: { ...ENV, GASTOS_PUENTE_URL: "https://mala.example.org/exec" } })), [503, { error: "sin-puente" }]);
  eq("con una clave corta: «sin-puente»", resumen(await vista(m, {}, undefined, { env: { ...ENV, GASTOS_PUENTE_CLAVE: "corta" } })), [503, { error: "sin-puente" }]);
  eq("nada de eso llegó a la base ni al puente", [m.reg.base.length, m.reg.puente.length], [0, 0]);
}
{
  const m = mundo({ admin: false });
  eq("alguien que no es administrador: 403, en las cuatro acciones", [resumen(await vista(m)), resumen(await cargar(m)), resumen(await deshacer(m)), resumen(await llamar(m, { accion: "buscar" }))], Array(4).fill([403, { error: "no-admin" }]));
  eq("y no se llegó a mirar ningún destino, ni a tocar la planilla, ni a anotar nada", [m.reg.puente.length, m.reg.anotadas.length, m.reg.deshechas.length, m.reg.base.filter(b => !b.ruta.startsWith("rpc/puede_gestionar")).length], [0, 0, 0, 0]);
  eq("la pregunta a la base va con la sesión de quien llama (no con una llave de servicio)", m.reg.base.every(b => b.auth === SESION.authorization && b.apikey === SESION.apikey), true);
}
{
  const m = mundo();
  eq("un cuerpo que no es JSON: 400", resumen(await llamar(m, "esto no es json")), [400, { error: "pedido" }]);
  eq("una acción que no existe, o nada: 400", [resumen(await llamar(m, { accion: "borrar-todo" }))[0], resumen(await llamar(m, {}))[0], resumen(await llamar(m, "null"))[0]], [400, 400, 400]);
  eq("vista o cargar sin rendición o con una que no es un UUID: 400", [resumen(await vista(m, { rendicion: undefined }))[0], resumen(await cargar(m, { rendicion: "123" }))[0]], [400, 400]);
  eq("vista o cargar sin filas, con demasiadas, o con una fila mala: 400", [resumen(await vista(m, {}, []))[0], resumen(await cargar(m, {}, Array.from({ length: 201 }, (_, i) => fila(i + 1))))[0], resumen(await vista(m, {}, [fila(1, { monto: "20" })]))[0], resumen(await cargar(m, {}, [fila(1), fila(1)]))[0]], [400, 400, 400, 400]);
  eq("deshacer sin carga o con una que no es un UUID: 400", [resumen(await deshacer(m, { carga: undefined }))[0], resumen(await deshacer(m, { carga: "x" }))[0]], [400, 400]);
  eq("ninguno de esos pedidos llegó a la base", m.reg.base.length, 0);
}
eq("la base dice 401: 401 (se perdió la sesión)", resumen(await vista(mundo({ rpc401: true }))), [401, { error: "sin-sesion" }]);
eq("la base se cae: 502 «base» y sin el texto del error (puede traer nombres)", resumen(await vista(mundo({ rpcCae: true }))), [502, { error: "base" }]);

/* ---------- La vista previa: SIN escribir nada ---------- */
{
  const m = mundo();
  const r = await vista(m);
  eq("vista: 200 con la planilla, la solapa y cada fila en su columna", [r.estado, r.cuerpo.activo, r.cuerpo.modo, r.cuerpo.listo, r.cuerpo.antes, r.cuerpo.rutina, r.cuerpo.como], [200, true, "prueba", true, false, false, "fin"]);
  eq("vista: un solo grupo (DIC26, 2026) con la planilla, en qué fila sigue y las filas como se verían", r.cuerpo.grupos.map(g => ({ solapa: g.solapa, anio: g.anio, planilla: g.planilla, copia: g.copia, ultima: g.ultima, desde: g.desde, n: g.filas.length, estados: g.filas.map(f => f.estado), celdas: g.filas[0].celdas })),
    [{ solapa: "DIC26", anio: 2026, planilla: "Rendición de gastos", copia: "se-crea", ultima: 4, desde: 6, n: 2, estados: ["nueva", "nueva"], celdas: ["1-12-2026", "Almuerzo 1", "Visita", "Comida", "", "", "USD", "20.00", "", "", "Efectivo", "Persona A", "Sí", ""] }]);
  eq("vista: el resumen (todas nuevas, el total por moneda) y las opciones de mes (no cruza)", [r.cuerpo.resumen, r.cuerpo.opciones.cruza], [{ nuevas: 2, repetidas: 0, totales: { USD: 40 } }, false]);
  eq("vista: lo que se le pregunta al puente: la carpeta Registro y los nombres que dice la base, el modo de la base, solapa y año de la fecha", m.reg.puente.map(p => [p.cuerpo.accion, p.cuerpo.registro, p.cuerpo.anio, p.cuerpo.persona, p.cuerpo.solapa, p.cuerpo.modo, p.cuerpo.filas.map(f => f.id)]),
    [["planilla_ver", REGISTRO, 2026, ["Persona A", "Persona A Apellido"], "DIC26", "prueba", [G(1), G(2)]]]);
  eq("vista: al puente por POST, text/plain, siguiendo la redirección, con la clave y un tope de tiempo", [m.reg.puente[0].metodo, m.reg.puente[0].redirect, m.reg.puente[0].tipo, m.reg.puente[0].conSenal, m.reg.puente[0].cuerpo.clave], ["POST", "follow", "text/plain;charset=utf-8", true, CLAVE]);
  eq("vista: NO escribe nada (ni el puente, ni la base)", [acciones(m).filter(a => a !== "planilla_ver"), m.reg.anotadas.length, m.reg.base.some(b => b.metodo !== "POST" && b.metodo !== "GET")], [[], 0, false]);
  eq("vista: tampoco con la planilla apagada (se puede mirar antes de prender)", await (async () => { const x = await vista(mundo({ destino: destino({ activo: false }) })); return [x.estado, x.cuerpo.activo, x.cuerpo.listo, x.cuerpo.grupos.length]; })(), [200, false, true, 1]);
}
{
  // El navegador no decide el modo, el destino ni los nombres: lo que mande de más no cuenta.
  const m = mundo({ destino: destino({ modo: "prueba" }) });
  await vista(m, { modo: "real", registro: "OtraCarpetaDelNavegador", persona: ["Otra Persona"], nombres: ["Otra Persona"], planilla: "OtraPlanilla", solapa: "ENE20", anio: 2020 });
  const p = m.reg.puente[0].cuerpo;
  eq("lo que mande el navegador de más (modo, registro, persona, planilla, solapa) no llega al puente", [p.modo, p.registro, p.persona, p.solapa, p.anio, "planilla" in p], ["prueba", REGISTRO, ["Persona A", "Persona A Apellido"], "DIC26", 2026, false]);
}
{
  const m = mundo({ destino: destino({ modo: "real" }) });
  await vista(m);
  eq("en modo «real» de la base, el puente recibe «real» (y solo ahí)", m.reg.puente[0].cuerpo.modo, "real");
}
{
  const r = await vista(mundo({ mentira: { ya: [G(1)], parecidas: [G(2)] } }), {}, [fila(1), fila(2), fila(3, { monto: 5.5 })]);
  eq("vista: «ya cargada» (la ve el puente por su ID), «parecida» (otra fila igual que ya tenía la planilla) y «nueva»", r.cuerpo.grupos[0].filas.map(f => f.estado), ["ya-cargada", "parecida", "nueva"]);
  eq("vista: el resumen cuenta solo las nuevas, y el total es el de las nuevas", r.cuerpo.resumen, { nuevas: 1, repetidas: 2, totales: { USD: 5.5 } });
  const r2 = await vista(mundo({ destino: destino({ cargados: [G(2)] }) }), {}, [fila(1), fila(2)]);
  eq("vista: también «ya cargada» si lo dice la base (aunque la planilla ya no tenga la fila)", r2.cuerpo.grupos[0].filas.map(f => f.estado), ["nueva", "ya-cargada"]);
}
{
  // Un viaje que cruza de mes.
  const filas = [fila(1, { fecha: "2026-11-29" }), fila(2, { fecha: "2026-11-30" }), fila(3, { fecha: "2026-12-01" })];
  const a = await vista(mundo(), {}, filas), b = await vista(mundo(), { como: "cada" }, filas), c = await vista(mundo(), { como: "otra-cosa" }, filas);
  eq("vista: un viaje que cruza de mes, sin elegir: todo en el mes en que termina", [a.cuerpo.como, a.cuerpo.grupos.map(g => [g.solapa, g.filas.length])], ["fin", [["DIC26", 3]]]);
  eq("vista: «cada»: cada gasto en el mes de su fecha, de la solapa más vieja a la más nueva", [b.cuerpo.como, b.cuerpo.grupos.map(g => [g.solapa, g.filas.map(f => f.id)])], ["cada", [["NOV26", [G(1), G(2)]], ["DIC26", [G(3)]]]]);
  eq("vista: lo que no sea «cada» se toma como «fin»", c.cuerpo.como, "fin");
  eq("vista: las opciones dicen que cruza, y cuánto va a cada solapa con cada respuesta", a.cuerpo.opciones, { cruza: true, fin: [{ solapa: "DIC26", n: 3 }], cada: [{ solapa: "NOV26", n: 2 }, { solapa: "DIC26", n: 1 }] });
  const m = mundo(); await vista(m, { como: "cada" }, filas);
  eq("vista: al puente se le pregunta por cada solapa, con las filas de esa solapa", m.reg.puente.map(p => [p.cuerpo.solapa, p.cuerpo.anio, p.cuerpo.filas.length]), [["NOV26", 2026, 2], ["DIC26", 2026, 1]]);
}
{
  const filas = [fila(1, { fecha: "2026-12-30" }), fila(2, { fecha: "2027-01-02" })];
  const m = mundo(); await vista(m, { como: "cada" }, filas);
  eq("vista: un viaje de fin de año arma la solapa de enero en la carpeta del año que viene", m.reg.puente.map(p => [p.cuerpo.solapa, p.cuerpo.anio]), [["DIC26", 2026], ["ENE27", 2027]]);
}
{
  // Lo que no se puede mostrar.
  const sin = async o => { const m = mundo(o); const r = await vista(m); return [r.estado, r.cuerpo, acciones(m)]; };
  eq("vista: una rendición sin aprobar: «listo: false, sin-aprobar» y sin tocar la planilla", await sin({ destino: { activo: true, modo: "prueba", registro: REGISTRO, listo: false, motivo: "sin-aprobar" } }), [200, { activo: true, modo: "prueba", listo: false, motivo: "sin-aprobar" }, []]);
  eq("vista: una histórica o sin gastos: lo mismo con su motivo", [(await sin({ destino: { activo: true, modo: "prueba", registro: REGISTRO, listo: false, motivo: "historica" } }))[1].motivo, (await sin({ destino: { activo: true, modo: "prueba", registro: REGISTRO, listo: false, motivo: "sin-gastos" } }))[1].motivo], ["historica", "sin-gastos"]);
  eq("vista: una rendición que no existe o que no puede ver: 404", (await sin({ destino: null }))[0], 404);
  eq("vista: filas que no son de esa rendición (o no están aprobadas): 400, y no se toca la planilla", await sin({ destino: destino({}, [1]) }), [400, { error: "pedido" }, []]);
  eq("vista: sin la carpeta «Registro» elegida: «sin-registro»", (await sin({ destino: destino({ registro: null }) }))[1], { activo: true, modo: "prueba", listo: false, motivo: "sin-registro" });
  eq("vista: la base falla al buscar el destino: 502", (await sin({ destinoFalla: true }))[0], 502);
}
{
  // El puente dice que no.
  const con = async puente => { const m = mundo({ puente }); const r = await vista(m); return [r.estado, r.cuerpo]; };
  const base = { activo: true, modo: "prueba", listo: false };
  eq("vista: el puente dice «sin-planilla» (la persona no tiene la planilla): se lo decimos con la solapa", await con(() => ({ ok: false, motivo: "sin-planilla" })), [200, { ...base, motivo: "sin-planilla", solapa: "DIC26" }]);
  eq("vista: «solapa»: va con las solapas que sí tiene", (await con(() => ({ ok: false, motivo: "solapa", solapas: ["ENE26", "NOV26"] })))[1].solapas, ["ENE26", "NOV26"]);
  eq("vista: «cabecera»: va con las columnas que le faltan", (await con(() => ({ ok: false, motivo: "cabecera", faltan: ["factura"] })))[1].faltan, ["factura"]);
  eq("vista: «varias» (más de una planilla con ese nombre), «sin-carpeta», «permiso», «ocupado», «limite»", ["varias", "sin-carpeta", "permiso", "ocupado", "limite"].map(mo => null).length, 5);
  for(const mo of ["varias", "sin-carpeta", "permiso", "ocupado", "limite"]) eq(`vista: el puente dice «${mo}»: pasa tal cual`, (await con(() => ({ ok: false, motivo: mo })))[1].motivo, mo);
  eq("vista: el puente dice «clave»: para la app es «permiso»", (await con(() => ({ ok: false, motivo: "clave" })))[1].motivo, "permiso");
  eq("vista: una palabra que no conocemos: «google»", (await con(() => ({ ok: false, motivo: "raro con ana@example.org" })))[1].motivo, "google");
  eq("vista: el puente no contesta, o contesta cualquier cosa: «google»", [(await con(() => new Response("<html>Iniciá sesión</html>")))[1].motivo, (await con(() => new Response("{}", { status: 500 })))[1].motivo], ["google", "google"]);
  eq("vista: el puente contesta ok pero con otra cantidad de estados que de filas: «google» (no se arriesga)", (await con(b => ({ ok: true, nombre: "x", copia: "existe", cabecera: CAB, columnas: COL, ultima: 1, desde: 3, estados: ["nueva"] })))[1].motivo, "google");
  const m = mundo({ puenteCae: true }); const r = await vista(m);
  eq("vista: se corta la red hacia el puente: «google» y el texto del error no sale", [r.estado, r.cuerpo.motivo, JSON.stringify(r.cuerpo).includes("example.org")], [200, "google", false]);
}

/* ---------- Cargar ---------- */
{
  const m = mundo();
  const r = await cargar(m);
  eq("cargar: 200 «cargado» con la carga anotada: solapa, filas, planilla (la copia) y el enlace", [r.estado, r.cuerpo.ok, r.cuerpo.estado, r.cuerpo.activo, r.cuerpo.modo, r.cuerpo.saltadas, r.cuerpo.cargas],
    [200, true, "cargado", true, "prueba", 0, [{ carga: "d0000001-0000-4000-8000-000000000000", solapa: "DIC26", desde: 6, hasta: 7, n: 2, planilla: "Rendición de gastos (prueba)", copia: "creada", url: `https://docs.google.com/spreadsheets/d/${COPIA}/edit` }]]);
  eq("cargar: primero mira, después escribe, con el modo y el destino que dice la base", m.reg.puente.map(p => [p.cuerpo.accion, p.cuerpo.modo, p.cuerpo.registro, p.cuerpo.solapa]), [["planilla_ver", "prueba", REGISTRO, "DIC26"], ["planilla_cargar", "prueba", REGISTRO, "DIC26"]]);
  eq("cargar: se anota en la base lo que se escribió, con el modo, la planilla, la solapa y las filas", m.reg.anotadas, [{ p_rendicion: REND, p_modo: "prueba", p_planilla: COPIA, p_solapa: "DIC26", p_desde: 6, p_hasta: 7, p_gastos: [G(1), G(2)] }]);
}
{
  const m = mundo({ destino: destino({ modo: "real" }) });
  await cargar(m);
  eq("cargar en modo «real» de la base: el puente recibe «real» y la base anota «real»", [m.reg.puente.map(p => p.cuerpo.modo), m.reg.anotadas.map(a => a.p_modo)], [["real", "real"], ["real"]]);
}
{
  const m = mundo();
  await cargar(m, { modo: "real", registro: "OtraCarpeta", persona: ["Otra"], escritas: [G(3)], planilla: "OtraPlanilla" });
  const p = m.reg.puente[1].cuerpo;
  eq("cargar: el navegador no puede forzar el modo «real», otro destino ni otra planilla", [p.modo, p.registro, p.persona, "planilla" in p, m.reg.anotadas[0].p_modo, m.reg.anotadas[0].p_gastos], ["prueba", REGISTRO, ["Persona A", "Persona A Apellido"], false, "prueba", [G(1), G(2)]]);
}
{
  const m = mundo({ destino: destino({ activo: false, modo: "real" }) });
  const r = await cargar(m);
  eq("cargar con la carga a la planilla apagada: «apagado», sin escribir ni anotar", [r.estado, r.cuerpo, acciones(m), m.reg.anotadas.length], [200, { activo: false, modo: "real", estado: "apagado" }, [], 0]);
}
{
  const m = mundo({ mentira: { ya: [G(1)], parecidas: [G(2)] } });
  const r = await cargar(m, {}, [fila(1), fila(2), fila(3), fila(4)]);
  eq("cargar: solo las nuevas (no las ya cargadas ni las parecidas); las otras cuentan como «saltadas»", [r.cuerpo.saltadas, r.cuerpo.cargas.map(c => c.n), m.reg.puente[1].cuerpo.filas.map(f => f.id), m.reg.anotadas[0].p_gastos], [2, [2], [G(3), G(4)], [G(3), G(4)]]);
}
{
  const m = mundo({ mentira: { ya: [G(1), G(2)] } });
  const r = await cargar(m);
  eq("cargar: si ya está todo, no se escribe ni se anota nada", [r.estado, r.cuerpo.ok, r.cuerpo.cargas, r.cuerpo.saltadas, acciones(m), m.reg.anotadas.length], [200, true, [], 2, ["planilla_ver"], 0]);
}
{
  const m = mundo({ destino: destino({ cargados: [G(1), G(2)] }) });
  const r = await cargar(m);
  eq("cargar: ya cargadas según la base: tampoco se repiten", [r.cuerpo.saltadas, acciones(m).includes("planilla_cargar"), m.reg.anotadas.length], [2, false, 0]);
}
{
  // Que escribió menos de lo pedido, o IDs que no eran de lo pedido.
  const m = mundo({ mentira: { escritas: nuevas => [nuevas[0].id, G(99), "no-es-un-uuid", nuevas[0].id] } });
  const r = await cargar(m);
  eq("cargar: se anota solo lo que el puente escribió Y era de lo que se le pidió (sin repetidos ni IDs ajenos)", [m.reg.anotadas[0].p_gastos, r.cuerpo.cargas[0].n, r.cuerpo.saltadas], [[G(1)], 1, 1]);
  const m2 = mundo({ mentira: { escritas: () => [] } });
  const r2 = await cargar(m2);
  eq("cargar: si el puente no escribió ninguna, no se anota nada", [r2.cuerpo.ok, r2.cuerpo.cargas, r2.cuerpo.saltadas, m2.reg.anotadas.length], [true, [], 2, 0]);
  const m3 = mundo({ mentira: { escritas: () => "raro" } });
  eq("cargar: «escritas» que no es una lista: nada anotado", [(await cargar(m3)).cuerpo.cargas, m3.reg.anotadas.length], [[], 0]);
}
{
  // Un viaje que cruza de mes, cargado «cada gasto en su mes».
  const filas = [fila(1, { fecha: "2026-11-29" }), fila(2, { fecha: "2026-11-30" }), fila(3, { fecha: "2026-12-01" })];
  const m = mundo();
  const r = await cargar(m, { como: "cada" }, filas);
  eq("cargar «cada»: una carga por solapa, de la más vieja a la más nueva, cada una anotada", [r.cuerpo.cargas.map(c => [c.solapa, c.n]), m.reg.anotadas.map(a => [a.p_solapa, a.p_gastos])], [[["NOV26", 2], ["DIC26", 1]], [["NOV26", [G(1), G(2)]], ["DIC26", [G(3)]]]]);
  eq("cargar «fin»: todo junto en el mes en que termina", (await cargar(mundo(), { como: "fin" }, filas)).cuerpo.cargas.map(c => [c.solapa, c.n]), [["DIC26", 3]]);
  // Falla la segunda solapa: lo ya cargado se informa (y se puede deshacer).
  const m2 = mundo({ puente: (b, n) => b.accion === "planilla_cargar" && b.solapa === "DIC26" ? { ok: false, motivo: "solapa", solapas: ["NOV26"] } : puenteDeMentira()(b, n) });
  const r2 = await cargar(m2, { como: "cada" }, filas);
  eq("cargar «cada»: si falla la segunda solapa, se dice cuál y qué motivo, y se informa lo que sí se cargó en la primera", [r2.estado, r2.cuerpo.ok, r2.cuerpo.motivo, r2.cuerpo.solapa, r2.cuerpo.cargas.map(c => [c.solapa, c.n]), m2.reg.anotadas.length], [200, false, "solapa", "DIC26", [["NOV26", 2]], 1]);
}
{
  // El puente dice que no al escribir.
  for(const mo of ["filas-ocupadas", "ocupado", "limite", "permiso", "sin-planilla", "cabecera"]){
    const m = mundo({ puente: (b, n) => b.accion === "planilla_cargar" ? { ok: false, motivo: mo } : puenteDeMentira()(b, n) });
    const r = await cargar(m);
    eq(`cargar: el puente dice «${mo}» al escribir: se avisa, y no se anota nada`, [r.estado, r.cuerpo.ok, r.cuerpo.motivo, r.cuerpo.cargas, m.reg.anotadas.length], [200, false, mo, [], 0]);
  }
  const m = mundo({ puente: (b, n) => b.accion === "planilla_ver" ? { ok: false, motivo: "varias" } : puenteDeMentira()(b, n) });
  const r = await cargar(m);
  eq("cargar: si al mirar ya hay un problema (varias planillas), no se escribe nada", [r.cuerpo.ok, r.cuerpo.motivo, acciones(m).includes("planilla_cargar")], [false, "varias", false]);
}
{
  // Se escribió pero la base no lo pudo anotar.
  const m = mundo({ anotarFalla: true });
  const r = await cargar(m);
  eq("cargar: se escribió pero la base no lo pudo anotar: 502 «anotar» con «escrito: true» (el ID oculto de la planilla evita repetir en la próxima)", [r.estado, r.cuerpo.ok, r.cuerpo.motivo, r.cuerpo.escrito], [502, false, "anotar", true]);
  const m2 = mundo({ rpc401: true });
  eq("cargar: sin sesión (la base dice 401): 401", (await cargar(m2)).estado, 401);
  eq("cargar: una rendición que no existe: 404, sin escribir", await (async () => { const m3 = mundo({ destino: null }); return [(await cargar(m3)).estado, m3.reg.puente.length]; })(), [404, 0]);
  eq("cargar: filas que no son de la rendición: 400, sin escribir", await (async () => { const m3 = mundo({ destino: destino({}, [1]) }); return [(await cargar(m3)).estado, m3.reg.puente.length]; })(), [400, 0]);
  eq("cargar: una rendición sin aprobar: «listo: false», sin escribir", await (async () => { const m3 = mundo({ destino: { activo: true, modo: "prueba", registro: REGISTRO, listo: false, motivo: "sin-aprobar" } }); const r = await cargar(m3); return [r.cuerpo.listo, r.cuerpo.motivo, m3.reg.puente.length]; })(), [false, "sin-aprobar", 0]);
}

/* ---------- Las listas desplegables de la planilla (22/12/2026) ---------- */
{
  // El puente dice qué escribiría distinto para que entre en cada lista: la vista muestra eso (lo que va a quedar), no lo que mandó la app.
  const ajustes = filas => filas.map(f => f.id === G(1) ? { quien: "Persona", factura: "Si" } : f.id === G(2) ? { quien: "Otro", obs: "Pagó: Carlos", raro: "x", tipo: 5 } : null);
  const m = mundo({ mentira: { ajustes } });
  const r = await vista(m, {}, [fila(1), fila(2, { quien: "Carlos", pago: "otro" }), fila(3)]);
  const c = r.cuerpo.grupos[0].filas.map(f => [f.celdas[COL.quien - 1], f.celdas[COL.factura - 1], f.celdas[COL.obs - 1], f.celdas[COL.tipo - 1]]);
  eq("vista: cada fila como va a quedar en la planilla («Si», el nombre de la lista, «Otro» con la nota); lo que no es texto o no es una columna conocida se ignora",
    c, [["Persona", "Si", "", "Comida"], ["Otro", "Sí", "Pagó: Carlos", "Comida"], ["Persona A", "Sí", "", "Comida"]]);
  eq("vista: dice en qué columna está cada dato (para marcar la celda con un problema) y que no hay problemas", [r.cuerpo.grupos[0].columnas, r.cuerpo.grupos[0].problemas, "problemas" in r.cuerpo.resumen], [COL, [], false]);
  eq("vista: el dato de quién pagó (persona, organización u otro) llega al puente", m.reg.puente[0].cuerpo.filas.map(f => f.pago ?? null), [null, "otro", null]);
  eq("una fila con un dato de quién pagó que no es de los tres: 400", resumen(await vista(mundo(), {}, [fila(1, { pago: "jefe" })]))[0], 400);
}
{
  // Algo que la planilla no acepta: se muestra con qué acepta, se marca la celda y no se deja cargar.
  const problemas = () => [{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], filas: [1, 2] }, { campo: "tipo", valor: "Congreso", opciones: ["Comida"], filas: [0] }];
  const r = await vista(mundo({ mentira: { problemas, parecidas: [G(1)] } }), {}, [fila(1), fila(2, { moneda: "MX" }), fila(3, { moneda: "MX" })]);
  eq("vista: los problemas de las filas nuevas, con cuántas filas tiene cada uno (el de una fila que ya está no cuenta: no se escribe)",
    [r.cuerpo.grupos[0].problemas, r.cuerpo.resumen.problemas], [[{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], n: 2 }], 1]);
  eq("vista: cada fila dice qué columnas no entran", r.cuerpo.grupos[0].filas.map(f => f.malas || []), [[], ["moneda"], ["moneda"]]);
  const raros = () => [{ campo: "clave", valor: "x", opciones: [], filas: [0] }, { campo: "quien", valor: "y".repeat(300), opciones: ["a".repeat(100), 5], filas: [0, 7, -1, "1"] }, { campo: "obs", valor: 3, filas: [0] }];
  const r2 = await vista(mundo({ mentira: { problemas: raros } }), {}, [fila(1)]);
  eq("vista: lo que diga el puente se recorta: solo columnas conocidas, textos cortos y filas de las que se mandaron", r2.cuerpo.grupos[0].problemas,
    [{ campo: "quien", valor: "y".repeat(80), opciones: ["a".repeat(60)], n: 1 }]);
}
{
  // Cargar con un problema: no se escribe nada, en ninguna solapa (aunque la primera estuviera bien).
  const filas = [fila(1, { fecha: "2026-11-29" }), fila(2, { fecha: "2026-12-01", moneda: "MX" })];
  const problemas = fs => fs.some(f => f.moneda === "MX") ? [{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], filas: [fs.findIndex(f => f.moneda === "MX")] }] : [];
  const m = mundo({ mentira: { problemas } });
  const r = await cargar(m, { como: "cada" }, filas);
  eq("cargar con algo que la planilla no acepta: «lista» con el problema, y no se escribe en ninguna solapa (tampoco en la que estaba bien)",
    [r.estado, r.cuerpo.ok, r.cuerpo.motivo, r.cuerpo.solapa, r.cuerpo.problemas, acciones(m), m.reg.anotadas.length],
    [200, false, "lista", "DIC26", [{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], n: 1 }], ["planilla_ver", "planilla_ver"], 0]);
  const m2 = mundo({ puente: (b, n) => b.accion === "planilla_cargar" ? { ok: false, motivo: "lista", problemas: [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], filas: [0] }] } : puenteDeMentira()(b, n) });
  const r2 = await cargar(m2);
  eq("cargar: si el puente encuentra el problema al escribir (no se vio antes), se pasa igual, sin anotar nada", [r2.cuerpo.ok, r2.cuerpo.motivo, r2.cuerpo.problemas, m2.reg.anotadas.length],
    [false, "lista", [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], n: 1 }], 0]);
  const m3 = mundo({ puente: (b, n) => b.accion === "planilla_cargar" ? { ok: false, motivo: "lista" } : puenteDeMentira()(b, n) });
  eq("cargar: «lista» sin detalle (Google cortó por una regla que no se pudo prever): se dice «lista», sin problemas", [(await cargar(m3)).cuerpo.motivo, m3.reg.anotadas.length], ["lista", 0]);
}
{
  // Un puente de antes del 22/12/2026 (sin versión): dejaba filas a medias con las listas. No se muestra ni se carga nada hasta pegar el nuevo.
  const m = mundo({ mentira: { version: undefined } });
  const v = await vista(m), c = await cargar(m);
  eq("un puente viejo: la vista dice «puente-viejo» (con la solapa) y cargar no escribe ni anota nada",
    [v.cuerpo.listo, v.cuerpo.motivo, v.cuerpo.solapa, c.cuerpo.ok, c.cuerpo.motivo, acciones(m).includes("planilla_cargar"), m.reg.anotadas.length], [false, "puente-viejo", "DIC26", false, "puente-viejo", false, 0]);
  eq("una versión más nueva también sirve", (await vista(mundo({ mentira: { version: 3 } }))).cuerpo.listo, true);
}

/* ---------- Deshacer ---------- */
{
  const m = mundo();
  const r = await deshacer(m);
  eq("deshacer: borra de la planilla solo las filas de esa carga (por su ID), con la planilla y la solapa que anotó la base", [r.estado, r.cuerpo, m.reg.puente.map(p => p.cuerpo)],
    [200, { ok: true, borradas: 2 }, [{ accion: "planilla_deshacer", registro: REGISTRO, planilla: COPIA, solapa: "DIC26", ids: [G(1), G(2)], clave: CLAVE }]]);
  eq("deshacer: después lo anota como deshecho", m.reg.deshechas, [{ p_carga: CARGA }]);
}
{
  const m = mundo({ carga: { id: CARGA, planilla: COPIA, solapa: "DIC26", deshecha_el: "2026-12-03T10:00:00Z", gastos_planilla_filas: [{ gasto_id: G(1) }] } });
  const r = await deshacer(m);
  eq("deshacer una carga ya deshecha: «ya», sin tocar la planilla", [r.estado, r.cuerpo, m.reg.puente.length, m.reg.deshechas.length], [200, { ok: true, ya: true, borradas: 0 }, 0, 0]);
  eq("deshacer una carga que no existe (o que no puede ver): 404", await (async () => { const m2 = mundo({ carga: null }); return [(await deshacer(m2)).estado, m2.reg.puente.length]; })(), [404, 0]);
  const m3 = mundo({ registro: null });
  eq("deshacer sin la carpeta «Registro» elegida: «sin-registro», sin tocar nada", await (async () => { const r3 = await deshacer(m3); return [r3.cuerpo, m3.reg.puente.length, m3.reg.deshechas.length]; })(), [{ ok: false, motivo: "sin-registro" }, 0, 0]);
  const m4 = mundo({ puente: () => ({ ok: false, motivo: "ocupado" }) });
  eq("deshacer: si el puente dice que no, no se marca como deshecha", await (async () => { const r4 = await deshacer(m4); return [r4.cuerpo, m4.reg.deshechas.length]; })(), [{ ok: false, motivo: "ocupado" }, 0]);
  const m5 = mundo({ deshechaFalla: true });
  eq("deshacer: se borró pero la base no lo pudo anotar: 502", (await deshacer(m5)).estado, 502);
  eq("deshacer: el que no es administrador, 403, y no se toca nada", await (async () => { const m6 = mundo({ admin: false }); return [(await deshacer(m6)).estado, m6.reg.puente.length, m6.reg.deshechas.length]; })(), [403, 0, 0]);
  eq("deshacer: el navegador no puede mandar la planilla ni las filas a borrar (solo la carga)", await (async () => { const m7 = mundo(); await deshacer(m7, { planilla: "OtraPlanilla", ids: [G(50)], solapa: "ENE20", registro: "Otra" }); const c = m7.reg.puente[0].cuerpo; return [c.planilla, c.ids, c.solapa, c.registro]; })(), [COPIA, [G(1), G(2)], "DIC26", REGISTRO]);
}

/* ---------- Buscar: «Planillas encontradas» ---------- */
{
  const m = mundo();
  const r = await llamar(m, { accion: "buscar" });
  eq("buscar: por cada persona que rinde, si está su planilla (con el año de hoy y los nombres de la base)", [r.estado, r.cuerpo], [200, { listo: true, anio: 2026, personas: [{ autor: "ana@example.org", estado: "ok", solapas: ["ENE26", "DIC26"] }, { autor: "beto@example.org", estado: "falta", solapas: ["ENE26", "DIC26"] }, { autor: "cata@example.org", estado: "ok", solapas: ["ENE26", "DIC26"] }] }]);
  eq("buscar: si el puente contesta de menos, esa persona queda «ilegible»", (await llamar(mundo({ puente: () => ({ ok: true, resultados: [{ estado: "ok", solapas: ["DIC26"] }] }) }), { accion: "buscar" })).cuerpo.personas.map(p => [p.estado, p.solapas]), [["ok", ["DIC26"]], ["ilegible", []], ["ilegible", []]]);
  eq("buscar: al puente se le pasan la carpeta Registro, el año y los nombres", m.reg.puente.map(p => [p.cuerpo.accion, p.cuerpo.registro, p.cuerpo.anio, p.cuerpo.personas]), [["planilla_buscar", REGISTRO, 2026, [["Persona A"], ["Persona B"], ["Persona C"]]]]);
  eq("buscar: no escribe nada", [m.reg.anotadas.length, m.reg.deshechas.length], [0, 0]);
  eq("buscar sin la carpeta «Registro» elegida: «sin-registro»", (await llamar(mundo({ registro: null }), { accion: "buscar" })).cuerpo, { listo: false, motivo: "sin-registro" });
  eq("buscar sin personas que rindan: lista vacía, sin llamar al puente", await (async () => { const m2 = mundo({ personas: [] }); const r2 = await llamar(m2, { accion: "buscar" }); return [r2.cuerpo, m2.reg.puente.length]; })(), [{ listo: true, personas: [] }, 0]);
  eq("buscar: el puente dice que no: «listo: false» con el motivo", (await llamar(mundo({ puente: () => ({ ok: false, motivo: "permiso" }) }), { accion: "buscar" })).cuerpo, { listo: false, motivo: "permiso" });
  eq("buscar: el que no es administrador, 403", (await llamar(mundo({ admin: false }), { accion: "buscar" })).estado, 403);
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
