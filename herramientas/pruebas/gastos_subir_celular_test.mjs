/* ======================================================================
   Gastos: UN solo botón «Subir comprobantes» en el celular (29/11/2026)

   Lo pidió el usuario mirando cómo lo resuelven Claude y Google Traductor: en vez de «Sacar una foto» y «Elegir los archivos» por separado, un botón.
   - iPhone y iPad: el botón abre directo el selector del teléfono, que ya trae Fototeca, Tomar foto y Elegir archivo (y Google Drive en Chrome).
   - Android: ese selector NO ofrece la cámara cuando acepta PDF, así que el botón abre una hoja nuestra: Sacar una foto / Elegir fotos / Archivos y PDF.
   - Compu: como siempre, el selector de archivos.
   Se prueba con la app de verdad y el Supabase de mentira, imitando los teléfonos (pantalla, sistema y toque) y mirando que nada se desborde, se corte ni quede
   fuera de la pantalla: tres iPhone, un iPad, cuatro Android, en horizontal, en hebreo y en oscuro. (Safari y el Android de verdad se prueban a mano.)
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, PERS, BASE } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const datos = () => {
  const base = BASE();
  const pref = base.app_config.find(c => c.key === "preferences");
  pref.value = { ...pref.value, gastos: { prendido: true } };
  return base;
};
const hasta = async (p, f, ...a) => { const fin = Date.now() + 6000; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.waitForTimeout(100); } return false; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const otra = txt => Buffer.concat([PNG, Buffer.from(txt)]);

const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
// Un iPad con «sitio de escritorio» dice ser una Mac: se lo reconoce porque una Mac no tiene pantalla táctil.
const UA_IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const COMO_IPAD = `Object.defineProperty(navigator, "platform", { get: () => "MacIntel" }); Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 });`;

const b = await abrirNavegador();

// A Gastos, por la vía de cada pantalla.
async function irAGastos(p, celu){
  if(celu){
    await p.evaluate(() => document.querySelector('.bn-item[data-action="toggle-more-menu"]').click()); await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector('.bn-sheet-item[data-view="gastos"]').click());
  } else await p.click('#tabs button[data-view="gastos"]');
  await p.waitForSelector(".gastos-view"); await p.waitForTimeout(200);
}
const abrirPregunta = async p => { await p.click('[data-action="gastos-destino-abrir"]'); await p.waitForSelector("#gxDestino"); await p.waitForSelector(".gx-destino .gx-acciones button"); };
const botonesDelCuadro = p => p.$$eval(".gx-destino .gx-acciones button", l => l.map(x => x.textContent.trim()));
const gastosSubidos = p => p.evaluate(() => (window.__sb.tablas.gastos || []).filter(g => g.archivo_nombre).map(g => ({ n: g.archivo_nombre, r: g.rendicion_id })));
const hojaVisible = p => p.evaluate(() => !document.getElementById("hojaOverlay").hidden);
const enfocado = p => p.evaluate(() => { const a = document.activeElement; return a ? (a.dataset.action || a.id || a.tagName) + (a.dataset.que ? ":" + a.dataset.que : "") : null; });

/* ---------------- Compu: no hay hoja ni botón de cámara, como siempre ---------------- */
{
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: 1280, height: 900 }, base: datos() });
  await irAGastos(p, false); await abrirPregunta(p);
  eq("compu: el cuadro tiene «Cancelar» y «Elegir los archivos» (sin cámara)", await botonesDelCuadro(p), ["Cancelar", "📎 Elegir los archivos"]);
  await p.selectOption("#gxDestino", "post:p9");
  const [ch] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-action="gastos-destino-elegir"]')]);
  eq("compu: abre el selector de archivos (varios, fotos y PDF), sin hoja", [ch.isMultiple(), await ch.element().evaluate(e => [e.id, e.accept]), await hojaVisible(p)], [true, ["gastosArchivos", "image/*,application/pdf"], false]);
  await ch.setFiles({ name: "ticket.png", mimeType: "image/png", buffer: PNG });
  eq("compu: el comprobante sube a la rendición elegida", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "ticket.png" && g.rendicion_id === "ren_mvd")), true);
  eq("compu: sin errores de página", errores, []);
  await p.close();
}

/* ---------------- iPhone y iPad: el botón abre directo el selector del teléfono ---------------- */
for(const [nombre, ancho, alto, ua, iniciar] of [["iPhone SE", 375, 667, UA_IPHONE], ["iPhone 13", 390, 844, UA_IPHONE], ["iPhone 15 Pro Max", 430, 932, UA_IPHONE], ["iPhone chico (320)", 320, 568, UA_IPHONE],
    ["iPad con sitio de escritorio", 700, 900, UA_IPAD, COMO_IPAD]]){
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: ancho, height: alto }, ua, escala: 3, iniciar, base: datos() });
  await irAGastos(p, true); await abrirPregunta(p);
  eq(`${nombre}: el teléfono imitado tiene pantalla táctil`, await p.evaluate(() => matchMedia("(pointer: coarse)").matches), true);
  eq(`${nombre}: el cuadro tiene un solo botón para subir (sin «Foto» ni «Archivos» aparte)`, await botonesDelCuadro(p), ["Cancelar", "📎 Subir comprobantes"]);
  eq(`${nombre}: hasta elegir de qué son, está apagado`, await p.$eval('[data-action="gastos-destino-elegir"]', e => e.disabled), true);
  await p.selectOption("#gxDestino", "post:p9");
  const [ch] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-action="gastos-destino-elegir"]')]);
  eq(`${nombre}: tocarlo abre el selector del teléfono (el normal: varios, fotos y PDF, sin forzar la cámara), sin hoja nuestra`,
    [ch.isMultiple(), await ch.element().evaluate(e => [e.id, e.accept, e.getAttribute("capture")]), await hojaVisible(p)], [true, ["gastosArchivos", "image/*,application/pdf", null], false]);
  await ch.setFiles([{ name: "uno.png", mimeType: "image/png", buffer: PNG }, { name: "dos.png", mimeType: "image/png", buffer: otra("dos") }]);
  eq(`${nombre}: los dos comprobantes suben a la rendición elegida`, await hasta(p, () => (window.__sb.tablas.gastos || []).filter(g => /^(uno|dos)\.png$/.test(g.archivo_nombre || "") && g.rendicion_id === "ren_mvd").length === 2), true);
  // Arriba de la lista de gastos: «Subir más», sin botón de cámara.
  await hasta(p, () => !!document.querySelector(".gx-filas-acc"));
  eq(`${nombre}: arriba de los gastos queda solo «Subir más»`, await p.$$eval(".gx-filas-acc [data-action]", l => l.map(x => x.textContent.trim())), ["📎 Subir más"]);
  const [ch2] = await Promise.all([p.waitForEvent("filechooser"), p.click('.gx-filas-acc [data-action="gastos-subir"]')]);
  eq(`${nombre}: «Subir más» abre el selector del teléfono, sin hoja`, [await ch2.element().evaluate(e => e.id), await hojaVisible(p)], ["gastosArchivos", false]);
  eq(`${nombre}: no se corre de costado y sin errores de página`, [await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), errores], [true, []]);
  await p.close();
}

/* ---------------- Android: la hoja ---------------- */
{
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: 412, height: 839 }, ua: UA_ANDROID, escala: 2.625, base: datos() });
  await irAGastos(p, true); await abrirPregunta(p);
  eq("Android: el cuadro tiene el mismo único botón", await botonesDelCuadro(p), ["Cancelar", "📎 Subir comprobantes"]);
  await p.selectOption("#gxDestino", "post:p9");
  await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila");
  eq("Android: tocarlo abre la hoja (y no un selector de archivos)", await hojaVisible(p), true);
  eq("la hoja es una ventana accesible, con título", await p.evaluate(() => { const d = document.querySelector("#hojaOverlay [role=dialog]"); return [d.getAttribute("aria-modal"), document.getElementById(d.getAttribute("aria-labelledby")).textContent.trim()]; }), ["true", "Subir comprobantes"]);
  eq("tiene tres opciones y «Cancelar», en este orden", await p.$$eval("#hojaBody button", l => l.map(x => x.innerText.replace(/\s+/g, " ").trim())),
    ["📷 Sacar una foto Abre la cámara", "🖼️ Elegir fotos De la galería, una o varias", "📄 Archivos y PDF De Drive o de tus archivos", "Cancelar"]);
  eq("el foco entra en la primera opción", await enfocado(p), "hoja-elegir:foto");
  eq("«¿De qué son…?» sigue ahí (todavía no se eligió cómo subir)", await p.evaluate(() => !!document.getElementById("gxDestino") && document.getElementById("gxDestino").value), "post:p9");
  // Tab no se escapa de la hoja.
  const recorrido = [];
  for(let i = 0; i < 5; i++){ await p.keyboard.press("Tab"); recorrido.push(await enfocado(p)); }
  eq("Tab recorre solo la hoja y vuelve a la primera opción", recorrido, ["hoja-elegir:fotos", "hoja-elegir:archivos", "hoja-cerrar", "hoja-elegir:foto", "hoja-elegir:fotos"]);
  await p.keyboard.press("Escape");
  eq("Escape la cierra, el foco vuelve al botón y la pregunta sigue", [await hojaVisible(p), await enfocado(p), await p.evaluate(() => !!document.getElementById("gxDestino"))], [false, "gastos-destino-elegir", true]);
  const yaSubidos = (await gastosSubidos(p)).length;
  await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila");
  await p.click('[data-action="hoja-cerrar"]');
  eq("«Cancelar» la cierra y no sube nada", [await hojaVisible(p), (await gastosSubidos(p)).length - yaSubidos], [false, 0]);
  await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila");
  await p.mouse.click(200, 40);
  eq("tocar el velo de arriba la cierra", await hojaVisible(p), false);

  // Sacar una foto: el campo de la cámara (una foto, cámara de atrás); recién ahí se va la pregunta y sube a la rendición elegida.
  await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila");
  const [cf] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-que="foto"]')]);
  eq("«Sacar una foto» abre el campo de la cámara: una sola foto, cámara de atrás", [cf.isMultiple(), await cf.element().evaluate(e => [e.id, e.accept, e.getAttribute("capture")])], [false, ["gastosFoto", "image/*", "environment"]]);
  eq("…y la hoja y la pregunta se van", [await hojaVisible(p), await p.evaluate(() => !!document.getElementById("gxDestino"))], [false, false]);
  await cf.setFiles({ name: "image.jpg", mimeType: "image/jpeg", buffer: PNG });
  eq("la foto sube como comprobante, con nombre que dice cuándo se sacó, a la rendición elegida", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => /^Foto \d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.\d{2}\.jpg$/.test(g.archivo_nombre || "") && g.rendicion_id === "ren_mvd")), true);
  await hasta(p, () => !!document.querySelector(".gx-filas-acc"));
  eq("arriba de los gastos queda «Subir más» (la cámara sale de la hoja)", await p.$$eval(".gx-filas-acc [data-action]", l => l.map(x => x.textContent.trim())), ["📎 Subir más"]);

  // Subir más → hoja → Elegir fotos (varias) → a la misma rendición, sin preguntar de nuevo.
  await hasta(p, () => !document.querySelector(".gx-subida") || !/Subiendo/.test(document.querySelector(".gx-subida").textContent));
  await p.click('.gx-filas-acc [data-action="gastos-subir"]'); await p.waitForSelector(".gx-hoja-fila");
  eq("«Subir más» también abre la hoja", await hojaVisible(p), true);
  const [cg] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-que="fotos"]')]);
  eq("«Elegir fotos»: la galería (solo imágenes, varias, sin forzar la cámara)", [cg.isMultiple(), await cg.element().evaluate(e => [e.id, e.accept, e.getAttribute("capture")])], [true, ["gastosArchivos", "image/*", null]]);
  await cg.setFiles([{ name: "g1.png", mimeType: "image/png", buffer: otra("g1") }, { name: "g2.png", mimeType: "image/png", buffer: otra("g2") }]);
  eq("las dos fotos de la galería van a la misma rendición", await hasta(p, () => (window.__sb.tablas.gastos || []).filter(g => /^g[12]\.png$/.test(g.archivo_nombre || "") && g.rendicion_id === "ren_mvd").length === 2), true);
  await hasta(p, () => !document.querySelector(".gx-subida") || !/Subiendo/.test(document.querySelector(".gx-subida").textContent));

  // Archivos y PDF: vuelve a aceptar fotos y PDF (el campo se había achicado a solo imágenes).
  await p.click('.gx-filas-acc [data-action="gastos-subir"]'); await p.waitForSelector(".gx-hoja-fila");
  const [ca] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-que="archivos"]')]);
  eq("«Archivos y PDF»: fotos y PDF, varios (aunque antes se haya elegido solo fotos)", [ca.isMultiple(), await ca.element().evaluate(e => [e.id, e.accept])], [true, ["gastosArchivos", "image/*,application/pdf"]]);
  await ca.setFiles({ name: "factura.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%fake\n") });
  eq("el PDF sube a la misma rendición", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "factura.pdf" && g.rendicion_id === "ren_mvd")), true);
  eq("sin errores de página", errores, []);
  await p.close();
}
{
  // Mientras algo se está subiendo, tocar «Subir» no abre nada (no se pisa lo que está en marcha).
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: 412, height: 839 }, ua: UA_ANDROID, base: datos() });
  await irAGastos(p, true);
  await p.click('[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]'); await p.waitForSelector(".gx-filas-acc");
  await p.evaluate(() => { window.__sb.demoraDe = { gastos: 1500 }; });
  await p.click('.gx-filas-acc [data-action="gastos-subir"]'); await p.waitForSelector(".gx-hoja-fila");
  const [c1] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-que="archivos"]')]);
  await c1.setFiles({ name: "lento.png", mimeType: "image/png", buffer: otra("lento") });
  await hasta(p, () => document.querySelector(".gx-subida") && /Subiendo/.test(document.querySelector(".gx-subida").textContent));
  await p.evaluate(() => document.querySelector('[data-action="gastos-subir"]').click());
  eq("subiendo, tocar «Subir» no abre la hoja", await hojaVisible(p), false);
  eq("sin errores de página", errores, []);
  await p.close();
}

/* ---------------- La hoja y el cuadro, en cada tamaño: nada se desborda, se corta ni queda fuera de pantalla ---------------- */
const TAMANOS = [["Android plegable cerrado (280)", 280, 653], ["Android chico (320)", 320, 658], ["Android (360)", 360, 740], ["Pixel 7 (412)", 412, 839], ["Android grande (480)", 480, 900],
  ["Android horizontal", 740, 360], ["Android horizontal bajo", 640, 320]];
// El cuadro «¿De qué son…?»: sus botones en la misma fila (o, en una pantalla tan angosta que no entran, cada uno en su fila: nunca cortados ni fuera de la tarjeta).
const medirCuadro = p => p.evaluate(() => {
  const c = document.querySelector(".gx-destino").getBoundingClientRect(), nodos = [...document.querySelectorAll(".gx-destino .gx-acciones button")], bs = nodos.map(x => x.getBoundingClientRect());
  const solapan = (a, z) => a.top < z.bottom - 1 && z.top < a.bottom - 1;
  return { n: bs.length, enFila: bs.every(a => bs.every(z => solapan(a, z))), apiladas: bs.every((a, i) => bs.every((z, j) => i === j || !solapan(a, z))),
    adentro: bs.every(r => r.left >= c.left - 1 && r.right <= c.right + 1), sinRecorte: nodos.every(x => x.scrollWidth <= x.clientWidth + 1), sinDesborde: document.documentElement.scrollWidth <= innerWidth + 1 };
});
const cuadroBien = (m, ancho) => ({ n: m.n, ok: m.n === 2 && (m.enFila || (ancho < 360 && m.apiladas)), adentro: m.adentro, sinRecorte: m.sinRecorte, sinDesborde: m.sinDesborde });
const medirHoja = p => p.evaluate(() => {
  const h = document.querySelector(".gx-hoja"), r = h.getBoundingClientRect(), hijos = [...h.querySelectorAll(".gx-hoja-fila, .btn-secondary")];
  const cancelar = h.querySelector(".btn-secondary"), cr = () => cancelar.getBoundingClientRect();
  const hojaEntra = h.scrollHeight <= h.clientHeight + 1;
  if(!hojaEntra) h.scrollTop = h.scrollHeight;                 // si no entra entera, se desliza: lo de abajo tiene que poder alcanzarse
  return {
    dentro: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5,
    alBorde: Math.abs(r.bottom - innerHeight) <= 1,
    filasAdentro: hijos.every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; }),
    sinRecorte: hijos.every(x => x.scrollWidth <= x.clientWidth + 1),
    sinDesborde: document.documentElement.scrollWidth <= innerWidth + 1,
    tocables: hijos.every(x => x.getBoundingClientRect().height >= 44),
    cancelarAlcanzable: cr().bottom <= innerHeight + 0.5 && cr().top >= -0.5,
    deslizaSiNoEntra: hojaEntra || getComputedStyle(h).overflowY === "auto",
    iconoX: h.querySelector(".gx-hoja-ico").getBoundingClientRect().left, textoX: h.querySelector(".gx-hoja-txt").getBoundingClientRect().left,
    fondo: getComputedStyle(h).backgroundColor, ancho: Math.round(r.width), alto: Math.round(r.height),
  };
});
for(const [lang, hebreo] of [["es", false], ["en", false], ["pt", false], ["he", true]]){
  for(const [nombre, ancho, alto] of TAMANOS){
    const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: ancho, height: alto }, ua: UA_ANDROID, lang, escala: 2, base: datos() });
    await irAGastos(p, true); await abrirPregunta(p);
    eq(`${lang} ${nombre}: el cuadro «¿De qué son…?» tiene sus dos botones en una fila${ancho < 360 ? " (o, si no entran, cada uno en la suya)" : ""}, adentro de la tarjeta, sin recortes y sin correr la pantalla`,
      await medirCuadro(p).then(m => cuadroBien(m, ancho)), { n: 2, ok: true, adentro: true, sinRecorte: true, sinDesborde: true });
    await p.selectOption("#gxDestino", "post:p9");
    await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila"); await p.waitForTimeout(200);
    const m = await medirHoja(p);
    eq(`${lang} ${nombre}: la hoja entra en la pantalla, pegada abajo (${m.ancho}×${m.alto})`, [m.dentro, m.alBorde], [true, true]);
    eq(`${lang} ${nombre}: nada se sale de la hoja, ni se corta, ni corre la pantalla`, [m.filasAdentro, m.sinRecorte, m.sinDesborde], [true, true, true]);
    eq(`${lang} ${nombre}: cada opción se toca bien (44 px o más), «Cancelar» se alcanza y, si la hoja no entra, se desliza`, [m.tocables, m.cancelarAlcanzable, m.deslizaSiNoEntra], [true, true, true]);
    eq(`${lang} ${nombre}: el ícono va al comienzo de la línea (a la ${hebreo ? "derecha, en hebreo" : "izquierda"})`, hebreo ? m.iconoX > m.textoX : m.iconoX < m.textoX, true);
    eq(`${lang} ${nombre}: sin errores de página`, errores, []);
    await p.close();
  }
}
for(const [nombre, ancho, alto] of [["Android (360)", 360, 740], ["Android horizontal bajo", 640, 320]]){
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: ancho, height: alto }, ua: UA_ANDROID, dark: true, base: datos() });
  await irAGastos(p, true); await abrirPregunta(p);
  await p.selectOption("#gxDestino", "post:p9");
  await p.click('[data-action="gastos-destino-elegir"]'); await p.waitForSelector(".gx-hoja-fila"); await p.waitForTimeout(200);
  const m = await medirHoja(p);
  eq(`oscuro ${nombre}: la hoja toma el fondo oscuro de las tarjetas (no queda blanca)`, m.fondo, "rgb(16, 43, 46)");
  eq(`oscuro ${nombre}: entra y se alcanza todo`, [m.dentro, m.filasAdentro, m.cancelarAlcanzable], [true, true, true]);
  eq(`oscuro ${nombre}: sin errores de página`, errores, []);
  await p.close();
}

/* ---------------- iPhone en cada tamaño e idioma: el cuadro con un solo botón no se desborda ---------------- */
for(const [lang] of [["es"], ["en"], ["pt"], ["he"]]){
  for(const [nombre, ancho, alto] of [["iPhone chico (320)", 320, 568], ["iPhone SE", 375, 667], ["iPhone 13", 390, 844], ["iPhone 15 Pro Max", 430, 932], ["iPhone horizontal", 740, 360]]){
    const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: ancho, height: alto }, ua: UA_IPHONE, lang, escala: 3, base: datos() });
    await irAGastos(p, true); await abrirPregunta(p);
    eq(`${lang} ${nombre}: dos botones en una fila${ancho < 360 ? " (o, si no entran, cada uno en la suya)" : ""}, adentro de la tarjeta, sin recortes y sin correr la pantalla`,
      await medirCuadro(p).then(m => cuadroBien(m, ancho)), { n: 2, ok: true, adentro: true, sinRecorte: true, sinDesborde: true });
    eq(`${lang} ${nombre}: nunca aparece la hoja nuestra`, [await hojaVisible(p), errores], [false, []]);
    await p.close();
  }
}

await b.close();
console.log(`\n${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
