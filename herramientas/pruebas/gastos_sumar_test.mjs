/* ======================================================================
   Gastos: sumarle un comprobante a una rendición que ya está en revisión (16/12/2026)

   El usuario mandó la rendición de un viaje a revisión y después se dio cuenta de que le faltaba un comprobante. Hasta
   acá, una rendición en revisión no se tocaba: había que pedir que se la devolvieran o esperar a que la aprobaran y
   reabrirla. Lo que pidió: poder agregarlo antes de que la aprueben, sin que salga de revisión. Ahora:
   - en la suya, en revisión, está «📎 Sumar un comprobante»: se sube, se revisa y confirma como siempre, y «Sumar a la
     revisión» lo pasa a la revisión (gastos_rendicion_sumar, 27-gastos.sql). La rendición sigue en revisión;
   - a quien revisa le llega el aviso, y el gasto sumado lleva la marca «🆕 Sumado el…»;
   - mientras la persona lo está cargando, quien revisa no lo ve y no puede aprobar: la barra dice que se está sumando;
   - lo observado de esa rendición (que la persona todavía no ve, D18) no aparece en la lista para confirmar.
   Con la app de verdad y el Supabase de mentira (gastos_rendicion_sumar en app_dom_test.mjs). Datos inventados.
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, PERS, BASE } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const ANA = PERS[1];
const datos = (cambiar) => {
  const base = BASE();
  const pref = base.app_config.find(c => c.key === "preferences");
  pref.value = { ...pref.value, gastos: { prendido: true } };
  if(cambiar) cambiar(base);
  return base;
};
const hasta = async (p, f, ms = 6000, ...a) => { const fin = Date.now() + ms; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.dormir(100); } return false; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const archivo = nombre => ({ name: nombre, mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.from(nombre)]) });
const barra = p => p.evaluate(() => { const b = document.querySelector(".gastos-view .gx-paso"); return b ? b.innerText.replace(/\s+/g, " ").trim() : ""; });
const filas = p => p.$$eval(".gastos-view .gx-fila", l => l.map(x => x.innerText.replace(/\s+/g, " ").trim()));
const rpcs = (p, nombre) => p.evaluate(n => window.__sb.rpc.filter(x => x[0] === n).map(x => x[1]), nombre);
const gasto = (p, nombre) => p.evaluate(n => { const g = (window.__sb.tablas.gastos || []).find(x => x.archivo_nombre === n); return g ? { estado: g.estado, rendicion: g.rendicion_id, sumado: !!g.sumado_el } : null; }, nombre);
async function abrirRendicion(p, id){
  await p.click('#tabs button[data-view="gastos"]'); await p.waitForSelector(".gastos-view");
  await p.click('[data-action="gastos-seccion"][data-key="rendiciones"]');
  await hasta(p, id => !!document.querySelector(`[data-action="gastos-abrir-rendicion"][data-id="${id}"], [data-action="gastos-grupo"][data-id="${id}"]`), 4000, id);
  if(await p.$(`[data-action="gastos-grupo"][data-id="${id}"]`)) await p.click(`[data-action="gastos-grupo"][data-id="${id}"]`);
  await p.click(`[data-action="gastos-abrir-rendicion"][data-id="${id}"]`);
  await p.waitForSelector(".gx-camino");
}

const b = await abrirNavegador();

/* ---- 1. Ana, con su rendición en revisión: suma el comprobante que le faltaba ---- */
{
  const { p, errores } = await entrar(b, ANA.email, ANA.name, { viewport: { width: 1280, height: 900 }, base: datos() });
  const avisos = [];
  p.on("request", r => { if(r.url().includes("/functions/v1/avisar")) avisos.push(r.postData()); });
  await abrirRendicion(p, "ren_ana");
  eq("en revisión: la barra dice que la mandó, sin botón", [/^La mandaste el \d/.test(await barra(p)), await p.$$eval(".gastos-view .gx-paso button", l => l.length)], [true, 0]);
  const link = await p.$('.gx-filas-acc [data-action="gastos-subir"]');
  eq("en revisión: arriba de la lista está «📎 Sumar un comprobante»", link ? (await link.textContent()).trim() : null, "📎 Sumar un comprobante");
  try{
    const [ch] = await Promise.all([p.waitForEvent("filechooser", { timeout: 4000 }), p.click('.gx-filas-acc [data-action="gastos-subir"]', { timeout: 4000 })]);
    await ch.setFiles(archivo("cafe-olvidado.png"));
  }catch(err){ console.log("   (no se pudo elegir el archivo: " + err.message.split("\n")[0] + ")"); }
  eq("sumar: el comprobante sube a la misma rendición, como borrador", await hasta(p, () => (window.__sb.tablas.gastos || []).some(g => g.archivo_nombre === "cafe-olvidado.png" && g.archivo), 8000)
    && await gasto(p, "cafe-olvidado.png"), { estado: "borrador", rendicion: "ren_ana", sumado: false });
  await hasta(p, () => !document.querySelector(".gx-subida"), 8000);
  eq("sumar: la rendición sigue en revisión", await p.evaluate(() => window.__sb.tablas.gastos_rendiciones.find(r => r.id === "ren_ana").estado), "enviada");
  eq("sumar: la barra pide confirmarlo y avisa que después se suma", await hasta(p, () => /Falta confirmar 1 gasto/.test(document.querySelector(".gastos-view .gx-paso")?.innerText || "")) && await barra(p),
    "Falta confirmar 1 gasto Después lo sumás a la revisión. ✏️ Revisar y confirmar");
  // Revisar y confirmar: en la lista está solo lo nuevo (no lo que ya está en revisión).
  await p.click('.gastos-view .gx-paso [data-action="gastos-lista-abrir"]', { timeout: 4000 }).catch(() => {});
  await p.waitForSelector(".gx-lfila", { timeout: 4000 }).catch(() => {});
  eq("lista: muestra solo el comprobante nuevo", await p.evaluate(() => document.querySelectorAll(".gx-lfila").length), 1);
  await p.evaluate(() => {
    const g = window.__sb.tablas.gastos.find(x => x.archivo_nombre === "cafe-olvidado.png");
    if(!g) return;
    Object.assign(g, { estado: "confirmado", fecha: "2026-11-30", concepto: "Café en el aeropuerto", tipo: "comida", moneda: "USD", monto: 4.5 });
    window.__sb.emitir("gastos", "UPDATE", g);
  });
  await p.click('[data-action="gastos-lista-cerrar"]').catch(() => {});
  eq("confirmado: la barra ofrece «Sumar a la revisión» y dice que sigue en revisión",
    await hasta(p, () => !!document.querySelector('.gastos-view .gx-paso [data-action="gastos-sumar"]'), 6000) && await barra(p),
    "1 comprobante nuevo, confirmado La rendición sigue en revisión. Sumar a la revisión");
  await p.click('.gastos-view .gx-paso [data-action="gastos-sumar"]', { timeout: 4000 }).catch(() => {});
  await p.waitForSelector("#confirmOk", { state: "visible", timeout: 3000 }).catch(() => {});
  const okSel = await p.$("#confirmOk:visible");
  eq("sumar: pide confirmación", !!okSel, true);
  if(okSel) await okSel.click();
  eq("sumar: llama a la base con esa rendición", await hasta(p, () => window.__sb.rpc.some(x => x[0] === "gastos_rendicion_sumar")) && await rpcs(p, "gastos_rendicion_sumar"), [{ p_id: "ren_ana" }]);
  eq("sumado: el gasto entra a la revisión con su hora; la rendición sigue en revisión", [await gasto(p, "cafe-olvidado.png"),
    await p.evaluate(() => window.__sb.tablas.gastos_rendiciones.find(r => r.id === "ren_ana").estado)], [{ estado: "enviado", rendicion: "ren_ana", sumado: true }, "enviada"]);
  eq("sumado: a quien revisa le sale el aviso de esa rendición", await hasta(p, () => true) && await (async () => { const fin = Date.now() + 4000; while(Date.now() < fin && !avisos.length) await p.dormir(100); return avisos.map(a => JSON.parse(a || "{}")); })(),
    [{ tipo: "rendicion", id: "ren_ana" }]);
  eq("sumado: la barra vuelve a «La mandaste el…»", await hasta(p, () => /^La mandaste el/.test(document.querySelector(".gastos-view .gx-paso")?.innerText.trim() || "")), true);
  eq("sumado: su fila lo marca («🆕 Sumado el…»)", (await filas(p)).filter(f => /Sumado el/.test(f)).map(f => /Café en el aeropuerto/.test(f)), [true]);
  eq("sin errores en la página", errores, []);
  await p.close();
}

/* ---- 2. Quien revisa: mientras Ana lo está cargando, no lo ve ni puede aprobar ---- */
{
  const conPendiente = base => {
    base.gastos.push({ ...base.gastos.find(g => g.id === "gx6"), id: "gx_nuevo", concepto: "Café del aeropuerto", estado: "borrador", archivo: "gastos/gx_nuevo/c.jpg", archivo_nombre: "cafe.jpg", archivo_hash: "9".repeat(64) });
  };
  const { p, errores } = await entrar(b, ADMIN, PERS[0].name, { viewport: { width: 1280, height: 900 }, base: datos(conPendiente) });
  await p.click('#tabs button[data-view="gastos"]'); await p.waitForSelector(".gastos-view");
  await p.click('[data-action="gastos-seccion"][data-key="aprobar"]');
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-id="ren_ana"]')].find(x => /abrir/.test(x.dataset.action || "")); if(b) b.click(); });
  await p.waitForSelector(".gx-camino");
  eq("revisa: la barra dice que Ana le está sumando un comprobante, sin «Aprobar»", [await barra(p), !!(await p.$('[data-action="gastos-aprobar"]'))],
    ["Ana Pérez le está sumando 1 comprobante Se aprueba cuando termine de sumarlo.", false]);
  eq("revisa: lo que Ana todavía está cargando no aparece en la lista", (await filas(p)).some(f => /Café del aeropuerto/.test(f)), false);
  // Ana lo suma: ahora sí se ve, marcado, y se puede aprobar.
  await p.evaluate(() => {
    const g = window.__sb.tablas.gastos.find(x => x.id === "gx_nuevo");
    Object.assign(g, { estado: "enviado", fecha: "2026-11-30", tipo: "comida", monto: 4.5, sumado_el: new Date().toISOString() });
    window.__sb.emitir("gastos", "UPDATE", g);
  });
  eq("revisa: ya sumado, aparece con la marca «Sumado el…»", await hasta(p, () => [...document.querySelectorAll(".gastos-view .gx-fila")].some(f => /Café del aeropuerto/.test(f.innerText) && /Sumado el/.test(f.innerText))), true);
  eq("revisa: y se puede aprobar", await hasta(p, () => !!document.querySelector('[data-action="gastos-aprobar"]')), true);
  eq("sin errores en la página (quien revisa)", errores, []);
  await p.close();
}

/* ---- 3. Lo observado que Ana todavía no ve (D18) no entra en la lista para confirmar ---- */
{
  const conObservado = base => {
    base.gastos.find(g => g.id === "gx5").estado = "observado";
    base.gastos.push({ ...base.gastos.find(g => g.id === "gx6"), id: "gx_nuevo", concepto: "", estado: "borrador", archivo: "gastos/gx_nuevo/c.jpg", archivo_nombre: "cafe.jpg", archivo_hash: "9".repeat(64) });
  };
  const { p, errores } = await entrar(b, ANA.email, ANA.name, { viewport: { width: 1280, height: 900 }, base: datos(conObservado) });
  await abrirRendicion(p, "ren_ana");
  eq("observado en revisión: la barra pide confirmar solo 1 (el nuevo)", (await barra(p)).startsWith("Falta confirmar 1 gasto"), true);
  eq("observado en revisión: para Ana sigue «En revisión» en su fila", (await filas(p)).filter(f => /Micro a Rosario/.test(f)).map(f => /En revisión/.test(f) && !/Observado/.test(f)), [true]);
  await p.click('.gastos-view .gx-paso [data-action="gastos-lista-abrir"]', { timeout: 4000 }).catch(() => {});
  await p.waitForSelector(".gx-lfila", { timeout: 4000 }).catch(() => {});
  eq("observado en revisión: la lista no lo trae", await p.evaluate(() => /Micro a Rosario/.test(document.querySelector(".gastos-view").innerText.split("Salir de la lista")[0] || "")), false);
  eq("sin errores en la página (observado)", errores, []);
  await p.close();
}

await b.close();
console.log(`\n${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
