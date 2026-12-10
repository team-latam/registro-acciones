/* ======================================================================
   Gastos: un comprobante que no termina de subir porque se corta la red (10/12/2026)

   El usuario subió una tanda desde el iPhone y uno falló con «no hay conexión a internet». El cartel solo ofrecía «Listo»:
   el archivo se perdía y había que buscarlo de nuevo. Peor: si la red se cortaba entre crear la fila y subir el archivo,
   la fila no se podía borrar (tampoco había red) y quedaba un gasto sin comprobante; volver a subir el mismo archivo decía
   «ya estaba cargado» y nunca lo completaba. Ahora:
   - un corte corto se reintenta solo (a los 2 y a los 5 segundos);
   - lo que no subió queda en el cartel con «Reintentar», que lo sube al mismo lugar;
   - el gasto que quedó a medias lo dice en su fila, y volver a subir el mismo archivo lo completa (también cuando la
     pantalla todavía no sabía de esa fila: la base contesta «ya existe» y se completa esa).
   Con la app de verdad y el Supabase de mentira (falloSubida y falloRed, en app_dom_test.mjs).
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import crypto from "node:crypto";
import { abrirNavegador, entrar, ADMIN, PERS, BASE } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const datos = () => {
  const base = BASE();
  const pref = base.app_config.find(c => c.key === "preferences");
  pref.value = { ...pref.value, gastos: { prendido: true } };
  return base;
};
const hasta = async (p, f, ms = 6000, ...a) => { const fin = Date.now() + ms; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.dormir(100); } return false; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const archivo = nombre => ({ name: nombre, mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.from(nombre)]) });
const gastosDe = (p, nombre) => p.evaluate(n => (window.__sb.tablas.gastos || []).filter(g => g.archivo_nombre === n).map(g => ({ archivo: !!g.archivo, rendicion: g.rendicion_id })), nombre);
const cartel = p => p.evaluate(() => { const c = document.querySelector(".gx-subida"); return c ? c.innerText.replace(/\s+/g, " ").trim() : ""; });
const botonesDelCartel = p => p.$$eval(".gx-subida button", l => l.map(x => x.textContent.trim()));
const subirMas = async (p, archivos) => {
  const [ch] = await Promise.all([p.waitForEvent("filechooser"), p.click('.gx-filas-acc [data-action="gastos-subir"]')]);
  await ch.setFiles(archivos);
};
const fallar = (p, f) => p.evaluate(f => { window.__sb.falloSubida = f.subida; window.__sb.falloRed = f.red; }, f);

const b = await abrirNavegador();
const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: 1280, height: 900 }, base: datos() });
await p.click('#tabs button[data-view="gastos"]'); await p.waitForSelector(".gastos-view");
// La rendición de la visita a Montevideo, con su «Subir más».
await p.click('[data-action="gastos-destino-abrir"]'); await p.waitForSelector("#gxDestino");
await p.selectOption("#gxDestino", "post:p9");
{
  const [ch] = await Promise.all([p.waitForEvent("filechooser"), p.click('[data-action="gastos-destino-elegir"]')]);
  await ch.setFiles(archivo("primero.png"));
}
eq("arranque: el primero sube a la visita a Montevideo", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "primero.png" && g.archivo)), true);
await hasta(p, () => !!document.querySelector(".gx-filas-acc") && !document.querySelector(".gx-subida"));

/* ---- 1. Un corte corto: se reintenta solo ---- */
await fallar(p, { subida: 1, red: null });
await subirMas(p, [archivo("corte-corto.png")]);
eq("corte corto: se reintenta solo y el archivo sube", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "corte-corto.png" && g.archivo), 9000), true);
eq("corte corto: falló una vez y anduvo al reintentar; un solo gasto", [await p.evaluate(() => window.__sb.subidasFallidas), await gastosDe(p, "corte-corto.png")], [1, [{ archivo: true, rendicion: "ren_mvd" }]]);
await hasta(p, () => !document.querySelector(".gx-subida-mal") && !(document.querySelector(".gx-subida") || {}).textContent?.includes("Subiendo"), 3000);
eq("corte corto: no queda ningún cartel de error", await p.evaluate(() => !!document.querySelector(".gx-subida-mal")), false);

/* ---- 2. Sin red un buen rato (y tampoco se puede borrar la fila): «Reintentar» ---- */
await fallar(p, { subida: true, red: ["delete"] });
await p.evaluate(() => { window.__sb.subidasFallidas = 0; });
await subirMas(p, [archivo("sin-red.png")]);
eq("sin red: después de los reintentos, el cartel dice que no subió", await hasta(p, () => !!document.querySelector(".gx-subida-mal"), 15000), true);
eq("sin red: se intentó tres veces (la primera y dos reintentos)", await p.evaluate(() => window.__sb.subidasFallidas), 3);
eq("sin red: el cartel nombra el archivo y el motivo", (await cartel(p)).includes("sin-red.png: no hay conexión a internet"), true);
eq("sin red: el cartel ofrece «Reintentar» y «Listo»", await botonesDelCartel(p), ["↻ Reintentar", "Listo"]);
eq("sin red: la fila no se pudo borrar y quedó sin el archivo", await gastosDe(p, "sin-red.png"), [{ archivo: false, rendicion: "ren_mvd" }]);
eq("sin red: su fila dice que el archivo no terminó de subir", await p.evaluate(() => [...document.querySelectorAll(".gx-fila")].some(f => /no terminó de subir/.test(f.textContent))), true);
await fallar(p, { subida: false, red: null });
eq("Reintentar: el botón responde", await p.click('[data-action="gastos-subida-reintentar"]', { timeout: 2500 }).then(() => true, () => false), true);
eq("Reintentar: con la red de vuelta, el archivo sube", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "sin-red.png" && g.archivo), 9000), true);
eq("Reintentar: completa el MISMO gasto (no hay otro)", await gastosDe(p, "sin-red.png"), [{ archivo: true, rendicion: "ren_mvd" }]);
await hasta(p, () => !document.querySelector(".gx-subida-mal"), 3000);
eq("Reintentar: no queda el cartel de error ni el aviso en la fila", await p.evaluate(() => [!!document.querySelector(".gx-subida-mal"), [...document.querySelectorAll(".gx-fila")].some(f => /no terminó de subir/.test(f.textContent))]), [false, false]);

/* ---- 3. Se cerró el cartel: volver a subir el mismo archivo completa el gasto a medias ---- */
await fallar(p, { subida: true, red: ["delete"] });
await subirMas(p, [archivo("de-nuevo.png")]);
eq("de nuevo: no subió", await hasta(p, () => !!document.querySelector(".gx-subida-mal"), 15000), true);
await p.click('[data-action="gastos-subida-cerrar"]');
await fallar(p, { subida: false, red: null });
await subirMas(p, [archivo("de-nuevo.png")]);
eq("de nuevo: subir el mismo archivo lo completa", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "de-nuevo.png" && g.archivo), 9000), true);
eq("de nuevo: el mismo gasto, sin otro", await gastosDe(p, "de-nuevo.png"), [{ archivo: true, rendicion: "ren_mvd" }]);
eq("de nuevo: no dice «ya estaba cargado»", /ya estaba/i.test(await p.evaluate(() => document.body.innerText)), false);

/* ---- 4. La pantalla no sabía de la fila a medias: la base dice «ya existe» y se completa esa ---- */
{
  const f = archivo("no-sabia.png");
  const hash = crypto.createHash("sha256").update(f.buffer).digest("hex");
  // La fila se creó (el pedido llegó) pero la respuesta se perdió: está en la base y no en la pantalla.
  await p.evaluate(h => { window.__sb.tablas.gastos.push({ id: "gx_amedias", autor: "benny@team-latam.com", rendicion_id: "ren_mvd", fecha: null, concepto: "", tipo: null, moneda: "USD", monto: null,
    rendido_moneda: "USD", rendido_monto: null, pago: "persona", forma_pago: null, tarjeta: null, factura: true, observaciones: "", estado: "borrador", archivo: null,
    archivo_nombre: "no-sabia.png", archivo_tipo: "image/jpeg", archivo_hash: h, lectura: null, creado_el: new Date().toISOString(), tocado_el: new Date().toISOString() }); }, hash);
  await subirMas(p, [f]);
  eq("no sabía: se completa la fila que ya estaba en la base", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.id === "gx_amedias" && g.archivo), 9000), true);
  eq("no sabía: un solo gasto con ese archivo", (await gastosDe(p, "no-sabia.png")).length, 1);
}

/* ---- 5. Lo que de verdad ya estaba cargado sigue diciéndose así ---- */
await subirMas(p, [archivo("primero.png")]);
eq("repetido: un archivo ya cargado (con su comprobante) sigue siendo «ya estaba cargado»", await hasta(p, () => /ya estaba cargado/i.test(document.body.innerText), 6000), true);
eq("repetido: y no se crea otro gasto", (await gastosDe(p, "primero.png")).length, 1);

eq("sin errores de página", errores.filter(e => !/No se pudo subir un comprobante/.test(e)), []);
await b.close();
console.log(`\n${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
