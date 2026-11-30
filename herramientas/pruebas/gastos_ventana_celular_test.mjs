/* ======================================================================
   La ventana del gasto en el celular: pasar de un gasto a otro y el nombre largo (30/11/2026)

   El usuario, con una captura de su iPhone: «no me da la posibilidad de moverme al siguiente gasto». En la compu
   las flechas están a los costados de la ventana; en el celular no tienen lugar y se escondían, y solo quedaba
   «2 de 3». Entre dos maquetas eligió la «B»: abajo, sobre «Borrar» y «Guardar», «‹ Anterior · 2 de 3 ·
   Siguiente ›». También pidió poder pasar deslizando el dedo (como en el visor de fotos) y que el nombre largo
   del gasto se lea entero, en dos renglones («Pasaje de Guayaquil a Ciudad d…»). Acá:
   - la fila de abajo: qué dice, que se toca fácil (44 px), que en el primero y el último no anda la flecha que no
     va a ningún lado, que pasa sin cerrar y deja el foco en la flecha, y que en la compu no aparece;
   - deslizar: a la izquierda el siguiente, a la derecha el anterior (en hebreo, al revés); un gesto hacia abajo
     no hace nada; con algo cambiado, pregunta antes;
   - el nombre: un renglón si entra, dos si es largo; Enter no lo parte y lo pegado con renglones queda en uno.
   Con la app de verdad y el Supabase de mentira (app_de_mentira.mjs); todo inventado.
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, tab, revisarRecortes } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };
const hasta = async (p, f, ...a) => { const fin = Date.now() + 5000; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.waitForTimeout(60); } return false; };

// Abre la rendición de Montevideo (tres gastos: el taxi, el hotel y la cena) y el primero.
const abrirPrimero = async p => {
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.querySelector('[data-action="gastos-seccion"][data-key="rendir"]'); b && b.click(); }); await p.waitForTimeout(150);
  await p.evaluate(() => { const d = document.querySelector('[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]'); if(d) d.click(); else document.querySelector('[data-action="gastos-grupo"][data-id="ren_mvd"]').click(); });
  await p.waitForTimeout(150); await p.evaluate(() => { const d = document.querySelector('[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]'); d && d.click(); });
  await p.waitForSelector(".gx-ren-tit"); await p.waitForTimeout(150);
  await p.evaluate(() => document.querySelector('[data-action="gasto-abrir"][data-id="gx1"]').click()); await p.waitForSelector("#gastoOverlay:not([hidden])"); await p.waitForTimeout(200);
};
// La fila de abajo, como se ve: los textos, qué flecha anda, y el «2 de 3» de arriba (escondido en el celular).
const fila = p => p.evaluate(() => {
  const n = document.querySelector("#gastoBody .gx-nav-cel"), vis = e => !!e && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0;
  return { ve: vis(n), textos: n ? [...n.children].map(x => x.textContent.trim()) : [], ant: n && document.getElementById("gxCelAnt").disabled, sig: n && document.getElementById("gxCelSig").disabled,
    arriba: vis(document.querySelector(".gx-cabecera .gx-contador")), costados: vis(document.getElementById("gastoSig")) };
});
const concepto = p => p.evaluate(() => { const x = document.getElementById("gxConcepto"); return x.value ?? x.textContent; });
const contador = p => p.evaluate(() => document.querySelector("#gastoBody .gx-nav-cel .gx-contador").textContent);
// Un gesto con el dedo sobre la ventana: dx de costado y dy hacia abajo, rápido (como el visor de fotos, app_dom_test).
const deslizar = (p, dx, dy = 0) => p.evaluate(([dx, dy]) => {
  const t = document.querySelector("#gastoBody .gx-comp") || document.querySelector("#gastoBody .gx-ventana");
  const toque = (x, y) => new Touch({ identifier: 1, target: t, clientX: x, clientY: y });
  t.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [toque(200, 300)], changedTouches: [toque(200, 300)] }));
  t.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [toque(200 + dx, 300 + dy)] }));
}, [dx, dy]);

const b = await abrirNavegador();

/* ----- En el celular: la fila de abajo y deslizar ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: { width: 390, height: 844 } });
  await abrirPrimero(p);
  eq("abajo, «Anterior · 1 de 3 · Siguiente»; en el primero, «Anterior» no anda; el «1 de 3» de arriba y las flechas de los costados no se ven",
    await fila(p), { ve: true, textos: ["Anterior", "1 de 3", "Siguiente"], ant: true, sig: false, arriba: false, costados: false });
  eq("la fila va arriba de «Borrar» y «Guardar», y sus botones miden 44 px de alto o más", await p.evaluate(() => {
    const n = document.querySelector("#gastoBody .gx-nav-cel").getBoundingClientRect(), bt = document.querySelector("#gastoBody .gx-botones").getBoundingClientRect();
    return [n.bottom <= bt.top + 1, ["gxCelAnt", "gxCelSig"].every(id => document.getElementById(id).getBoundingClientRect().height >= 44)]; }), [true, true]);
  eq("«Siguiente» dice a cuál lleva (para el lector de pantalla)", await p.$eval("#gxCelSig", e => e.getAttribute("aria-label")), "Gasto siguiente: Hotel Rambla, dos noches");
  eq("nada cortado ni corrido de costado", (await revisarRecortes(p, "celular")).map(x => JSON.stringify(x).slice(0, 160)), []);
  await p.click("#gxCelSig");
  eq("«Siguiente» pasa al hotel sin cerrar, y el foco sigue en «Siguiente»", [await concepto(p), await contador(p), await p.evaluate(() => [!document.getElementById("gastoOverlay").hidden, document.activeElement.id])],
    ["Hotel Rambla, dos noches", "2 de 3", [true, "gxCelSig"]]);
  await deslizar(p, -120);
  eq("deslizar el dedo a la izquierda pasa al siguiente; en el último, «Siguiente» no anda", [await concepto(p), (await fila(p)).sig], ["Cena con los directores", true]);
  await deslizar(p, 120);
  eq("a la derecha, al anterior", await concepto(p), "Hotel Rambla, dos noches");
  await deslizar(p, -20, 200);
  eq("un gesto hacia abajo (para desplazar la ventana) no pasa de gasto", await concepto(p), "Hotel Rambla, dos noches");
  await deslizar(p, -30);
  eq("ni uno de costado muy corto", await concepto(p), "Hotel Rambla, dos noches");
  await p.fill("#gxConcepto", "Hotel Rambla, tres noches");
  await deslizar(p, -120);
  eq("con algo cambiado, pregunta antes de pasar", await p.$eval("#confirmMessage", e => e.textContent).catch(() => ""), "¿Pasar al gasto siguiente sin guardar lo que cambiaste?");
  await p.click("#confirmCancel"); await p.waitForTimeout(150);
  eq("…y si no, se queda con lo escrito", await concepto(p), "Hotel Rambla, tres noches");
  await p.click("#gxCelAnt"); await p.click("#confirmOk");
  eq("…o pasa sin guardar (con «Anterior»)", await hasta(p, () => document.getElementById("gxConcepto").value === "Taxi al aeropuerto"), true);
  eq("sin errores", errores, []);
  await p.close();
}

/* ----- En hebreo: las palabras y deslizar al revés ----- */
{
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: { width: 390, height: 844 }, lang: "he" });
  await abrirPrimero(p);
  eq("en hebreo: «הקודמת · 1 מתוך 3 · הבאה», «הקודמת» a la derecha (de derecha a izquierda)", [(await fila(p)).textos, await p.evaluate(() =>
    document.getElementById("gxCelAnt").getBoundingClientRect().left > document.getElementById("gxCelSig").getBoundingClientRect().left)], [["הקודמת", "1 מתוך 3", "הבאה"], true]);
  await deslizar(p, 120);
  eq("en hebreo, deslizar a la derecha pasa al siguiente", await concepto(p), "Hotel Rambla, dos noches");
  eq("nada cortado", (await revisarRecortes(p, "hebreo")).map(x => JSON.stringify(x).slice(0, 160)), []);
  eq("en hebreo: sin errores", errores, []);
  await p.close();
}

/* ----- El nombre largo, entero ----- */
for(const [nombre, vp] of [["celular", { width: 390, height: 844 }], ["compu", { width: 1280, height: 900 }]]){
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: vp });
  await abrirPrimero(p);
  const alto = () => p.$eval("#gxConcepto", e => e.getBoundingClientRect().height);
  const unRenglon = await alto();
  eq(nombre + ": un nombre corto ocupa un renglón (mide lo de un campo común)", unRenglon >= 38 && unRenglon <= 52, true);
  const largo = "Pasaje de Guayaquil a Ciudad de Panamá, ida y vuelta, con la valija despachada y el cambio de fecha";
  await p.fill("#gxConcepto", largo);
  eq(nombre + ": uno largo baja a los renglones que necesite y se lee entero, sin barra", await p.$eval("#gxConcepto", (e, uno) => [e.scrollHeight <= e.clientHeight + 1, e.getBoundingClientRect().height >= uno + 18], unRenglon), [true, true]);
  await p.focus("#gxConcepto"); await p.keyboard.press("End"); await p.keyboard.press("Enter");
  eq(nombre + ": Enter no lo parte en dos", await concepto(p), largo);
  await p.evaluate(() => { const x = document.getElementById("gxConcepto"); x.value = "Taxi\nal aeropuerto"; x.dispatchEvent(new Event("input", { bubbles: true })); });
  eq(nombre + ": lo pegado con renglones queda en uno", await concepto(p), "Taxi al aeropuerto");
  eq(nombre + ": …y vuelve a un renglón", Math.abs(await alto() - unRenglon) <= 1, true);
  if(nombre === "compu"){
    eq("compu: la fila de abajo no aparece (las flechas van a los costados)", await fila(p).then(f => [f.ve, f.costados, f.arriba]), [false, true, true]);
    eq("compu: el estado y el concepto siguen en la misma fila", await p.evaluate(() => { const a = document.querySelector(".gx-cabecera .gx-chip").getBoundingClientRect(), c = document.getElementById("gxConcepto").getBoundingClientRect();
      return Math.abs((a.top + a.bottom) / 2 - (c.top + c.bottom) / 2) < 6 && c.left > a.right; }), true);
  }
  await p.click('[data-action="gasto-guardar"][data-confirmar="0"]').catch(() => p.click('[data-action="gasto-guardar"][data-confirmar="1"]'));
  eq(nombre + ": se guarda en un renglón", await hasta(p, () => (window.__sb.tablas.gastos || []).find(g => g.id === "gx1").concepto === "Taxi al aeropuerto"), true);
  eq(nombre + ": sin errores", errores, []);
  await p.close();
}

await b.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
