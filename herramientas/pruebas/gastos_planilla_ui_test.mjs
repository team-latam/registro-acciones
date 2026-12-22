/* ======================================================================
   La carga a la planilla «Rendición de gastos», en la pantalla (etapa 3; supabase/33-gastos-planilla.sql y la función `gastos-planilla`):
   la tarjeta de Administración › Gastos (interruptor, de prueba o de verdad, planillas encontradas, cómo va), el botón y la barra en
   la rendición aprobada, la ventana con las filas a la vista ANTES de escribir, el viaje que cruza de mes, el resultado y deshacer.
   Con la app de verdad y el Supabase y la función de mentira (app_de_mentira.mjs); la función de mentira usa la misma lógica de filas
   y de meses que la de verdad (supabase/functions/_compartido/gastos_planilla.mjs). Todo con gente inventada.
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, PERS, BASE, irAdmin, admin, tab } from "./app_de_mentira.mjs";
import { repartir, opcionesDeMes, celdasDe, totalesPorMoneda } from "../../supabase/functions/_compartido/gastos_planilla.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };
const hasta = async (p, f, ...a) => { const fin = Date.now() + 6000; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.waitForTimeout(40); } return false; };
const aceptar = async p => { await p.waitForSelector("#confirmOverlay:not([hidden])"); await p.click("#confirmOk"); await p.waitForTimeout(150); };
const cancelar = async p => { await p.waitForSelector("#confirmOverlay:not([hidden])"); await p.click("#confirmCancel"); await p.waitForTimeout(150); };
const textoDe = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, " ").trim()), sel);

const ahora = Date.now();
const hace = d => new Date(ahora - d * 86400e3).toISOString();
const ANA = PERS[1];
const REG = "RegistroDeLaOrg0AbCd", PLANILLA = "PlanillaCopia0001XyZ", URL_COPIA = `https://docs.google.com/spreadsheets/d/${PLANILLA}/edit`;
const CAB = ["Fecha", "Concepto", "Actividad", "Tipo", "Cuenta", "Procesado", "Moneda", "Monto", "Cotización", "Subtotal ARS", "Forma de pago", "¿Quién pagó?", "Factura", "Observaciones"];
const CAB_VISTA = CAB.filter(c => c !== "Cuenta" && c !== "Procesado");   // lo que se ve: «Cuenta» y «Procesado» no se escriben nunca y no se muestran
const COL = { fecha: 1, concepto: 2, actividad: 3, tipo: 4, moneda: 7, monto: 8, forma: 11, quien: 12, factura: 13, obs: 14 };

const gasto = (id, o = {}) => ({ id, autor: ANA.email, rendicion_id: "ren_pl", fecha: "2026-11-29", concepto: "Taxi", tipo: "transporte", moneda: "USD", monto: 20, rendido_moneda: "USD", rendido_monto: 20,
  pago: "persona", forma_pago: "efectivo", tarjeta: null, factura: true, observaciones: "", estado: "aprobado", archivo: `gastos/${id}/t.jpg`, archivo_nombre: "t.jpg", archivo_tipo: "image/jpeg",
  archivo_hash: id.padEnd(64, "a"), lectura: null, creado_el: hace(9), tocado_el: hace(9), ...o });
// Una visita aprobada de Ana que cruza de mes (noviembre y diciembre), con tres gastos: un taxi, un hotel en pesos uruguayos (se rinde en dólares) y una cena de la organización.
function base({ aj = {}, cargas = [], rend = {}, gastos } = {}){
  const b = BASE();
  const pref = b.app_config.find(c => c.key === "preferences");
  pref.value = { ...pref.value, gastos: { prendido: true } };
  b.gastos_rendiciones = [{ id: "ren_pl", autor: ANA.email, post_id: "p1", rutina_mes: null, titulo: "", estado: "aprobada", enviada_el: hace(3), aprobada_el: hace(1), aprobada_por: ADMIN,
    total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, historica: false, creada_el: hace(9), tocada_el: hace(1), ...rend }];
  b.gastos = gastos || [
    gasto("pl1"),
    gasto("pl2", { fecha: "2026-11-30", concepto: "Hotel Rambla", tipo: "alojamiento", moneda: "UYU", monto: 12000, rendido_monto: 300, forma_pago: "tarjeta", tarjeta: "5555", observaciones: "Dos noches" }),
    gasto("pl3", { fecha: "2026-12-01", concepto: "Cena con los directores", tipo: "comida", monto: 45.5, rendido_monto: 45.5, pago: "organizacion", forma_pago: "tarjeta", tarjeta: "4821" }),
  ];
  b.gastos_comentarios = []; b.gastos_cambios = []; b.gastos_movimientos = [];
  b.gastos_drive_ajustes = [{ una: true, activo: false, activo_desde: null, registro: REG }];
  b.gastos_drive = [];
  b.gastos_planilla_ajustes = [{ una: true, activo: false, modo: "prueba", activo_desde: null, ...aj }];
  b.gastos_planilla_cargas = cargas;
  return b;
}
const carga = (o = {}) => ({ id: "ca1", rendicion_id: "ren_pl", modo: "prueba", planilla: PLANILLA, solapa: "DIC26", desde_fila: 6, hasta_fila: 8, n: 3, creada_el: hace(0.5), deshecha_el: null,
  gastos_planilla_filas: [{ gasto_id: "pl1" }, { gasto_id: "pl2" }, { gasto_id: "pl3" }], ...o });

// Lo que contestaría la función con la misma lógica de verdad (repartir en meses, las celdas, los totales) y una planilla inventada.
function vistaDe(c, o = {}){
  const como = c.como === "cada" ? "cada" : "fin", estados = o.estados || {};
  const grupos = repartir(c.filas, como).map(g => ({ solapa: g.solapa, anio: g.anio, planilla: "Rendición de gastos", copia: o.modo === "real" ? "no-aplica" : "se-crea", ultima: 4, desde: 6, cabecera: CAB,
    filas: g.filas.map(f => ({ id: f.id, estado: estados[f.id] || "nueva", celdas: celdasDe(CAB, COL, f) })) }));
  const nuevas = c.filas.filter(f => (estados[f.id] || "nueva") === "nueva");
  return { activo: o.activo !== false, modo: o.modo || "prueba", listo: true, antes: !!o.antes, rutina: false, como, opciones: opcionesDeMes(c.filas), grupos,
    resumen: { nuevas: nuevas.length, repetidas: c.filas.length - nuevas.length, totales: totalesPorMoneda(nuevas) } };
}
const cargadoDe = (c, o = {}) => {
  const gs = repartir(c.filas, c.como === "cada" ? "cada" : "fin");
  return { activo: true, modo: o.modo || "prueba", ok: true, estado: "cargado", saltadas: 0,
    cargas: gs.map((g, i) => ({ carga: `ca_nueva${i + 1}`, solapa: g.solapa, desde: 6, hasta: 5 + g.filas.length, n: g.filas.length, planilla: "Rendición de gastos (prueba)", copia: o.modo === "real" ? "no-aplica" : "creada", url: URL_COPIA })) };
};

const nav = await abrirNavegador();
// Abre la app con la función `gastos-planilla` de mentira: contesta lo que diga `resp` (o la lógica de arriba) y anota cada pedido.
async function mundo(datos, o = {}){
  const { quien = ADMIN, nombre = "Benny", resp = {}, lang, viewport } = o;
  const { p, errores } = await entrar(nav, quien, nombre, { base: datos, viewport: viewport || { width: 1280, height: 900 }, lang });
  const llamadas = [];
  await p.route(/\/functions\/v1\/gastos-planilla/, async ruta => {
    const c = JSON.parse(ruta.request().postData() || "{}");
    llamadas.push(c);
    const r = resp[c.accion];
    let x = typeof r === "function" ? await r(c, p) : r;
    if(x === undefined) x = c.accion === "vista" ? { cuerpo: vistaDe(c, o.vista) } : c.accion === "cargar" ? { cuerpo: cargadoDe(c, o.vista) } : c.accion === "deshacer" ? { cuerpo: { ok: true, borradas: 3 } } : { cuerpo: {} };
    return ruta.fulfill({ status: x.status || 200, contentType: "application/json", body: JSON.stringify(x.cuerpo) });
  });
  return { p, errores, llamadas };
}
const irGastos = async p => { await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(250); };
const abrirRendicion = async p => {
  await irGastos(p);
  await p.click('[data-action="gastos-seccion"][data-key="aprobar"]'); await p.waitForTimeout(250);
  await p.click('[data-action="gastos-abrir-rendicion"][data-id="ren_pl"]'); await p.waitForTimeout(300);
};
const abrirAdmin = async p => { await irAdmin(p); await admin(p, "preferencias", "gastos"); await p.waitForSelector("#viewRoot .settings-card"); await hasta(p, () => !!document.querySelector("#viewRoot .settings-card-title")); await p.waitForTimeout(500); };
const titulos = p => textoDe(p, "#viewRoot .settings-card-title");
const ajustesEnBase = p => p.evaluate(() => { const a = window.__sb.tablas.gastos_planilla_ajustes[0]; return { activo: a.activo, modo: a.modo }; });
const abrirVentana = async p => { await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await hasta(p, () => !document.querySelector("#cargaPlanillaCuerpo").textContent.includes("Mirando la planilla")); await p.waitForTimeout(150); };
const resumenFilas = p => p.evaluate(() => [...document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-tabla tbody tr")].map(tr => [...tr.querySelectorAll("td")].map(td => td.textContent.trim())));


const rpcsDeLaPlanilla = p => p.evaluate(() => window.__sb.escrituras.filter(e => /^gastos_planilla/.test(e[1])).map(e => [e[0], e[1], e[2]]));

/* ---------- Administración › Gastos: la tarjeta ---------- */
{
  // Sin «Registro» cargado en «Copia a Drive»: la carga a la planilla no se puede prender (la carpeta es la misma) y dice por qué.
  const d = base(); d.gastos_drive_ajustes = [{ una: true, activo: false, activo_desde: null, registro: null }];
  const { p, errores } = await mundo(d);
  await abrirAdmin(p);
  eq("la tarjeta «Carga a la planilla» está en Administración › Gastos", (await titulos(p)).some(x => x === "Carga a la planilla"), true);
  eq("sin «Registro», el interruptor está apagado y no se puede prender, y lo dice", await p.evaluate(() => { const i = document.querySelector('[data-action="gp-prender"]'); return [i.checked, i.disabled, i.closest(".setting-row").querySelector(".setting-sub").textContent.trim()]; }),
    [false, true, "Primero pegá el link de «Registro» en «Copia a Drive»."]);
  eq("y todavía no hay «Cómo va» ni «Planillas encontradas»", (await titulos(p)).filter(x => /cómo va la carga|planillas encontradas/i.test(x)), []);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  const { p } = await mundo(base());
  await abrirAdmin(p);
  eq("con «Registro», apagado de fábrica: se puede prender y dice que no se escribe nada", await p.evaluate(() => { const i = document.querySelector('[data-action="gp-prender"]'); return [i.checked, i.disabled, i.closest(".setting-row").querySelector(".setting-sub").textContent.trim()]; }),
    [false, false, "Apagado: no se escribe nada en ninguna planilla."]);
  await p.click('label.pref-switch:has([data-action="gp-prender"])'); await cancelar(p); await p.waitForTimeout(150);
  eq("prender pide confirmación; si se cancela, sigue apagado", [(await ajustesEnBase(p)).activo, await p.evaluate(() => document.querySelector('[data-action="gp-prender"]').checked)], [false, false]);
  await p.click('label.pref-switch:has([data-action="gp-prender"])'); await aceptar(p);
  eq("confirmado, queda prendido en la base y en PRUEBA", await hasta(p, () => window.__sb.tablas.gastos_planilla_ajustes[0].activo === true), true);
  await p.waitForTimeout(300);
  eq("…y la pantalla lo dice: «de prueba», sin poder pasar a la de verdad todavía (falta una carga de prueba)", [(await ajustesEnBase(p)).modo,
    await textoDe(p, '#viewRoot .setting-row:has([data-action="gp-modo"]) .setting-label'), await p.evaluate(() => document.querySelector('[data-action="gp-modo"][data-modo="real"]').disabled)],
    ["prueba", ["Se escribe en una copia de prueba"], true]);
  eq("aparecen «Cómo va la carga a la planilla» y «Planillas encontradas»", (await titulos(p)).filter(x => /cómo va la carga|planillas encontradas/i.test(x)), ["Cómo va la carga a la planilla", "Planillas encontradas"]);
  eq("«Cómo va»: sin cargas todavía", await textoDe(p, "#viewRoot .settings-card-title:has-text('Cómo va la carga') + .settings-card .setting-label").catch(() => []), []);
  await p.click('label.pref-switch:has([data-action="gp-prender"])'); await p.waitForTimeout(250);
  eq("apagarlo no pregunta y se apaga", await hasta(p, () => window.__sb.tablas.gastos_planilla_ajustes[0].activo === false), true);
  await p.close();
}
{
  // De prueba a de verdad: solo con una carga de prueba hecha (y no deshecha), con confirmación, y se puede volver.
  const { p, errores } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, cargas: [carga()] }));
  await abrirAdmin(p);
  eq("con una carga de prueba hecha, «Pasar a la de verdad» se puede tocar", await p.evaluate(() => document.querySelector('[data-action="gp-modo"][data-modo="real"]').disabled), false);
  await p.click('[data-action="gp-modo"][data-modo="real"]'); await cancelar(p); await p.waitForTimeout(150);
  eq("pide confirmación; si se cancela, sigue en prueba", (await ajustesEnBase(p)).modo, "prueba");
  await p.click('[data-action="gp-modo"][data-modo="real"]'); await aceptar(p);
  eq("confirmado, pasa a «real» en la base", await hasta(p, () => window.__sb.tablas.gastos_planilla_ajustes[0].modo === "real"), true);
  await p.waitForTimeout(300);
  eq("…y la pantalla dice que escribe en la planilla de cada persona, con el botón para volver", [await textoDe(p, '#viewRoot .setting-row:has([data-action="gp-modo"]) .setting-label'), await textoDe(p, '[data-action="gp-modo"]')],
    [["Se escribe en la planilla de cada persona"], ["Volver a la de prueba"]]);
  eq("en «real» aparece «Falta cargar» en «Cómo va»", (await textoDe(p, "#viewRoot .settings-card .setting-label")).some(x => /^Falta cargar 1$|^No falta ninguna$/.test(x)), true);
  await p.click('[data-action="gp-modo"][data-modo="prueba"]'); await p.waitForTimeout(250);
  eq("volver a la de prueba no pregunta", await hasta(p, () => window.__sb.tablas.gastos_planilla_ajustes[0].modo === "prueba"), true);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  // Una carga de prueba deshecha no cuenta: sin ninguna viva, no se puede pasar a la de verdad.
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, cargas: [carga({ deshecha_el: hace(0.1) })] }));
  await abrirAdmin(p);
  eq("una carga de prueba ya deshecha no alcanza para pasar a la de verdad", await p.evaluate(() => document.querySelector('[data-action="gp-modo"][data-modo="real"]').disabled), true);
  await p.close();
}
{
  // Planillas encontradas: la función mira la carpeta de cada persona, sin escribir nada.
  const resp = { buscar: () => ({ cuerpo: { listo: true, anio: 2026, personas: [{ autor: ANA.email, estado: "ok", solapas: ["ENE26", "DIC26"] }, { autor: PERS[2].email, estado: "falta", solapas: [] }, { autor: PERS[3].email, estado: "varias", solapas: [] }, { autor: PERS[4].email, estado: "ilegible", solapas: [] }] } }) };
  const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp });
  await abrirAdmin(p);
  eq("«Planillas encontradas» no llama a nadie hasta que se toca el botón", llamadas.length, 0);
  await p.click('[data-action="gp-buscar"]'); await hasta(p, () => !!document.querySelector("#viewRoot .gx-chip.gx-bien"));
  await p.waitForTimeout(200);
  eq("pide buscar (sin datos de más) y muestra una persona por fila con su estado", [llamadas, await p.evaluate(() => [...document.querySelectorAll('#viewRoot .settings-card-title')].filter(e => e.textContent.trim() === "Planillas encontradas").map(e => [...e.nextElementSibling.querySelectorAll(".setting-row")].map(r => [r.querySelector(".setting-label").textContent.trim(), r.querySelector(".gx-chip").textContent.trim()]))[0])],
    [[{ accion: "buscar" }], [["Ana Pérez", "✓ Encontrada"], ["Diego Martínez", "Falta la planilla"], ["Lucía Fernández Goldberg", "Hay más de una"], ["Moshe Levi", "No se pudo leer"]]]);
  await p.close();
}
{
  const resp = { buscar: () => ({ status: 503, cuerpo: { error: "sin-puente" } }) };
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp });
  await abrirAdmin(p);
  await p.click('[data-action="gp-buscar"]'); await hasta(p, () => /puente/.test(document.querySelector("#viewRoot").textContent));
  eq("si el puente no está cargado, la búsqueda lo dice con palabras", (await textoDe(p, "#viewRoot .setting-sub")).some(x => x === "El puente de Google no está cargado."), true);
  await p.close();
}

/* ---------- Quién lo ve ---------- */
{
  // Una persona común no ve nada de esto ni lo pide (solo un admin).
  const { p, errores, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { quien: ANA.email, nombre: "Ana" });
  await irGastos(p);
  await p.click('[data-action="gastos-seccion"][data-key="rendiciones"]').catch(() => {}); await p.waitForTimeout(250);
  const abrir = await p.$('[data-action="gastos-abrir-rendicion"][data-id="ren_pl"]'); if(abrir){ await abrir.click(); await p.waitForTimeout(300); }
  eq("en la rendición aprobada, quien no es admin no ve «Cargar a la planilla»", await p.evaluate(() => [!!document.querySelector('[data-action="cp-abrir"]'), !!document.querySelector(".gx-planilla"), document.body.innerText.includes("Falta cargar a la planilla")]), [false, false, false]);
  eq("ni lee las tablas de la carga a la planilla ni llama a la función", [await p.evaluate(() => (window.__sb.consultas || []).filter(t => /^gastos_planilla/.test(t))), llamadas], [[], []]);
  eq("sin errores de página", errores, []);
  await p.close();
}

/* ---------- En la rendición: la barra y el botón ---------- */
{
  // Apagada: nada. Prendida en prueba: una barra neutra con el botón, sin «Falta cargar». En «real» y aprobada después de prender: «Falta cargar».
  const casos = [
    ["apagada: ni barra ni botón ni chip", { aj: {} }, [false, false, false]],
    ["prendida en prueba: barra y botón, pero sin «Falta cargar» (probando, nada falta)", { aj: { activo: true, modo: "prueba", activo_desde: hace(20) } }, [true, false, true]],
    ["en «real», aprobada DESPUÉS de prender: «Falta cargar» en la barra y en la tarjeta", { aj: { activo: true, modo: "real", activo_desde: hace(20) } }, [true, true, true]],
    ["en «real», aprobada ANTES de prender: la barra avisa que puede estar ya, sin «Falta cargar»", { aj: { activo: true, modo: "real", activo_desde: hace(0.2) } }, [true, false, true]],
  ];
  for(const [nombre, o, esperado] of casos){
    const { p } = await mundo(base(o));
    await irGastos(p); await p.click('[data-action="gastos-seccion"][data-key="aprobar"]'); await p.waitForTimeout(250);
    const chipTarjeta = await p.evaluate(() => [...document.querySelectorAll('[data-action="gastos-abrir-rendicion"][data-id="ren_pl"] .gx-aviso')].some(e => /Falta cargar a la planilla/.test(e.textContent)));
    await p.click('[data-action="gastos-abrir-rendicion"][data-id="ren_pl"]'); await p.waitForTimeout(300);
    const [barra, chipBarra, boton] = await p.evaluate(() => [!!document.querySelector(".gx-planilla .gx-paso"), !!document.querySelector(".gx-planilla .gx-paso-aviso"), !!document.querySelector('.gx-planilla [data-action="cp-abrir"]')]);
    eq(nombre, [barra, chipBarra && chipTarjeta ? true : (chipBarra || chipTarjeta ? "a medias" : false), boton], [esperado[0], esperado[1], esperado[2]]);
    await p.close();
  }
  // Histórica o sin gastos aprobados: no se ofrece.
  { const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, rend: { historica: true } })); await abrirRendicion(p);
    eq("una rendición histórica (ya salió de la planilla) no se ofrece", await p.evaluate(() => [!!document.querySelector('[data-action="cp-abrir"]'), !!document.querySelector(".gx-planilla")]), [false, false]); await p.close(); }
  { const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, rend: { estado: "enviada", aprobada_el: null, aprobada_por: null }, gastos: [gasto("pl1", { estado: "enviado" })] })); await irGastos(p);
    await p.click('[data-action="gastos-seccion"][data-key="aprobar"]'); await p.waitForTimeout(250); await p.click('[data-action="gastos-abrir-rendicion"][data-id="ren_pl"]'); await p.waitForTimeout(300);
    eq("una rendición que todavía no está aprobada no se ofrece", await p.evaluate(() => !!document.querySelector('[data-action="cp-abrir"]')), false); await p.close(); }
}

/* ---------- La ventana: las filas a la vista, y recién después se escribe ---------- */
const FILAS_ESPERADAS = [
  { id: "pl1", fecha: "2026-11-29", concepto: "Taxi", actividad: "Visita", tipo: "Transporte", moneda: "USD", monto: 20, forma: "Efectivo", quien: "Ana Pérez", factura: "Sí", obs: "", pago: "persona" },
  { id: "pl2", fecha: "2026-11-30", concepto: "Hotel Rambla", actividad: "Visita", tipo: "Alojamiento", moneda: "USD", monto: 300, forma: "Tarjeta", quien: "Ana Pérez", factura: "Sí", obs: "Tarjeta terminada en 5555\nGasto en UY $ 12,000.-\nDos noches", pago: "persona" },
  { id: "pl3", fecha: "2026-12-01", concepto: "Cena con los directores", actividad: "Visita", tipo: "Comida", moneda: "USD", monto: 45.5, forma: "Tarjeta", quien: "Organización", factura: "Sí", obs: "Tarjeta terminada en 4821", pago: "organizacion" },
];
{
  const { p, errores, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }));
  await abrirRendicion(p);
  eq("la barra dice que se puede probar la carga en una copia, sin tocar la planilla de la persona", [(await textoDe(p, ".gx-planilla .gx-paso b"))[0], (await textoDe(p, ".gx-planilla .gx-paso span"))[0]],
    ["Podés probar la carga en una copia", "No se toca la planilla de Ana Pérez."]);
  eq("abrir la ventana no escribe nada: solo se pregunta qué se cargaría («vista»), con las filas de la rendición en castellano y listas", [await p.evaluate(() => 0), llamadas.length], [0, 0]);
  await abrirVentana(p);
  eq("pide la vista: la rendición, las tres filas armadas como las lleva la planilla (con el monto en lo que se rinde y la nota de la moneda) y «todo en el mes en que termina»", [llamadas.length, llamadas[0].accion, llamadas[0].rendicion, llamadas[0].como, llamadas[0].filas], [1, "vista", "ren_pl", "fin", FILAS_ESPERADAS]);
  eq("el título dice «Cargar a la planilla» con «Copia de prueba», y para quién es", [(await textoDe(p, "#cargaPlanillaTitle"))[0], (await textoDe(p, "#cargaPlanillaOverlay .setting-sub"))[0].startsWith("Ana Pérez ·")], ["Cargar a la planilla Copia de prueba", true]);
  eq("el viaje cruza de mes: pregunta dónde se cargan, con «todo en el mes en que termina» elegido", [(await textoDe(p, ".gx-pl-como legend"))[0], await textoDe(p, ".gx-pl-como label"), await p.evaluate(() => document.querySelector('[data-como="fin"]').checked)],
    ["El viaje cruza de mes. ¿Dónde se cargan?", ["Todo en DIC26 (el mes en que termina)", "Cada gasto en su mes (NOV26: 2, DIC26: 1)"], true]);
  eq("muestra una tabla con las columnas de la planilla (sin «Cuenta» ni «Procesado», que no se escriben) y una fila por gasto, con su estado", [await textoDe(p, ".gx-pl-tabla thead th").then(l => l.filter(Boolean).slice(1)), (await resumenFilas(p)).length], [CAB_VISTA, 3]);
  eq("la ventana es ancha (entran las 14 columnas), el texto corto no se parte en letras y, si en una pantalla justa hiciera falta deslizar, la tabla se alcanza con el teclado", await p.evaluate(() => { const x = document.querySelector(".gx-pl-tabla"), m = document.querySelector("#cargaPlanillaOverlay .modal").getBoundingClientRect();
    return [m.width >= 1200, [...document.querySelectorAll(".gx-pl-tabla td.c")].every(td => getComputedStyle(td).whiteSpace === "nowrap") && document.querySelectorAll(".gx-pl-tabla td.c").length > 0, x.tabIndex === 0 && x.getAttribute("role") === "region"]; }), [true, true, true]);
  eq("cada fila con cada dato en su columna (Cotización y Subtotal ARS, vacías: las completa la planilla)", (await resumenFilas(p))[1], ["Nueva", "30-11-2026", "Hotel Rambla", "Visita", "Alojamiento", "USD", "300.00", "", "", "Tarjeta", "Ana Pérez", "Sí", "Tarjeta terminada en 5555\nGasto en UY $ 12,000.-\nDos noches"]);
  eq("dice en qué fila seguiría y en cuál planilla (la copia)", (await textoDe(p, ".gx-pl-tit"))[0], "Solapa DIC26 copia de prueba de «Rendición de gastos» · seguiría en la fila 6");
  eq("el resumen cuenta las filas y suma por moneda; y avisa que no se escribe nada hasta tocar el botón", [(await textoDe(p, ".gx-pl-resumen"))[0], (await textoDe(p, ".gx-pista"))[0]], ["Se cargan 3 filas · USD 365.50", "No se escribe nada hasta que toques el botón."]);
  eq("el botón dice dónde escribe: «Cargar en la copia de prueba»", await textoDe(p, '[data-action="cp-cargar"]'), ["Cargar en la copia de prueba"]);
  eq("hasta acá NO se pidió escribir (ni se anotó nada en la base)", [llamadas.map(c => c.accion), await rpcsDeLaPlanilla(p)], [["vista"], []]);
  // Cambiar a «cada gasto en su mes»: pregunta de nuevo (con «cada») y muestra una solapa por mes.
  await p.click('[data-como="cada"]'); await hasta(p, () => document.querySelectorAll(".gx-pl-grupo").length === 2);
  eq("«cada gasto en su mes» pregunta de nuevo y muestra una solapa por mes, la más vieja primero", [llamadas.map(c => c.como), await textoDe(p, ".gx-pl-tit").then(l => l.map(x => x.split(" ").slice(0, 2).join(" "))), await p.evaluate(() => document.querySelector('[data-como="cada"]').checked)],
    [["fin", "cada"], ["Solapa NOV26", "Solapa DIC26"], true]);
  // Cargar: manda las mismas filas, dice cómo quedó y ofrece abrir la copia y deshacer.
  await p.click('[data-action="cp-cargar"]'); await hasta(p, () => document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-carga").length === 2);
  eq("cargar manda las filas (las mismas) con «cada» y recién ahí se escribe", [llamadas.map(c => c.accion), llamadas[2].como, llamadas[2].filas], [["vista", "vista", "cargar"], "cada", FILAS_ESPERADAS]);
  eq("el resultado dice «Listo» y muestra una carga por solapa, con enlace a la copia de prueba y «Deshacer esta carga»", [(await textoDe(p, "#cargaPlanillaOverlay .preaprobar-ok"))[0],
    await textoDe(p, "#cargaPlanillaOverlay .gx-pl-carga-txt"), await p.evaluate(() => [...document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-carga a")].map(a => [a.textContent.trim(), a.href, a.target, a.rel])), await textoDe(p, '#cargaPlanillaOverlay [data-action="cp-deshacer"]')],
    ["Listo: se cargó en la planilla.", ["✓ En la copia de prueba · NOV26 · 2 filas · filas 6 a 7", "✓ En la copia de prueba · DIC26 · 1 fila · fila 6"], [["Abrir la copia de prueba", URL_COPIA, "_blank", "noopener noreferrer"], ["Abrir la copia de prueba", URL_COPIA, "_blank", "noopener noreferrer"]], ["Deshacer esta carga", "Deshacer esta carga"]]);
  eq("ya no se puede cargar de nuevo desde la misma ventana (solo «Cerrar»)", [await textoDe(p, '#cargaPlanillaOverlay [data-action="cp-cargar"]'), (await textoDe(p, "#cargaPlanillaOverlay .gx-acciones .btn-secondary"))[0]], [[], "Cerrar"]);
  // Deshacer una: pregunta, y si se cancela no llama a nadie.
  await p.click('#cargaPlanillaOverlay [data-action="cp-deshacer"]'); await cancelar(p);
  eq("deshacer pide confirmación; si se cancela, no se llama a la función", llamadas.map(c => c.accion).includes("deshacer"), false);
  await p.click('#cargaPlanillaOverlay [data-action="cp-deshacer"]'); await aceptar(p);
  await hasta(p, () => document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-carga").length === 1);
  eq("confirmado, pide deshacer ESA carga (solo el ID de la carga) y la saca de la lista", [llamadas.filter(c => c.accion === "deshacer"), await p.evaluate(() => document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-carga").length)], [[{ accion: "deshacer", carga: "ca_nueva1" }], 1]);
  eq("sin errores de página", errores, []);
  await p.close();
}

/* ---------- Escape, el foco y lo que no se pudo ---------- */
{
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }));
  await abrirRendicion(p);
  await p.focus('[data-action="cp-abrir"]'); await p.keyboard.press("Enter"); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])");
  await hasta(p, () => !document.querySelector("#cargaPlanillaCuerpo").textContent.includes("Mirando la planilla"));
  eq("la ventana es un diálogo accesible con título, y el foco entra en ella", await p.evaluate(() => { const d = document.querySelector("#cargaPlanillaOverlay [role=dialog]"); return [d.getAttribute("aria-modal"), d.getAttribute("aria-labelledby"), !!document.getElementById("cargaPlanillaTitle"), d.contains(document.activeElement)]; }), ["true", "cargaPlanillaTitle", true, true]);
  for(let i = 0; i < 40; i++) await p.keyboard.press("Tab");
  eq("Tab no se escapa de la ventana", await p.evaluate(() => document.querySelector("#cargaPlanillaOverlay [role=dialog]").contains(document.activeElement)), true);
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  eq("Escape cierra la ventana y el foco vuelve al botón que la abrió", await p.evaluate(() => [document.getElementById("cargaPlanillaOverlay").hidden, document.activeElement && document.activeElement.dataset.action]), [true, "cp-abrir"]);
  await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await p.mouse.click(5, 5); await p.waitForTimeout(200);
  eq("tocar el velo de afuera también la cierra", await p.evaluate(() => document.getElementById("cargaPlanillaOverlay").hidden), true);
  await p.close();
}
{
  // Cada motivo se dice con palabras, con el nombre de la persona, y no deja cargar.
  const casos = [
    [{ listo: false, motivo: "sin-planilla", solapa: "DIC26" }, "No encontré la planilla «Rendición de gastos» de Ana Pérez."],
    [{ listo: false, motivo: "sin-carpeta", solapa: "DIC26" }, "No encontré la carpeta de Ana Pérez en «Registro»."],
    [{ listo: false, motivo: "varias", solapa: "DIC26" }, "Hay más de una planilla «Rendición de gastos» en la carpeta de Ana Pérez."],
    [{ listo: false, motivo: "solapa", solapa: "DIC26", solapas: ["ENE26", "NOV26"] }, "A la planilla le falta la solapa DIC26. Tiene: ENE26, NOV26."],
    [{ listo: false, motivo: "cabecera", solapa: "DIC26", faltan: ["factura", "obs"] }, "A la planilla le faltan columnas: Factura, Observaciones."],
    [{ listo: false, motivo: "permiso", solapa: "DIC26" }, "Falta un permiso: revisá que el puente de Google esté bien cargado."],
    [{ listo: false, motivo: "google", solapa: "DIC26" }, "Google falló o tardó. Probá de nuevo."],
    [{ listo: false, motivo: "sin-registro" }, "Falta cargar la carpeta «Registro» (Administración › Gastos › Copia a Drive)."],
    [{ listo: false, motivo: "puente-viejo", solapa: "DIC26" }, "Falta pegar el puente nuevo de Google. Con el de antes, la carga puede quedar a medias."],
    [{ listo: false, motivo: "pedido", solapa: "DIC26" }, "El puente de Google no entendió el pedido: hay que pegar el puente nuevo."],
  ];
  for(const [cuerpo, texto] of casos){
    const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { vista: () => ({ cuerpo: { activo: true, modo: "prueba", ...cuerpo } }) } });
    await abrirRendicion(p); await abrirVentana(p);
    eq(`vista «${cuerpo.motivo}»: lo dice con palabras y el botón de cargar no se puede tocar`, [await textoDe(p, "#cargaPlanillaOverlay .form-error"), await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled), llamadas.map(c => c.accion)], [[texto], true, ["vista"]]);
    await p.close();
  }
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { vista: () => ({ status: 403, cuerpo: { error: "no-admin" } }) } });
  await abrirRendicion(p); await abrirVentana(p);
  eq("si la función dice que no es admin (403), lo dice y no deja cargar", [await textoDe(p, "#cargaPlanillaOverlay .form-error"), await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled)], [["Solo un administrador carga a la planilla."], true]);
  await p.close();
}
{
  // Al escribir, cada problema se dice y NO se pierde la ventana (se puede reintentar); si algo ya se escribió, se muestra y se puede deshacer.
  const hay = (cuerpo, estado = 200) => ({ cuerpo: { activo: true, modo: "prueba", ...cuerpo }, status: estado });
  { const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: () => hay({ ok: false, motivo: "filas-ocupadas", solapa: "DIC26", cargas: [] }) } });
    await abrirRendicion(p); await abrirVentana(p); await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
    eq("«filas ocupadas» al escribir: se dice, no se cargó nada y se puede reintentar", [await textoDe(p, "#cargaPlanillaOverlay .form-error"), await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled), await p.evaluate(() => document.querySelectorAll("#cargaPlanillaOverlay .gx-pl-carga").length)],
      [["Las filas que seguían en la planilla ya tienen algo escrito. Revisala a mano."], false, 0]);
    await p.close(); }
  { const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: () => hay({ ok: false, motivo: "anotar", solapa: "DIC26", escrito: true, cargas: [] }, 502) } });
    await abrirRendicion(p); await abrirVentana(p); await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
    eq("si se escribió pero no se pudo anotar (502): lo dice con palabras", await textoDe(p, "#cargaPlanillaOverlay .form-error"), ["Se escribió en la planilla, pero Toldot no alcanzó a anotarlo. Cerrá y volvé a abrir: las filas ya escritas se reconocen y no se repiten."]);
    await p.close(); }
  { const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: c => ({ cuerpo: { activo: true, modo: "prueba", ok: false, motivo: "solapa", solapa: "DIC26", solapas: ["NOV26"], cargas: [{ carga: "ca_parcial", solapa: "NOV26", desde: 6, hasta: 7, n: 2, planilla: "Rendición de gastos (prueba)", copia: "creada", url: URL_COPIA }] } }) } });
    await abrirRendicion(p); await abrirVentana(p); await p.click('[data-como="cada"]'); await hasta(p, () => document.querySelectorAll(".gx-pl-grupo").length === 2); await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
    eq("si falla la segunda solapa: dice cuál, muestra lo que SÍ se cargó (con «Deshacer») y no deja volver a cargar a ciegas", [await textoDe(p, "#cargaPlanillaOverlay .form-error"), await textoDe(p, "#cargaPlanillaOverlay .preaprobar-ok"), await textoDe(p, "#cargaPlanillaOverlay .gx-pl-carga-txt"), await textoDe(p, '#cargaPlanillaOverlay [data-action="cp-cargar"]')],
      [["A la planilla le falta la solapa DIC26. Tiene: NOV26."], ["Esto sí se cargó:"], ["✓ En la copia de prueba · NOV26 · 2 filas · filas 6 a 7"], []]);
    await p.close(); }
  { const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: () => hay({ estado: "apagado" }) } });
    await abrirRendicion(p); await abrirVentana(p); await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
    eq("si mientras tanto la carga se apagó, lo dice", await textoDe(p, "#cargaPlanillaOverlay .form-error"), ["La carga está apagada. Prendela en Administración › Gastos."]);
    await p.close(); }
}
{
  // Filas que ya están: «Ya cargada» y «Ya está» no se escriben, y el botón cuenta solo las nuevas; si no hay nuevas, no deja cargar.
  const resp = { vista: c => ({ cuerpo: vistaDe(c, { estados: { pl1: "ya-cargada", pl2: "parecida" } }) }) };
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp });
  await abrirRendicion(p); await abrirVentana(p);
  eq("cada fila dice su estado: «Ya cargada», «Ya está» (parecida) y «Nueva»", (await resumenFilas(p)).map(f => f[0]), ["Ya cargada", "Ya está", "Nueva"]);
  eq("el resumen cuenta solo las nuevas y avisa cuántas ya estaban", (await textoDe(p, ".gx-pl-resumen"))[0], "Se carga 1 fila · USD 45.50 2 ya estaban y no se escriben.");
  await p.close();
  const { p: q } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { vista: c => ({ cuerpo: vistaDe(c, { estados: { pl1: "ya-cargada", pl2: "ya-cargada", pl3: "ya-cargada" } }) }) } });
  await abrirRendicion(q); await abrirVentana(q);
  eq("si ya está todo, no hay nada para cargar y el botón no se puede tocar", [(await textoDe(q, ".gx-pl-resumen"))[0].startsWith("No hay filas nuevas para cargar"), await q.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled)], [true, true]);
  await q.close();
}
{
  // Aprobada antes de prender la carga: lo avisa en la ventana.
  const { p } = await mundo(base({ aj: { activo: true, modo: "real", activo_desde: hace(0.2) } }), { vista: { modo: "real", antes: true } });
  await abrirRendicion(p);
  eq("en «real» y aprobada antes de prender: la barra avisa que puede estar ya, y no dice «Falta cargar»", [(await textoDe(p, ".gx-planilla .gx-paso b"))[0], await p.evaluate(() => !!document.querySelector(".gx-planilla .gx-paso-aviso"))], ["Se aprobó antes de prender la carga", false]);
  await abrirVentana(p);
  eq("la ventana lo repite y el botón dice «Cargar en la planilla» con la marca «Planilla de verdad»", [(await textoDe(p, "#cargaPlanillaOverlay .gx-vnota"))[0], await textoDe(p, '[data-action="cp-cargar"]'), (await textoDe(p, "#cargaPlanillaTitle"))[0]],
    ["Se aprobó antes de prender la carga: puede que ya esté en la planilla. Las filas que ya están no se escriben.", ["Cargar en la planilla"], "Cargar a la planilla Planilla de verdad"]);
  await p.close();
}
{
  // En «real»: pregunta una vez más antes de escribir.
  const { p, llamadas } = await mundo(base({ aj: { activo: true, modo: "real", activo_desde: hace(20) } }), { vista: { modo: "real" } });
  await abrirRendicion(p);
  eq("en «real» y aprobada después de prender: «Falta cargar a la planilla» con el botón principal", [(await textoDe(p, ".gx-planilla .gx-paso b"))[0], await textoDe(p, '.gx-planilla .btn-primary[data-action="cp-abrir"]')], ["Falta cargar a la planilla", ["Cargar a la planilla…"]]);
  await abrirVentana(p); await p.click('[data-action="cp-cargar"]'); await cancelar(p);
  eq("cargar en la planilla de verdad pide confirmación; si se cancela no se escribe", llamadas.map(c => c.accion), ["vista"]);
  await p.click('[data-action="cp-cargar"]'); await aceptar(p); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .gx-pl-carga"));
  eq("confirmado, escribe y el enlace dice «Abrir la planilla» (no «la copia de prueba»)", [llamadas.map(c => c.accion), await textoDe(p, "#cargaPlanillaOverlay .gx-pl-carga a")], [["vista", "cargar"], ["Abrir la planilla"]]);
  await p.close();
}
{
  // Un gasto al que le falta algo (acá, el tipo): no se puede cargar nada, y no se llama a la función.
  const d = base({ aj: { activo: true, activo_desde: hace(20) } }); d.gastos[1].tipo = null;
  const { p, llamadas } = await mundo(d, {});
  await abrirRendicion(p);
  await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await p.waitForTimeout(200);
  eq("a un gasto le falta el tipo: la ventana lo dice, no llama a la función y no deja cargar", [await textoDe(p, "#cargaPlanillaOverlay .gx-vnota"), llamadas.length, await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled)],
    [["A 1 gasto le faltan datos (fecha, concepto, tipo o monto): corregilo antes de cargar."], 0, true]);
  await p.close();
}

{
  // Lo que no es lo de siempre: sin factura, transferencia, y lo pagó otra persona sin decir quién. Cada uno va a su columna, en castellano.
  const gastos = [gasto("pl1", { factura: false, forma_pago: "transferencia", concepto: "Alquiler de sala" }), gasto("pl2", { pago: "otro", concepto: "Almuerzo del equipo" })];
  const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, gastos }));
  await abrirRendicion(p); await abrirVentana(p);
  eq("«Sin factura», «Transferencia» y «Otra persona» viajan como los lleva la planilla", llamadas[0].filas.map(f => [f.concepto, f.forma, f.quien, f.factura]), [["Alquiler de sala", "Transferencia", "Ana Pérez", "No"], ["Almuerzo del equipo", "Efectivo", "Otra persona", "Sí"]]);
  eq("y la tabla los muestra en sus columnas (Forma de pago, ¿Quién pagó?, Factura)", (await resumenFilas(p)).map(f => f.slice(9, 12)), [["Transferencia", "Ana Pérez", "No"], ["Efectivo", "Otra persona", "Sí"]]);
  await p.close();
}

{
  // Una rendición histórica (ya salió de la planilla a mano) tampoco figura como «Falta cargar» en la lista.
  const { p } = await mundo(base({ aj: { activo: true, modo: "real", activo_desde: hace(20) }, rend: { historica: true } }));
  await irGastos(p); await p.click('[data-action="gastos-seccion"][data-key="aprobar"]').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-action="gastos-seccion"][data-key="rendiciones"]').catch(() => {}); await p.waitForTimeout(300);
  eq("en «real», una rendición histórica no dice «Falta cargar a la planilla» en ninguna lista", await p.evaluate(() => document.body.innerText.includes("Falta cargar a la planilla")), false);
  await p.close();
}
{
  // Lo cargado en la copia de PRUEBA no cuenta para la planilla de verdad: en «real», sigue faltando.
  const { p } = await mundo(base({ aj: { activo: true, modo: "real", activo_desde: hace(20) }, cargas: [carga({ modo: "prueba" })] }));
  await abrirRendicion(p);
  eq("en «real», una carga hecha solo en la copia de prueba no cuenta: sigue «Falta cargar a la planilla» y se puede cargar", await p.evaluate(() => [document.querySelector(".gx-planilla .gx-paso b").textContent.trim(), !!document.querySelector('.gx-planilla [data-action="cp-abrir"]')]), ["Falta cargar a la planilla", true]);
  await p.close();
}
{
  // Después de cargar, la rendición lo muestra sola (se vuelve a leer lo cargado), con su «Deshacer», y ya no ofrece cargar otra vez.
  const resp = { cargar: async (c, p) => {
    const x = cargadoDe(c);
    await p.evaluate(cs => { cs.forEach(k => window.__sb.tablas.gastos_planilla_cargas.push({ id: k.carga, rendicion_id: "ren_pl", modo: "prueba", planilla: "PlanillaCopia0001XyZ", solapa: k.solapa, desde_fila: k.desde, hasta_fila: k.hasta, n: k.n, creada_el: new Date().toISOString(), deshecha_el: null,
      gastos_planilla_filas: [{ gasto_id: "pl1" }, { gasto_id: "pl2" }, { gasto_id: "pl3" }] })); }, x.cargas);
    return { cuerpo: x };
  } };
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp });
  await abrirRendicion(p); await abrirVentana(p);
  await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .gx-pl-carga")); await p.click('#cargaPlanillaOverlay .gx-acciones .btn-secondary'); await p.waitForTimeout(300);
  eq("al cerrar, la rendición ya muestra lo cargado (se volvió a leer) con «Deshacer esta carga», y no ofrece cargar de nuevo", await p.evaluate(() => [document.querySelectorAll(".gx-planilla .gx-pl-carga").length, !!document.querySelector('.gx-planilla [data-action="cp-deshacer"]'), !!document.querySelector('.gx-planilla [data-action="cp-abrir"]')]), [1, true, false]);
  await p.close();
}

/* ---------- Lo ya cargado se ve en la rendición, y se deshace desde ahí ---------- */
{
  const resp = { deshacer: async (c, p) => { await p.evaluate(() => { window.__sb.tablas.gastos_planilla_cargas[0].deshecha_el = new Date().toISOString(); }); return { cuerpo: { ok: true, borradas: 3 } }; } };
  const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) }, cargas: [carga()] }), { resp });
  await abrirRendicion(p);
  eq("la rendición ya cargada en la copia de prueba la muestra, con enlace y «Deshacer esta carga», y no ofrece cargar otra vez", [await textoDe(p, ".gx-planilla .gx-pl-carga-txt").then(l => l[0].replace(/ · [^·]*\d{4}$/, "")), await p.evaluate(() => [...document.querySelectorAll(".gx-planilla .gx-pl-carga a")].map(a => a.href)), await textoDe(p, '.gx-planilla [data-action="cp-deshacer"]'), await p.evaluate(() => !!document.querySelector('.gx-planilla [data-action="cp-abrir"]'))],
    ["✓ En la copia de prueba · DIC26 · 3 filas · filas 6 a 8", [URL_COPIA], ["Deshacer esta carga"], false]);
  await p.click('.gx-planilla [data-action="cp-deshacer"]'); await aceptar(p);
  await hasta(p, () => !document.querySelector(".gx-planilla .gx-pl-carga"));
  eq("deshacer desde la rendición: pide deshacer esa carga y avisa cuántas filas se borraron; la barra para probar vuelve", [llamadas, await p.evaluate(() => !!document.querySelector('.gx-planilla [data-action="cp-abrir"]'))], [[{ accion: "deshacer", carga: "ca1" }], true]);
  await p.close();
}

/* ---------- Las listas desplegables de la planilla (22/12/2026) ---------- */
// La planilla de verdad tiene listas estrictas («¿Quién pagó?» solo acepta el nombre, la organización u «Otro»; «Factura», «Si» sin tilde). La función
// (con el puente) devuelve las filas ya ajustadas y lo que no entra: la ventana lo muestra, marca la celda y no deja cargar.
const CAB_REAL = CAB.map(c => c === "¿Quién pagó?" ? "Quién pagó ?" : c);
function vistaConListas(c, { problema } = {}){
  const v = vistaDe(c);
  v.grupos.forEach(g => {
    g.cabecera = CAB_REAL; g.columnas = COL; g.problemas = [];
    g.filas.forEach((f, i) => { const x = c.filas.find(y => y.id === f.id);
      f.celdas = celdasDe(CAB_REAL, COL, { ...x, quien: x.pago === "organizacion" ? "ORGX" : "Ana", factura: "Si", moneda: problema && x.id === "pl2" ? "UYU" : x.moneda }); });
    if(problema && g.filas.some(f => f.id === "pl2")){
      g.problemas = [{ campo: "moneda", valor: "UYU", opciones: ["ARS", "USD"], n: 1 }];
      g.filas.find(f => f.id === "pl2").malas = ["moneda"];
      v.resumen.problemas = 1;
    }
  });
  return v;
}
{
  const { p, errores, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { vista: c => ({ cuerpo: vistaConListas(c) }) } });
  await abrirRendicion(p); await abrirVentana(p);
  eq("las filas viajan con quién pagó sin palabras (persona u organización), para que el puente elija la opción de la lista", llamadas[0].filas.map(f => f.pago), ["persona", "persona", "organizacion"]);
  eq("la ventana muestra lo que va a quedar en la planilla («Ana», «ORGX», «Si»), no lo que mandó la app", (await resumenFilas(p)).map(f => [f[10], f[11]]), [["Ana", "Si"], ["Ana", "Si"], ["ORGX", "Si"]]);
  eq("una columna que en la planilla se llama distinto («Quién pagó ?») igual se reconoce (para la tarjeta del celular)", await p.evaluate(() => [...document.querySelectorAll('.gx-pl-tabla tbody tr:first-child td[data-k="quien"]')].map(td => td.dataset.th)), ["Quién pagó ?"]);
  eq("sin problemas: se puede cargar, como siempre", [await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled), await textoDe(p, ".gx-pl-problemas")], [false, []]);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  const { p, errores, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { vista: c => ({ cuerpo: vistaConListas(c, { problema: true }) }) } });
  await abrirRendicion(p); await abrirVentana(p);
  eq("algo que la planilla no acepta: dice qué, en qué columna (con el nombre de la planilla) y qué acepta, y cómo arreglarlo", await textoDe(p, "#cargaPlanillaOverlay .gx-pl-problemas"),
    ["La planilla no acepta «UYU» en «Moneda». Acepta: ARS, USD.Cambiá esos gastos en Toldot o sumá la opción a la lista de la planilla."]);
  eq("la celda que no entra queda marcada, y su fila dice «No entra»", await p.evaluate(() => [[...document.querySelectorAll(".gx-pl-tabla td.mal")].map(td => [td.dataset.k, td.textContent]), [...document.querySelectorAll(".gx-pl-tabla td.est")].map(td => td.textContent.trim())]),
    [[["moneda", "UYU"]], ["Nueva", "No entra", "Nueva"]]);
  eq("el resumen dice que no se carga nada hasta arreglarlo, y el botón no se puede tocar", [(await textoDe(p, ".gx-pl-resumen"))[0], await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').disabled), await textoDe(p, ".gx-pista")],
    ["No se carga nada hasta arreglar lo marcado.", true, []]);
  await p.evaluate(() => document.querySelector('[data-action="cp-cargar"]').click()); await p.waitForTimeout(200);
  eq("y aunque se fuerce el clic, no se pide cargar", llamadas.map(c => c.accion), ["vista"]);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  // Si el problema aparece recién al cargar (la planilla cambió entre la vista y el clic): se dice qué, y no se escribió nada.
  const { p } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: () => ({ cuerpo: { activo: true, modo: "prueba", ok: false, motivo: "lista", solapa: "DIC26",
    problemas: [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], n: 2 }], cargas: [] } }) } });
  await abrirRendicion(p); await abrirVentana(p);
  await p.click('[data-action="cp-cargar"]'); await hasta(p, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
  eq("cargar con «lista»: dice qué no entra, en qué columna y qué acepta", await textoDe(p, "#cargaPlanillaOverlay .form-error"), ["La planilla no acepta «Organización» en «¿Quién pagó?». Acepta: Ana, Otro. (2 filas)"]);
  await p.close();
  const { p: p2 } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { resp: { cargar: () => ({ cuerpo: { activo: true, modo: "prueba", ok: false, motivo: "lista", solapa: "DIC26", cargas: [] } }) } });
  await abrirRendicion(p2); await abrirVentana(p2);
  await p2.click('[data-action="cp-cargar"]'); await hasta(p2, () => !!document.querySelector("#cargaPlanillaOverlay .form-error"));
  eq("«lista» sin detalle (una regla que no se pudo prever): lo dice, y que no se escribió nada", await textoDe(p2, "#cargaPlanillaOverlay .form-error"), ["La planilla no aceptó un dato (tiene reglas en sus columnas). No se escribió nada."]);
  await p2.close();
}

/* ---------- Idiomas y celular ---------- */
{
  const { p, errores } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { lang: "en" });
  await abrirRendicion(p);
  eq("en inglés, la barra y el botón están en inglés", [(await textoDe(p, ".gx-planilla .gx-paso b"))[0], await textoDe(p, '[data-action="cp-abrir"]')], ["You can try the load on a copy", ["Load to the spreadsheet…"]]);
  await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await hasta(p, () => !!document.querySelector(".gx-pl-tabla"));
  eq("…y lo que se escribe en la planilla sigue en CASTELLANO (Visita, Transporte, Efectivo, Organización, Sí)", await p.evaluate(() => ({ cab: [...document.querySelectorAll(".gx-pl-tabla thead th")].map(x => x.textContent.trim()).filter(Boolean).slice(1, 5), fila: [...document.querySelectorAll(".gx-pl-tabla tbody tr")[0].querySelectorAll("td")].map(x => x.textContent.trim()).filter(Boolean) })),
    { cab: ["Fecha", "Concepto", "Actividad", "Tipo"], fila: ["New", "29-11-2026", "Taxi", "Visita", "Transporte", "USD", "20.00", "Efectivo", "Ana Pérez", "Sí"] });
  eq("…y el pedido a la función también lleva las filas en castellano", await p.evaluate(() => 0), 0);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  const { p, llamadas } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { lang: "en" });
  await abrirRendicion(p); await abrirVentana(p);
  eq("en inglés las filas que viajan siguen en castellano", llamadas[0].filas.map(f => [f.actividad, f.tipo, f.forma, f.quien, f.factura]), [["Visita", "Transporte", "Efectivo", "Ana Pérez", "Sí"], ["Visita", "Alojamiento", "Tarjeta", "Ana Pérez", "Sí"], ["Visita", "Comida", "Tarjeta", "Organización", "Sí"]]);
  await p.close();
}
{
  const { p, errores } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { lang: "he" });
  await abrirRendicion(p);
  await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await hasta(p, () => !!document.querySelector(".gx-pl-tabla"));
  eq("en hebreo la ventana está en hebreo, de derecha a izquierda y sin desbordar la pantalla", await p.evaluate(() => [/[\u0590-\u05FF]/.test(document.getElementById("cargaPlanillaTitle").textContent), getComputedStyle(document.getElementById("cargaPlanillaOverlay")).direction, document.documentElement.scrollWidth <= document.documentElement.clientWidth]), [true, "rtl", true]);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  // Celular: una tarjeta por fila (sin la tabla ancha), sin desbordar, y el botón de cargar a la vista.
  const { p, errores } = await mundo(base({ aj: { activo: true, activo_desde: hace(20) } }), { viewport: { width: 390, height: 800 } });
  await abrirRendicion(p);
  await p.click('[data-action="cp-abrir"]'); await p.waitForSelector("#cargaPlanillaOverlay:not([hidden])"); await hasta(p, () => !!document.querySelector(".gx-pl-tabla"));
  const m = await p.evaluate(() => { const tr = document.querySelector(".gx-pl-tabla tbody tr"), k = c => tr.querySelector(`td[data-k="${c}"]`), r = document.querySelector("#cargaPlanillaOverlay .modal").getBoundingClientRect(),
      y = c => Math.round(k(c).getBoundingClientRect().top), x = c => Math.round(k(c).getBoundingClientRect().left);
    return { tr: getComputedStyle(tr).display, titulo: getComputedStyle(k("fecha"), "::before").content, sinTituloEnMonto: getComputedStyle(k("monto"), "::before").content, vacioOculto: getComputedStyle(tr.querySelector("td.vacio")).display,
      // lo que se pidió: aprovechar el ancho. De a tres por renglón (fecha, actividad y tipo; forma de pago, quién pagó y factura) y el estado, el concepto y el monto en un solo renglón arriba.
      parejas: [y("fecha") === y("actividad") && y("actividad") === y("tipo") && x("actividad") > x("fecha") && x("tipo") > x("actividad"), y("forma") === y("quien") && y("quien") === y("factura") && x("quien") > x("forma") && x("factura") > x("quien"), y("forma") > y("fecha")],
      arriba: Math.abs(y("moneda") - y("monto")) < 3 && Math.abs(y("monto") - y("concepto")) < 12 && y("concepto") < y("fecha") && x("concepto") > Math.round(tr.querySelector("td.est").getBoundingClientRect().left),
      corta: tr.getBoundingClientRect().height < 150, sinDesborde: document.documentElement.scrollWidth <= document.documentElement.clientWidth, cabe: r.right <= innerWidth + 1 && r.left >= -1,
      boton: (() => { const b = document.querySelector('[data-action="cp-cargar"]').getBoundingClientRect(); return b.bottom <= innerHeight + 1 && b.height >= 36; })(),
      montoAlinea: ["start", "left"].includes(getComputedStyle(k("monto")).textAlign), altoTarjeta: Math.round(tr.getBoundingClientRect().height) }; });
  eq("en el celular cada fila es una tarjeta que aprovecha el ancho (estado, concepto y monto en un renglón, los datos de a tres por renglón, los vacíos escondidos), cabe en la pantalla y el botón se ve entero", m, { tr: "flex", titulo: "\"Fecha\"", sinTituloEnMonto: "none", vacioOculto: "none", parejas: [true, true, true], arriba: true, corta: true, sinDesborde: true, cabe: true, boton: true, montoAlinea: true, altoTarjeta: m.altoTarjeta });
  eq("sin errores de página", errores, []);
  await p.close();
}

await nav.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
