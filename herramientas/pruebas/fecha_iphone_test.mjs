/* ======================================================================
   El campo de fecha en el iPhone (30/11/2026)

   Lo mostró el usuario con una captura de su iPhone: la ventana de un gasto se corría de costado (los rótulos
   cortados a la izquierda: «CHA», «EN», «E QUÉ DESTINO?») aunque todo entraba a lo alto. La causa: Safari, en el
   iPhone, le impone `box-sizing: content-box` al campo de fecha del sistema mientras tenga su apariencia nativa,
   así que con `width: 100%` medía de más el relleno y el borde (~25 px) y empujaba la ventana. Chromium no lo hace,
   y por eso ninguna prueba lo veía: acá se IMITA lo del iPhone (a cada campo de fecha con apariencia de sistema se le
   pone content-box) y se controla que:
   - todos los campos de fecha de la app vengan sin la apariencia del sistema (el arreglo, en el CSS de arriba);
   - la ventana del gasto, en un viaje con varios destinos, no se corra de costado ni corte nada, en cuatro celulares
     (el de 320 px con letra ancha: ahí tampoco entraba «Tarjeta | Efectivo | Transferencia»), en hebreo y en claro;
   - los otros campos de fecha de Gastos (revisar en lista, el cambio de moneda, anotar en la cuenta) entren en su lugar.
   Con la app de verdad y el Supabase de mentira (app_de_mentira.mjs); todo inventado.
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, BASE, post, ciudad, tab, click, revisarRecortes } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

// Lo que hace Safari en el iPhone (WebKit, RenderThemeIOS): con la apariencia del sistema, el campo de fecha va en content-box.
const IPHONE = `(() => { const f = () => document.querySelectorAll('input[type=date]').forEach(i => { if(getComputedStyle(i).appearance !== 'none') i.style.boxSizing = 'content-box'; });
  new MutationObserver(f).observe(document, { subtree: true, childList: true }); document.addEventListener('DOMContentLoaded', f); })();`;

const hace = d => new Date(Date.now() - d * 86400000).toISOString();
const ren = o => ({ autor: ADMIN, post_id: null, rutina_mes: null, titulo: "", estado: "abierta", enviada_el: null, aprobada_el: null, aprobada_por: null,
  total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, historica: false, creada_el: hace(8), tocada_el: hace(8), ...o });
const gas = (id, rid, o) => ({ id, autor: ADMIN, rendicion_id: rid, fecha: "2026-11-22", concepto: "", tipo: null, moneda: "USD", monto: null, rendido_moneda: "USD", rendido_monto: null,
  pago: "persona", forma_pago: "tarjeta", tarjeta: "5555", factura: true, observaciones: "", estado: "confirmado", archivo: `gastos/${id}/c.png`, archivo_nombre: `${id}.png`,
  archivo_tipo: "image/png", archivo_hash: null, lectura: null, creado_el: hace(8), tocado_el: hace(8), ...o });
// Un viaje como el de la captura: dos visitas (Quito y Guayaquil) y tres gastos; el del medio, un pasaje de nombre largo.
// Con `tres`, también Montañita: «Todo el viaje | Quito | Guayaquil | Montañita» no entra a lo ancho de un celular.
const viaje = () => { const b = BASE();
  b.posts = [post({ id: "pq", title: "Visita a Quito", start: "2026-11-20", end: "2026-11-21", a: 0, scopes: [ciudad("Ecuador", "Quito")] }),
    post({ id: "pg", title: "Visita a Guayaquil", start: "2026-11-22", end: "2026-11-24", a: 0, scopes: [ciudad("Ecuador", "Guayaquil")] }),
    post({ id: "pm", title: "Visita a Montañita", start: "2026-11-25", end: "2026-11-27", a: 0, scopes: [ciudad("Ecuador", "Montañita")] }), ...b.posts.slice(0, 2)];
  b.gastos_rendiciones = [ren({ id: "rq", post_id: "pq", titulo: "Visita a Quito" }), ren({ id: "rg", post_id: "pg", titulo: "Visita a Guayaquil" })];
  b.gastos = [gas("e1", "rq", { concepto: "Hotel en Quito", tipo: "alojamiento", monto: 120, rendido_monto: 120 }),
    gas("e2", "rg", { concepto: "Pasaje de Guayaquil a Ciudad de Panamá", tipo: "pasaje", monto: 400, rendido_monto: 400 }),
    gas("e3", "rg", { concepto: "Taxi", tipo: "transporte", monto: 25, rendido_monto: 25 })];
  b.gastos_comentarios = []; b.gastos_cambios = []; b.gastos_movimientos = []; b.gastos_drive = []; b.gastos_destinos = [];
  return b; };

// Cada campo de fecha a la vista: si tiene la apariencia del sistema y si se sale de la caja que lo contiene.
const fechas = p => p.evaluate(() => [...document.querySelectorAll("input[type=date]")].filter(i => i.getBoundingClientRect().width > 0).map(i => {
  const r = i.getBoundingClientRect(), c = i.parentElement.getBoundingClientRect();
  return { id: i.id.replace(/_[^_]+_fecha$/, "_…_fecha"), apariencia: getComputedStyle(i).appearance, sale: Math.round(Math.max(r.right - c.right, c.left - r.left, 0)) };
}));
const corrida = p => p.evaluate(() => { const v = document.querySelector(".gx-ventana"); v.scrollLeft = 9999; return { sobra: v.scrollWidth - v.clientWidth, corrida: Math.abs(v.scrollLeft) }; });

const b = await abrirNavegador();

/* ----- La ventana del gasto de la captura, en el celular ----- */
for(const [nombre, opc] of [["iPhone (390)", { viewport: { width: 390, height: 700 }, dark: true }], ["iPhone chico (360)", { viewport: { width: 360, height: 640 } }],
    ["iPhone grande (430)", { viewport: { width: 430, height: 800 } }], ["iPhone en hebreo", { viewport: { width: 390, height: 700 }, lang: "he" }],
    // El más angosto, con una letra más ancha que la de este sandbox (como en barrido_variantes): ahí «Tarjeta | Efectivo | Transferencia» no entraba.
    ["iPhone SE (320), letra ancha", { viewport: { width: 320, height: 568 }, ancha: true }], ["iPhone SE (320) en portugués, letra ancha", { viewport: { width: 320, height: 568 }, lang: "pt", ancha: true }],
    // Tres destinos: los botones de «¿De qué destino?» no entran (en GitHub, con su letra, faltaban 11 px; en hebreo, 21) y la pregunta va como lista.
    ["iPhone (390), viaje de tres destinos, letra ancha", { viewport: { width: 390, height: 700 }, ancha: true, tres: true }],
    ["iPhone en hebreo, viaje de tres destinos, letra ancha", { viewport: { width: 390, height: 700 }, lang: "he", ancha: true, tres: true }]]){
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { base: viaje(), iniciar: IPHONE, ...opc });
  if(opc.ancha) await p.addStyleTag({ content: `*{ font-family:"DejaVu Sans", Verdana, monospace !important; }` });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-action="gastos-abrir-rendicion"][data-id="rq"]').click()); await p.waitForSelector(".gx-ren-tit"); await p.waitForTimeout(150);
  await p.click('[data-action="gxv-abrir"]'); await p.waitForSelector("#viajeOverlay:not([hidden])");
  await p.check('[data-vsel="pg"]'); if(opc.tres) await p.check('[data-vsel="pm"]');
  await p.click('[data-action="gxv-sumar"]'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.gx-filas .gx-fila[data-id="e2"]').click()); await p.waitForSelector("#gxDestinoDe"); await p.waitForTimeout(250);
  if(opc.tres || nombre === "iPhone (390)") eq(nombre + ": «¿De qué destino?» con botones si entran (el viaje de la captura) y como lista si no", await p.$eval("#gxDestinoDe", x => x.tagName), opc.tres ? "SELECT" : "DIV");
  eq(nombre + ": el campo de fecha viene sin la apariencia del sistema y entra en su lugar", await fechas(p), [{ id: "gxFecha", apariencia: "none", sale: 0 }]);
  eq(nombre + ": la ventana del gasto no se corre de costado (ni con el dedo)", await corrida(p), { sobra: 0, corrida: 0 });
  await p.evaluate(() => { document.querySelector(".gx-ventana").scrollLeft = 0; });
  eq(nombre + ": nada cortado en la ventana del gasto", (await revisarRecortes(p, nombre)).map(x => JSON.stringify(x).slice(0, 160)), []);
  eq(nombre + ": sin errores", errores, []);
  await p.close();
}

/* ----- Los otros campos de fecha de Gastos: revisar en lista, el cambio de moneda y anotar en la cuenta ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: { width: 390, height: 844 }, iniciar: IPHONE });
  const rendicion = async () => {
    await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = document.querySelector('[data-action="gastos-seccion"][data-key="rendir"]'); b && b.click(); }); await p.waitForTimeout(200);
    await p.evaluate(() => { const d = document.querySelector('[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]'); if(d) d.click(); else document.querySelector('[data-action="gastos-grupo"][data-id="ren_mvd"]').click(); });
    await p.waitForTimeout(150); await p.evaluate(() => { const d = document.querySelector('[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]'); d && d.click(); });
    await p.waitForSelector(".gx-ren-tit"); await p.waitForTimeout(150);
  };
  await rendicion();
  await p.evaluate(() => document.querySelector('[data-action="gastos-lista-abrir"]').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-action="gastos-lista-ver"]').click()); await p.waitForTimeout(200);   // las filas vienen plegadas
  eq("revisar en lista: cada fecha entra en su lugar", await fechas(p), [{ id: "gxL_…_fecha", apariencia: "none", sale: 0 }]);
  await click(p, '[data-action="gastos-lista-cerrar"]'); await p.waitForTimeout(200);
  await rendicion();
  await p.evaluate(() => document.querySelector('[data-action="gastos-cambio-abrir"]').click()); await p.waitForTimeout(250);
  eq("el cambio de moneda: la fecha entra en su lugar", await fechas(p), [{ id: "gxCam_fecha", apariencia: "none", sale: 0 }]);
  await tab(p, "gastos"); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-action="gastos-seccion"][data-key="cuenta"]').click()); await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelector('[data-action="gastos-mov-abrir"]').click()); await p.waitForTimeout(250);
  eq("anotar en la cuenta: la fecha entra en su lugar", await fechas(p), [{ id: "gxMov_fecha", apariencia: "none", sale: 0 }]);
  eq("las otras fechas de Gastos: sin errores", errores, []);
  await p.close();
}

await b.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
