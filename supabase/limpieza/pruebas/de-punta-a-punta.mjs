/* ======================================================================
   La limpieza entera, contra un Supabase de mentira: qué pide, qué mueve,
   qué borra, y sobre todo cuándo NO toca nada. Es el mismo archivo que
   corre GitHub cada semana.
   ====================================================================== */
import { readFileSync } from "node:fs";
let pass=0, fail=0;
const eq=(n,g,w)=>{ const a=JSON.stringify(g), x=JSON.stringify(w);
  if(a===x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const URL_DE_LA_APP = (/const SUPABASE_URL\s*=\s*"([^"]+)"/.exec(readFileSync(new URL("../../../index.html", import.meta.url), "utf8")) || [])[1];

// El Supabase de mentira: contesta la función con lo que diga el guion y
// anota cada pedido.
function baseDeMentira(guion){
  const reg = { pedidos: [] };
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url), cuerpo = op.body ? JSON.parse(op.body) : null;
    reg.pedidos.push({ url: u, metodo: op.method || "GET", cuerpo, headers: op.headers });
    const responder = (datos, estado = 200) => ({ ok: estado < 400, status: estado,
      text: async () => datos === null ? "" : JSON.stringify(datos) });
    if(u.endsWith("/rest/v1/rpc/limpieza_del_bucket")) return responder(guion.estado);
    if(u.endsWith("/storage/v1/object/move")){
      if(guion.falla && guion.falla.test(cuerpo.sourceKey)) return responder({ message: "Object not found" }, 400);
      return responder({ message: "Successfully moved" });
    }
    if(u.endsWith("/storage/v1/object/adjuntos") && op.method === "DELETE")
      return responder(cuerpo.prefixes.map(name => ({ name })));
    // Las filas de Gastos que siguen (para decir de qué son los archivos que sobran): el guion trae `filas` por tabla, o `filasFalla` para simular un error.
    const f = /\/rest\/v1\/(gastos|gastos_movimientos|gastos_cambios)\?select=id,archivo&id=in\.\(([^)]*)\)$/.exec(u);
    if(f){
      if(guion.filasFalla) return responder({ message: "permission denied for table " + f[1] }, 403);
      const ids = f[2].split(",");
      return responder(((guion.filas || {})[f[1]] || []).filter(fila => ids.includes(fila.id)));
    }
    throw new Error("pedido inesperado: " + u);
  };
  return reg;
}

const { main } = await import("../limpiar.mjs");
// Cada corrida con su propia configuración, callada, y con el código de
// salida limpio: el trabajo lo usa para quedar en rojo.
async function correr(env, guion, extra){
  for(const k of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "EN_SECO", "SIN_TOPE", "RESTAURAR", "BORRAR_PARA_SIEMPRE"]) delete process.env[k];
  Object.assign(process.env, { SUPABASE_SERVICE_ROLE_KEY: "llave-de-mentira" }, env);
  const reg = baseDeMentira({ ...(guion || { estado: { total: 0, huerfanos: [], vencidos: [], restaurar: [] } }), ...(extra || {}) });
  const log = console.log, salida = [];
  console.log = (...a) => salida.push(a.join(" "));
  process.exitCode = 0;
  let resultado = null, error = null;
  try{ resultado = await main(); }catch(e){ error = e.message; }
  finally{ console.log = log; }
  const codigo = process.exitCode; process.exitCode = 0;
  return { reg, resultado, error, codigo, texto: salida.join("\n"),
           movidas: reg.pedidos.filter(p => p.url.endsWith("/object/move")).map(p => [p.cuerpo.sourceKey, p.cuerpo.destinationKey]),
           borradas: reg.pedidos.filter(p => p.metodo === "DELETE").map(p => p.cuerpo.prefixes) };
}
const HOY = new Date().toISOString().slice(0, 10);
const estado = (extra = {}) => ({ estado: { total: 120, huerfanos: ["posts/p1/img1_1.jpg", "posts/p1/img1_1.min.jpg"],
  vencidos: ["papelera/2026-08-01/posts/x/a.jpg"], restaurar: [], ...extra } });

/* ---------- Lo de siempre ---------- */
{
  const r = await correr({}, estado());
  eq("la dirección del proyecto sale de index.html", r.reg.pedidos[0].url, URL_DE_LA_APP + "/rest/v1/rpc/limpieza_del_bucket");
  eq("con la llave de servicio", [r.reg.pedidos[0].headers.apikey, r.reg.pedidos[0].headers.Authorization], ["llave-de-mentira", "Bearer llave-de-mentira"]);
  eq("y dos días de gracia, treinta de papelera", r.reg.pedidos[0].cuerpo, { p_gracia: 2, p_papelera: 30, p_restaurar: null });
  eq("lo que sobra se MUEVE a la papelera de hoy, no se borra",
     r.movidas, [["posts/p1/img1_1.jpg", `papelera/${HOY}/posts/p1/img1_1.jpg`], ["posts/p1/img1_1.min.jpg", `papelera/${HOY}/posts/p1/img1_1.min.jpg`]]);
  eq("lo que lleva más de un mes en la papelera, sí se borra", r.borradas, [["papelera/2026-08-01/posts/x/a.jpg"]]);
  eq("y la corrida termina bien", [r.error, r.codigo, r.resultado.movidos, r.resultado.borrados], [null, 0, 2, 1]);
  eq("dice cómo devolver lo movido", r.texto.includes(`restaurar ${HOY}`), true);
}
{
  const r = await correr({}, { estado: { total: 50, huerfanos: [], vencidos: [], restaurar: [] } });
  eq("sin nada que limpiar, no mueve ni borra nada", [r.movidas, r.borradas, r.codigo], [[], [], 0]);
  eq("y lo dice", r.texto.includes("No había nada que limpiar"), true);
}

/* ---------- Qué son los archivos que sobran (sin listarlos todos) ---------- */
{
  // 30 comprobantes del 15/11 a la tarde (hora de Argentina), 11 del 16/11 y una foto de un posteo sin fecha en el nombre: 42 de 100, más de lo que deja pasar el tope, así que frena y
  // el resumen los cuenta por carpeta y por día.
  const del15 = Array.from({ length: 30 }, (_, i) => `gastos/g${i}/comprobante_${Date.UTC(2026, 10, 15, 16, 5) + i}.pdf`);
  const del16 = Array.from({ length: 11 }, (_, i) => `gastos/h${i}/comprobante_${Date.UTC(2026, 10, 16, 15, 0) + i}.min.jpg`);
  const mezcla = [...del15, ...del16, "posts/p1/img1_1.jpg"];
  const r = await correr({}, estado({ total: 100, huerfanos: mezcla }));
  eq("al frenar, no mueve nada y el resumen cuenta los archivos por carpeta", [r.movidas, r.texto.includes("Por carpeta: gastos: 41 · posts: 1")], [[], true]);
  eq("…y por día de subida, en hora de Argentina (un archivo sin fecha en el nombre se cuenta aparte)", r.texto.includes("Por día de subida (hora de Argentina): 2026-11-15: 30 · 2026-11-16: 11 · sin fecha en el nombre: 1"), true);
  const seco = await correr({ EN_SECO: "1", SIN_TOPE: "1" }, estado({ total: 100, huerfanos: mezcla }));
  eq("en seco con «sin tope»: dice cuántos se moverían y cómo son, sin mover nada", [seco.movidas, seco.texto.includes("Se moverían a papelera/"), seco.texto.includes("(42)"), seco.texto.includes("Por carpeta: gastos: 41 · posts: 1")], [[], true, true, true]);
  const borde = await correr({ EN_SECO: "1" }, estado({ total: 20, huerfanos: [`gastos/z/comprobante_${Date.UTC(2026, 10, 16, 2, 30)}.pdf`, `gastos/y/comprobante_${Date.UTC(2026, 10, 16, 3, 30)}.pdf`] }));
  eq("las 02:30 UTC son las 23:30 del día anterior en Argentina; las 03:30 UTC, ya del día siguiente", borde.texto.includes("Por día de subida (hora de Argentina): 2026-11-15: 1 · 2026-11-16: 1"), true);
  eq("y el resumen no aparece si no hay nada que limpiar", (await correr({}, { estado: { total: 50, huerfanos: [], vencidos: [], restaurar: [] } })).texto.includes("Por carpeta"), false);
}

/* ---------- De los archivos de Gastos: ¿su fila todavía existe? ---------- */
{
  const uu = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const ms = n => 1794758707750 + n;
  // 42 de 100 (frena, así que el informe es lo único que sale): 20 gastos cuya fila se borró, 8 que siguen sin comprobante, 6 que siguen con otro comprobante, 4 comprobantes
  // de movimientos y 4 de cambios que ya no tienen fila.
  const borrados = Array.from({ length: 20 }, (_, i) => `gastos/${uu(i)}/comprobante_${ms(i)}.pdf`);
  const sinComp = Array.from({ length: 8 }, (_, i) => `gastos/${uu(100 + i)}/comprobante_${ms(i)}.min.jpg`);
  const otro = Array.from({ length: 6 }, (_, i) => `gastos/${uu(200 + i)}/comprobante_${ms(i)}.pdf`);
  const movs = Array.from({ length: 4 }, (_, i) => `gastos/mov-${uu(300 + i)}/comprobante_${ms(i)}.pdf`);
  const cambios = Array.from({ length: 4 }, (_, i) => `gastos/cambio-${uu(400 + i)}/comprobante_${ms(i)}.pdf`);
  const todos = [...borrados, ...sinComp, ...otro, ...movs, ...cambios];
  const filas = { gastos: [
    ...Array.from({ length: 8 }, (_, i) => ({ id: uu(100 + i), archivo: null })),
    ...Array.from({ length: 6 }, (_, i) => ({ id: uu(200 + i), archivo: `gastos/${uu(200 + i)}/comprobante_9${i}.pdf` })) ] };
  const r = await correr({}, estado({ total: 100, huerfanos: todos }), { filas });
  const dicho = (/^De Gastos.*$/m.exec(r.texto) || [""])[0];
  eq("dice de qué son, mirando si la fila de cada archivo sigue", dicho,
    "De Gastos (42): su fila ya no existe: 28 · la fila sigue pero sin comprobante: 8 · la fila sigue con otro comprobante (se reemplazó): 6");
  eq("sin nombres ni ids: solo cantidades (el registro es público)", /[0-9a-f]{8}-[0-9a-f]{4}/.test(dicho), false);
  eq("pregunta en la tabla que corresponde a cada carpeta, de a lo sumo 50 ids", r.reg.pedidos.filter(p => p.url.includes("select=id,archivo")).map(p => p.url.split("/rest/v1/")[1].split("?")[0]),
    ["gastos", "gastos_movimientos", "gastos_cambios"]);
  eq("y con la llave de servicio, solo leyendo", r.reg.pedidos.filter(p => p.url.includes("select=id,archivo")).every(p => p.metodo === "GET" && p.headers.apikey === "llave-de-mentira"), true);
  eq("al frenar, sigue sin mover nada", r.movidas, []);

  const seco = await correr({ EN_SECO: "1", SIN_TOPE: "1" }, estado({ total: 100, huerfanos: todos }), { filas });
  eq("en seco con «sin tope» también lo dice, y no mueve nada", [seco.texto.includes(dicho), seco.movidas], [true, []]);

  // 120 ids de gastos: de a 50 → tres pedidos, y las cuentas siguen bien.
  const muchos = Array.from({ length: 120 }, (_, i) => `gastos/${uu(1000 + i)}/comprobante_${ms(i)}.pdf`);
  const m = await correr({ EN_SECO: "1", SIN_TOPE: "1" }, estado({ total: 500, huerfanos: muchos }), { filas: { gastos: [{ id: uu(1000), archivo: null }] } });
  eq("con más de 50, pregunta de a tandas", m.reg.pedidos.filter(p => p.url.includes("select=id,archivo")).length, 3);
  eq("y las cuentas dan", m.texto.includes("De Gastos (120): su fila ya no existe: 119 · la fila sigue pero sin comprobante: 1 · la fila sigue con otro comprobante (se reemplazó): 0"), true);

  // Si la consulta falla, lo dice y el resto sigue igual.
  const f = await correr({ EN_SECO: "1", SIN_TOPE: "1" }, estado({ total: 100, huerfanos: todos }), { filasFalla: true });
  eq("si no puede mirar las filas, lo dice y no se cae", [f.error, f.codigo, f.texto.includes("no pude comprobar si sus filas siguen"), f.texto.includes("(En seco: no se movió ni se borró nada.)")], [null, 0, true, true]);
  const real = await correr({ SIN_TOPE: "1" }, estado({ total: 100, huerfanos: todos }), { filasFalla: true });
  eq("y la limpieza de verdad no depende de eso (no lo pregunta siquiera)", [real.movidas.length, real.reg.pedidos.some(p => p.url.includes("select=id,archivo"))], [42, false]);

  // Lo que no es de Gastos no pregunta nada.
  const p = await correr({ EN_SECO: "1" }, estado());
  eq("archivos de posteos: no hay línea de Gastos ni pedidos extra", [p.texto.includes("De Gastos"), p.reg.pedidos.some(x => x.url.includes("select=id,archivo"))], [false, false]);
}

/* ---------- Borrar para siempre, sin papelera (a pedido, y solo con todo confirmado) ---------- */
{
  const uu = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const nombres = (desde, n) => Array.from({ length: n }, (_, i) => `gastos/${uu(desde + i)}/comprobante_${1794758707750 + i}.pdf`);
  const cinco = nombres(0, 5);
  const real = { SIN_TOPE: "1", BORRAR_PARA_SIEMPRE: "5" };

  const ok = await correr(real, estado({ total: 100, huerfanos: cinco, vencidos: [] }));
  eq("con la cantidad exacta, borra de verdad esos archivos (de una vez) y no los mueve", [ok.borradas, ok.movidas, ok.codigo], [[cinco], [], 0]);
  eq("y lo dice, sin listar nada", [ok.texto.includes("Borrados para siempre, sin papelera: 5"), ok.texto.includes(uu(0))], [true, false]);
  eq("lo borrado se cuenta aparte de la papelera", [ok.resultado.paraSiempre, ok.resultado.movidos, ok.resultado.borrados], [5, 0, 0]);

  const conVencidos = await correr(real, estado({ total: 100, huerfanos: cinco, vencidos: ["papelera/2026-08-01/posts/x/a.jpg"] }));
  eq("la papelera vieja se sigue vaciando aparte", conVencidos.borradas, [cinco, ["papelera/2026-08-01/posts/x/a.jpg"]]);

  const noCoincide = await correr({ ...real, BORRAR_PARA_SIEMPRE: "4" }, estado({ total: 100, huerfanos: cinco, vencidos: [] }));
  eq("si hay más o menos de los que se confirmaron, no toca nada y queda en rojo", [noCoincide.borradas, noCoincide.movidas, noCoincide.codigo, noCoincide.texto.includes("No se borró nada"), noCoincide.texto.includes("ahora hay 5")], [[], [], 1, true, true]);
  const nuevos = await correr({ ...real, BORRAR_PARA_SIEMPRE: "5" }, estado({ total: 100, huerfanos: [...cinco, ...nombres(50, 1)], vencidos: [] }));
  eq("un archivo que apareció después de mirar en seco frena todo", [nuevos.borradas, nuevos.codigo], [[], 1]);

  const deOtro = [...nombres(0, 4), "posts/p1/img1_1.jpg"];
  const ajeno = await correr(real, estado({ total: 100, huerfanos: deOtro, vencidos: [] }));
  eq("solo borra archivos de Gastos: con uno de otra carpeta, nada", [ajeno.borradas, ajeno.movidas, ajeno.codigo, ajeno.texto.includes("1 no son de Gastos")], [[], [], 1, true]);

  const siguen = await correr(real, estado({ total: 100, huerfanos: cinco, vencidos: [] }), { filas: { gastos: [{ id: uu(2), archivo: null }] } });
  eq("si el gasto de alguno todavía existe, no se borra NADA (ni los otros)", [siguen.borradas, siguen.movidas, siguen.codigo, siguen.texto.includes("1 pertenecen a un gasto que todavía existe")], [[], [], 1, true]);
  const reemplazado = await correr(real, estado({ total: 100, huerfanos: cinco, vencidos: [] }), { filas: { gastos: [{ id: uu(3), archivo: `gastos/${uu(3)}/otro.pdf` }] } });
  eq("tampoco si el gasto sigue con otro comprobante", [reemplazado.borradas, reemplazado.codigo], [[], 1]);

  const sinMirar = await correr(real, estado({ total: 100, huerfanos: cinco, vencidos: [] }), { filasFalla: true });
  eq("si no se pudo comprobar, no se borra (sin saber, no)", [sinMirar.borradas, sinMirar.codigo, sinMirar.texto.includes("no pude comprobar")], [[], 1, true]);

  const seco = await correr({ ...real, EN_SECO: "1" }, estado({ total: 100, huerfanos: cinco, vencidos: [] }));
  eq("en seco dice que se borrarían para siempre y no borra ni mueve", [seco.borradas, seco.movidas, seco.texto.includes("Se BORRARÍAN PARA SIEMPRE, sin papelera (5)")], [[], [], true]);

  const frenado = await correr({ BORRAR_PARA_SIEMPRE: "42" }, estado({ total: 100, huerfanos: nombres(0, 42), vencidos: [] }));
  eq("el freno de siempre sigue mandando: sin «sin tope», nada", [frenado.borradas, frenado.movidas, frenado.codigo, frenado.texto.includes("No se tocó nada")], [[], [], 1, true]);

  const comun = await correr({ SIN_TOPE: "1" }, estado({ total: 100, huerfanos: cinco, vencidos: [] }));
  eq("sin pedirlo, sigue yendo a la papelera como siempre", [comun.borradas, comun.movidas.length], [[], 5]);

  const mala = await correr({ ...real, BORRAR_PARA_SIEMPRE: "todos" }, estado({ total: 100, huerfanos: cinco }));
  eq("la cantidad tiene que ser un número", [mala.error.includes("BORRAR_PARA_SIEMPRE tiene que ser"), mala.reg.pedidos.length], [true, 0]);
  const cero = await correr({ ...real, BORRAR_PARA_SIEMPRE: "0" }, estado({ total: 100, huerfanos: [] }));
  eq("y no puede ser cero", cero.error !== null, true);
  const ambas = await correr({ ...real, RESTAURAR: "2026-11-29" }, estado({ total: 100, huerfanos: cinco }));
  eq("ni pedirse junto con restaurar", [ambas.error, ambas.reg.pedidos.length], ["No se puede borrar para siempre y restaurar en la misma corrida.", 0]);
}

/* ---------- Cuándo no toca nada ---------- */
{
  const r = await correr({ EN_SECO: "1" }, estado());
  eq("en seco, dice qué haría sin mover ni borrar", [r.movidas, r.borradas], [[], []]);
  eq("y lo que haría, lo lista", r.texto.includes("posts/p1/img1_1.jpg") && r.texto.includes("papelera/2026-08-01"), true);
}
{
  // 41 de 120: más de un cuarto (y del mínimo de 40). Una cuenta así es
  // una cuenta que salió mal.
  const muchos = Array.from({ length: 41 }, (_, i) => `posts/p${i}/img0.jpg`);
  const r = await correr({}, estado({ huerfanos: muchos }));
  eq("si habría que mover demasiado, no se toca NADA", [r.movidas, r.borradas], [[], []]);
  eq("y la corrida queda en rojo para que alguien mire", [r.codigo, r.resultado.frenado], [1, true]);
  eq("diciendo por qué", r.texto.includes("No se tocó nada"), true);
  // K6 (30/11/2026): el registro es público: cuando frena cuenta (por carpeta, por día) pero no lista los archivos; para verlos, «en seco» con «sin tope».
  eq("al frenar, el registro no lista ninguna ruta de archivo", [/  - posts\//.test(r.texto), r.texto.includes("posts/p0/img0.jpg"), r.texto.includes("Por carpeta: posts: 41")], [false, false, true]);
  eq("y dice cómo verlos: en seco con sin tope", r.texto.includes("«en seco» junto con «sin tope»"), true);
  const verLista = await correr({ EN_SECO: "1", SIN_TOPE: "1" }, estado({ huerfanos: muchos }));
  eq("en seco con sin tope sí los lista (es la forma de mirarlos)", [verLista.movidas, verLista.texto.includes("  - posts/p0/img0.jpg")], [[], true]);

  const s = await correr({ SIN_TOPE: "1" }, estado({ huerfanos: muchos }));
  eq("pedido a mano, sin tope, se mueve", s.movidas.length, 41);
}
{
  const r = await correr({}, estado({ total: 10, huerfanos: Array.from({ length: 8 }, (_, i) => `posts/p${i}/img0.jpg`) }));
  eq("en un bucket chico, el tope no frena una limpieza normal", r.movidas.length, 8);
  const grande = await correr({}, estado({ total: 1000, huerfanos: Array.from({ length: 200 }, (_, i) => `posts/p${i}/img0.jpg`) }));
  eq("y en uno grande, un quinto pasa", grande.movidas.length, 200);
}
{
  const r = await correr({ SUPABASE_SERVICE_ROLE_KEY: "" });
  eq("sin la llave, no arranca", r.error, "Falta SUPABASE_SERVICE_ROLE_KEY.");
  eq("ni le pide nada a nadie", r.reg.pedidos.length, 0);
}

/* ---------- Cuando algo falla ---------- */
{
  const r = await correr({}, { ...estado(), falla: /img1_1\.jpg$/ });
  eq("un archivo que no se puede mover no frena a los demás", r.movidas.length, 2);
  eq("pero queda dicho", [r.resultado.fallas.length, r.texto.includes("No se pudieron hacer 1")], [1, true]);
  eq("y la corrida queda en rojo", r.codigo, 1);
}
{
  const vencidos = Array.from({ length: 2300 }, (_, i) => `papelera/2026-08-01/posts/p${i}/a.jpg`);
  const r = await correr({}, estado({ huerfanos: [], vencidos }));
  eq("la papelera se vacía de a mil por pedido", r.borradas.map(t => t.length), [1000, 1000, 300]);
}

/* ---------- Devolver lo movido ---------- */
{
  const r = await correr({ RESTAURAR: "2026-09-20" }, estado({ restaurar: ["papelera/2026-09-20/posts/p1/img0.jpg", "papelera/2026-09-20/replies/r1/arch0.pdf"] }));
  eq("se le pregunta a la base qué se movió ese día", r.reg.pedidos[0].cuerpo.p_restaurar, "2026-09-20");
  eq("y cada archivo vuelve a su lugar", r.movidas, [["papelera/2026-09-20/posts/p1/img0.jpg", "posts/p1/img0.jpg"],
                                                    ["papelera/2026-09-20/replies/r1/arch0.pdf", "replies/r1/arch0.pdf"]]);
  eq("sin limpiar nada esa vez", r.borradas, []);
  const mal = await correr({ RESTAURAR: "ayer" });
  eq("una fecha mal escrita se rechaza antes de tocar nada", [mal.error, mal.reg.pedidos.length],
     ["RESTAURAR tiene que ser una fecha AAAA-MM-DD, no «ayer».", 0]);
}

console.log(`\n${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
