/* ======================================================================
   Gastos: la carga a la planilla «Rendición de gastos» — lo que no depende de Google ni de la base
   ======================================================================
   Etapa 3 del módulo de Gastos (docs/rendicion-gastos/README.md, «Etapa 3»). Acá está lo que se puede probar sin nada de afuera: qué filas
   se aceptan, en qué solapa (mes) va cada una, cómo se reparte un viaje que cruza de mes, cómo se ven las filas en la vista previa y cómo se
   le habla al puente. La función de Supabase (gastos_planilla_funcion.mjs) lo une con la base y con el puente; la planilla la escribe el
   puente (supabase/functions/_puente_gastos/puente.gs), que vuelve a comprobar todo lo que importa.

   Las filas las arma la app (con el mismo armado que la planilla del PDF de entrega) y llegan acá en castellano, listas para escribir:
     { id, fecha, concepto, actividad, tipo, moneda, monto, forma, quien, factura, obs, pago? }
   `pago` (desde el 22/12/2026) dice quién pagó sin palabras: «persona», «organizacion» u «otro». Con él, el puente elige la opción de la lista
   desplegable de «¿Quién pagó?» que corresponde (la planilla del usuario solo acepta el nombre de la persona, la organización u «Otro»).
   No se escribe «Cuenta», «Procesado», «Cotización» ni «Subtotal ARS»: las completa la persona o la planilla (decidido el 3/12/2026).

   Es JavaScript sin nada de Node ni de Deno: se prueba en supabase/functions/_pruebas/gastos_planilla.mjs.
   ====================================================================== */

export const MESES_CORTOS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
export const ACTIVIDADES = ["Rutina", "Visita", "Curso", "Seminario"];
export const MAX_FILAS = 200;
export const PAGOS = ["persona", "organizacion", "otro"];
// Las columnas que Toldot llena (las que pueden tener un problema con una lista de la planilla).
export const CAMPOS = ["fecha", "concepto", "actividad", "tipo", "moneda", "monto", "forma", "quien", "factura", "obs"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

export const esUuid = x => typeof x === "string" && UUID.test(x);

/* ---------- Fechas y solapas ---------- */
export function fechaValida(iso){
  const m = FECHA.exec(String(iso));
  if(!m) return false;
  const a = Number(m[1]), me = Number(m[2]), d = Number(m[3]), f = new Date(Date.UTC(a, me - 1, d));
  return a >= 2000 && a <= 2100 && f.getUTCFullYear() === a && f.getUTCMonth() === me - 1 && f.getUTCDate() === d;
}
// «2026-12-03» → «DIC26» (el nombre de la solapa de ese mes en la planilla), o null si la fecha no vale.
export const solapaDe = iso => fechaValida(iso) ? MESES_CORTOS[Number(iso.slice(5, 7)) - 1] + iso.slice(2, 4) : null;
// «DIC26» → 2026 (la carpeta del año en la que está la planilla).
export const anioDeSolapa = solapa => { const m = /^[A-Z]{3}(\d{2})$/.exec(String(solapa)); return m ? 2000 + Number(m[1]) : null; };
// «2026-11-27» → «27-11-2026» (como se ve en la vista previa).
export const fechaParaVer = iso => fechaValida(iso) ? `${Number(iso.slice(8, 10))}-${Number(iso.slice(5, 7))}-${iso.slice(0, 4)}` : "";

/* ---------- Las filas ---------- */
const limpiar = (t, max) => String(t).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
// Una fila bien formada, o null. Los textos se recortan de espacios y de caracteres de control (un salto de línea sí se queda, en «obs»).
export function filaValida(f){
  if(!f || typeof f !== "object" || Array.isArray(f)) return null;
  if(!esUuid(f.id) || !fechaValida(f.fecha)) return null;
  if(typeof f.concepto !== "string" || !f.concepto.trim() || f.concepto.length > 200) return null;
  if(!ACTIVIDADES.includes(f.actividad)) return null;
  if(typeof f.tipo !== "string" || !f.tipo.trim() || f.tipo.length > 80) return null;
  if(typeof f.moneda !== "string" || !f.moneda.trim() || f.moneda.length > 8) return null;
  if(typeof f.monto !== "number" || !Number.isFinite(f.monto) || Math.abs(f.monto) >= 1e10) return null;
  if(typeof f.forma !== "string" || f.forma.length > 40) return null;
  if(typeof f.quien !== "string" || f.quien.length > 200) return null;
  if(f.factura !== "Sí" && f.factura !== "No") return null;
  if(typeof f.obs !== "string" || f.obs.length > 1000) return null;
  if(f.pago !== undefined && !PAGOS.includes(f.pago)) return null;
  return { id: f.id, fecha: f.fecha, concepto: limpiar(f.concepto, 200), actividad: f.actividad, tipo: limpiar(f.tipo, 80), moneda: limpiar(f.moneda, 8),
    monto: Math.round(f.monto * 100) / 100, forma: limpiar(f.forma, 40), quien: limpiar(f.quien, 200), factura: f.factura,
    obs: limpiarObs(f.obs), ...(f.pago ? { pago: f.pago } : {}) };
}
const limpiarObs = t => String(t).replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/g, " ").replace(/\r\n?/g, "\n").trim().slice(0, 1000);

/* ---------- Lo que aceptan las listas desplegables de la planilla ---------- */
// El puente (versión 2) dice, para cada fila, qué escribiría distinto de lo que mandó la app («Sí» → «Si», «Ana Pérez» → «Ana»…): la vista
// previa muestra eso, que es lo que va a quedar en la planilla. Solo se toman textos y solo de las columnas de texto, recortados como una fila.
const TOPES = { concepto: 200, actividad: 200, tipo: 80, moneda: 8, forma: 40, quien: 200, factura: 40 };
export function conAjustes(f, a){
  if(!a || typeof a !== "object" || Array.isArray(a)) return f;
  const x = { ...f };
  for(const [campo, tope] of Object.entries(TOPES)) if(typeof a[campo] === "string" && a[campo].trim()) x[campo] = limpiar(a[campo], tope);
  if(typeof a.obs === "string") x.obs = limpiarObs(a.obs);
  return x;
}
// Lo que una lista estricta no acepta, como lo dice el puente: [{ campo, valor, opciones, filas }], recortado y solo con filas de las que se mandaron (0..n-1).
export function limpiarProblemas(lista, n){
  if(!Array.isArray(lista)) return [];
  return lista.filter(p => p && CAMPOS.includes(p.campo) && typeof p.valor === "string").slice(0, 20).map(p => ({
    campo: p.campo, valor: limpiar(p.valor, 80),
    opciones: (Array.isArray(p.opciones) ? p.opciones : []).filter(o => typeof o === "string").slice(0, 40).map(o => limpiar(o, 60)),
    filas: (Array.isArray(p.filas) ? p.filas : []).filter(i => Number.isInteger(i) && i >= 0 && (n === undefined || i < n)),
  }));
}
// { ok: true, filas } o { ok: false }: una lista de 1 a 200 filas, todas bien formadas y sin un mismo gasto repetido.
export function validarFilas(filas){
  if(!Array.isArray(filas) || !filas.length || filas.length > MAX_FILAS) return { ok: false };
  const vistas = new Set(), limpias = [];
  for(const f of filas){
    const v = filaValida(f);
    if(!v || vistas.has(v.id)) return { ok: false };
    vistas.add(v.id); limpias.push(v);
  }
  return { ok: true, filas: limpias };
}

/* ---------- Un viaje que cruza de mes ---------- */
// Cada solapa con sus filas, de la más vieja a la más nueva. «fin»: todo en el mes en que termina (el de la fecha más nueva);
// «cada»: cada gasto en el mes de su fecha. Dentro de una solapa, las filas van por fecha (y a igual fecha, como llegaron).
export function repartir(filas, como){
  const porFecha = filas.map((f, i) => [f, i]).sort((a, b) => a[0].fecha < b[0].fecha ? -1 : a[0].fecha > b[0].fecha ? 1 : a[1] - b[1]).map(x => x[0]);
  if(!porFecha.length) return [];
  const claves = new Map();   // «2026-12» → filas
  const clave = f => como === "cada" ? f.fecha.slice(0, 7) : porFecha[porFecha.length - 1].fecha.slice(0, 7);
  porFecha.forEach(f => { const k = clave(f); if(!claves.has(k)) claves.set(k, []); claves.get(k).push(f); });
  return [...claves.keys()].sort().map(k => { const solapa = solapaDe(k + "-01"); return { mes: k, solapa, anio: anioDeSolapa(solapa), filas: claves.get(k) }; });
}
// ¿Las filas caen en más de un mes? Si no, no hay nada que preguntar.
export const cruzaDeMes = filas => new Set(filas.map(f => f.fecha.slice(0, 7))).size > 1;
// Para la pregunta «¿dónde se cargan?»: cuántas filas irían a cada solapa con cada respuesta.
export const opcionesDeMes = filas => ({
  cruza: cruzaDeMes(filas),
  fin: repartir(filas, "fin").map(g => ({ solapa: g.solapa, n: g.filas.length })),
  cada: repartir(filas, "cada").map(g => ({ solapa: g.solapa, n: g.filas.length })),
});

/* ---------- La vista previa ---------- */
// Las filas como se verían en la planilla: una lista de textos por fila, de la misma largura que los títulos de la planilla
// (`cabecera`) y con cada dato en su columna (`columnas`: campo → número de columna, desde 1). Lo que no se llena queda vacío.
export function celdasDe(cabecera, columnas, f){
  const txt = {
    fecha: fechaParaVer(f.fecha), concepto: f.concepto, actividad: f.actividad, tipo: f.tipo, moneda: f.moneda, monto: f.monto.toFixed(2),
    forma: f.forma, quien: f.quien, factura: f.factura, obs: f.obs,
  };
  const porColumna = {};
  for(const [campo, col] of Object.entries(columnas || {})) if(Number.isInteger(col) && col >= 1 && txt[campo] !== undefined) porColumna[col - 1] = txt[campo];
  return cabecera.map((_, i) => porColumna[i] ?? "");
}
// La suma de los montos, por moneda y al centavo.
export function totalesPorMoneda(filas){
  const t = {};
  for(const f of filas) t[f.moneda] = Math.round(((t[f.moneda] || 0) + f.monto) * 100) / 100;
  return t;
}

/* ---------- El puente ---------- */
// Lo que el puente contesta cuando algo sale mal (una palabra) → lo que le decimos a la app. Una palabra que no conocemos es «google».
const MOTIVOS = new Set(["clave", "carpeta", "pedido", "ocupado", "limite", "permiso", "google", "sin-carpeta", "sin-planilla", "varias", "solapa", "cabecera", "filas-ocupadas", "lista"]);
export const motivoDelPuente = m => MOTIVOS.has(m) ? (m === "clave" ? "permiso" : m) : "google";

// Le pide algo al puente (Apps Script) y devuelve lo que contesta: { ok: true, … } o { ok: false, motivo, solapas?, faltan?, problemas? }.
// Apps Script contesta con una redirección, que se sigue sola; «text/plain» porque es lo que acepta sin pedir permiso de origen.
// Un corte de red o que Apps Script tarde de más: «google» (nunca el texto, que puede traer nombres).
export async function pedirAlPuente(traer, puente, cuerpo, { espera = 100_000 } = {}){
  try{
    const r = await traer(puente.url, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...cuerpo, clave: puente.clave }), signal: AbortSignal.timeout(espera) });
    const c = await r.json().catch(() => null);
    if(!r.ok || !c || typeof c !== "object") return { ok: false, motivo: "google" };
    if(c.ok !== true){
      const sal = { ok: false, motivo: motivoDelPuente(c.motivo) };
      if(Array.isArray(c.solapas)) sal.solapas = c.solapas.filter(x => typeof x === "string").slice(0, 24);
      if(Array.isArray(c.faltan)) sal.faltan = c.faltan.filter(x => typeof x === "string").slice(0, 12);
      if(sal.motivo === "lista") sal.problemas = limpiarProblemas(c.problemas);
      return sal;
    }
    return c;
  }catch(e){
    return { ok: false, motivo: "google" };
  }
}
