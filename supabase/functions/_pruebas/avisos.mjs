/* ======================================================================
   La función `avisar` (el correo al admin cuando alguien pide entrar),
   contra una base y un Resend de mentira.
   ====================================================================== */
import { atenderAviso, armarCorreo, APP, DESDE, DESDE_DE_PRUEBA } from "../_compartido/avisos.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const URL_SB = "https://proyecto.supabase.co";
const entorno = (cambios = {}) => { const e = { SUPABASE_URL: URL_SB, RESEND_API_KEY: "re_de_mentira", LLAVE_DE_SERVICIO: "llave-de-servicio", ...cambios }; return k => e[k]; };
// La base de mentira: las funciones que llama la sesión de la persona
// contestan un turno (o null); lo que hay que mandar lo da tomar_aviso,
// solo con la llave de servicio.
function mundo({ datos = { para: ["benny@team-latam.com"], nombre: "Ana Pérez", correo: "ana@x.com" }, sesionVencida = false, resendRechaza = [], resendSatura = [], dominioSinVerificar = false, otros = {} } = {}){
  const reg = { rpc: [], correos: [], cuerpos: [], desmarcados: [], pausas: [] };
  let guardado = null;
  const traer = async (url, op = {}) => {
    const u = String(url);
    if(u.startsWith(`${URL_SB}/rest/v1/rpc/`)){
      const nombre = u.split("/").pop();
      reg.rpc.push({ nombre, auth: op.headers.Authorization });
      reg.cuerpos.push(JSON.parse(op.body || "{}"));
      if(nombre === "tomar_aviso"){
        if(op.headers.Authorization !== "Bearer llave-de-servicio") return new Response('{"message":"permission denied"}', { status: 403 });
        const d = guardado; guardado = null; return new Response(JSON.stringify(d));
      }
      if(sesionVencida) return new Response("{}", { status: 401 });
      const d = otros[nombre] !== undefined ? otros[nombre] : nombre === "pedir_aviso_al_admin" ? datos : undefined;
      if(d !== undefined){ guardado = d; return new Response(JSON.stringify(d ? { ticket: "turno-1" } : null)); }
      return new Response("true");
    }
    if(u.startsWith(`${URL_SB}/rest/v1/avisos_enviados?`) && op.method === "DELETE"){
      reg.desmarcados.push(Object.fromEntries(new URL(u).searchParams)); return new Response("", { status: 204 });
    }
    if(u === "https://api.resend.com/emails"){
      const c = JSON.parse(op.body);
      reg.correos.push({ ...c, llave: op.headers.Authorization });
      if(dominioSinVerificar && !c.from.includes("resend.dev")) return new Response('{"message":"The team-latam.com domain is not verified"}', { status: 403 });
      if(resendSatura.includes(c.to[0]) && !reg.correos.slice(0, -1).some(x => x.to[0] === c.to[0])) return new Response("{}", { status: 429 });
      return new Response("{}", { status: resendRechaza.includes(c.to[0]) ? 403 : 200 });
    }
    throw new Error("pedido inesperado: " + u);
  };
  const esperar = async ms => { reg.pausas.push(ms); };
  return { reg, traer, esperar };
}
const pedir = ({ auth = "Bearer sesion-de-ana", metodo = "POST", origen = "https://team-latam.github.io", cuerpo = {} } = {}) =>
  new Request(`${URL_SB}/functions/v1/avisar`, { method: metodo, headers: { origin: origen, apikey: "sb_publishable_x", ...(auth ? { authorization: auth } : {}) }, body: metodo === "POST" ? JSON.stringify(cuerpo) : undefined });
const leer = async r => [r.status, await r.json()];

{
  const m = mundo();
  const r = await leer(await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("corresponde: sale el correo y se anota", [r, m.reg.rpc.map(x => x.nombre)], [[200, { enviado: true, enviados: 1 }], ["pedir_aviso_al_admin", "tomar_aviso", "aviso_al_admin_enviado"]]);
  eq("a la base le pregunta con la sesión de quien pidió entrar; lo que hay que mandar lo lee con la llave de servicio, por su turno",
     [m.reg.rpc[0].auth, m.reg.rpc[1].auth, m.reg.cuerpos[1]], ["Bearer sesion-de-ana", "Bearer llave-de-servicio", { p_ticket: "turno-1" }]);
  const c = m.reg.correos[0];
  eq("el correo: al admin, con la llave de Resend, con el nombre en el asunto y el enlace a la app",
     [c.to, c.llave, c.subject, c.html.includes(APP), c.text.includes("ana@x.com")], [["benny@team-latam.com"], "Bearer re_de_mentira", "Nuevo pedido de acceso: Ana Pérez", true, true]);
}
{
  const m = mundo({ datos: { para: ["benny@team-latam.com"], nombre: '<img src=x onerror=alert(1)>', correo: "malo@x.com" } });
  await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar });
  eq("un nombre con HTML llega escapado (no es código en el correo del admin)", /<img src=x/.test(m.reg.correos[0].html), false);
  // El encabezado lleva la marca de Toldot (un <img> propio, publicado con el sitio) y el nombre; el emoji 🗺️ ya no hace de logo (14/11/2026).
  const h = m.reg.correos[0].html;
  eq("el encabezado del correo lleva la marca de Toldot y no el emoji del mapa", [h.includes(`<img src="${APP}marca/toldot-correo.png"`), h.includes("🗺"), h.includes(">Toldot</div>"), h.includes("Registro de Acciones · Team LatAm")], [true, false, true, true]);
}
{
  const m = mundo({ datos: null });
  const r = await leer(await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("si la base dice que no corresponde (ya avisado, o hace menos de una hora), no sale nada (ni se pide nada con la llave)",
     [r, m.reg.correos.length, m.reg.rpc.length], [[200, { enviado: false, motivo: "no-corresponde" }], 0, 1]);
}
{
  const m = mundo({ datos: { para: ["benny@team-latam.com", "otra.admin@x.com"], nombre: "Ana", correo: "ana@x.com" }, resendRechaza: ["otra.admin@x.com"] });
  const r = await leer(await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("de a uno: si Resend no le manda a uno, el otro recibe igual y cuenta como avisado",
     [r[1].enviado, m.reg.correos.map(c => c.to[0])], [true, ["benny@team-latam.com", "otra.admin@x.com", "otra.admin@x.com"]]); // el rechazado se reintenta una vez con la dirección de prueba
}
{
  const m = mundo({ resendRechaza: ["benny@team-latam.com"] });
  const r = await leer(await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("si no salió ninguno, NO se anota (la pantalla no muestra un ✓ falso)",
     [r[0], m.reg.rpc.map(x => x.nombre)], [502, ["pedir_aviso_al_admin", "tomar_aviso"]]);
}
{
  const m = mundo();
  eq("sin sesión, nada", [await leer(await atenderAviso(pedir({ auth: null }), { env: entorno(), fetch: m.traer, esperar: m.esperar })), m.reg.rpc.length], [[401, { error: "sin-sesion" }], 0]);
  const v = mundo({ sesionVencida: true });
  eq("con una sesión que la base no acepta, tampoco", (await atenderAviso(pedir(), { env: entorno(), fetch: v.traer, esperar: v.esperar })).status, 401);
  eq("sin la llave de Resend todavía, lo dice", await leer(await atenderAviso(pedir(), { env: entorno({ RESEND_API_KEY: undefined }), fetch: m.traer })), [503, { error: "sin-configurar" }]);
  eq("sin la llave de servicio (ni la cargada ni la de Supabase), también",
     await leer(await atenderAviso(pedir(), { env: entorno({ LLAVE_DE_SERVICIO: undefined }), fetch: m.traer })), [503, { error: "sin-configurar" }]);
  const s = mundo();
  await atenderAviso(pedir(), { env: entorno({ LLAVE_DE_SERVICIO: undefined, SUPABASE_SERVICE_ROLE_KEY: "llave-de-servicio" }), fetch: s.traer, esperar: s.esperar });
  eq("si no se cargó la propia, usa la que Supabase da sola", s.reg.correos.length, 1);
  const o = await atenderAviso(pedir({ metodo: "OPTIONS" }), { env: entorno(), fetch: m.traer, esperar: m.esperar });
  eq("la app lo puede llamar (CORS), otra página no",
     [o.status, o.headers.get("access-control-allow-origin"), (await atenderAviso(pedir({ metodo: "OPTIONS", origen: "https://otro.io" }), { env: entorno(), fetch: m.traer, esperar: m.esperar })).headers.get("access-control-allow-origin")],
     [204, "https://team-latam.github.io", null]);
}
{
  const m = mundo();
  await atenderAviso(pedir(), { env: entorno(), fetch: m.traer, esperar: m.esperar });
  eq("sale de info@team-latam.com, y las respuestas van al admin",
     [m.reg.correos[0].from, m.reg.correos[0].reply_to], ["Toldot <info@team-latam.com>", "benny@team-latam.com"]);
  const v = mundo({ dominioSinVerificar: true });
  const r = await leer(await atenderAviso(pedir(), { env: entorno(), fetch: v.traer, esperar: v.esperar }));
  eq("con el dominio todavía sin verificar, sale igual desde la dirección de prueba de Resend",
     [r[1].enviado, v.reg.correos.map(c => c.from)], [true, [DESDE, DESDE_DE_PRUEBA]]);
}
/* ---------- Menciones y respuestas, al momento ---------- */
{
  const aviso = { para: [{ email: "benny@team-latam.com", motivo: "menciones", nombre: "Benny" }, { email: "juan@x.com", motivo: "respuestas", nombre: "Juan" }],
                  autor: "Ana Pérez", titulo: "Visita a Rosario", tipo: "visita", texto: "Hola @benny, ¿mandás el plan? <b>", post: "p1", en: "respuesta" };
  const m = mundo({ otros: { preparar_aviso: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "respuesta", id: "r9" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("un comentario: le pregunta a la base por ESE comentario", [m.reg.rpc[0].nombre, m.reg.cuerpos[0]], ["preparar_aviso", { p_tipo: "respuesta", p_id: "r9" }]);
  eq("entre un correo y otro, una pausa (Resend atiende 2 por segundo)", m.reg.pausas, [600]);
  eq("y le escribe a cada uno, con su motivo", [r, m.reg.correos.map(c => [c.to[0], c.subject])],
     [[200, { enviado: true, enviados: 2 }], [["benny@team-latam.com", "Ana Pérez te mencionó en «Visita a Rosario»"], ["juan@x.com", "Ana Pérez comentó en «Visita a Rosario»"]]]);
  const html = m.reg.correos[0].html;
  eq("el enlace lleva al posteo y al comentario, la mención resaltada y el texto escapado",
     [html.includes("?post=p1&amp;r=r9") || html.includes("?post=p1&r=r9"), /color:#1a9fb8;font-weight:700;">@benny</.test(html), html.includes("plan? <b>"), html.includes("plan? &lt;b&gt;")], [true, true, false, true]);
  eq("no se anota nada del pedido de acceso", m.reg.rpc.map(x => x.nombre), ["preparar_aviso", "tomar_aviso"]);
}
{
  const m = mundo({ otros: { preparar_prueba: { para: [{ email: "benny@team-latam.com", nombre: "Benny Rosenthal" }] } } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "prueba" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("el correo de prueba, a quien lo pidió", [r[1].enviado, m.reg.correos[0].to, m.reg.correos[0].subject], [true, ["benny@team-latam.com"], "Así se ven los avisos del Registro"]);
  const n = mundo();
  eq("un tipo que no existe, no", await leer(await atenderAviso(pedir({ cuerpo: { tipo: "spam" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar })), [400, { error: "pedido" }]);
}
eq("el correo sin nombre usa la dirección", armarCorreo({ nombre: "", correo: "x@y.com" }).subject, "Nuevo pedido de acceso: x@y.com");
/* ---------- Lo de la auditoría del 7/10/2026 ---------- */
{
  const aviso = { para: [{ email: "benny@team-latam.com", motivo: "menciones", nombre: "Benny" }, { email: "juan@x.com", motivo: "menciones", nombre: "Juan" }],
                  autor: "Ana", titulo: "Visita", tipo: "visita", texto: "@benny @juan", post: "p1", en: "posteo", id: "p1" };
  const m = mundo({ otros: { preparar_aviso: aviso }, resendRechaza: ["juan@x.com"] });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "posteo", id: "p1" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("si a uno no le sale, se borra su marca de «enviado» (le llega en el resumen); al otro le llega igual",
     [r[1].enviados, m.reg.desmarcados], [1, [{ tipo: "eq.posteo", objeto: "eq.p1", email: "eq.juan@x.com" }]]);
  const z = mundo({ otros: { preparar_aviso: aviso }, resendSatura: ["benny@team-latam.com"] });
  const rz = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "posteo", id: "p1" } }), { env: entorno(), fetch: z.traer, esperar: z.esperar }));
  eq("si Resend dice «demasiados» (429), espera y lo reintenta una vez", [rz[1].enviados, z.reg.correos.map(c => c.to[0]), z.reg.pausas], [2, ["benny@team-latam.com", "benny@team-latam.com", "juan@x.com"], [1500, 600]]);
  const c = armarCorreo({ nombre: "Juan\r\nBcc: otro@x.com", correo: "juan@x.com" });
  eq("un nombre con saltos de línea no parte el asunto en dos encabezados", /[\r\n]/.test(c.subject), false);
}

/* ---------- Cada uno en su idioma (decisión del usuario del 7/10/2026) ---------- */
{
  const aviso = { para: [{ email: "benny@team-latam.com", motivo: "menciones", nombre: "Benny", lang: "es" }, { email: "moshe@x.com", motivo: "menciones", nombre: "Moshe", lang: "he" }],
                  autor: "Ana", titulo: "Visita", tipo: "visita", texto: "@benny @moshe", post: "p1", en: "posteo", id: "p1" };
  const m = mundo({ otros: { preparar_aviso: aviso } });
  await atenderAviso(pedir({ cuerpo: { tipo: "posteo", id: "p1" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar });
  eq("una mención: a cada uno en su idioma (y en hebreo, de derecha a izquierda)",
     m.reg.correos.map(c => [c.to[0], c.subject, /dir="rtl"/.test(c.html)]),
     [["benny@team-latam.com", "Ana te mencionó en «Visita»", false], ["moshe@x.com", "Ana הזכיר/ה אותך ב«Visita»", true]]);
  const p = mundo({ datos: { para: ["benny@team-latam.com", "otra.admin@x.com"], nombre: "Nuevo", correo: "nuevo@x.com", pedido_el: "2026-10-07T12:00:00Z",
    idiomas: { "benny@team-latam.com": "es", "otra.admin@x.com": "pt" }, zonas: { "otra.admin@x.com": "Asia/Jerusalem" } } });
  await atenderAviso(pedir(), { env: entorno(), fetch: p.traer, esperar: p.esperar });
  eq("el pedido de acceso, a cada admin en su idioma y con la hora en su zona",
     [p.reg.correos.map(c => c.subject), p.reg.correos[0].html.includes("09:00"), p.reg.correos[1].html.includes("15:00")],
     [["Nuevo pedido de acceso: Nuevo", "Novo pedido de acesso: Nuevo"], true, true]);
}

/* ---------- Un paso de «Lo que sigue» asignado (13/10/2026, propuesta 1-B) ---------- */
{
  const aviso = { para: [{ email: "diego@x.com", nombre: "Diego", lang: "pt" }], autor: "Ana", titulo: "Visita a Rosario", tipo: "visita",
                  texto: "Mandar el plan de verano <b>por escrito</b>", cuando: "2026-10-15", post: "p1", en: "paso", id: "p1#x1" };
  const m = mundo({ otros: { preparar_aviso_de_paso: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "paso", id: "p1#x1" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("un paso asignado: se le pregunta a la base con la sesión de quien lo asignó, por el paso", [r, m.reg.rpc.map(x => x.nombre), m.reg.rpc[0].auth, m.reg.cuerpos[0]],
     [[200, { enviado: true, enviados: 1 }], ["preparar_aviso_de_paso", "tomar_aviso"], "Bearer sesion-de-ana", { p_id: "p1#x1" }]);
  const c = m.reg.correos[0];
  eq("el correo: al responsable, en su idioma, con el asunto, la fecha y el enlace al posteo", [c.to, c.subject, c.text.includes("Para 15 de out"), c.text.includes(`${APP}?post=p1`)],
     [["diego@x.com"], "Ana atribuiu uma pendência a você em «Visita a Rosario»", true, true]);
  eq("lo que escribió quien lo asignó va escapado: no se cuela HTML", [c.html.includes("<b>por escrito</b>"), c.html.includes("&lt;b&gt;por escrito&lt;/b&gt;")], [false, true]);
  const n = mundo({ otros: { preparar_aviso_de_paso: null } });
  const rn = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "paso", id: "p1#x1" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar }));
  eq("si a la base no le corresponde (no es suyo, ya salió, lo apagó), no sale nada", [rn[1], n.reg.correos.length], [{ enviado: false, motivo: "no-corresponde" }, 0]);
  // Una fecha que no existe, escrita por la API (24/10/2026, docs/AUDITORIA.md,
  // S6): antes la función se caía sin mandar nada; ahora sale sin la fecha.
  for(const cuando of ["mañana", "2026-13-45", "2026-02-30"]){
    const f = mundo({ otros: { preparar_aviso_de_paso: { ...aviso, cuando } } });
    let rf;
    try{ rf = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "paso", id: "p1#x1" } }), { env: entorno(), fetch: f.traer, esperar: f.esperar })); }
    catch(e){ rf = ["se cayó: " + e.message]; }
    eq(`un paso con la fecha «${cuando}»: el correo sale igual, sin fecha`, [rf[0], f.reg.correos.length, (f.reg.correos[0] || {}).text && f.reg.correos[0].text.includes("Para ")], [200, 1, false]);
  }
}
/* ---------- Una rendición mandada, para admins y Finanzas (19/11/2026, 27-gastos.sql) ---------- */
{
  const aviso = { para: [{ email: "benny@x.com", nombre: "Benny", lang: "es" }, { email: "fabi@x.com", nombre: "Fabi", lang: "es" }], autor: "Ana", actividad: "Visita a Lima", mes: null,
                  gastos: 3, totales: { ARS: 150000, USD: 120.5 }, rendicion: "r-123", en: "rendicion" };
  const m = mundo({ otros: { preparar_aviso_de_rendicion: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("una rendición mandada: se le pregunta a la base con la sesión de quien la mandó, y sale un correo a cada uno", [r, m.reg.rpc.map(x => x.nombre), m.reg.rpc[0].auth, m.reg.cuerpos[0], m.reg.correos.map(c => c.to)],
     [[200, { enviado: true, enviados: 2 }], ["preparar_aviso_de_rendicion", "tomar_aviso"], "Bearer sesion-de-ana", { p_rendicion: "r-123" }, [["benny@x.com"], ["fabi@x.com"]]]);
  const c = m.reg.correos[0];
  eq("el correo: asunto, dónde va, cuántos gastos, el total por moneda (dólares primero) y el enlace a la rendición",
     [c.subject, c.text.includes("Visita a Lima"), c.text.includes("3 gastos · USD 120.50 · ARS 150,000.00"), c.text.includes(`${APP}?rendicion=r-123`)],
     ["Ana mandó una rendición para revisar: «Visita a Lima»", true, true, true]);
  for(const [lang, asunto, extra] of [["en", "Ana sent an expense report for review: “Routine for November 2026”", "3 expenses"], ["pt", "Ana enviou uma prestação de contas para revisar: «Rotina de novembro de 2026»", "3 despesas"],
      ["he", "Ana שלח/ה דוח הוצאות לבדיקה: «שגרה של נובמבר 2026»", "{n} הוצאות".replace("{n}", "3")]]){
    const k = mundo({ otros: { preparar_aviso_de_rendicion: { ...aviso, para: [{ ...aviso.para[0], lang }], actividad: null, mes: "2026-11-01" } } });
    await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: k.traer, esperar: k.esperar });
    const ck = k.reg.correos[0];
    eq(`${lang}: el asunto con la rutina del mes y los gastos en su idioma`, [ck.subject, ck.text.includes(extra), lang === "he" ? ck.html.includes('dir="rtl"') : true], [asunto, true, true]);
  }
  const u = mundo({ otros: { preparar_aviso_de_rendicion: { ...aviso, gastos: 1, totales: {} } } });
  await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: u.traer, esperar: u.esperar });
  eq("con un solo gasto y sin totales: «1 gasto», sin plata", [u.reg.correos[0].text.includes("\n1 gasto\n"), u.reg.correos[0].text.includes("USD")], [true, false]);
  const e = mundo({ otros: { preparar_aviso_de_rendicion: { ...aviso, autor: "<b>Ana</b>", actividad: "<script>x</script>" } } });
  await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: e.traer, esperar: e.esperar });
  eq("lo que viene de la base va escapado: no se cuela HTML", [e.reg.correos[0].html.includes("<script>x</script>"), e.reg.correos[0].html.includes("<b>Ana</b>")], [false, false]);
  const n = mundo({ otros: { preparar_aviso_de_rendicion: null } });
  const rn = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar }));
  eq("si a la base no le corresponde (no la mandó, ya salió, nadie lo tiene prendido), no sale nada", [rn[1], n.reg.correos.length], [{ enviado: false, motivo: "no-corresponde" }, 0]);
  // Lo que se le sumó a una que ya estaba en revisión (16/12/2026): el correo lo dice, con lo sumado y no con todo.
  const s1 = mundo({ otros: { preparar_aviso_de_rendicion: { ...aviso, gastos: 1, totales: { USD: 3 }, sumados: true } } });
  await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: s1.traer, esperar: s1.esperar });
  const cs = s1.reg.correos[0];
  eq("algo sumado a una en revisión: el asunto y el título lo dicen, con lo sumado y el mismo enlace",
     [cs.subject, cs.html.includes("Rendición en revisión"), cs.html.includes("sumó 1 comprobante a una rendición en revisión"), cs.text.includes("\n1 gasto · USD 3.00\n"), cs.text.includes(`${APP}?rendicion=r-123`)],
     ["Ana sumó 1 comprobante a una rendición en revisión: «Visita a Lima»", true, true, true, true]);
  for(const [lang, asunto] of [["es", "Ana sumó 2 comprobantes a una rendición en revisión: «Visita a Lima»"], ["en", "Ana added 2 receipts to a report under review: “Visita a Lima”"],
      ["pt", "Ana acrescentou 2 comprovantes a uma prestação em revisão: «Visita a Lima»"], ["he", "Ana הוסיף/ה 2 קבלות לדוח שבבדיקה: «Visita a Lima»"]]){
    const k = mundo({ otros: { preparar_aviso_de_rendicion: { ...aviso, para: [{ ...aviso.para[0], lang }], gastos: 2, sumados: true } } });
    await atenderAviso(pedir({ cuerpo: { tipo: "rendicion", id: "r-123" } }), { env: entorno(), fetch: k.traer, esperar: k.esperar });
    eq(`${lang}: lo sumado, en plural y en su idioma`, k.reg.correos[0].subject, asunto);
  }
}
/* ---------- Un gasto observado (17/11/2026, 27-gastos.sql) ---------- */
{
  const aviso = { para: [{ email: "ana@x.com", nombre: "Ana", lang: "es" }], autor: "Benny", concepto: "Taxi al aeropuerto", texto: "Falta la factura: <b>¿la subís?</b>",
                  moneda: "MXN", monto: 1642.5, fecha: "2026-11-13", actividad: "Visita a Lima", mes: null, gasto: "g-123", en: "gasto" };
  const m = mundo({ otros: { preparar_aviso_de_gasto: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "gasto", id: "g-123" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("un gasto observado: se le pregunta a la base con la sesión de quien lo observó, por el gasto", [r, m.reg.rpc.map(x => x.nombre), m.reg.rpc[0].auth, m.reg.cuerpos[0]],
     [[200, { enviado: true, enviados: 1 }], ["preparar_aviso_de_gasto", "tomar_aviso"], "Bearer sesion-de-ana", { p_gasto: "g-123" }]);
  const c = m.reg.correos[0];
  eq("el correo: a la persona, con el asunto, el comentario, el gasto (monto contable y fecha), dónde va y el enlace al gasto",
     [c.to, c.subject, c.text.includes("Falta la factura"), c.text.includes("Taxi al aeropuerto · MXN 1,642.50 · 13 nov"), c.text.includes("en Visita a Lima"), c.text.includes(`${APP}?gasto=g-123`)],
     [["ana@x.com"], "Benny observó un gasto tuyo: «Taxi al aeropuerto»", true, true, true, true]);
  eq("el comentario del admin va escapado: no se cuela HTML", [c.html.includes("<b>¿la subís?</b>"), c.html.includes("&lt;b&gt;¿la subís?&lt;/b&gt;")], [false, true]);
  // La rutina del mes, en cada idioma; y en hebreo, de derecha a izquierda.
  for(const [lang, asunto, rutina] of [["en", "Benny flagged one of your expenses: “Taxi al aeropuerto”", "Routine for November 2026"],
      ["pt", "Benny observou uma despesa sua: «Taxi al aeropuerto»", "Rotina de novembro de 2026"], ["he", "Benny העיר/ה על הוצאה שלך: «Taxi al aeropuerto»", "שגרה של נובמבר 2026"]]){
    const k = mundo({ otros: { preparar_aviso_de_gasto: { ...aviso, para: [{ ...aviso.para[0], lang }], actividad: null, mes: "2026-11-01" } } });
    await atenderAviso(pedir({ cuerpo: { tipo: "gasto", id: "g-123" } }), { env: entorno(), fetch: k.traer, esperar: k.esperar });
    const ck = k.reg.correos[0];
    eq(`${lang}: el asunto y la rutina del mes en su idioma`, [ck.subject, ck.text.includes(rutina), lang === "he" ? ck.html.includes('dir="rtl"') : true], [asunto, true, true]);
  }
  // Sin concepto ni monto (un gasto a medio cargar): el correo sale igual.
  const v = mundo({ otros: { preparar_aviso_de_gasto: { ...aviso, concepto: "", monto: null, fecha: "nunca" } } });
  await atenderAviso(pedir({ cuerpo: { tipo: "gasto", id: "g-123" } }), { env: entorno(), fetch: v.traer, esperar: v.esperar });
  eq("sin concepto, monto ni fecha válida: sale igual, con «un gasto sin concepto»", [v.reg.correos.length, v.reg.correos[0].subject], [1, "Benny observó un gasto tuyo: «un gasto sin concepto»"]);
  const n = mundo({ otros: { preparar_aviso_de_gasto: null } });
  const rn = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "gasto", id: "g-123" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar }));
  eq("si a la base no le corresponde (no es admin, ya salió, lo apagó), no sale nada", [rn[1], n.reg.correos.length], [{ enviado: false, motivo: "no-corresponde" }, 0]);
}
{
  // «Mandarme un informe de prueba» (propuesta 3-A): lo pide un admin, la base le contesta un turno.
  const aviso = { para: [{ email: "benny@team-latam.com", nombre: "Benny", lang: "en", tz: "Asia/Jerusalem" }], mes: "2026-10", vence: "2026-11-03T12:30:00Z" };
  const m = mundo({ otros: { preparar_informe_de_prueba: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "informe", mes: "2026-10" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("un informe de prueba: se le pregunta a la base con la sesión de quien lo pide, por el mes", [r, m.reg.rpc.map(x => x.nombre), m.reg.cuerpos[0]],
     [[200, { enviado: true, enviados: 1 }], ["preparar_informe_de_prueba", "tomar_aviso"], { p_mes: "2026-10" }]);
  const c = m.reg.correos[0];
  eq("el correo: a él, en su idioma, con el enlace al informe, cuándo vence en su hora, y avisando que es de prueba",
     [c.to, c.subject, c.text.includes(`${APP}?informe=2026-10`), c.text.includes("Tuesday 3 November at 14:30"), /test email/.test(c.text)],
     [["benny@team-latam.com"], "The October 2026 report is ready", true, true, true]);
  const n = mundo({ otros: { preparar_informe_de_prueba: null } });
  const rn = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "informe", mes: "2026-10" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar }));
  eq("si a la base no le corresponde (no es admin, muy seguido, tope del día), no sale nada", [rn[1], n.reg.correos.length], [{ enviado: false, motivo: "no-corresponde" }, 0]);
}

/* ---------- «Ya podés entrar», al aprobar un pedido de acceso (D26-A, 20/11/2026, 29-aviso-de-acceso.sql) ---------- */
{
  const aviso = { para: [{ email: "nuevo@x.com", nombre: "Nuevo Ingreso", lang: "es" }], autor: "Benny", en: "acceso", id: "nuevo@x.com" };
  const m = mundo({ otros: { preparar_aviso_de_acceso: aviso } });
  const r = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "acceso", id: "nuevo@x.com" } }), { env: entorno(), fetch: m.traer, esperar: m.esperar }));
  eq("acceso aprobado: se le pregunta a la base con la sesión de quien aprueba y sale UN correo, a quien pidió entrar",
     [r, m.reg.rpc.map(x => x.nombre), m.reg.rpc[0].auth, m.reg.cuerpos[0], m.reg.correos.map(c => c.to)],
     [[200, { enviado: true, enviados: 1 }], ["preparar_aviso_de_acceso", "tomar_aviso"], "Bearer sesion-de-ana", { p_email: "nuevo@x.com" }, [["nuevo@x.com"]]]);
  const c = m.reg.correos[0];
  eq("el correo: asunto, saludo por su nombre, enlace a la app, y sin «Mis preferencias» (todavía no tiene)",
     [c.subject, c.text.includes("Hola Nuevo: te aprobaron el acceso a Toldot"), c.text.includes(APP), /preferencias/i.test(c.html)],
     ["Ya podés entrar a Toldot", true, true, false]);
  for(const [lang, asunto] of [["en", "You can now sign in to Toldot"], ["pt", "Você já pode entrar no Toldot"], ["he", "אפשר להיכנס לתולדות"]]){
    const k = mundo({ otros: { preparar_aviso_de_acceso: { ...aviso, para: [{ ...aviso.para[0], lang }] } } });
    await atenderAviso(pedir({ cuerpo: { tipo: "acceso", id: "nuevo@x.com" } }), { env: entorno(), fetch: k.traer, esperar: k.esperar });
    const ck = k.reg.correos[0];
    eq(`${lang}: el asunto en su idioma${lang === "he" ? " y de derecha a izquierda" : ""}`, [ck.subject, lang === "he" ? ck.html.includes('dir="rtl"') : true], [asunto, true]);
  }
  const x = mundo({ otros: { preparar_aviso_de_acceso: { ...aviso, para: [{ ...aviso.para[0], nombre: "<img src=x onerror=alert(1)>" }] } } });
  await atenderAviso(pedir({ cuerpo: { tipo: "acceso", id: "nuevo@x.com" } }), { env: entorno(), fetch: x.traer, esperar: x.esperar });
  eq("un nombre con HTML no se cuela al correo", /<img src=x/.test(x.reg.correos[0].html), false);
  const n = mundo({ otros: { preparar_aviso_de_acceso: null } });
  const rn = await leer(await atenderAviso(pedir({ cuerpo: { tipo: "acceso", id: "otro@x.com" } }), { env: entorno(), fetch: n.traer, esperar: n.esperar }));
  eq("si a la base no le corresponde (no es admin, no es nuevo, ya salió uno), no sale nada", [rn[1], n.reg.correos.length], [{ enviado: false, motivo: "no-corresponde" }, 0]);
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
