/* ======================================================================
   «Lectura rápida» de la ficha de un lugar con un proyecto de nombre larguísimo (23/11/2026)

   La auditoría con datos variados (nombre de 60 letras sin un solo espacio)
   encontró que, en el celular, la línea «1 proyecto abierto (nombre…)» de
   «Lectura rápida» empujaba la página entera hacia un costado: el texto es
   hijo de una fila flex y no podía achicarse ni cortar la palabra. Se arregló
   dejando que ese texto se achique y corte (`min-width:0` + `overflow-wrap`).
   Con la app de verdad y el Supabase de mentira (app_de_mentira.mjs).

   30/11/2026 (auditoría, K3): lo mismo en la tarjeta «Ciudades» de la ficha de un
   país: una ciudad (o una institución de la Agenda) de una sola palabra larguísima
   estiraba la columna del costado a 529 px dentro de 320 y le sumaba una barra de
   desplazamiento horizontal (`.fl-hijo` es una grilla `1fr auto`, y `1fr` no baja
   del ancho de su palabra más larga).
   ====================================================================== */
import { abrirNavegador, entrar, tab, ADMIN, BASE, post, pais, ciudad, hace } from "./app_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const LARGA = "Superlargapalabrasinespaciosquenoterminanuncayrompelasfilas";
// Argentina con un solo proyecto abierto, de nombre sin espacios.
const conProyectoLargo = () => {
  const base = BASE();
  base.posts = base.posts.filter(p => !p.is_project);
  base.posts.push(post({ id: "plarga", title: LARGA, d: 3, type: "visita", scopes: [pais("Argentina")],
    extra: { is_project: true, project_status: "open", milestones: [{ id: "hx", label: "Primer paso", date: "2099-01-01", done: false, owners: [] }] } }));
  return base;
};

const b = await abrirNavegador();
for(const [lang, ancho] of [["", 390], ["he", 390], ["", 320]]){
  const nom = `${ancho}${lang ? " " + lang : ""}`;
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: { width: ancho, height: 844 }, lang, base: conProyectoLargo() });
  await tab(p, "paises");
  await p.click('[data-action="drill-country"][data-country="Argentina"]');
  await p.waitForSelector(".fl-lectura");
  await p.waitForTimeout(200);
  eq(`${nom}: la lectura nombra el proyecto largo (lo que se prueba)`, await p.$eval(".fl-lectura", e => e.textContent.includes("Superlargapalabras")), true);
  eq(`${nom}: la página no se corre de costado`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  eq(`${nom}: el texto de la lectura entra en su tarjeta`, await p.$eval(".fl-lectura", c => {
    const lim = c.getBoundingClientRect();
    return [...c.querySelectorAll("li > span:not(.ic)")].every(s => { const r = s.getBoundingClientRect(); return r.left >= lim.left - 1 && r.right <= lim.right + 1; }); }), true);
  eq(`${nom}: sin errores en la consola`, errores, []);
  await p.close();
}

// ---------- La tarjeta «Ciudades» con una ciudad y una institución de una sola palabra larga (auditoría 30/11, K3) ----------
const conCiudadLarga = () => {
  const base = BASE();
  base.posts.push(post({ id: "clarga", title: "Visita", d: 3, type: "visita", scopes: [ciudad("Ecuador", LARGA)] }));
  base.posts.push(post({ id: "cquito", title: "Visita a Quito", d: 4, type: "visita", scopes: [ciudad("Ecuador", "Quito")] }));
  // Un país nuevo, con Quito, que tiene una sola institución (la fila muestra su nombre, «📇 nombre»).
  base.instituciones.push({ id: "ins_larga", name: LARGA, country: "Ecuador", city: "Quito", address: null, tipo: "Centro Comunitario", estado: "activa", nota: null, lista: "lista1", created_by: ADMIN, created_at: hace(5) });
  return base;
};
for(const [lang, ancho] of [["", 1280], ["", 1024], ["he", 1280], ["", 390], ["", 320]]){
  const nom = `ciudades ${ancho}${lang ? " " + lang : ""}`;
  const { p, errores } = await entrar(b, ADMIN, "Benny Rosenthal", { viewport: { width: ancho, height: 900 }, lang, base: conCiudadLarga() });
  await tab(p, "paises");
  await p.click('[data-action="drill-country"][data-country="Ecuador"]');
  await p.waitForSelector(".fl-lectura");
  await p.waitForTimeout(250);
  if(ancho < 761) await p.evaluate(() => { const t = [...document.querySelectorAll(".fl-card, .fl-plegable, details")].find(e => /Ciudades|ערים|Cidades|Cities/.test(e.textContent.slice(0, 40))); const h = t && (t.querySelector("summary, .fl-card-t, button") || t); if(h) h.click(); });
  await p.waitForTimeout(150);
  const medida = await p.evaluate(() => {
    const filas = [...document.querySelectorAll(".fl-hijo")].filter(e => e.getClientRects().length);
    const lado = document.querySelector(".fl-lado");
    return { filas: filas.length, conLargas: filas.filter(f => f.textContent.includes("Superlargapalabras")).length,
      ladoCorrido: lado ? lado.scrollWidth > lado.clientWidth + 1 : false,
      desbordan: filas.filter(f => { const l = f.getBoundingClientRect(); return [...f.querySelectorAll("b, small")].some(x => x.getBoundingClientRect().right > l.right + 1 || x.getBoundingClientRect().left < l.left - 1); }).length,
      paginaCorrida: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  eq(`${nom}: se ven las filas con la palabra larga (lo que se prueba)`, medida.conLargas >= (ancho < 761 ? 0 : 1), true);
  eq(`${nom}: la columna del costado no se desplaza de costado`, medida.ladoCorrido, false);
  eq(`${nom}: el texto de cada fila entra en su fila`, medida.desbordan, 0);
  eq(`${nom}: la página no se corre de costado`, medida.paginaCorrida, false);
  eq(`${nom}: sin errores en la consola`, errores, []);
  await p.close();
}
await b.close();
console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
