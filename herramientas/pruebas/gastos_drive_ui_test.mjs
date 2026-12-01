/* ======================================================================
   La copia de los comprobantes de Gastos a Drive, en la pantalla (etapa 2; supabase/31-gastos-drive.sql y la función
   `gastos-drive`): la tarjeta «Copia a Drive» de Administración › Gastos (pegar el link de «Registro», comprobarlo, prender,
   ver a dónde iría cada comprobante, cómo va y copiar lo anterior), la marca de cada gasto y la copia automática al abrir
   Gastos. Con la app de verdad y el Supabase y la función de mentira (app_de_mentira.mjs); todo con gente inventada.
   ====================================================================== */
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
import { abrirNavegador, entrar, ADMIN, PERS, BASE, irAdmin, admin, tab } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };
const hasta = async (p, f, ...a) => { const fin = Date.now() + 6000; while(Date.now() < fin){ if(await p.evaluate(f, ...a).catch(() => false)) return true; await p.waitForTimeout(40); } return false; };
const aceptar = async p => { await p.waitForSelector("#confirmOverlay:not([hidden])"); await p.click("#confirmOk"); await p.waitForTimeout(150); };
const cancelar = async p => { await p.waitForSelector("#confirmOverlay:not([hidden])"); await p.click("#confirmCancel"); await p.waitForTimeout(150); };

const Y = new Date().getFullYear(), ahora = Date.now();
const hace = d => new Date(ahora - d * 86400e3).toISOString();
const ANA = PERS[1];
const REG = "RegistroDeLaOrg0AbCd";
const gasto = (id, o = {}) => ({ id, autor: ADMIN, rendicion_id: "ren_d", fecha: `${Y}-09-05`, concepto: "Taxi " + id, tipo: "transporte", moneda: "USD", monto: 10, rendido_moneda: "USD", rendido_monto: 10,
  pago: "persona", forma_pago: null, tarjeta: null, factura: true, observaciones: "", estado: "confirmado", archivo: `gastos/${id}/ticket.pdf`, archivo_nombre: "ticket.pdf",
  archivo_tipo: "application/pdf", archivo_hash: null, lectura: null, creado_el: hace(3), tocado_el: hace(3), ...o });
// Una rendición con cuatro gastos: dos confirmados con comprobante, un borrador con comprobante y uno confirmado sin comprobante.
function base({ ajustes = {}, estados = [], autor = ADMIN } = {}){
  const b = BASE();
  const pref = b.app_config.find(c => c.key === "preferences");
  pref.value = { ...pref.value, gastos: { prendido: true } };
  b.gastos_rendiciones = [{ id: "ren_d", autor, post_id: null, rutina_mes: `${Y}-09-01`, titulo: "", estado: "abierta", enviada_el: null, aprobada_el: null, aprobada_por: null,
    total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, historica: false, creada_el: hace(5), tocada_el: hace(5) }];
  b.gastos = [gasto("gd1", { autor }), gasto("gd2", { autor }), gasto("gd3", { autor, estado: "borrador", fecha: null, concepto: "" }), gasto("gd4", { autor, archivo: null, archivo_nombre: null })];
  b.gastos_comentarios = []; b.gastos_cambios = []; b.gastos_movimientos = [];
  b.gastos_drive_ajustes = [{ una: true, activo: false, activo_desde: null, registro: null, ...ajustes }];
  b.gastos_drive = estados;
  return b;
}
const estado = (id, e, extra = {}) => ({ gasto_id: id, estado: e, drive_id: e === "copiado" ? "ArchivoEnDrive" + id : null, motivo: e === "copiado" ? null : (e === "error" ? "permiso" : "google"), intentos: 1,
  ultimo_intento: hace(1), copiado_el: e === "copiado" ? hace(1) : null, ...extra });

// Abre la app con la función `gastos-drive` de mentira: contesta lo que diga `resp` y anota cada pedido.
async function mundo(b, opciones = {}){
  const { quien = ADMIN, nombre = "Benny", porCopiar = [], conError = [], resp = {}, lang, viewport } = opciones;
  const { p, errores } = await entrar(b, quien, nombre, { base: opciones.datos, viewport, lang });
  const llamadas = [];
  await p.evaluate(([a, b]) => { window.__sb.porCopiar = a; window.__sb.conError = b; }, [porCopiar, conError]);
  await p.route(/\/functions\/v1\/gastos-drive/, ruta => {
    const c = JSON.parse(ruta.request().postData() || "{}");
    llamadas.push(c);
    const r = resp[c.accion];
    const x = typeof r === "function" ? r(c) : (r || { status: 200, cuerpo: {} });
    return ruta.fulfill({ status: x.status || 200, contentType: "application/json", body: JSON.stringify(x.cuerpo) });
  });
  return { p, errores, llamadas };
}
const abrirAdmin = async p => { await irAdmin(p); await admin(p, "preferencias", "gastos"); await p.waitForSelector("#viewRoot .settings-card"); await hasta(p, () => !!document.querySelector("#viewRoot .settings-card-title")); await p.waitForTimeout(500); };
const tarjeta = p => p.evaluate(() => { const titulos = [...document.querySelectorAll("#viewRoot .settings-card-title")].map(e => e.textContent.trim()); return titulos; });
const textoDe = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, " ").trim()), sel);
const ajustesEnBase = p => p.evaluate(() => { const a = window.__sb.tablas.gastos_drive_ajustes[0]; return { activo: a.activo, registro: a.registro }; });
const rpcs = (p, n) => p.evaluate(n => window.__sb.rpc.filter(r => r[0] === n).map(r => r[1]), n);

const b = await abrirNavegador();
const OK_RUTA = nombres => nombres.map((x, i) => ({ nivel: ["año", "control", "persona", "mes", "hoja"][i], nombre: x[0], existe: x[1] }));

/* ---------- La tarjeta, sin «Registro» cargado ---------- */
{
  const { p, errores, llamadas } = await mundo(b, { datos: base() });
  await abrirAdmin(p);
  const titulos = await tarjeta(p);
  eq("la tarjeta «Copia a Drive» está en Administración › Gastos, sin «Así se copiaría» ni «Cómo va» todavía", [titulos.some(x => /copia a drive/i.test(x)), titulos.some(x => /así se copiaría/i.test(x)), titulos.some(x => /cómo va/i.test(x))], [true, false, false]);
  eq("sin carpeta, el interruptor está apagado y no se puede prender, y dice por qué", await p.evaluate(() => { const i = document.querySelector('[data-action="gd-prender"]'); return [i.checked, i.disabled, i.closest(".setting-row").querySelector(".setting-sub").textContent.trim()]; }),
    [false, true, "Primero pegá el link de la carpeta «Registro»."]);
  eq("y hay un campo para pegar el link y el botón Comprobar", await p.evaluate(() => [!!document.getElementById("gdLink"), document.querySelector('[data-action="gd-comprobar"]').textContent.trim()]), [true, "Comprobar"]);
  await p.click('[data-action="gd-comprobar"]'); await p.waitForTimeout(200);
  eq("Comprobar con el campo vacío no llama a nadie", llamadas.length, 0);
  eq("…y la pantalla no tiró ningún error", errores, []);
  await p.close();
}

/* ---------- Comprobar el link ---------- */
{
  const resp = { "comprobar-registro": { cuerpo: { caso: "ok", id: REG, nombre: "Registro" } } };
  const { p, llamadas } = await mundo(b, { datos: base(), resp });
  await abrirAdmin(p);
  await p.fill("#gdLink", " https://drive.google.com/drive/folders/RegistroDeLaOrg0AbCd?usp=sharing ");
  await p.click('[data-action="gd-comprobar"]');
  eq("Comprobar manda el link a la función (sin espacios de más)", await hasta(p, () => window.__sb.tablas.gastos_drive_ajustes[0].registro === "RegistroDeLaOrg0AbCd"), true);
  eq("…y guarda el ID que contestó la función (no el link)", [llamadas, await ajustesEnBase(p)], [[{ accion: "comprobar-registro", link: "https://drive.google.com/drive/folders/RegistroDeLaOrg0AbCd?usp=sharing" }], { activo: false, registro: REG }]);
  await p.waitForTimeout(300);
  eq("la fila pasa a «✓ Lista» con su botón Cambiar, y ya no está el campo", await p.evaluate(() => [!document.getElementById("gdLink"), !!document.querySelector('[data-action="gd-cambiar"]'), document.querySelector('[data-action="gd-cambiar"]').closest(".setting-row").querySelector(".gx-chip").textContent.trim()]), [true, true, "✓ Lista"]);
  eq("el interruptor ya se puede prender", await p.evaluate(() => document.querySelector('[data-action="gd-prender"]').disabled), false);
  eq("aparece «Así se copiaría» con su botón", [(await tarjeta(p)).some(x => /así se copiaría/i.test(x)), await textoDe(p, '[data-action="gd-ejemplos"]')], [true, ["Ver a dónde iría"]]);
  await p.click('[data-action="gd-cambiar"]'); await p.waitForTimeout(200);
  eq("Cambiar vuelve a mostrar el campo", await p.evaluate(() => !!document.getElementById("gdLink")), true);
  await p.close();
}
for(const [caso, texto] of [["link", "Ese no es el link de una carpeta de Drive."], ["sinpermiso", "La cuenta de Gastos no puede escribir ahí. Compartí esa carpeta con la cuenta de Gastos, como Editor."],
    ["nocarpeta", "Eso no es una carpeta."], ["papelera", "Esa carpeta está en la papelera."]]){
  const { p } = await mundo(b, { datos: base(), resp: { "comprobar-registro": { cuerpo: { caso } } } });
  await abrirAdmin(p);
  await p.fill("#gdLink", "https://drive.google.com/drive/folders/XXXXXXXXXXXXXXXX"); await p.click('[data-action="gd-comprobar"]');
  await hasta(p, () => !!document.querySelector("#viewRoot .form-error"));
  eq(`Comprobar «${caso}»: lo dice con palabras, no guarda nada y deja el link escrito`, [await textoDe(p, "#viewRoot .form-error"), (await ajustesEnBase(p)).registro, await p.evaluate(() => document.getElementById("gdLink").value)], [[texto], null, "https://drive.google.com/drive/folders/XXXXXXXXXXXXXXXX"]);
  await p.close();
}
{
  const { p } = await mundo(b, { datos: base(), resp: { "comprobar-registro": { status: 502, cuerpo: { error: "google" } } } });
  await abrirAdmin(p);
  await p.fill("#gdLink", "https://drive.google.com/drive/folders/XXXXXXXXXXXXXXXX"); await p.click('[data-action="gd-comprobar"]');
  await hasta(p, () => !!document.querySelector("#viewRoot .form-error"));
  eq("si la función falla, dice que se pruebe más tarde y no guarda nada", [await textoDe(p, "#viewRoot .form-error"), (await ajustesEnBase(p)).registro], [["No se pudo comprobar ahora. Probá de nuevo en un rato."], null]);
  await p.close();
}

/* ---------- Prender ---------- */
{
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG } }) });
  await abrirAdmin(p);
  await p.click('label.pref-switch:has([data-action="gd-prender"])');
  await cancelar(p);
  await p.waitForTimeout(200);
  eq("prender pide confirmación; si se cancela, sigue apagado", [(await ajustesEnBase(p)).activo, await p.evaluate(() => document.querySelector('[data-action="gd-prender"]').checked)], [false, false]);
  await p.click('label.pref-switch:has([data-action="gd-prender"])');
  await aceptar(p);
  eq("confirmado, queda prendido en la base", await hasta(p, () => window.__sb.tablas.gastos_drive_ajustes[0].activo === true), true);
  await p.waitForTimeout(300);
  eq("…y la pantalla lo dice y suma «Cómo va»", [await p.evaluate(() => document.querySelector('[data-action="gd-prender"]').checked), (await tarjeta(p)).some(x => /cómo va/i.test(x)),
    (await textoDe(p, "#gdPrendidoLbl + .setting-sub"))[0]], [true, true, "Prendido: cada comprobante nuevo se copia solo, apenas se confirma el gasto."]);
  await p.click('label.pref-switch:has([data-action="gd-prender"])');
  await p.waitForTimeout(200);
  eq("apagarlo no pregunta y se apaga", await hasta(p, () => window.__sb.tablas.gastos_drive_ajustes[0].activo === false), true);
  await p.close();
}

/* ---------- Así se copiaría ---------- */
{
  const resp = { previsualizar: c => c.gasto === "gd1"
    ? { cuerpo: { listo: true, activo: false, plan: { anio: Y, mes: "09. Septiembre", hoja: "Rutina", nombre: "5-9-2026 - Taxi gd1 - Rutina.pdf", ruta: OK_RUTA([["2026", true], ["Control de Gastos", true], ["Persona A", true], ["09. Septiembre", true], ["Rutina", true]]) }, falta: null } }
    : { cuerpo: { listo: true, activo: false, plan: { anio: Y, mes: "09. Septiembre", hoja: "Rutina", nombre: "5-9-2026 - Taxi gd2 - Rutina.pdf", ruta: OK_RUTA([["2026", true], ["Control de Gastos", true], ["Persona B", false], ["09. Septiembre", false], ["Rutina", false]]) }, falta: null } } };
  const { p, llamadas, errores } = await mundo(b, { datos: base({ ajustes: { registro: REG } }), resp });
  await abrirAdmin(p);
  await p.click('[data-action="gd-ejemplos"]');
  await hasta(p, () => document.querySelectorAll("#viewRoot .setting-label").length > 0 && /Taxi gd2/.test(document.querySelector("#viewRoot").textContent));
  await p.waitForTimeout(300);
  eq("mira solo los gastos confirmados con comprobante (no el borrador ni el que no tiene)", llamadas.map(c => [c.accion, c.gasto]).sort(), [["previsualizar", "gd1"], ["previsualizar", "gd2"]]);
  const filas = await p.evaluate(() => [...document.querySelectorAll("#viewRoot .setting-row")].filter(r => /Taxi gd/.test(r.textContent)).map(r => ({ nombre: r.querySelector(".setting-label").textContent.trim(), ruta: r.querySelector(".setting-sub").textContent.replace(/\s+/g, " ").trim(), negritas: [...r.querySelectorAll(".setting-sub b")].map(x => x.textContent), chip: r.querySelector(".gx-chip").textContent.trim() })));
  filas.sort((a, c) => a.nombre.localeCompare(c.nombre));
  eq("cada ejemplo dice cómo se llamaría, el camino y qué se crea (en negrita lo que falta)", filas, [
    { nombre: "5-9-2026 - Taxi gd1 - Rutina.pdf", ruta: "2026 › Control de Gastos › Persona A › 09. Septiembre › Rutina", negritas: [], chip: "✓ Todo está" },
    { nombre: "5-9-2026 - Taxi gd2 - Rutina.pdf", ruta: "2026 › Control de Gastos › Persona B › 09. Septiembre › Rutina", negritas: ["Persona B", "09. Septiembre", "Rutina"], chip: "Se crean 3 carpetas" }]);
  eq("no copió nada", llamadas.filter(c => c.accion === "copiar").length, 0);
  eq("sin errores en la pantalla", errores, []);
  await p.close();
}
{
  const resp = { previsualizar: c => ({ cuerpo: c.gasto === "gd1" ? { listo: true, plan: { anio: Y, mes: "09. Septiembre", hoja: "Rutina", nombre: "5-9-2026 - Taxi gd1 - Rutina.pdf", ruta: OK_RUTA([["2026", true], ["Control de Gastos", true], ["Persona A", true], ["09. Septiembre", true], ["Rutina", false]]) }, falta: null }
      : { listo: true, plan: null, falta: "sin-fecha", nombre: "Sin fecha - Taxi gd2 - Rutina.pdf" } }) };
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG } }), resp });
  await abrirAdmin(p);
  await p.click('[data-action="gd-ejemplos"]');
  await hasta(p, () => /Sin fecha - Taxi gd2/.test(document.querySelector("#viewRoot").textContent));
  eq("con una sola carpeta que se crea dice «Se crea 1 carpeta»; y uno sin fecha lo dice", await p.evaluate(() => [...document.querySelectorAll("#viewRoot .setting-row")].filter(r => /Taxi gd/.test(r.textContent))
    .map(r => [r.querySelector(".setting-label").textContent.trim(), r.querySelector(".setting-sub").textContent.replace(/\s+/g, " ").trim(), (r.querySelector(".gx-chip") || { textContent: "" }).textContent.trim()]).sort()),
    [["5-9-2026 - Taxi gd1 - Rutina.pdf", "2026 › Control de Gastos › Persona A › 09. Septiembre › Rutina", "Se crea 1 carpeta"], ["Sin fecha - Taxi gd2 - Rutina.pdf", "Falta la fecha del gasto.", ""]]);
  await p.close();
}
{
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG } }), resp: { previsualizar: { status: 502, cuerpo: { error: "google" } } } });
  await abrirAdmin(p);
  await p.click('[data-action="gd-ejemplos"]');
  await hasta(p, () => /No se pudo mirar Drive ahora/.test(document.querySelector("#viewRoot").textContent));
  eq("si Drive no contesta, lo dice en cada ejemplo", await p.evaluate(() => (document.querySelector("#viewRoot").textContent.match(/No se pudo mirar Drive ahora/g) || []).length), 2);
  await p.close();
}
{
  const d = base({ ajustes: { registro: REG } }); d.gastos = [];
  const { p } = await mundo(b, { datos: d });
  await abrirAdmin(p);
  await p.click('[data-action="gd-ejemplos"]');
  await hasta(p, () => /Todavía no hay comprobantes confirmados/.test(document.querySelector("#viewRoot").textContent));
  eq("sin gastos para mostrar lo dice (y no llama a la función)", await p.evaluate(() => /Todavía no hay comprobantes confirmados para mostrar/.test(document.querySelector("#viewRoot").textContent)), true);
  await p.close();
}

/* ---------- «Reintentar» lo que no se copió (auditoría del 30/11/2026, K1/D30) ---------- */
{
  // Dos «sin copiar» por motivos distintos y uno copiado. Un «error» no se vuelve a pedir solo: un admin lo reintenta a mano, con el botón, cuando arregló la causa.
  const estados = [estado("gd1", "error"), estado("gd2", "error", { motivo: "muy-grande" }), estado("gd3", "copiado")];
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }), conError: ["gd1", "gd2"], resp: { copiar: { cuerpo: { estado: "copiado", ya: false, creadas: [] } } } });
  await abrirAdmin(p);
  eq("«Sin copiar» cuenta los dos y dice cada motivo con cuántos son (no uno solo para todos)", await p.evaluate(() => { const f = [...document.querySelectorAll("#viewRoot .setting-row")].find(r => /sin copiar/.test(r.textContent)); return f ? [f.querySelector(".setting-label").textContent.trim(), f.querySelector(".setting-sub").innerText.split("\n").map(x => x.trim()).filter(Boolean)] : null; }),
    ["2 sin copiar", ["Falta un permiso: revisá que la cuenta de Gastos sea Editor de «Registro» y que el puente de Google esté bien cargado. (1)", "El archivo pesa más de 25 MB. (1)"]]);
  eq("…con su botón «Reintentar»", await textoDe(p, '[data-action="gd-reintentar-errores"]'), ["Reintentar"]);
  await p.click('[data-action="gd-reintentar-errores"]');
  eq("«Reintentar» les pide a la base los que están en error (no lo nuevo) y los copia, uno por uno", await hasta(p, () => true) && await p.waitForTimeout(600) === undefined && [await rpcs(p, "gastos_drive_con_error"), await rpcs(p, "gastos_drive_por_copiar"), llamadas.filter(c => c.accion === "copiar")],
    [[{ p_limite: 50 }], [], [{ accion: "copiar", gasto: "gd1" }, { accion: "copiar", gasto: "gd2" }]]);
  await p.close();
}
{
  // Sin nada en error no hay fila ni botón, y los demás botones siguen.
  const estados = [estado("gd1", "copiado"), estado("gd2", "pendiente")];
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }) });
  await abrirAdmin(p);
  eq("sin ningún «error», no aparece «Sin copiar» ni su botón; «Reintentar ahora» (los pendientes) sí", await p.evaluate(() => [!!document.querySelector('[data-action="gd-reintentar-errores"]'), !!document.querySelector('[data-action="gd-reintentar"]'), [...document.querySelectorAll("#viewRoot .setting-label")].some(e => /sin copiar/.test(e.textContent))]), [false, true, false]);
  await p.close();
}
{
  // En hebreo, el motivo y el botón salen en hebreo (y de derecha a izquierda).
  const estados = [estado("gd1", "error")];
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }), lang: "he", conError: ["gd1"] });
  await abrirAdmin(p);
  eq("en hebreo: el motivo y «Reintentar» están en hebreo", await p.evaluate(() => { const f = [...document.querySelectorAll("#viewRoot .setting-row")].find(r => r.querySelector('[data-action="gd-reintentar-errores"]')); return f ? [/[\u0590-\u05FF]/.test(f.querySelector(".setting-sub").textContent), f.querySelector("button").textContent.trim()] : null; }), [true, "לנסות שוב"]);
  await p.close();
}

/* ---------- Cómo va ---------- */
{
  const estados = [estado("gd1", "copiado"), estado("gd2", "pendiente"), estado("gdx", "copiado"), estado("gdy", "error")];
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }), porCopiar: ["gd2"], resp: { copiar: { cuerpo: { estado: "copiado", ya: false, creadas: [] } } } });
  await abrirAdmin(p);
  eq("cuenta lo copiado, lo pendiente y lo que no salió", await p.evaluate(() => [...document.querySelectorAll("#viewRoot .setting-label")].map(e => e.textContent.trim()).filter(x => /copiad|pendiente|sin copiar/.test(x))), ["2 copiados", "1 pendiente", "1 sin copiar"]);
  eq("lo que no salió explica qué revisar (su motivo, en palabras)", (await textoDe(p, "#viewRoot .setting-sub")).some(x => x === "Falta un permiso: revisá que la cuenta de Gastos sea Editor de «Registro» y que el puente de Google esté bien cargado."), true);
  await p.click('[data-action="gd-reintentar"]');
  await hasta(p, () => true); await p.waitForTimeout(500);
  eq("«Reintentar ahora» le pide a la base lo nuevo que falta (sin «lo anterior») y copia cada uno", [await rpcs(p, "gastos_drive_por_copiar"), llamadas.filter(c => c.accion === "copiar")], [[{ p_limite: 50, p_anteriores: false }], [{ accion: "copiar", gasto: "gd2" }]]);
  await p.close();
}
{
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true } }), porCopiar: ["gd1", "gd2"], resp: { copiar: { cuerpo: { estado: "copiado", ya: false, creadas: [] } } } });
  await abrirAdmin(p);
  await p.click('[data-action="gd-anteriores"]');
  await cancelar(p);
  await p.waitForTimeout(300);
  eq("«Copiar también lo anterior» pregunta primero, y si se cancela no hace nada", [await rpcs(p, "gastos_drive_por_copiar"), llamadas.length], [[], 0]);
  await p.click('[data-action="gd-anteriores"]');
  await aceptar(p);
  await hasta(p, () => /Se copiaron 2 comprobantes/.test(document.querySelector("#viewRoot").textContent));
  eq("aceptado, pide TODO lo que falta (con «lo anterior») y copia cada uno, y avisa cuántos", [await rpcs(p, "gastos_drive_por_copiar"), llamadas.filter(c => c.accion === "copiar").map(c => c.gasto), (await textoDe(p, "#viewRoot .preaprobar-ok"))],
    [[{ p_limite: 50, p_anteriores: true }], ["gd1", "gd2"], ["Se copiaron 2 comprobantes."]]);
  await p.close();
}

/* ---------- La marca de cada gasto ---------- */
{
  const estados = [estado("gd1", "copiado"), estado("gd2", "pendiente"), estado("gd4", "error")];
  const { p } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }) });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.querySelector('#viewRoot [data-id="ren_d"]'); c && c.click(); });
  await p.waitForSelector(".gx-fila"); await p.waitForTimeout(500);
  const marcas = await p.evaluate(() => [...document.querySelectorAll(".gx-fila")].map(f => [f.querySelector(".gx-f-txt b").textContent.trim(), (f.querySelector("[data-drive]") || { textContent: "" }).textContent.trim()]).sort());
  eq("la marca «Sin copiar» trae su motivo en palabras al pasar el mouse (y la de copiado no trae ninguno)", await p.$$eval('.gx-chip[data-drive]', l => l.map(e => [e.dataset.drive, e.title]).sort()),
    [["copiado", ""], ["error", "Falta un permiso: revisá que la cuenta de Gastos sea Editor de «Registro» y que el puente de Google esté bien cargado."], ["pendiente", "Google falló o tardó: se reintenta solo."]]);
  eq("cada fila dice cómo va su copia: copiado, pendiente, sin copiar, y nada si no hay estado", marcas, [["Taxi gd1", "☁ Copiado a Drive"], ["Taxi gd2", "☁ Pendiente"], ["Sin concepto", ""], ["Taxi gd4", "☁ Sin copiar"]].sort());
  eq("las marcas tienen el color de lo suyo (verde, aviso, rojo)", await p.evaluate(() => [...document.querySelectorAll("[data-drive]")].map(c => [c.dataset.drive, c.className]).sort()),
    [["copiado", "gx-chip gx-bien"], ["error", "gx-chip gx-mal"], ["pendiente", "gx-chip gx-aviso"]]);
  await p.close();
}
{
  // Una persona que no es admin ve las marcas de lo suyo.
  const estados = [estado("gd1", "copiado")];
  const { p, errores } = await mundo(b, { quien: ANA.email, nombre: ANA.name || "Ana", datos: base({ autor: ANA.email, estados }) });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.querySelector('#viewRoot [data-id="ren_d"]'); c && c.click(); });
  await p.waitForSelector(".gx-fila"); await p.waitForTimeout(500);
  eq("quien no es admin ve la marca de su gasto", await textoDe(p, "[data-drive]"), ["☁ Copiado a Drive"]);
  eq("…y la pantalla no tiró ningún error", errores, []);
  await p.close();
}
{
  // Sin ninguna copia, las filas no cambian.
  const { p } = await mundo(b, { datos: base() });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.querySelector('#viewRoot [data-id="ren_d"]'); c && c.click(); });
  await p.waitForSelector(".gx-fila"); await p.waitForTimeout(400);
  eq("con la copia sin usar, no aparece ninguna marca", await p.evaluate(() => document.querySelectorAll("[data-drive]").length), 0);
  await p.close();
}

/* ---------- La copia automática ---------- */
{
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true } }), porCopiar: ["gd1"], resp: { copiar: { cuerpo: { estado: "copiado", ya: false, creadas: [] } } } });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  await hasta(p, () => true); await p.waitForTimeout(2500);
  eq("al abrir Gastos, lo que la base dice que falta copiar se copia solo, de a uno", [llamadas.filter(c => c.accion === "copiar"), await rpcs(p, "gastos_drive_por_copiar")], [[{ accion: "copiar", gasto: "gd1" }], [{ p_limite: 50, p_anteriores: false }]]);
  await p.waitForTimeout(2500);
  eq("y no se vuelve a preguntar por lo mismo", [llamadas.filter(c => c.accion === "copiar").length, (await rpcs(p, "gastos_drive_por_copiar")).length], [1, 1]);
  await p.close();
}
{
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: false } }), porCopiar: [] });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view");
  await p.waitForTimeout(2800);
  eq("con la copia apagada la base no dice nada que copiar y no se llama a la función", [llamadas.length, (await rpcs(p, "gastos_drive_por_copiar")).length], [0, 1]);
  await p.close();
}
{
  // Todo lo que ya tiene estado «copiado» o «error» no se vuelve a pedir; lo pendiente sí.
  const estados = [estado("gd1", "copiado"), estado("gd2", "error")];
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }), porCopiar: [] });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(2800);
  eq("los gastos ya copiados o con error no disparan ninguna pregunta", [llamadas.length, (await rpcs(p, "gastos_drive_por_copiar")).length], [0, 0]);
  await p.close();
}
{
  const estados = [estado("gd1", "copiado"), estado("gd2", "pendiente")];
  const { p, llamadas } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true }, estados }), porCopiar: ["gd2"], resp: { copiar: { cuerpo: { estado: "copiado", ya: false, creadas: [] } } } });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(2800);
  eq("un gasto que quedó pendiente de una vez anterior se reintenta al abrir Gastos", llamadas.filter(c => c.accion === "copiar").map(c => c.gasto), ["gd2"]);
  await p.close();
}
{
  // Si la función falla, la pantalla sigue andando y no avisa con ningún cartel.
  const { p, errores } = await mundo(b, { datos: base({ ajustes: { registro: REG, activo: true } }), porCopiar: ["gd1"], resp: { copiar: { status: 502, cuerpo: { error: "base" } } } });
  await tab(p, "gastos"); await p.waitForSelector(".gastos-view"); await p.waitForTimeout(2800);
  eq("si la función falla, no hay ningún cartel y la lista sigue ahí", [await p.evaluate(() => !!document.querySelector(".gastos-view")), await p.evaluate(() => !document.querySelector("#alertOverlay:not([hidden])"))], [true, true]);
  await p.close();
}

/* ---------- En otros idiomas ---------- */
for(const [lang, esperado] of [["en", ["COPY TO DRIVE", "Copy receipts to Drive", "Paste the link to the “Registro” folder"]], ["pt", ["CÓPIA NO DRIVE", "Copiar os comprovantes para o Drive", "Cole o link da pasta «Registro»"]],
    ["he", ["העתקה ל-DRIVE", "העתקת האסמכתאות ל-Drive", "הדביקו את הקישור לתיקיית «Registro»"]]]){
  const { p } = await mundo(b, { datos: base(), lang });
  await abrirAdmin(p);
  const v = await p.evaluate(() => [[...document.querySelectorAll("#viewRoot .settings-card-title")].map(e => e.textContent.trim()).find(x => /drive/i.test(x)) || "", (document.querySelector("#gdPrendidoLbl") || { textContent: "" }).textContent.trim(), (document.getElementById("gdLink") || { placeholder: "" }).placeholder]);
  eq(`en ${lang}: título, interruptor y campo`, v.map((x, i) => i === 0 ? x.toUpperCase().replace("DRIVE", "DRIVE") : x), esperado.map((x, i) => i === 0 ? x.toUpperCase() : x));
  await p.close();
}

await b.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
