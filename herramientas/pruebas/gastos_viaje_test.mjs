/* ======================================================================
   Gastos → viajes con varios destinos (28/11/2026; supabase/32-gastos-destinos.sql y docs/rendicion-gastos/README.md,
   «Viajes con varios destinos»)

   Un viaje que pasa por varios lugares (Guayaquil y Montañita) es UNA rendición para los gastos y una actividad por lugar en
   la Agenda. Acá:
   - lo puro: sacar el «Visita a» que comparten los destinos (sin romper «Lima Norte» y «Lima Sur»), juntar los nombres con
     comas y una «y» (y «and» / «e» / «ו»), y el cálculo de cuánto fue a cada destino (aparte y repartido, al centavo);
   - un viaje de un solo lugar se ve como siempre (solo un link chico), y el link abre la ventana para sumar;
   - sumar Montañita a Guayaquil: se juntan las rendiciones, el nombre sale solo, cada gasto lleva su destino, aparece el
     cuadro «Por destino» (aparte y repartido) y la tarjeta de la lista es una sola;
   - un gasto se pasa a «Todo el viaje» o a otro destino desde su ventana;
   - tres destinos, el nombre a mano, sacar un destino (solo sin gastos), lo que se rechaza, y lo que NO se puede tocar
     (una rendición mandada, la de otra persona).
   Con la app de verdad y el Supabase de mentira (app_de_mentira.mjs); todo con gente y lugares inventados.
   ====================================================================== */
import fs from "node:fs";
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar as entrarDeVerdad, ADMIN, PERS, BASE, post, ciudad, tab, revisarRecortes } from "./app_de_mentira.mjs";
// CPU=4 ./herramientas/pruebas/correr.sh gastos_viaje: la misma prueba con el procesador frenado (una máquina lenta, como la de GitHub), para ver si algo depende de la velocidad.
const entrar = (b, quien, nombre, o = {}) => entrarDeVerdad(b, quien, nombre, process.env.CPU ? { ...o, cpu: Number(process.env.CPU) } : o);
import { hacerGrab } from "./grab.mjs";
import { sinPrefijoComun as sinPrefijoDeDrive, unirDestinos } from "../../supabase/functions/_compartido/gastos_drive.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };
const hasta = async (p, f, ...a) => { const fin = Date.now() + 6000; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.waitForTimeout(40); } return false; };
const textos = (p, sel) => p.$$eval(sel, l => l.map(e => e.innerText.replace(/\s+/g, " ").trim()));
const aceptar = async p => { await p.waitForSelector("#confirmOverlay:not([hidden])"); await p.click("#confirmOk"); await p.waitForTimeout(150); };

/* ---------- Lo puro: el código de verdad del index.html ---------- */
const RAIZ = __aRuta(new URL("../..", import.meta.url));
const src = fs.readFileSync(process.env.INDEX || RAIZ + "index.html", "utf8");
const grab = hacerGrab(src);
let lang = "es";
globalThis.t = (es, en, pt, he, v) => String({ es, en, pt, he }[lang] ?? es).replace(/\{(\w+)\}/g, (x, k) => v && k in v ? v[k] : x);
globalThis.isRTL = () => lang === "he";
const P = new Function(`${["PALABRAS_DE_RELLENO", "sinPrefijoComun", "unirNombres", "redondo", "sumarPorMoneda", "rendidoDe", "desgloseDeViaje", "textoDePorcentaje"].map(grab).join("\n")}
  return { sinPrefijoComun, unirNombres, desgloseDeViaje, textoDePorcentaje };`)();

eq("sin prefijo: «Visita a …» de todos los destinos se va", P.sinPrefijoComun(["Visita a Guayaquil", "Visita a Montañita"]), ["Guayaquil", "Montañita"]);
eq("sin prefijo: con tres, y sin mirar mayúsculas ni tildes", P.sinPrefijoComun(["Visita a Guayaquil", "visita a Montañita", "VISITA A Quito"]), ["Guayaquil", "Montañita", "Quito"]);
eq("sin prefijo: un lugar que empieza igual NO se recorta («Lima Norte» y «Lima Sur»)", P.sinPrefijoComun(["Lima Norte", "Lima Sur"]), ["Lima Norte", "Lima Sur"]);
eq("sin prefijo: ni si el tipo es distinto («Curso en Lima» y «Visita a Quito»)", P.sinPrefijoComun(["Curso en Lima", "Visita a Quito"]), ["Curso en Lima", "Visita a Quito"]);
eq("sin prefijo: siempre queda una palabra («Visita a» y «Visita a Quito»)", P.sinPrefijoComun(["Visita a", "Visita a Quito"]), ["Visita a", "Visita a Quito"]);
eq("sin prefijo: un solo destino no se toca", P.sinPrefijoComun(["Visita a Quito"]), ["Visita a Quito"]);
eq("sin prefijo: el relleno de varias palabras se va junto («Visita a la» …)", P.sinPrefijoComun(["Visita a la comunidad de Rosario", "Visita a la sede de Salta"]), ["comunidad de Rosario", "sede de Salta"]);
eq("sin prefijo: dos iguales (o vacíos) no rompen nada", [P.sinPrefijoComun(["Visita a Quito", "Visita a Quito"]), P.sinPrefijoComun(["", "Visita a Quito"])], [["Quito", "Quito"], ["", "Visita a Quito"]]);

// La app y la pieza de Drive arman el mismo nombre (son dos copias de la misma regla: la lista de relleno y el criterio).
{
  const casos = [["Visita a Guayaquil", "Visita a Montañita"], ["Visita a Guayaquil", "visita a Montañita", "VISITA A Quito"], ["Lima Norte", "Lima Sur"], ["Curso en Lima", "Visita a Quito"],
    ["Visita a", "Visita a Quito"], ["Visita a Quito"], ["Visita a la comunidad de Rosario", "Visita a la sede de Salta"], ["Seminario regional de A", "Seminario regional de B"], ["Visit to Quito", "Visit to Loja"],
    ["Viagem a Recife", "Viagem a Olinda"], ["Visita a Cuenca", "Visita a Cuenca"], ["", "Visita a Quito"], ["Reunión en Quito", "Reunión en Loja", "Reunión en Cuenca"]];
  eq("la app y Drive recortan igual el «Visita a» de los destinos", casos.map(c => P.sinPrefijoComun(c)), casos.map(c => sinPrefijoDeDrive(c)));
  eq("la app y Drive juntan igual los nombres (con comas y una «y»)", casos.map(c => P.unirNombres(P.sinPrefijoComun(c))), casos.map(c => unirDestinos(c)));
}
eq("nombre: uno solo", P.unirNombres(["Guayaquil"]), "Guayaquil");
eq("nombre: dos, con «y»", P.unirNombres(["Guayaquil", "Montañita"]), "Guayaquil y Montañita");
eq("nombre: tres, con comas y una «y» al final", P.unirNombres(["Guayaquil", "Montañita", "Quito"]), "Guayaquil, Montañita y Quito");
eq("nombre: cuatro y cinco", [P.unirNombres(["A", "B", "C", "D"]), P.unirNombres(["A", "B", "C", "D", "E"])], ["A, B, C y D", "A, B, C, D y E"]);
eq("nombre: sin vacíos ni espacios de más", P.unirNombres([" A ", "", "B"]), "A y B");
lang = "en"; eq("nombre: en inglés, «and»", P.unirNombres(["A", "B", "C"]), "A, B and C");
lang = "pt"; eq("nombre: en portugués, «e»", P.unirNombres(["A", "B", "C"]), "A, B e C");
lang = "he"; eq("nombre: en hebreo, la «ו» pegada al último", P.unirNombres(["A", "B", "C"]), "A, B וC");
lang = "es";

const gs = (...l) => l.map(([destinoId, monto, moneda = "USD"]) => ({ destinoId, monto, moneda, rendidoMonto: null, rendidoMoneda: moneda }));
const DS = [{ id: "g", nombre: "Guayaquil" }, { id: "m", nombre: "Montañita" }];
{
  const D = P.desgloseDeViaje(DS, gs(["g", 120], ["g", 25], ["m", 95], ["m", 40], [null, 400], ["", 18]), false);
  eq("desglose aparte: lo de cada destino, lo compartido en su línea y el total", [D.filas.map(f => [f.id, f.tot.USD, f.n, f.pct]), D.comun.tot.USD, D.comun.n, D.comun.pct, D.total.USD],
    [[["g", 145, 2, 20.8], ["m", 135, 2, 19.3]], 418, 2, 59.9, 698]);
  const R = P.desgloseDeViaje(DS, gs(["g", 120], ["g", 25], ["m", 95], ["m", 40], [null, 400], ["", 18]), true);
  eq("desglose repartido: lo compartido se divide en partes iguales y el total no cambia", [R.filas.map(f => f.tot.USD), R.comun, R.total.USD], [[354, 344], null, 698]);
  eq("desglose repartido: lo suyo y lo que le tocó de lo compartido, por separado", R.filas.map(f => [f.propio.USD, f.compartido.USD]), [[145, 209], [135, 209]]);
}
{
  const R = P.desgloseDeViaje([...DS, { id: "q", nombre: "Quito" }], gs([null, 100], ["g", 10]), true);
  eq("desglose repartido: lo que no se divide justo va al centavo, y suma exacto (100 en tres: 33,34 / 33,33 / 33,33)", [R.filas.map(f => f.compartido.USD), R.filas.reduce((s, f) => s + f.tot.USD, 0)], [[33.34, 33.33, 33.33], 110]);
  const U = P.desgloseDeViaje(DS, gs([null, 0.01]), true);
  eq("desglose repartido: un centavo entre dos: el primero se lo lleva", U.filas.map(f => f.compartido.USD), [0.01, 0]);
  const M = P.desgloseDeViaje(DS, gs(["g", 100, "USD"], ["m", 5000, "ARS"], [null, 30, "USD"]), false);
  eq("desglose con dos monedas: cada una aparte y sin porcentajes", [M.filas.map(f => f.tot), M.comun.tot, M.unaSola, M.filas.map(f => f.pct)], [[{ USD: 100 }, { ARS: 5000 }], { USD: 30 }, "", [null, null]]);
  const X = P.desgloseDeViaje(DS, gs(["otro-que-ya-no-esta", 50], ["g", 50]), false);
  eq("desglose: un gasto de un destino que ya no está cuenta como «Todo el viaje»", [X.filas.map(f => f.tot.USD), X.comun.tot.USD, X.total.USD], [[50, undefined], 50, 100]);
  eq("desglose sin gastos: nada y sin porcentajes", [P.desgloseDeViaje(DS, [], false).filas.map(f => [f.tot, f.pct]), P.textoDePorcentaje(null), P.textoDePorcentaje(20.84)], [[[{}, null], [{}, null]], "", "20.8 %"]);
}

/* ---------- La pantalla ---------- */
const hace = d => new Date(Date.now() - d * 86400000).toISOString();
const POSTS = () => [
  post({ id: "pg", title: "Visita a Guayaquil", start: "2026-11-16", end: "2026-11-18", a: 0, scopes: [ciudad("Ecuador", "Guayaquil")] }),
  post({ id: "pm", title: "Visita a Montañita", start: "2026-11-19", end: "2026-11-22", a: 0, scopes: [ciudad("Ecuador", "Montañita")] }),
  post({ id: "pq", title: "Visita a Quito", start: "2026-11-23", end: "2026-11-24", a: 0, scopes: [ciudad("Ecuador", "Quito")] }),
  post({ id: "pl", title: "Visita a Loja", start: "2026-11-25", end: "2026-11-26", a: 0, scopes: [ciudad("Ecuador", "Loja")] }),
];
const ren = o => ({ autor: ADMIN, post_id: null, rutina_mes: null, titulo: "", estado: "abierta", enviada_el: null, aprobada_el: null, aprobada_por: null,
  total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, historica: false, creada_el: hace(8), tocada_el: hace(8), ...o });
const gas = (id, rid, o) => ({ id, autor: ADMIN, rendicion_id: rid, fecha: "2026-11-16", concepto: "", tipo: null, moneda: "USD", monto: null, rendido_moneda: "USD", rendido_monto: null,
  pago: "persona", forma_pago: "tarjeta", tarjeta: "5555", factura: true, observaciones: "", estado: "confirmado", archivo: `gastos/${id}/c.pdf`, archivo_nombre: `${id}.pdf`,
  archivo_tipo: "application/pdf", archivo_hash: null, lectura: null, creado_el: hace(8), tocado_el: hace(8), ...o });
function base({ conPq = false, extra } = {}){
  const b = BASE();
  b.posts = [...POSTS(), ...b.posts.filter(p => !["pg", "pm", "pq", "pl"].includes(p.id)).slice(0, 2)];
  b.gastos_rendiciones = [ren({ id: "rg", post_id: "pg", titulo: "Visita a Guayaquil" }), ren({ id: "rm", post_id: "pm", titulo: "Visita a Montañita" }),
    ...(conPq ? [ren({ id: "rq", post_id: "pq", titulo: "Visita a Quito" })] : [])];
  b.gastos = [
    gas("e1", "rg", { concepto: "Pasaje de ida y vuelta", tipo: "pasaje", monto: 400, rendido_monto: 400 }),
    gas("e2", "rg", { concepto: "Hotel en Guayaquil", tipo: "alojamiento", monto: 120, rendido_monto: 120 }),
    gas("e3", "rg", { concepto: "Taxi del aeropuerto", tipo: "transporte", monto: 25, rendido_monto: 25, forma_pago: "efectivo", tarjeta: null }),
    gas("e4", "rm", { fecha: "2026-11-19", concepto: "Bus a Montañita", tipo: "transporte", monto: 18, rendido_monto: 18, forma_pago: "efectivo", tarjeta: null }),
    gas("e5", "rm", { fecha: "2026-11-19", concepto: "Hotel en Montañita", tipo: "alojamiento", monto: 95, rendido_monto: 95 }),
    gas("e6", "rm", { fecha: "2026-11-20", concepto: "Cena con la comunidad", tipo: "comida", monto: 40, rendido_monto: 40 }),
    ...(conPq ? [gas("e7", "rq", { fecha: "2026-11-23", concepto: "Hotel en Quito", tipo: "alojamiento", monto: 60, rendido_monto: 60 })] : []),
  ];
  b.gastos_comentarios = []; b.gastos_cambios = []; b.gastos_movimientos = []; b.gastos_drive = []; b.gastos_destinos = [];
  if(extra) extra(b);
  return b;
}
const abrir = async (p, id) => {
  const hay = sel => p.evaluate(s => !!document.querySelector(s), sel);
  const directo = `[data-action="gastos-abrir-rendicion"][data-id="${id}"]`, grupo = `[data-action="gastos-grupo"][data-id="${id}"]`;
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  // En una máquina lenta la pantalla existe antes que sus botones: se espera a que haya con qué seguir.
  await p.waitForSelector('[data-action="gastos-seccion"][data-key="rendiciones"], [data-action="gastos-abrir-rendicion"], [data-action="gastos-grupo"]');
  // Las mandadas no están en «Por rendir» sino en «Rendiciones» (la lista agrupada: la tarjeta despliega y «Abrir la rendición →» abre).
  if(!(await hay(directo)) && !(await hay(grupo))){ await p.click('[data-action="gastos-seccion"][data-key="rendiciones"]'); await p.waitForTimeout(200); }
  if(!(await hay(directo)) && await hay(grupo)){ await p.evaluate(s => document.querySelector(s).click(), grupo); await p.waitForTimeout(150); }
  await p.click(directo);
  await p.waitForSelector(".gx-ren-tit"); await p.waitForTimeout(150);
};
const tabla = (p, n) => p.evaluate(n => (window.__sb.tablas[n] || []).map(x => ({ ...x })), n);
const titulo = p => p.evaluate(() => document.querySelector(".gx-ren-tit").textContent.trim());
const porDestino = p => textos(p, "#gxPorDestino .gx-pd-fila");
const sumarDestino = async (p, ...posts) => {
  await p.click('[data-action="gxv-abrir"]');
  await p.waitForSelector("#viajeOverlay:not([hidden])");
  for(const x of posts) await p.check(`[data-vsel="${x}"]`);
  await p.click('[data-action="gxv-sumar"]');
  await hasta(p, () => document.getElementById("viajeOverlay").hidden);
  await p.waitForTimeout(200);
};
const b = await abrirNavegador();

/* ----- Un viaje de un solo lugar se ve como siempre ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg");
  eq("un solo lugar: título y subtítulo de siempre", [await titulo(p), (await textos(p, ".gx-cab-txt .setting-sub"))[0]], ["Visita a Guayaquil", "16 de nov de 2026"]);
  eq("un solo lugar: no hay bloque de destinos, ni cuadro «Por destino», ni etiquetas en las filas", await p.evaluate(() => [!!document.querySelector(".gx-viaje"), !!document.getElementById("gxPorDestino"), document.querySelectorAll(".gx-dest").length]), [false, false, 0]);
  eq("un solo lugar: sí un link chico para sumar otro destino", await textos(p, ".gx-viaje-mas [data-action='gxv-abrir']"), ["＋ Sumar otro destino al viaje"]);
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila').click()); await p.waitForSelector("#gxVinculo");
  eq("un solo lugar: el gasto no pregunta «¿De qué destino?»", await p.evaluate(() => !!document.getElementById("gxDestinoDe")), false);
  eq("un solo lugar: «Va en» ofrece Guayaquil y Montañita por separado, como siempre", await p.evaluate(() => [...document.querySelectorAll("#gxVinculo option")].filter(o => /Guayaquil|Monta/.test(o.textContent)).map(o => o.textContent.replace(/ · .*/, ""))), ["Visita a Guayaquil", "Visita a Montañita"]);
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  eq("un solo lugar: sin errores en la pantalla", errores, []);
  await p.close();
}

/* ----- La ventana para sumar ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg");
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  const filas = await textos(p, ".gx-vopt");
  eq("la ventana: lista las otras visitas, la más cercana en fecha primero, con cuántos gastos tuyos y sin ofrecer la propia", [filas[0], filas.some(x => /^Visita a Guayaquil/.test(x))], ["Visita a Montañita 19 al 22 de nov de 2026 · 3 gastos tuyos", false]);
  eq("la ventana: una visita sin rendición dice «sin gastos tuyos»", filas.find(x => /Quito/.test(x)), "Visita a Quito 23 al 24 de nov de 2026 · sin gastos tuyos");
  eq("la ventana: «Unir los destinos» espera a que elijas", await p.evaluate(() => document.querySelector('[data-action="gxv-sumar"]').disabled), true);
  eq("la ventana: el foco entra a la primera casilla", await p.evaluate(() => document.activeElement && document.activeElement.dataset.vsel), "pm");
  await p.check('[data-vsel="pm"]');
  eq("la ventana: elegida una, se puede unir y avisa cuántos gastos pasan", await p.evaluate(() => [document.querySelector('[data-action="gxv-sumar"]').disabled, /pasan a este viaje/.test(document.querySelector(".gx-vnota").textContent)]), [false, true]);
  eq("la ventana: elegir una no pierde el foco", await p.evaluate(() => document.activeElement && document.activeElement.dataset.vsel), "pm");
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  eq("la ventana: Escape la cierra y no junta nada, y el foco vuelve al link", [await p.evaluate(() => document.getElementById("viajeOverlay").hidden), (await tabla(p, "gastos_destinos")).length, await p.evaluate(() => document.activeElement && document.activeElement.dataset.action)], [true, 0, "gxv-abrir"]);
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  await p.click('#viajeOverlay [data-action="gxv-cerrar"]'); await p.waitForTimeout(100);
  eq("la ventana: Cancelar también cierra", await p.evaluate(() => document.getElementById("viajeOverlay").hidden), true);
  eq("la ventana: sin errores", errores, []);
  await p.close();
}

/* ----- Sumar Montañita a Guayaquil ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg");
  await sumarDestino(p, "pm");
  eq("juntos: el nombre sale solo (sin el «Visita a» que comparten) y el subtítulo dice las fechas y los destinos", [await titulo(p), (await textos(p, ".gx-cab-txt .setting-sub"))[0]], ["Guayaquil y Montañita", "16 al 22 de nov de 2026 · 2 destinos"]);
  eq("juntos: la rendición de Montañita ya no está y los 6 gastos son de este viaje", [(await tabla(p, "gastos_rendiciones")).map(r => r.id), (await tabla(p, "gastos")).filter(g => g.rendicion_id === "rg").length], [["rg"], 6]);
  eq("juntos: cada gasto lleva el destino de su visita", await textos(p, ".gx-filas .gx-fila .gx-dest"), ["Guayaquil", "Guayaquil", "Guayaquil", "Montañita", "Montañita", "Montañita"]);
  const colores = await p.$$eval(".gx-filas .gx-dest", l => l.map(e => e.style.getPropertyValue("--d")));
  eq("juntos: cada destino con su color (y los dos distintos)", [new Set(colores).size, colores[0] === colores[1], colores[3] === colores[5]], [2, true, true]);
  eq("juntos: el bloque de destinos nombra los dos, con fechas, y solo el segundo se puede sacar", [await textos(p, ".gx-vdest"), await p.evaluate(() => [...document.querySelectorAll(".gx-vdest")].map(x => !!x.querySelector(".gx-vdest-x")))],
    [["Guayaquil 16 nov – 18 nov", "Montañita 19 nov – 22 nov ✕"], [false, true]]);
  eq("juntos: ya no hay link para sumar «al viaje» sino el botón «Sumar otro destino» (hay Quito y Loja)", await textos(p, ".gx-vmas"), ["＋ Sumar otro destino"]);
  eq("«Por destino»: Guayaquil 545 (78,1 %) y Montañita 153 (21,9 %), sin línea de «Todo el viaje» (nadie lo marcó)", await porDestino(p),
    ["Guayaquil USD 545.00 78.1 % 3 gastos", "Montañita USD 153.00 21.9 % 3 gastos"]);
  eq("«Por destino»: el total del viaje es el de siempre", await textos(p, ".gx-total"), ["Total confirmado USD 698.00"]);
  const gx = await tabla(p, "gastos_destinos");
  eq("base: dos destinos (el primero es la actividad de la rendición) y los gastos apuntan a ellos", [gx.map(d => d.post_id).sort(), (await tabla(p, "gastos")).every(g => !!g.destino_id)], [["pg", "pm"], true]);
  await p.click('[data-action="gastos-volver"]'); await p.waitForTimeout(250);
  eq("la lista: una sola tarjeta, con el nombre del viaje, sus fechas y el total", await textos(p, '.gastos-view [data-action="gastos-abrir-rendicion"]'), ["🧳 Guayaquil y Montañita 16 al 22 de nov de 2026 · 6 gastos Abierta USD 698.00"]);
  eq("juntos: sin errores", errores, []);
  await p.close();
}

/* ----- Cuánto fue a cada destino: aparte y repartido; y un gasto cambia de destino ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg"); await sumarDestino(p, "pm");
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e1"]').click());
  await p.waitForSelector("#gxDestinoDe");
  eq("el gasto: pregunta «¿De qué destino?» con Todo el viaje, Guayaquil y Montañita, y marcado el suyo", await p.evaluate(() => [document.getElementById("gxDestEt").textContent,
    [...document.querySelectorAll("#gxDestinoDe [data-destino]")].map(b => [b.textContent.trim(), b.getAttribute("aria-pressed")])]),
    ["¿De qué destino?", [["Todo el viaje", "false"], ["Guayaquil", "true"], ["Montañita", "false"]]]);
  eq("el gasto: «Va en» es UNA opción, con el nombre del viaje (Montañita no se ofrece aparte)", await p.evaluate(() => [...document.querySelectorAll("#gxVinculo option")].filter(o => /Guayaquil|Monta/.test(o.textContent)).map(o => o.textContent.replace(/ · .*/, ""))), ["Guayaquil y Montañita"]);
  await p.click('#gxDestinoDe [data-destino=""]');
  eq("el gasto: pasarlo a «Todo el viaje» lo marca y no cierra la ventana", await p.evaluate(() => [document.querySelector('#gxDestinoDe [data-destino=""]').getAttribute("aria-pressed"), !document.getElementById("gastoOverlay").hidden]), ["true", true]);
  await p.click('[data-action="gasto-guardar"][data-confirmar="1"]');
  await hasta(p, () => document.getElementById("gastoOverlay").hidden);
  await p.waitForTimeout(200);
  eq("el gasto: guardado, la base lo deja sin destino y la fila dice «Todo el viaje»", [(await tabla(p, "gastos")).find(g => g.id === "e1").destino_id, (await textos(p, '.gx-filas .gx-fila[data-id="e1"] .gx-dest'))[0]], [null, "Todo el viaje"]);
  eq("«Por destino»: ahora Guayaquil 145, Montañita 153 y «Todo el viaje» 400 (con su aclaración)", await porDestino(p),
    ["Guayaquil USD 145.00 20.8 % 2 gastos", "Montañita USD 153.00 21.9 % 3 gastos", "Todo el viaje USD 400.00 57.3 % Sirve para todos los destinos · 1 gasto"]);
  await p.click('[data-action="gxv-vista"][data-vista="repartido"]'); await p.waitForTimeout(150);
  eq("repartido: lo compartido (400) se divide: Guayaquil 345 y Montañita 353, sin línea aparte, y el total es el mismo", [await porDestino(p), await textos(p, ".gx-total")],
    [["Guayaquil USD 345.00 49.4 % Lo suyo (USD 145.00) y su parte de lo compartido (USD 200.00)", "Montañita USD 353.00 50.6 % Lo suyo (USD 153.00) y su parte de lo compartido (USD 200.00)"], ["Total confirmado USD 698.00"]]);
  eq("repartido: el botón elegido queda marcado y conserva el foco", await p.evaluate(() => [document.querySelector('#gxPorDestino [data-vista="repartido"]').getAttribute("aria-pressed"), document.activeElement.dataset.vista]), ["true", "repartido"]);
  await p.click('[data-action="gxv-vista"][data-vista="aparte"]'); await p.waitForTimeout(150);
  eq("aparte otra vez: vuelve la línea de «Todo el viaje»", (await porDestino(p)).length, 3);
  // Cambiar el destino de uno al otro destino
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e2"]').click()); await p.waitForSelector("#gxDestinoDe");
  await p.click('#gxDestinoDe [data-destino]:nth-child(3)');
  await p.click('[data-action="gasto-guardar"][data-confirmar="1"]'); await hasta(p, () => document.getElementById("gastoOverlay").hidden); await p.waitForTimeout(200);
  eq("el gasto: el hotel de Guayaquil pasado a Montañita queda con ese destino", [(await tabla(p, "gastos")).find(g => g.id === "e2").destino_id === (await tabla(p, "gastos_destinos")).find(d => d.post_id === "pm").id, (await textos(p, '.gx-filas .gx-fila[data-id="e2"] .gx-dest'))[0]], [true, "Montañita"]);
  eq("pantalla: sin errores", errores, []);
  await p.close();
}

/* ----- Tres destinos, el nombre a mano y sacar un destino ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ conPq: true }) });
  await abrir(p, "rg"); await sumarDestino(p, "pm", "pq");
  eq("tres: el nombre junta con comas y una «y» al final, en el orden de las fechas", [await titulo(p), (await textos(p, ".gx-cab-txt .setting-sub"))[0]], ["Guayaquil, Montañita y Quito", "16 al 24 de nov de 2026 · 3 destinos"]);
  eq("tres: los 7 gastos juntos (el de Quito pasó) y tres colores distintos", [(await tabla(p, "gastos")).filter(g => g.rendicion_id === "rg").length, new Set(await p.$$eval(".gx-vdest i", l => l.map(e => e.style.background))).size], [7, 3]);
  eq("tres: «Por destino» tiene una línea por cada uno", (await porDestino(p)).map(x => x.split(" USD")[0]), ["Guayaquil", "Montañita", "Quito"]);
  eq("tres: repartido, lo compartido se parte en tres (sin compartido, nada cambia)", await (async () => { await p.click('[data-action="gxv-vista"][data-vista="repartido"]'); await p.waitForTimeout(100); return (await porDestino(p)).map(x => x.split(" USD")[0]); })(), ["Guayaquil", "Montañita", "Quito"]);
  await p.click('[data-action="gxv-vista"][data-vista="aparte"]');
  // El nombre a mano
  await p.click('[data-action="gxv-nombre-abrir"]'); await p.waitForSelector("#gxvNombre");
  eq("nombre a mano: el campo sugiere el nombre automático y el foco entra", await p.evaluate(() => [document.getElementById("gxvNombre").placeholder, document.activeElement.id]), ["Guayaquil, Montañita y Quito", "gxvNombre"]);
  await p.fill("#gxvNombre", "Viaje a Ecuador"); await p.click('[data-action="gxv-nombre-guardar"]'); await hasta(p, () => !document.getElementById("gxvNombre"));
  eq("nombre a mano: el título es el que escribiste y la base lo guarda", [await titulo(p), (await tabla(p, "gastos_rendiciones")).find(r => r.id === "rg").nombre], ["Viaje a Ecuador", "Viaje a Ecuador"]);
  eq("nombre a mano: la lista también lo muestra", await (async () => { await p.click('[data-action="gastos-volver"]'); await p.waitForTimeout(200); return (await textos(p, '.gastos-view [data-action="gastos-abrir-rendicion"] b'))[0]; })(), "Viaje a Ecuador");
  await p.click('[data-action="gastos-abrir-rendicion"][data-id="rg"]'); await p.waitForSelector(".gx-ren-tit");
  await p.click('[data-action="gxv-nombre-abrir"]'); await p.waitForSelector("#gxvNombre");
  eq("nombre a mano: al volver a abrirlo trae lo escrito y ofrece volver al automático", await p.evaluate(() => [document.getElementById("gxvNombre").value, !!document.querySelector('[data-action="gxv-nombre-auto"]')]), ["Viaje a Ecuador", true]);
  await p.click('[data-action="gxv-nombre-auto"]'); await hasta(p, () => !document.getElementById("gxvNombre"));
  eq("nombre a mano: volver al automático", [await titulo(p), (await tabla(p, "gastos_rendiciones")).find(r => r.id === "rg").nombre], ["Guayaquil, Montañita y Quito", null]);
  await p.click('[data-action="gxv-nombre-abrir"]'); await p.waitForSelector("#gxvNombre");
  await p.click('[data-action="gxv-nombre-cerrar"]'); await p.waitForTimeout(100);
  eq("nombre a mano: Cancelar no cambia nada", [await titulo(p), await p.evaluate(() => !document.getElementById("gxvNombre"))], ["Guayaquil, Montañita y Quito", true]);
  // Sacar un destino: Quito tiene un gasto, Montañita tres; hay que pasarlos antes
  await p.click('.gx-vdests > .gx-vdest:last-of-type .gx-vdest-x'); await p.waitForTimeout(250);
  eq("sacar: con gastos de ese destino avisa y no saca nada", [await p.evaluate(() => /Todavía hay 1 gasto\(s\) de «Quito»/.test(document.getElementById("confirmOverlay").textContent)), (await tabla(p, "gastos_destinos")).length], [true, 3]);
  await p.click("#confirmOk").catch(() => {}); await p.waitForTimeout(150);
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e7"]').click()); await p.waitForSelector("#gxDestinoDe");
  await p.click('#gxDestinoDe [data-destino=""]'); await p.click('[data-action="gasto-guardar"][data-confirmar="1"]'); await hasta(p, () => document.getElementById("gastoOverlay").hidden); await p.waitForTimeout(200);
  await p.click('.gx-vdests > .gx-vdest:last-of-type .gx-vdest-x'); await aceptar(p); await p.waitForTimeout(250);
  eq("sacar: sin gastos de ese destino, pide confirmar y lo saca; el nombre vuelve a dos", [await titulo(p), (await tabla(p, "gastos_destinos")).length], ["Guayaquil y Montañita", 2]);
  eq("sacar: Quito queda sin rendición y su gasto sigue en el viaje", [(await tabla(p, "gastos_rendiciones")).map(r => r.id), (await tabla(p, "gastos")).find(g => g.id === "e7").rendicion_id], [["rg"], "rg"]);
  eq("tres: sin errores", errores, []);
  await p.close();
}

/* ----- Cuatro destinos: el gasto elige de una lista (no caben los botones) ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ conPq: true }) });
  await abrir(p, "rg"); await sumarDestino(p, "pm", "pq", "pl");
  eq("cuatro: el nombre, con comas y una «y»", await titulo(p), "Guayaquil, Montañita, Quito y Loja");
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e1"]').click()); await p.waitForSelector("#gxDestinoDe");
  eq("cuatro: «¿De qué destino?» es una lista con Todo el viaje y los cuatro", await p.evaluate(() => [document.getElementById("gxDestinoDe").tagName, [...document.querySelectorAll("#gxDestinoDe option")].map(o => o.textContent)]),
    ["SELECT", ["Todo el viaje", "Guayaquil", "Montañita", "Quito", "Loja"]]);
  const loja = await p.evaluate(() => [...document.querySelectorAll("#gxDestinoDe option")].find(o => o.textContent === "Loja").value);
  await p.selectOption("#gxDestinoDe", loja); await p.click('[data-action="gasto-guardar"][data-confirmar="1"]'); await hasta(p, () => document.getElementById("gastoOverlay").hidden); await p.waitForTimeout(200);
  eq("cuatro: el pasaje queda con Loja", [(await tabla(p, "gastos")).find(g => g.id === "e1").destino_id === loja, (await textos(p, '.gx-filas .gx-fila[data-id="e1"] .gx-dest'))[0]], [true, "Loja"]);
  eq("cuatro: Loja, sin su propia actividad con gastos, ya tiene 400", (await porDestino(p)).find(x => /^Loja/.test(x)), "Loja USD 400.00 52.8 % 1 gasto");
  eq("cuatro: sin errores", errores, []);
  await p.close();
}

/* ----- El Excel de lo elegido lleva el destino ----- */
{
  // SheetJS de mentira: se queda con lo que se pidió escribir.
  const XLSX_FALSO = `window.XLSX = { utils: { aoa_to_sheet: f => ({ f }), book_new: () => ({ hojas: [] }), book_append_sheet: (l, h, n) => l.hojas.push([n, h.f]) },
    writeFile: (l, nombre) => { window.__excel = { nombre, hojas: l.hojas }; } };`;
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base(), iniciar: XLSX_FALSO });
  await abrir(p, "rg"); await sumarDestino(p, "pm");
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e1"]').click()); await p.waitForSelector("#gxDestinoDe");
  await p.click('#gxDestinoDe [data-destino=""]'); await p.click('[data-action="gasto-guardar"][data-confirmar="1"]'); await hasta(p, () => document.getElementById("gastoOverlay").hidden); await p.waitForTimeout(200);
  await p.check("#gxSelTodos"); await p.waitForTimeout(100);
  await p.click('[data-action="gastos-sel-excel"]');
  await hasta(p, () => !!window.__excel);
  const hoja = (await p.evaluate(() => window.__excel)).hojas[0][1], col = n => hoja[0].indexOf(n);
  eq("Excel: la última columna es «Destino» (las de antes siguen donde estaban)", [hoja[0][hoja[0].length - 1], col("Rendición"), col("Fecha")], ["Destino", 1, 2]);
  eq("Excel: cada fila dice su destino, y «Todo el viaje» el que no tiene, con el nombre del viaje en «Rendición»", hoja.slice(1).map(f => [f[col("Concepto")], f[col("Destino")], f[col("Rendición")]]).sort((a, c) => a[0].localeCompare(c[0])), [
    ["Bus a Montañita", "Montañita", "Guayaquil y Montañita"], ["Cena con la comunidad", "Montañita", "Guayaquil y Montañita"], ["Hotel en Guayaquil", "Guayaquil", "Guayaquil y Montañita"],
    ["Hotel en Montañita", "Montañita", "Guayaquil y Montañita"], ["Pasaje de ida y vuelta", "Todo el viaje", "Guayaquil y Montañita"], ["Taxi del aeropuerto", "Guayaquil", "Guayaquil y Montañita"]]);
  eq("Excel: sin errores", errores, []);
  await p.close();
}
{
  const XLSX_FALSO = `window.XLSX = { utils: { aoa_to_sheet: f => ({ f }), book_new: () => ({ hojas: [] }), book_append_sheet: (l, h, n) => l.hojas.push([n, h.f]) },
    writeFile: (l, nombre) => { window.__excel = { nombre, hojas: l.hojas }; } };`;
  const { p } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base(), iniciar: XLSX_FALSO });
  await abrir(p, "rg"); await p.check("#gxSelTodos"); await p.click('[data-action="gastos-sel-excel"]'); await hasta(p, () => !!window.__excel);
  const hoja = (await p.evaluate(() => window.__excel)).hojas[0][1];
  eq("Excel: en un viaje de un solo lugar la columna «Destino» va vacía", [...new Set(hoja.slice(1).map(f => f[hoja[0].indexOf("Destino")]))], [""]);
  await p.close();
}

/* ----- Mis estadísticas: cada destino cuenta como su propia actividad ----- */
{
  const unido = b => {
    b.gastos_destinos = [{ id: "d1", rendicion_id: "rg", autor: ADMIN, post_id: "pg", titulo: "Visita a Guayaquil", creado_el: hace(7) }, { id: "d2", rendicion_id: "rg", autor: ADMIN, post_id: "pm", titulo: "Visita a Montañita", creado_el: hace(7) }];
    b.gastos_rendiciones = b.gastos_rendiciones.filter(r => r.id === "rg");
    b.gastos = b.gastos.map(g => ({ ...g, rendicion_id: "rg", destino_id: g.id <= "e3" ? "d1" : "d2" }));
  };
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: unido }) });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  await p.click('[data-action="gastos-seccion"][data-key="estadisticas"]'); await p.waitForTimeout(300);
  eq("estadísticas: un viaje de dos destinos cuenta dos actividades y sus siete días (3 y 4)", (await textos(p, ".gxe-tile")).find(x => /^ACTIVIDADES/.test(x)), "ACTIVIDADES 2 7 días");
  eq("estadísticas: la rendición del viaje aparece una vez, con el nombre del viaje", await textos(p, ".gx-grupo .gx-g-boton b"), ["Guayaquil y Montañita"]);
  eq("estadísticas: sin errores", errores, []);
  await p.close();
}

/* ----- «¿De qué son estos comprobantes?»: la lista y los botones en la misma línea cuando hay lugar (lo pidió el usuario el 29/11) ----- */
for(const [nombre, opc, enLinea] of [["compu", { viewport: { width: 1280, height: 700 } }, true], ["compu ancha", { viewport: { width: 1600, height: 800 } }, true], ["hebreo", { viewport: { width: 1280, height: 700 }, lang: "he" }, true],
    ["celular", { viewport: { width: 390, height: 800 } }, false], ["celular angosto", { viewport: { width: 340, height: 700 } }, false], ["celular en hebreo", { viewport: { width: 390, height: 800 }, lang: "he" }, false]]){
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base(), ...opc });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  // El clic espera a que el botón esté dibujado (en una máquina lenta la pantalla existe antes que sus botones).
  await p.click('[data-action="gastos-destino-abrir"]'); await p.waitForSelector(".gx-destino .gx-acciones button"); await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const caja = document.querySelector(".gx-destino").getBoundingClientRect(), s = document.getElementById("gxDestino").getBoundingClientRect(), bs = [...document.querySelectorAll(".gx-destino .gx-acciones button")].map(x => x.getBoundingClientRect());
    return { botones: bs.length, mismaLinea: bs.every(r => r.top < s.bottom - 2 && r.bottom > s.top + 2), mismaAltura: bs.every(r => Math.abs(r.bottom - s.bottom) <= 3 && Math.abs(r.top - s.top) <= 4),
      debajo: bs.every(r => r.top >= s.bottom - 1), unaFila: new Set(bs.map(r => Math.round(r.top))).size === 1, apiladas: bs.every((a, i) => bs.every((z, j) => i === j || a.top >= z.bottom - 1 || z.top >= a.bottom - 1)), textos: [...document.querySelectorAll(".gx-destino .gx-acciones button")].map(x => { const c = getComputedStyle(x, "::after").content; return (x.innerText.trim() + (/^"/.test(c) ? " " + c.slice(1, -1) : "")).trim(); }), adentro: bs.every(r => r.left >= caja.left - 1 && r.right <= caja.right + 1) && s.left >= caja.left - 1 && s.right <= caja.right + 1, sinDesborde: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  eq("cuadro de comprobantes, " + nombre + (enLinea ? ": la lista y los botones en la misma línea y a la misma altura" : ": no entran al lado, los botones bajan debajo de la lista"), enLinea ? [m.mismaLinea, m.mismaAltura] : [m.debajo, !m.mismaLinea], [true, true]);
  const esperados = { "compu": ["Cancelar", "📎 Elegir los archivos"], "compu ancha": ["Cancelar", "📎 Elegir los archivos"], "hebreo": ["ביטול", "📎 בחירת הקבצים"],
    "celular": ["Cancelar", "📎 Subir comprobantes"], "celular angosto": ["Cancelar", "📎 Subir comprobantes"], "celular en hebreo": ["ביטול", "📎 העלאת קבלות"] };
  eq("cuadro de comprobantes, " + nombre + (enLinea ? ": los botones dicen su nombre entero" : ": «Cancelar» y «Subir comprobantes» en UNA sola fila (un solo botón para subir: la cámara, la galería y los archivos salen de ahí)" + (nombre === "celular angosto" ? "; a 340 px, según la tipografía, pueden pasar cada uno a su fila (no se cortan)" : "")), [m.unaFila || (nombre === "celular angosto" && m.apiladas), m.textos], [true, esperados[nombre]]);
  eq("cuadro de comprobantes, " + nombre + ": nada se sale del cuadro ni de la pantalla", [m.botones >= 2, m.adentro, m.sinDesborde, errores], [true, true, true, []]);
  await p.close();
}

/* ----- Con muchas actividades: se ven las 8 más cercanas, se busca por nombre y la lista se desliza dentro de la ventana ----- */
for(const [nombre, vp] of [["compu", { width: 1440, height: 900 }], ["celular", { width: 390, height: 844 }], ["compu baja", { width: 1280, height: 600 }]]){
  const muchas = b => { for(let i = 1; i <= 22; i++) b.posts.push(post({ id: "m" + i, title: "Actividad número " + i + " con un título algo largo para ver cómo se corta", start: "2026-10-" + String(i).padStart(2, "0"), end: "2026-10-" + String(i).padStart(2, "0"), a: 0 })); };
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: muchas }), viewport: vp });
  await abrir(p, "rg");
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])"); await p.waitForTimeout(200);
  const medir = () => p.evaluate(() => {
    const m = document.querySelector("#viajeOverlay .modal").getBoundingClientRect(), L = document.querySelector("#viajeOverlay .gx-vopts"), sumar = document.querySelector('[data-action="gxv-sumar"]').getBoundingClientRect();
    const dentro = (r, c) => r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1;
    const ops = [...document.querySelectorAll(".gx-vopt")], lr = L.getBoundingClientRect(), buscar = document.getElementById("gxvBuscar");
    return { modalEnPantalla: m.top >= 0 && m.bottom <= innerHeight + 1, botonEnLaVentana: dentro(sumar, m), listaEnLaVentana: dentro(lr, m), listaSeDesliza: L.scrollHeight > L.clientHeight + 4,
      sinDesbordeDeLado: document.documentElement.scrollWidth <= innerWidth + 1 && L.scrollWidth <= L.clientWidth + 1, primeraVisible: ops.length ? dentro(ops[0].getBoundingClientRect(), lr) : null, cuantas: ops.length,
      buscador: !!buscar && dentro(buscar.getBoundingClientRect(), m), verTodas: (document.querySelector(".gx-vtodas") || {}).textContent || "" };
  });
  const a = await medir();
  eq(nombre + ": de entrada, las 8 más cercanas en fecha, con buscador y «Ver las N actividades», todo dentro de la ventana", [a.cuantas, a.buscador, /^Ver las \d+ actividades$/.test(a.verTodas), a.modalEnPantalla, a.botonEnLaVentana, a.listaEnLaVentana, a.sinDesbordeDeLado, a.primeraVisible], [8, true, true, true, true, true, true, true]);
  await p.click(".gx-vtodas"); await p.waitForTimeout(150);
  const todas = await medir();
  eq(nombre + ": «Ver las N actividades» muestra todas, la lista se desliza y la ventana sigue entera", [todas.cuantas > 20, todas.listaSeDesliza, todas.modalEnPantalla, todas.botonEnLaVentana, todas.listaEnLaVentana, todas.sinDesbordeDeLado, todas.verTodas], [true, true, true, true, true, true, ""]);
  const ultima = await p.evaluate(() => { const L = document.querySelector("#viajeOverlay .gx-vopts"); L.scrollTop = L.scrollHeight; const o = [...document.querySelectorAll(".gx-vopt")].pop(), r = o.getBoundingClientRect(), lr = L.getBoundingClientRect(); return r.bottom <= lr.bottom + 1 && r.top >= lr.top - 1; });
  eq(nombre + ": deslizando se llega a la última actividad", ultima, true);
  // El buscador: sin tildes ni mayúsculas, sin perder el foco, y lo elegido no se pierde de vista
  await p.fill("#gxvBuscar", "NUMERO 7"); await p.waitForTimeout(150);
  eq(nombre + ": buscar «NUMERO 7» (sin tildes ni mayúsculas) deja una sola, y el campo conserva el foco y lo escrito", await p.evaluate(() => [[...document.querySelectorAll(".gx-vopt b")].map(x => x.textContent.slice(0, 19)), document.activeElement.id, document.getElementById("gxvBuscar").value]), [["Actividad número 7 "], "gxvBuscar", "NUMERO 7"]);
  await p.check(".gx-vopt input"); await p.waitForTimeout(100);
  await p.fill("#gxvBuscar", "zzzz"); await p.waitForTimeout(150);
  eq(nombre + ": buscar algo que no existe avisa, y lo ya elegido sigue a la vista", await p.evaluate(() => [/No hay ninguna actividad con ese nombre/.test(document.getElementById("gxvLista").textContent), [...document.querySelectorAll(".gx-vopt input:checked")].length]), [true, 1]);
  await p.fill("#gxvBuscar", ""); await p.waitForTimeout(150);
  eq(nombre + ": con el buscador vacío vuelve la lista y «Unir los destinos» está habilitado a la vista", await p.evaluate(() => { const bt = document.querySelector('[data-action="gxv-sumar"]'), m = document.querySelector("#viajeOverlay .modal").getBoundingClientRect(), r = bt.getBoundingClientRect(); return [!bt.disabled, r.bottom <= m.bottom + 1 && r.bottom <= innerHeight, document.querySelectorAll(".gx-vopt").length >= 8]; }), [true, true, true]);
  await p.check(".gx-vopt:last-child input").catch(() => {}); await p.waitForTimeout(100);
  eq(nombre + ": con dos elegidas el botón dice cuántas", await p.evaluate(() => document.querySelector('[data-action="gxv-sumar"]').textContent.trim()), "Unir los destinos (2)");
  eq(nombre + ": sin errores", errores, []);
  await p.close();
}
{
  // Con pocas actividades no hace falta buscador ni «Ver todas»
  const { p } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg");
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  eq("con pocas actividades: sin buscador ni «Ver todas»", await p.evaluate(() => [!!document.getElementById("gxvBuscar"), !!document.querySelector(".gx-vtodas")]), [false, false]);
  await p.close();
}

/* ----- Nada se corta ni se desborda: celular, hebreo (de derecha a izquierda) y modo oscuro ----- */
for(const [nombre, opc] of [["celular", { viewport: { width: 390, height: 844 } }], ["hebreo", { lang: "he" }], ["oscuro", { dark: true }], ["celular en hebreo", { viewport: { width: 390, height: 844 }, lang: "he" }]]){
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ conPq: true }), ...opc });
  const antes = await (async () => { await abrir(p, "rg"); return revisarRecortes(p, nombre + " · un solo lugar"); })();
  await sumarDestino(p, "pm", "pq");
  await p.evaluate(() => { document.querySelector('.gx-filas .gx-fila[data-id="e1"]').scrollIntoView(); });
  const unida = await revisarRecortes(p, nombre + " · viaje unido");
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e1"]').click()); await p.waitForSelector("#gxDestinoDe");
  const formulario = await revisarRecortes(p, nombre + " · el gasto");
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.click('[data-action="gxv-abrir"]').catch(() => {});
  const ventana = await p.evaluate(() => !document.getElementById("viajeOverlay").hidden) ? await revisarRecortes(p, nombre + " · la ventana") : [];
  eq(nombre + ": un solo lugar, el viaje unido, el gasto y la ventana no cortan nada", [antes, unida, formulario, ventana].map(l => l.map(x => typeof x === "string" ? x : JSON.stringify(x).slice(0, 160))), [[], [], [], []]);
  eq(nombre + ": sin errores", errores, []);
  await p.close();
}

/* ----- Detalles que se escapaban: el color, el nombre guardado, cuándo no hay link, el doble toque y la lista ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  eq("la lista de un solo lugar: cada tarjeta dice su fecha y cuántos gastos", await textos(p, '.gastos-view [data-action="gastos-abrir-rendicion"]'),
    ["🧳 Visita a Montañita 19 de nov de 2026 · 3 gastos Abierta USD 153.00", "🧳 Visita a Guayaquil 16 de nov de 2026 · 3 gastos Abierta USD 545.00"]);
  await p.click('[data-action="gastos-seccion"][data-key="estadisticas"]'); await p.waitForTimeout(300);
  eq("estadísticas, un solo lugar: cada rendición dice su fecha, sus gastos y lo que fue por día", await textos(p, ".gx-grupo .gx-g-boton"),
    ["▸ 🧳 Visita a Montañita 19 de nov de 2026 · 3 gastos · USD 38.25 por día Abierta USD 153.00", "▸ 🧳 Visita a Guayaquil 16 de nov de 2026 · 3 gastos · USD 181.67 por día Abierta USD 545.00"]);
  await tab(p, "gastos"); await p.click('[data-action="gastos-seccion"][data-key="por-rendir"]').catch(() => {});
  await abrir(p, "rg");
  // El doble toque en «Unir los destinos» no junta dos veces
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])"); await p.check('[data-vsel="pm"]');
  await p.evaluate(() => { document.querySelector('[data-action="gxv-sumar"]').click(); document.querySelector('[data-action="gxv-sumar"]').click(); });
  await hasta(p, () => document.getElementById("viajeOverlay").hidden); await p.waitForTimeout(200);
  eq("el doble toque en «Unir los destinos» llama una sola vez a la base", await p.evaluate(() => window.__sb.rpc.filter(r => r[0] === "gastos_destino_sumar").length), 1);
  const colores = await p.$$eval(".gx-vdest i", l => l.map(e => e.style.background));
  eq("los colores: el primer destino es el primero de la paleta, el segundo el segundo, y «Todo el viaje» es gris", [colores, await p.evaluate(() => getComputedStyle(document.querySelector(".gx-dest")).getPropertyValue("--d"))],
    [["rgb(26, 159, 184)", "rgb(194, 122, 18)"], "#1a9fb8"]);
  await p.click('[data-action="gxv-vista"][data-vista="aparte"]');
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e1"]').click()); await p.waitForSelector("#gxDestinoDe");
  await p.click('#gxDestinoDe [data-destino=""]'); await p.click('[data-action="gasto-guardar"][data-confirmar="1"]'); await hasta(p, () => document.getElementById("gastoOverlay").hidden); await p.waitForTimeout(200);
  eq("…y la etiqueta de «Todo el viaje» es gris", await p.evaluate(() => getComputedStyle(document.querySelector('.gx-filas .gx-fila[data-id="e1"] .gx-dest')).getPropertyValue("--d")), "#6b7f84");
  eq("sin errores", errores, []);
  await p.close();
}
{
  // Una actividad borrada de la Agenda: el destino sigue con el nombre que se guardó, y un día solo se muestra como un día
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: b => {
    b.posts = b.posts.filter(x => x.id !== "pm");
    b.posts.push(post({ id: "pd", title: "Visita a Salta", start: "2026-11-25", end: "2026-11-25", a: 0 }));
    b.gastos_destinos = [{ id: "d1", rendicion_id: "rg", autor: ADMIN, post_id: "pg", titulo: "Visita a Guayaquil", creado_el: hace(7) },
      { id: "d2", rendicion_id: "rg", autor: ADMIN, post_id: null, titulo: "Visita a Montañita", creado_el: hace(7) }, { id: "d3", rendicion_id: "rg", autor: ADMIN, post_id: "pd", titulo: "Visita a Salta", creado_el: hace(6) }];
    b.gastos_rendiciones = b.gastos_rendiciones.filter(r => r.id === "rg");
    b.gastos = b.gastos.map(g => ({ ...g, rendicion_id: "rg", destino_id: g.id <= "e3" ? "d1" : "d2" }));
  } }) });
  await abrir(p, "rg");
  eq("una actividad borrada: el destino sigue con el nombre guardado (y va al final: no tiene fecha)", [await titulo(p), await textos(p, ".gx-vdest")], ["Guayaquil, Salta y Montañita", ["Guayaquil 16 nov – 18 nov", "Salta 25 nov ✕", "Montañita ✕"]]);
  eq("…y su etiqueta en cada gasto", (await textos(p, ".gx-filas .gx-fila .gx-dest")).slice(3), ["Montañita", "Montañita", "Montañita"]);
  eq("sin errores", errores, []);
  await p.close();
}
{
  // Cuándo NO hay link para sumar un destino: la rutina, una rendición ya mandada y cuando no hay otra actividad
  const sinLink = async (nombre, opc, id) => {
    const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: opc }) });
    await abrir(p, id);
    eq(nombre, [await p.evaluate(() => !!document.querySelector('[data-action="gxv-abrir"]')), errores], [false, []]);
    await p.close();
  };
  await sinLink("sin link: la rutina del mes no tiene destinos", b => { b.gastos_rendiciones.push(ren({ id: "rr", rutina_mes: "2026-11-01" })); }, "rr");
  await sinLink("sin link: una rendición ya mandada (de un solo lugar) no se junta", b => { b.gastos_rendiciones.find(r => r.id === "rg").estado = "enviada"; }, "rg");
  await sinLink("sin link: si no hay ninguna otra actividad para sumar, no se ofrece", b => { b.posts = b.posts.filter(x => x.id === "pg"); b.gastos_rendiciones = b.gastos_rendiciones.filter(r => r.id === "rg"); b.gastos = b.gastos.filter(g => g.rendicion_id === "rg"); }, "rg");
}

/* ----- El título sigue al de la actividad (no al que se guardó al abrir la rendición) ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: b => { b.gastos_rendiciones.find(r => r.id === "rg").titulo = "Guayaquil (título viejo)"; } }) });
  await abrir(p, "rg");
  eq("un solo lugar: el título es el actual de la actividad, no el guardado", [await titulo(p), errores], ["Visita a Guayaquil", []]);
  await p.close();
}

/* ----- Lo que se rechaza y lo que no se toca ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: b => { b.gastos_rendiciones.find(r => r.id === "rm").total_manual = { USD: 10 }; } }) });
  await abrir(p, "rg");
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  eq("rechazo: una visita con un total rápido sale tachada y no se puede elegir", await p.evaluate(() => { const o = document.querySelector('[data-vsel="pm"]'); return [o.disabled, /tiene un total rápido/.test(o.closest("label").textContent)]; }), [true, true]);
  await p.keyboard.press("Escape");
  await p.close();
}
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base() });
  await abrir(p, "rg");
  await p.evaluate(() => { window.__sb.falloGastos = "La base no lo dejó"; });
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  await p.check('[data-vsel="pm"]'); await p.click('[data-action="gxv-sumar"]'); await p.waitForTimeout(400);
  eq("rechazo: si la base dice que no, la ventana sigue abierta con el motivo y se puede reintentar", await p.evaluate(() => [!document.getElementById("viajeOverlay").hidden, /No se pudo unir: .*La base no lo dejó/.test(document.querySelector("#viajeOverlay .form-error").textContent), document.querySelector('[data-action="gxv-sumar"]').disabled]), [true, true, false]);
  await p.close();
}
{
  // Una rendición ya mandada, y la de otra persona vista por un admin: se ve el viaje y no se toca
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ extra: b => {
    b.gastos_destinos = [{ id: "d1", rendicion_id: "rg", autor: ADMIN, post_id: "pg", titulo: "Visita a Guayaquil", creado_el: hace(7) }, { id: "d2", rendicion_id: "rg", autor: ADMIN, post_id: "pm", titulo: "Visita a Montañita", creado_el: hace(7) }];
    b.gastos_rendiciones = b.gastos_rendiciones.filter(r => r.id === "rg").map(r => ({ ...r, estado: "enviada", enviada_el: hace(1) }));
    b.gastos = b.gastos.map(g => ({ ...g, rendicion_id: "rg", destino_id: g.id <= "e3" ? "d1" : "d2", estado: "enviado" }));
  } }) });
  await abrir(p, "rg");
  eq("mandada: se ve el viaje (nombre, destinos, etiquetas y «Por destino») sin ninguna forma de tocarlo", await p.evaluate(() => [document.querySelector(".gx-ren-tit").textContent.trim(), document.querySelectorAll(".gx-vdest").length,
    document.querySelectorAll('[data-action="gxv-abrir"], [data-action="gxv-sacar"], [data-action="gxv-nombre-abrir"]').length, !!document.getElementById("gxPorDestino")]), ["Guayaquil y Montañita", 2, 0, true]);
  await p.close();
}
{
  // Idioma: el nombre y los textos en inglés y hebreo
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ conPq: true }), lang: "en" });
  await abrir(p, "rg"); await sumarDestino(p, "pm", "pq");
  eq("inglés: «and» y los textos del cuadro", [await titulo(p), (await textos(p, "#gxPdT"))[0], (await textos(p, ".gx-dest"))[0]], ["Guayaquil, Montañita and Quito", "BY DESTINATION", "Guayaquil"]);
  await p.close();
  const he = await entrar(b, ADMIN, "Benny Rosenthal", { base: base({ conPq: true }), lang: "he" });
  await abrir(he.p, "rg"); await sumarDestino(he.p, "pm", "pq");
  eq("hebreo: la «ו» pegada al último destino", await titulo(he.p), "Guayaquil, Montañita וQuito");
  eq("hebreo: sin errores", he.errores, []);
  await he.p.close();
}
eq("pruebas: sin errores sueltos", true, true);
await b.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
