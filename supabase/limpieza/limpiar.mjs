/* ======================================================================
   La limpieza del bucket
   ======================================================================
   Quitar una foto de un posteo, cambiarla por otra o borrar el posteo
   entero dejaba el archivo en el bucket para siempre: ocupaba lugar del
   GB del plan, y quien tuviera la ruta lo seguía pudiendo abrir. La app no
   borra nunca (solo el admin fijo puede, ver 02-politicas.sql).

   Esto corre una vez por semana (.github/workflows/limpieza.yml):

   1. Le pregunta a la base qué sobra: limpieza_del_bucket(), en
      04-funciones.sql. Es lo que ninguna fila nombra —ni como foto, ni
      como adjunto, ni como miniatura de una foto que sí está— y tiene más
      de dos días.
   2. Lo MUEVE a papelera/<fecha de hoy>/, no lo borra. Si algún día la
      cuenta sale mal (una columna nueva con adjuntos que la función no
      conoce), lo movido se devuelve con RESTAURAR=<esa fecha>.
   3. Borra de verdad lo que lleva más de 30 días en la papelera.

   Y frena solo, sin tocar nada, si lo que habría que mover es más de un
   cuarto del bucket: eso no es limpieza, es la cuenta que salió mal. Para
   pasarlo hay que pedirlo a mano (SIN_TOPE=1), después de mirar la lista.

   Con EN_SECO=1 dice qué haría, sin mover ni borrar nada.
   ====================================================================== */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const GRACIA_DIAS = 2, PAPELERA_DIAS = 30;
const TOPE = 0.25, MINIMO_PARA_EL_TOPE = 40;

// Se lee al arrancar y no al cargar el archivo: así una prueba puede
// correr el trabajo varias veces con configuraciones distintas.
const cfg = { url: "", llave: "", seco: false, sinTope: false, restaurar: "", borrar: "" };

function leerConfiguracion(){
  // La dirección del proyecto sale de index.html: no es secreta (viaja al
  // navegador de cualquiera) y así hay un solo lugar donde cambiarla.
  let deLaApp = "";
  try{
    const app = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
    deLaApp = (/(?:const|let) SUPABASE_URL\s*=\s*["']([^"']+)["']/.exec(app) || [])[1] || "";
  }catch(err){
    throw new Error("No pude leer index.html para sacar la dirección de Supabase: " + err.message);
  }
  cfg.url = process.env.SUPABASE_URL || deLaApp;
  cfg.llave = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  cfg.seco = process.env.EN_SECO === "1";
  cfg.sinTope = process.env.SIN_TOPE === "1";
  cfg.restaurar = String(process.env.RESTAURAR || "").trim();
  cfg.borrar = String(process.env.BORRAR_PARA_SIEMPRE || "").trim();
  if(!cfg.url) throw new Error("Falta SUPABASE_URL.");
  if(!cfg.llave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY.");
  if(cfg.restaurar && !/^\d{4}-\d{2}-\d{2}$/.test(cfg.restaurar))
    throw new Error(`RESTAURAR tiene que ser una fecha AAAA-MM-DD, no «${cfg.restaurar}».`);
  if(cfg.borrar && !/^[1-9]\d{0,5}$/.test(cfg.borrar))
    throw new Error(`BORRAR_PARA_SIEMPRE tiene que ser la cantidad de archivos que se espera borrar (un número, no «${cfg.borrar}»).`);
  if(cfg.borrar && cfg.restaurar) throw new Error("No se puede borrar para siempre y restaurar en la misma corrida.");
}

async function pedir(camino, metodo = "GET", cuerpo){
  const res = await fetch(cfg.url + camino, {
    method: metodo,
    headers: { apikey: cfg.llave, Authorization: `Bearer ${cfg.llave}`, "Content-Type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await res.text();
  let datos = null;
  try{ datos = texto ? JSON.parse(texto) : null; }catch(e){ datos = texto; }
  if(!res.ok) throw new Error(`Supabase ${res.status} en ${camino}: ${String((datos && (datos.message || datos.error)) || texto).slice(0, 300)}`);
  return datos;
}
const mover = (desde, hasta) => pedir("/storage/v1/object/move", "POST",
  { bucketId: "adjuntos", sourceKey: desde, destinationKey: hasta });

// Para reconocer de qué son los archivos sin listar todos los nombres (el registro de esta corrida es público): cuántos hay por carpeta y, de los que llevan en el
// nombre la hora en que se subieron (comprobante_1794758707750.pdf), cuántos son de cada día (hora de Argentina). Así se ve, por ejemplo, que son de los días de las
// pruebas y no de ayer.
function resumen(lista){
  const porCarpeta = {}, porDia = {};
  let sinFecha = 0;
  for(const nombre of lista){
    const carpeta = String(nombre).split("/")[0] || "(raíz)";
    porCarpeta[carpeta] = (porCarpeta[carpeta] || 0) + 1;
    const ms = /_(\d{13})\./.exec(String(nombre));
    if(ms){ const dia = new Date(Number(ms[1]) - 3 * 3600e3).toISOString().slice(0, 10); porDia[dia] = (porDia[dia] || 0) + 1; }
    else sinFecha++;
  }
  const linea = o => Object.keys(o).sort().map(k => `${k}: ${o[k]}`).join(" · ");
  return [`Por carpeta: ${linea(porCarpeta)}`, Object.keys(porDia).length ? `Por día de subida (hora de Argentina): ${linea(porDia)}${sinFecha ? ` · sin fecha en el nombre: ${sinFecha}` : ""}` : ""].filter(Boolean).join("\n");
}
// De los archivos de Gastos (gastos/<id>/…, gastos/mov-<id>/…, gastos/cambio-<id>/…): ¿la fila a la que pertenecían todavía existe? Solo cantidades (el registro es
// público). Distingue tres casos: la fila se borró (un gasto de prueba que se eliminó), la fila sigue pero ya no tiene comprobante, o sigue y apunta a otro archivo (el
// comprobante se reemplazó). Si algo falla, lo dice y sigue: es información, no puede frenar la limpieza.
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
// Cuenta, y si la consulta falla tira el error (quien pide solo para informar lo atrapa; quien lo usa para decidir no sigue sin saber).
async function contarFilas(lista){
  const tablas = { gastos: new Map(), gastos_movimientos: new Map(), gastos_cambios: new Map() };
  const cuentas = { deGastos: 0, borradas: 0, sinComprobante: 0, otroComprobante: 0 };
  for(const nombre of lista){
    const m = new RegExp(`^gastos/(?:(mov|cambio)-)?(${UUID})/`, "i").exec(String(nombre));
    if(!m) continue;
    cuentas.deGastos++;
    const tabla = m[1] === "mov" ? "gastos_movimientos" : m[1] === "cambio" ? "gastos_cambios" : "gastos";
    const id = m[2].toLowerCase();
    if(!tablas[tabla].has(id)) tablas[tabla].set(id, []);
    tablas[tabla].get(id).push(String(nombre));
  }
  if(!cuentas.deGastos) return cuentas;
  for(const [tabla, ids] of Object.entries(tablas)){
    const todos = [...ids.keys()];
    for(let i = 0; i < todos.length; i += 50){
      const tanda = todos.slice(i, i + 50);
      const filas = await pedir(`/rest/v1/${tabla}?select=id,archivo&id=in.(${tanda.join(",")})`);
      const porId = new Map((Array.isArray(filas) ? filas : []).map(f => [String(f.id).toLowerCase(), f]));
      for(const id of tanda){
        const cuantos = ids.get(id).length, fila = porId.get(id);
        if(!fila) cuentas.borradas += cuantos;
        else if(!fila.archivo) cuentas.sinComprobante += cuantos;
        else cuentas.otroComprobante += cuantos;
      }
    }
  }
  return cuentas;
}
async function queFilasSiguen(lista){
  try{
    const c = await contarFilas(lista);
    if(!c.deGastos) return "";
    return `De Gastos (${c.deGastos}): su fila ya no existe: ${c.borradas} · la fila sigue pero sin comprobante: ${c.sinComprobante} · la fila sigue con otro comprobante (se reemplazó): ${c.otroComprobante}`;
  }catch(err){
    return `De Gastos: no pude comprobar si sus filas siguen (${String(err.message).slice(0, 120)}).`;
  }
}
const muestra = (lista, cuantos = 20) => lista.slice(0, cuantos).map(n => `  - ${n}`).join("\n")
  + (lista.length > cuantos ? `\n  - … y ${lista.length - cuantos} más` : "");

// Devuelve por qué NO se puede borrar para siempre (o "" si se puede).
async function porQueNoBorrar(huerfanos){
  if(huerfanos.length !== Number(cfg.borrar)) return `ahora hay ${huerfanos.length}`;
  const ajenos = huerfanos.filter(n => !String(n).startsWith("gastos/")).length;
  if(ajenos) return `${ajenos} no son de Gastos`;
  let c;
  try{ c = await contarFilas(huerfanos); }
  catch(err){ return `no pude comprobar si sus gastos siguen (${String(err.message).slice(0, 120)})`; }
  if(c.borradas !== huerfanos.length) return `${huerfanos.length - c.borradas} pertenecen a un gasto que todavía existe`;
  return "";
}

async function main(){
  leerConfiguracion();
  // Una sola fecha para toda la corrida, aunque cruce la medianoche.
  const hoy = new Date().toISOString().slice(0, 10);
  const estado = await pedir("/rest/v1/rpc/limpieza_del_bucket", "POST",
    { p_gracia: GRACIA_DIAS, p_papelera: PAPELERA_DIAS, p_restaurar: cfg.restaurar || null }) || {};
  const total = Number(estado.total) || 0;
  const huerfanos = Array.isArray(estado.huerfanos) ? estado.huerfanos : [];
  const vencidos = Array.isArray(estado.vencidos) ? estado.vencidos : [];
  const fallas = [];

  /* ---- Devolver lo que se movió un día ---- */
  if(cfg.restaurar){
    const aDevolver = Array.isArray(estado.restaurar) ? estado.restaurar : [];
    const prefijo = `papelera/${cfg.restaurar}/`;
    console.log(`## Devolver lo que la limpieza movió el ${cfg.restaurar}\n`);
    console.log(`En la papelera de ese día: ${aDevolver.length}${cfg.seco ? " (en seco: no se mueve nada)" : ""}`);
    if(aDevolver.length) console.log(muestra(aDevolver));
    if(cfg.seco) return { devueltos: 0, fallas };
    let devueltos = 0;
    for(const nombre of aDevolver){
      try{ await mover(nombre, nombre.slice(prefijo.length)); devueltos++; }
      catch(err){ fallas.push(`${nombre}: ${err.message}`); }
    }
    console.log(`\nDevueltos a su lugar: ${devueltos}.`);
    if(fallas.length){ console.log(`\nNo se pudieron devolver ${fallas.length}:\n${muestra(fallas)}`); process.exitCode = 1; }
    return { devueltos, fallas };
  }

  console.log(`## Limpieza del bucket — ${hoy}\n`);
  console.log(`- Archivos en el bucket: ${total}`);
  console.log(`- Que ninguna fila nombra (con más de ${GRACIA_DIAS} días): ${huerfanos.length}`);
  console.log(`- En la papelera hace más de ${PAPELERA_DIAS} días: ${vencidos.length}`);

  // Más de un cuarto del bucket de una vez no es limpieza: es la cuenta que
  // salió mal. Se frena sin tocar nada, y la corrida queda en rojo para
  // que alguien mire.
  const tope = Math.max(MINIMO_PARA_EL_TOPE, Math.floor(total * TOPE));
  if(huerfanos.length > tope && !cfg.sinTope){
    console.log(`\n### ⛔ No se tocó nada`);
    console.log(`Habría que mover ${huerfanos.length} de ${total} archivos, y el tope es ${tope}. Eso no es limpieza: es casi`
      + ` seguro una cuenta que salió mal (una columna nueva con adjuntos, una tabla que se vació).`
      + ` Si la lista está bien, se corre a mano con «sin tope».\n`);
    console.log(resumen(huerfanos));
    console.log((await queFilasSiguen(huerfanos)) + "\n");
    // Sin la lista de archivos: este registro es público y cada ruta nombra un gasto o un posteo (decidido por el usuario el 30/11/2026, docs/AUDITORIA.md, K6/D32).
    // Para verla: «en seco» junto con «sin tope» (no mueve ni borra nada), que la imprime en el registro de esa corrida a mano.
    console.log(`La lista de archivos no se muestra acá (este registro es público). Para verla: a mano, «en seco» junto con «sin tope».`);
    process.exitCode = 1;
    return { movidos: 0, borrados: 0, frenado: true, fallas };
  }

  // Borrar de verdad, sin papelera: lo pidió el usuario (29/11/2026) para los comprobantes de las pruebas del lector, cuyos gastos ya no existen. No se puede deshacer, así
  // que solo se hace si la corrida confirma, una por una, las tres cosas que él vio: la cantidad exacta que escribió, que todos sean de Gastos y que la fila de todos haya
  // desaparecido. Cualquier duda (o si no se pudo mirar) y no se toca nada.
  let paraSiempre = false;
  if(cfg.borrar){
    const razon = await porQueNoBorrar(huerfanos);
    if(razon){
      console.log(`\n### ⛔ No se borró nada`);
      console.log(`Se pidió borrar para siempre ${cfg.borrar} archivos, pero ${razon}. Se mira de nuevo en seco y se vuelve a pedir con la cantidad que diga.`);
      process.exitCode = 1;
      return { movidos: 0, borrados: 0, paraSiempre: 0, frenado: true, fallas };
    }
    paraSiempre = true;
  }

  if(cfg.seco){
    if(huerfanos.length){
      const filas = await queFilasSiguen(huerfanos);
      console.log(`\n${paraSiempre ? `Se BORRARÍAN PARA SIEMPRE, sin papelera (${huerfanos.length})` : `Se moverían a papelera/${hoy}/ (${huerfanos.length})`}:\n${resumen(huerfanos)}${filas ? "\n" + filas : ""}\n${muestra(huerfanos)}`);
    }
    if(vencidos.length) console.log(`\nSe borrarían de la papelera:\n${muestra(vencidos)}`);
    console.log(`\n(En seco: no se movió ni se borró nada.)`);
    return { movidos: 0, borrados: 0, fallas };
  }

  // De a mil: es lo que acepta la API por pedido.
  const borrarDeAMil = async (lista, que) => {
    let hechos = 0;
    for(let i = 0; i < lista.length; i += 1000){
      const tanda = lista.slice(i, i + 1000);
      try{
        const r = await pedir("/storage/v1/object/adjuntos", "DELETE", { prefixes: tanda });
        hechos += Array.isArray(r) ? r.length : tanda.length;
      }catch(err){ fallas.push(`borrar ${tanda.length} ${que}: ${err.message}`); }
    }
    return hechos;
  };
  let movidos = 0, borradosParaSiempre = 0;
  if(paraSiempre) borradosParaSiempre = await borrarDeAMil(huerfanos, "para siempre");
  else for(const nombre of huerfanos){
    try{ await mover(nombre, `papelera/${hoy}/${nombre}`); movidos++; }
    catch(err){ fallas.push(`mover ${nombre}: ${err.message}`); }
  }
  const borrados = await borrarDeAMil(vencidos, "de la papelera");

  // Sin la lista: el registro de esta corrida es público, y cada ruta
  // nombra un posteo (docs/AUDITORIA.md, I4). Para ver cuáles, se corre en
  // seco a mano, o se mira la papelera en el panel de Supabase.
  if(borradosParaSiempre) console.log(`\nBorrados para siempre, sin papelera: ${borradosParaSiempre}. No se pueden devolver.`);
  if(movidos) console.log(`\nMovidos a papelera/${hoy}/: ${movidos}. Se devuelven con «restaurar ${hoy}».`);
  if(borrados) console.log(`\nBorrados de la papelera (más de ${PAPELERA_DIAS} días): ${borrados}.`);
  if(!movidos && !borrados && !borradosParaSiempre && !fallas.length) console.log(`\nNo había nada que limpiar.`);
  if(fallas.length){ console.log(`\nNo se pudieron hacer ${fallas.length}:\n${muestra(fallas)}`); process.exitCode = 1; }
  return { movidos, borrados, paraSiempre: borradosParaSiempre, fallas };
}

// Se ejecuta solo cuando se lo corre a él; importarlo desde una prueba no
// dispara nada.
if(import.meta.url === pathToFileURL(process.argv[1] || "").href){
  main().catch(err => { console.error("✗ " + err.message); process.exit(1); });
}
export { main, GRACIA_DIAS, PAPELERA_DIAS };
