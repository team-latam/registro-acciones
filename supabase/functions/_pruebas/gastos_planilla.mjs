/* ======================================================================
   La carga a la planilla, la parte que no depende de nada de afuera (supabase/functions/_compartido/gastos_planilla.mjs):
   qué filas se aceptan, en qué solapa va cada una, cómo se reparte un viaje que cruza de mes, cómo se ven en la vista previa y cómo
   se le habla al puente. Con gastos y personas inventados.
   ====================================================================== */
import { MESES_CORTOS, ACTIVIDADES, MAX_FILAS, esUuid, fechaValida, solapaDe, anioDeSolapa, fechaParaVer, filaValida, validarFilas, repartir, cruzaDeMes, opcionesDeMes,
  celdasDe, totalesPorMoneda, motivoDelPuente, pedirAlPuente, conAjustes, limpiarProblemas } from "../_compartido/gastos_planilla.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const G = n => `c1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fila = (n, extra = {}) => ({ id: G(n), fecha: "2026-12-01", concepto: "Almuerzo " + n, actividad: "Visita", tipo: "Comida", moneda: "USD", monto: 20, forma: "Efectivo", quien: "Ana Pérez", factura: "Sí", obs: "", ...extra });

/* ---------- Fechas y solapas ---------- */
eq("los doce meses, tres letras", MESES_CORTOS, ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"]);
eq("solapaDe: «2026-12-03» → DIC26, enero → ENE27, septiembre → SEP26", [solapaDe("2026-12-03"), solapaDe("2027-01-31"), solapaDe("2026-09-01")], ["DIC26", "ENE27", "SEP26"]);
eq("solapaDe: una fecha que no existe o mal escrita → null", [solapaDe("2026-02-30"), solapaDe("2026-13-01"), solapaDe("3-12-2026"), solapaDe(""), solapaDe(null), solapaDe("1999-12-01"), solapaDe("2101-01-01")], [null, null, null, null, null, null, null]);
eq("solapaDe: el 29 de febrero solo en año bisiesto", [solapaDe("2028-02-29"), solapaDe("2027-02-29")], ["FEB28", null]);
eq("fechaValida: lo mismo, sí o no", [fechaValida("2026-12-03"), fechaValida("2026-12-3"), fechaValida("2026-00-10"), fechaValida(20261203)], [true, false, false, false]);
eq("anioDeSolapa: DIC26 → 2026, ENE27 → 2027; lo que no es una solapa → null", [anioDeSolapa("DIC26"), anioDeSolapa("ENE27"), anioDeSolapa("Resumen"), anioDeSolapa("dic26"), anioDeSolapa("DIC2026")], [2026, 2027, null, null, null]);
eq("fechaParaVer: sin ceros de más, día-mes-año", [fechaParaVer("2026-11-27"), fechaParaVer("2026-12-01"), fechaParaVer("2026-02-30")], ["27-11-2026", "1-12-2026", ""]);
eq("esUuid", [esUuid(G(1)), esUuid("123"), esUuid(null), esUuid(G(1).toUpperCase())], [true, false, false, false]);

/* ---------- Una fila ---------- */
eq("una fila bien formada pasa tal cual (y el monto al centavo)", filaValida(fila(1, { monto: 20.005 })), { ...fila(1), monto: 20.01 });
eq("lo que le sobra no pasa (solo lleva los campos de la planilla)", Object.keys(filaValida({ ...fila(1), extra: "x", cuenta: "Empleados" })).sort(), ["actividad", "concepto", "factura", "fecha", "forma", "id", "moneda", "monto", "obs", "quien", "tipo"]);
const malas = {
  "un ID que no es un UUID": { id: "123" }, "una fecha que no existe": { fecha: "2026-02-30" }, "una fecha de otra forma": { fecha: "4/12/2026" }, "un concepto vacío": { concepto: "   " }, "un concepto que no es texto": { concepto: 5 },
  "un concepto de más de 200 letras": { concepto: "x".repeat(201) }, "una actividad que no es de las cuatro": { actividad: "Congreso" }, "una actividad en minúscula": { actividad: "visita" }, "un tipo vacío": { tipo: "" },
  "un tipo de más de 80": { tipo: "x".repeat(81) }, "una moneda vacía": { moneda: "" }, "una moneda de más de 8": { moneda: "x".repeat(9) }, "un monto que es texto": { monto: "20" }, "un monto infinito": { monto: Infinity },
  "un monto que no es un número": { monto: NaN }, "un monto de diez mil millones": { monto: 1e10 }, "una forma de pago que no es texto": { forma: null }, "una forma de pago de más de 40": { forma: "x".repeat(41) },
  "un «quién pagó» de más de 200": { quien: "x".repeat(201) }, "una factura que no es Sí ni No": { factura: "Yes" }, "una factura vacía": { factura: "" }, "observaciones que no son texto": { obs: 5 }, "observaciones de más de 1000": { obs: "x".repeat(1001) },
};
for(const [que, extra] of Object.entries(malas)) eq(`una fila con ${que}: no pasa`, filaValida(fila(1, extra)), null);
eq("lo que no es un objeto: no pasa", [filaValida(null), filaValida(undefined), filaValida("x"), filaValida(5), filaValida([fila(1)])], [null, null, null, null, null]);
eq("el monto puede ser cero o negativo (un reintegro)", [filaValida(fila(1, { monto: 0 })).monto, filaValida(fila(1, { monto: -15.5 })).monto], [0, -15.5]);
eq("los renglones de las observaciones se mantienen; los caracteres de control raros se van; los espacios de los bordes también", filaValida(fila(1, { concepto: "  Taxi\u0007  ", obs: "Tarjeta terminada en 4821\r\nGasto en AR $ 150.000.-\n" })).obs + "|" + filaValida(fila(1, { concepto: "  Taxi\u0007  " })).concepto, "Tarjeta terminada en 4821\nGasto en AR $ 150.000.-|Taxi");
eq("las cuatro actividades pasan", ACTIVIDADES.map(a => !!filaValida(fila(1, { actividad: a }))), [true, true, true, true]);
eq("Sí y No pasan, sin otras formas", ["Sí", "No"].map(f => !!filaValida(fila(1, { factura: f }))), [true, true]);

eq("quién pagó (persona, organización u otro): si viene, pasa; si no es de los tres, la fila no pasa", [filaValida(fila(1, { pago: "organizacion" })).pago, "pago" in filaValida(fila(1)), filaValida(fila(1, { pago: "jefe" })), filaValida(fila(1, { pago: "" }))],
  ["organizacion", false, null, null]);

/* ---------- Lo que aceptan las listas de la planilla ---------- */
eq("conAjustes: cambia solo los textos de columnas conocidas, recortados; lo demás queda", conAjustes(fila(1), { quien: "Ana", factura: "Si", obs: "Pagó: X\r\nY", monto: 999, id: "otro", tipo: 5, concepto: "  ", moneda: "U$S-MUY-LARGA" }),
  { ...fila(1), quien: "Ana", factura: "Si", obs: "Pagó: X\nY", moneda: "U$S-MUY-" });
eq("conAjustes: sin ajustes (null, una lista, algo raro), la fila tal cual", [conAjustes(fila(1), null), conAjustes(fila(1), ["x"]), conAjustes(fila(1), "x")], [fila(1), fila(1), fila(1)]);
eq("limpiarProblemas: solo columnas conocidas, textos recortados y filas de las que se mandaron", limpiarProblemas([{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD", 3], filas: [0, 4, 1.5] }, { campo: "x", valor: "y" }, null], 3),
  [{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], filas: [0] }]);
eq("limpiarProblemas: algo que no es una lista, nada", limpiarProblemas("x"), []);

/* ---------- Una lista de filas ---------- */
eq("validarFilas: de 1 a 200, todas bien y sin repetir un gasto", [validarFilas([fila(1)]).ok, validarFilas([fila(1), fila(2)]).filas.map(f => f.id), validarFilas(Array.from({ length: MAX_FILAS }, (_, i) => fila(i + 1))).ok], [true, [G(1), G(2)], true]);
eq("validarFilas: ninguna, demasiadas, algo que no es lista, una mala entre buenas o un gasto repetido: no", [validarFilas([]).ok, validarFilas(Array.from({ length: MAX_FILAS + 1 }, (_, i) => fila(i + 1))).ok, validarFilas("x").ok, validarFilas(null).ok, validarFilas([fila(1), fila(2, { monto: "x" })]).ok, validarFilas([fila(1), fila(1)]).ok],
  [false, false, false, false, false, false]);

/* ---------- Repartir por mes ---------- */
const viaje = [fila(1, { fecha: "2026-11-27" }), fila(2, { fecha: "2026-11-28" }), fila(3, { fecha: "2026-11-29" }), fila(4, { fecha: "2026-11-30" }), fila(5, { fecha: "2026-12-01" }), fila(6, { fecha: "2026-12-02" })];
eq("un viaje que no cruza de mes: una sola solapa con todo, de cualquiera de las dos maneras", [repartir(viaje.slice(0, 4), "fin").map(g => [g.solapa, g.anio, g.filas.length]), repartir(viaje.slice(0, 4), "cada").map(g => [g.solapa, g.anio, g.filas.length])], [[["NOV26", 2026, 4]], [["NOV26", 2026, 4]]]);
eq("cruzaDeMes: no / sí", [cruzaDeMes(viaje.slice(0, 4)), cruzaDeMes(viaje)], [false, true]);
eq("«fin»: todo junto en el mes en que termina el viaje", repartir(viaje, "fin").map(g => [g.solapa, g.filas.length]), [["DIC26", 6]]);
eq("«cada»: cada gasto en su mes, de la solapa más vieja a la más nueva", repartir(viaje, "cada").map(g => [g.solapa, g.mes, g.filas.map(f => f.id)]), [["NOV26", "2026-11", [G(1), G(2), G(3), G(4)]], ["DIC26", "2026-12", [G(5), G(6)]]]);
eq("cualquier otra cosa que «cada» se toma como «fin»", repartir(viaje, "otra").map(g => g.solapa), ["DIC26"]);
eq("dentro de una solapa las filas van por fecha, y a igual fecha como llegaron (aunque lleguen desordenadas)", repartir([fila(3, { fecha: "2026-12-05" }), fila(1, { fecha: "2026-12-02" }), fila(2, { fecha: "2026-12-02" })], "fin")[0].filas.map(f => f.id), [G(1), G(2), G(3)]);
eq("un viaje de fin de año: «cada» arma la solapa de enero en el año que viene (y su carpeta)", repartir([fila(1, { fecha: "2026-12-30" }), fila(2, { fecha: "2027-01-02" })], "cada").map(g => [g.solapa, g.anio]), [["DIC26", 2026], ["ENE27", 2027]]);
eq("y «fin» lo lleva todo a enero de 2027", repartir([fila(1, { fecha: "2026-12-30" }), fila(2, { fecha: "2027-01-02" })], "fin").map(g => [g.solapa, g.anio]), [["ENE27", 2027]]);
eq("sin filas, nada", repartir([], "fin"), []);
eq("opcionesDeMes: lo que se le muestra a quien elige", opcionesDeMes(viaje), { cruza: true, fin: [{ solapa: "DIC26", n: 6 }], cada: [{ solapa: "NOV26", n: 4 }, { solapa: "DIC26", n: 2 }] });
eq("opcionesDeMes sin cruce: las dos iguales", opcionesDeMes(viaje.slice(0, 2)), { cruza: false, fin: [{ solapa: "NOV26", n: 2 }], cada: [{ solapa: "NOV26", n: 2 }] });

/* ---------- La vista previa: cada dato en su columna ---------- */
const CAB = ["Fecha", "Concepto", "Actividad", "Tipo", "Cuenta", "Procesado", "Moneda", "Monto", "Cotización", "Subtotal ARS", "Forma de pago", "¿Quién pagó?", "Factura", "Observaciones"];
const COL = { fecha: 1, concepto: 2, actividad: 3, tipo: 4, moneda: 7, monto: 8, forma: 11, quien: 12, factura: 13, obs: 14 };
eq("celdasDe: una fila como se vería, con Cuenta, Procesado, Cotización y Subtotal ARS vacíos", celdasDe(CAB, COL, fila(1, { fecha: "2026-11-27", monto: 150, obs: "Tarjeta terminada en 4821\nGasto en AR $ 150.000.-", forma: "Tarjeta", quien: "Organización" })),
  ["27-11-2026", "Almuerzo 1", "Visita", "Comida", "", "", "USD", "150.00", "", "", "Tarjeta", "Organización", "Sí", "Tarjeta terminada en 4821\nGasto en AR $ 150.000.-"]);
eq("celdasDe: las columnas están donde la planilla las tenga (cambiadas de lugar)", celdasDe(["Monto", "Fecha", "Concepto", "x"], { monto: 1, fecha: 2, concepto: 3 }, fila(1, { monto: 8.5 })), ["8.50", "1-12-2026", "Almuerzo 1", ""]);
eq("celdasDe: una columna que no existe o con un número raro se ignora", celdasDe(["Fecha", "Concepto"], { fecha: 1, concepto: 9, monto: 0, actividad: -1, tipo: 1.5, raro: 2 }, fila(1)), ["1-12-2026", ""]);
eq("celdasDe: sin columnas, todo vacío", celdasDe(["a", "b"], null, fila(1)), ["", ""]);
eq("totalesPorMoneda: por moneda y al centavo (sin errores de coma flotante)", totalesPorMoneda([fila(1, { monto: 0.1 }), fila(2, { monto: 0.2 }), fila(3, { moneda: "MX", monto: 150 }), fila(4, { monto: 448.5 })]), { USD: 448.8, MX: 150 });
eq("totalesPorMoneda: sin filas, nada", totalesPorMoneda([]), {});

/* ---------- Hablarle al puente ---------- */
const PUENTE = { url: "https://script.google.com/macros/s/AKfycbxInventadaInventadaInventada01/exec", clave: "UnaClaveLargaInventadaParaLasPruebas2026" };
const json = (v, estado = 200) => new Response(JSON.stringify(v), { status: estado });
{
  const visto = [];
  const traer = async (url, op) => { visto.push({ url, op }); return json({ ok: true, ultima: 4, estados: ["nueva"] }); };
  const r = await pedirAlPuente(traer, PUENTE, { accion: "planilla_ver", solapa: "DIC26" });
  eq("el puente: POST con la clave y el pedido, text/plain, siguiendo la redirección, con un tope de tiempo", [r, visto[0].url, visto[0].op.method, visto[0].op.redirect, visto[0].op.headers["Content-Type"], JSON.parse(visto[0].op.body), !!visto[0].op.signal],
    [{ ok: true, ultima: 4, estados: ["nueva"] }, PUENTE.url, "POST", "follow", "text/plain;charset=utf-8", { accion: "planilla_ver", solapa: "DIC26", clave: PUENTE.clave }, true]);
  let cuerpoVisto;
  await pedirAlPuente(async (u, op) => { cuerpoVisto = JSON.parse(op.body); return json({ ok: true }); }, PUENTE, { clave: "otra", accion: "planilla_ver" });
  eq("una clave que venga dentro del pedido no pisa la configurada (la que manda es la del puente)", cuerpoVisto.clave, PUENTE.clave);
}
{
  const dice = async (v, estado) => pedirAlPuente(async () => (v instanceof Error ? (() => { throw v; })() : json(v, estado)), PUENTE, {});
  eq("si el puente dice que no, se pasa la palabra (y las solapas o columnas que faltan, recortadas)", await dice({ ok: false, motivo: "solapa", solapas: ["ENE26", 5, "DIC26"] }), { ok: false, motivo: "solapa", solapas: ["ENE26", "DIC26"] });
  eq("«cabecera» trae qué columnas faltan", await dice({ ok: false, motivo: "cabecera", faltan: ["obs", 3] }), { ok: false, motivo: "cabecera", faltan: ["obs"] });
  eq("«lista» (algo que una lista de la planilla no acepta) trae los problemas, recortados", await dice({ ok: false, motivo: "lista", problemas: [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], filas: [0] }, { campo: "nada", valor: "x" }] }),
    { ok: false, motivo: "lista", problemas: [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], filas: [0] }] });
  eq("«clave» se dice «permiso» (para la app es un tema de permisos, no de la clave)", await dice({ ok: false, motivo: "clave" }), { ok: false, motivo: "permiso" });
  eq("cada palabra conocida pasa; una desconocida (o con texto de Google) es «google»", ["carpeta", "pedido", "ocupado", "limite", "permiso", "google", "sin-carpeta", "sin-planilla", "varias", "solapa", "cabecera", "filas-ocupadas", "lista", "otra cosa", "Error: ana@example.org", undefined, 5].map(motivoDelPuente),
    ["carpeta", "pedido", "ocupado", "limite", "permiso", "google", "sin-carpeta", "sin-planilla", "varias", "solapa", "cabecera", "filas-ocupadas", "lista", "google", "google", "google", "google"]);
  eq("una respuesta que no es JSON, o que no es un objeto, o con error de Google: «google»", [await pedirAlPuente(async () => new Response("<html>Iniciá sesión</html>", { status: 200 }), PUENTE, {}), await dice("texto"), await dice(null), await dice({ ok: true }, 500), await dice({ ok: "sí" })],
    [{ ok: false, motivo: "google" }, { ok: false, motivo: "google" }, { ok: false, motivo: "google" }, { ok: false, motivo: "google" }, { ok: false, motivo: "google" }]);
  eq("un corte de red: «google», y el texto del error (puede traer nombres) no sale", await dice(new Error("se cortó con ana@example.org")), { ok: false, motivo: "google" });
  eq("ok: true con otra forma igual pasa tal cual (lo que diga el puente)", await dice({ ok: true, n: 2, escritas: [G(1)] }), { ok: true, n: 2, escritas: [G(1)] });
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
