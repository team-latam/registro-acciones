/* ======================================================================
   La función `gastos-drive` de Supabase: copiar los comprobantes de Gastos a Drive
   ======================================================================
   Etapa 2 del módulo de Gastos (docs/rendicion-gastos/README.md, «Etapa 2»). Toda la lógica de las carpetas y del
   archivo está en gastos_drive.mjs; esto es lo que la conecta con la app y con la base.

   Pedidos (todos con la sesión de quien llama; ninguno usa una llave de servicio):
     { accion: "copiar", gasto }               copia el comprobante de ese gasto a su carpeta de Drive y anota cómo salió
     { accion: "previsualizar", gasto }        (admin) a dónde iría ese comprobante y cómo se llamaría, sin subir nada
     { accion: "comprobar-anio", link }        (admin) ¿ese link es de una carpeta donde Toldot puede crear cosas?
     { accion: "carpetas", anio }              (admin) los nombres de las carpetas de adentro de «Control de Gastos» de ese año

   Quién puede: no lo decide esta función: se lo pregunta a la base CON LA SESIÓN de quien llama. `gastos_drive_destino` contesta
   null si el gasto no es de quien llama (ni de un gestor), y `puede_gestionar_gastos_drive` dice si es admin. La función lee el
   comprobante del bucket con esa misma sesión (la política del bucket decide) y lo sube a Drive con la cuenta de servicio de
   Gastos, que solo ve lo que se le compartió. A dónde va sale de la base, nunca de lo que mande el navegador: el navegador solo
   dice QUÉ gasto. «Copiar» pide a Google el permiso de escribir; lo demás, solo el de leer.

   Es JavaScript sin nada de Node ni de Deno: se prueba con un Google, un Supabase y un bucket de mentira en
   supabase/functions/_pruebas/gastos_drive_funcion.mjs.
   ====================================================================== */
import { encabezados } from "./web.mjs";
import { leerCuenta, permisoDeGoogle } from "./google.mjs";
import { idDeLink } from "./brujula.mjs";
import { ALCANCE_DRIVE, planDeDestino, nombreDelArchivo, carpetasDe, comprobarCarpeta, copiarComprobante } from "./gastos_drive.mjs";

export const ALCANCE_LECTURA = "https://www.googleapis.com/auth/drive.readonly";
const GASTO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_CARPETAS = 300;
class SinSesion extends Error {}

const ACCIONES = ["copiar", "previsualizar", "comprobar-anio", "carpetas"];

export async function atender(req, { env, fetch: traer = fetch, ahora = Date.now } = {}){
  const h = encabezados(req.headers.get("origin"));
  const responder = (datos, estado = 200) => new Response(JSON.stringify(datos), { status: estado, headers: h });
  if(req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if(req.method !== "POST") return responder({ error: "metodo" }, 405);

  const autorizacion = req.headers.get("authorization") || "";
  const apikey = req.headers.get("apikey") || "";
  if(!/^Bearer \S+$/.test(autorizacion) || !apikey) return responder({ error: "sin-sesion" }, 401);

  const url = env("SUPABASE_URL");
  const cuentaTexto = env("GOOGLE_CUENTA_GASTOS");
  if(!url || !cuentaTexto) return responder({ error: "sin-configurar" }, 503);

  let pedido;
  try{ pedido = await req.json(); }catch(e){ return responder({ error: "pedido" }, 400); }
  const accion = pedido && pedido.accion;
  if(!ACCIONES.includes(accion)) return responder({ error: "pedido" }, 400);
  const gasto = String(pedido.gasto ?? "");
  if((accion === "copiar" || accion === "previsualizar") && !GASTO_ID.test(gasto)) return responder({ error: "pedido" }, 400);

  const conSesion = { apikey, Authorization: autorizacion, "Content-Type": "application/json" };
  // Una llamada a la base con la sesión de quien llama. Una sesión que no vale es 401; cualquier otra cosa, un error de la base.
  const rpc = async (nombre, args) => {
    const r = await traer(`${url}/rest/v1/rpc/${nombre}`, { method: "POST", headers: conSesion, body: JSON.stringify(args || {}) });
    if(r.status === 401) throw new SinSesion();
    if(!r.ok) throw new Error(`base ${r.status}`);
    return r.json();
  };
  const permiso = alcance => permisoDeGoogle(leerCuenta(cuentaTexto), { fetch: traer, ahora: ahora(), alcance });

  try{
    /* ---------- Lo que es solo de un admin ---------- */
    if(accion !== "copiar"){
      if((await rpc("puede_gestionar_gastos_drive")) !== true) return responder({ error: "no-admin" }, 403);
      if(accion === "comprobar-anio"){
        const id = idDeLink(pedido.link);
        if(!id) return responder({ caso: "link" });
        let token;
        try{ token = await permiso(ALCANCE_LECTURA); }catch(e){ console.error(e.message); return responder({ error: "google-permiso" }, 502); }
        const r = await comprobarCarpeta(traer, token, id);
        return r.caso === "google" ? responder({ error: "google" }, 502) : responder(r);
      }
      const anio = Number(pedido.anio);
      if(accion === "carpetas"){
        if(!Number.isInteger(anio) || anio < 2000 || anio > 2100) return responder({ error: "pedido" }, 400);
        // La carpeta del año sale de la base, con la sesión del admin: la cuenta de servicio no se puede usar para mirar cualquier cosa de Drive.
        const f = await traer(`${url}/rest/v1/gastos_drive_anios?${new URLSearchParams({ select: "carpeta", anio: `eq.${anio}` })}`, { headers: conSesion });
        if(f.status === 401) return responder({ error: "sin-sesion" }, 401);
        if(!f.ok) return responder({ error: "base" }, 502);
        const filas = await f.json();
        if(!filas.length) return responder({ caso: "sin-carpeta" });
        let token;
        try{ token = await permiso(ALCANCE_LECTURA); }catch(e){ console.error(e.message); return responder({ error: "google-permiso" }, 502); }
        const todas = await carpetasDe(traer, token, filas[0].carpeta);
        const nombres = [...new Set(todas.map(c => String(c.name)))].sort((a, b) => a.localeCompare(b, "es"));
        return responder({ caso: "ok", carpetas: nombres.slice(0, MAX_CARPETAS), hay_mas: nombres.length > MAX_CARPETAS });
      }
    }

    /* ---------- A dónde iría un comprobante ---------- */
    const d = await rpc("gastos_drive_destino", { p_gasto: gasto });
    if(d === null) return responder({ error: "no-encontrado" }, 404);
    if(accion === "copiar" && !d.activo) return responder({ estado: "apagado" });
    if(!d.listo) return responder(accion === "copiar" ? { estado: "todavia", motivo: d.motivo } : { listo: false, motivo: d.motivo });
    const plan = planDeDestino({ rutina: d.rutina, mesRutina: d.mes_rutina, desde: d.desde, fechaGasto: d.gasto.fecha, lugar: d.lugar, deQuien: d.de_quien });
    const anioId = plan && d.anios ? d.anios[String(plan.anio)] : null;
    const nombre = plan ? nombreDelArchivo({ fecha: d.gasto.fecha, concepto: d.gasto.concepto, actividad: plan.actividad, nombreOriginal: d.gasto.archivo_nombre, tipo: d.gasto.archivo_tipo }) : null;

    if(accion === "previsualizar"){
      // Sin subir nada: la ruta con los nombres, y si la carpeta de la persona está donde tiene que estar.
      let personaEnDrive = null;
      if(plan && anioId && d.persona){
        try{ personaEnDrive = (await carpetasDe(traer, await permiso(ALCANCE_LECTURA), anioId, d.persona)).length > 0; }catch(e){ personaEnDrive = null; }
      }
      return responder({ listo: true, plan: plan ? { anio: plan.anio, persona: d.persona, mes: plan.carpetaMes, hoja: plan.carpetaHoja, nombre } : null,
        falta: !plan ? "sin-fecha" : !d.persona ? "sin-carpeta-de-persona" : !anioId ? "sin-carpeta-del-año" : null, persona_en_drive: personaEnDrive });
    }

    /* ---------- Copiar ---------- */
    const marcar = (estado, idDrive, motivo) => rpc("gastos_drive_marcar", { p_gasto: gasto, p_estado: estado, p_drive_id: idDrive ?? null, p_motivo: motivo ?? null });
    // Lo que no salió: si vale la pena volver a probar solo queda «pendiente»; si no, «error» (lo arregla un admin).
    const fallo = async (motivo, reintentar) => {
      await marcar(reintentar ? "pendiente" : "error", null, motivo);
      return responder({ estado: reintentar ? "pendiente" : "error", motivo });
    };
    if(!d.persona) return await fallo("sin-carpeta-de-persona", false);
    if(!plan) return await fallo("sin-fecha", false);
    if(!anioId) return await fallo("sin-carpeta-del-año", false);

    // El comprobante, del bucket y con la sesión de quien llama: la política del bucket decide si lo puede leer.
    let bytes;
    try{
      const ruta = String(d.gasto.archivo).split("/").map(encodeURIComponent).join("/");
      const r = await traer(`${url}/storage/v1/object/authenticated/adjuntos/${ruta}`, { headers: { apikey, Authorization: autorizacion } });
      if(r.status === 401) throw new SinSesion();
      if(r.status === 400 || r.status === 403 || r.status === 404) return await fallo("archivo", false);
      if(!r.ok) return await fallo("archivo", true);
      const largo = Number(r.headers && r.headers.get && r.headers.get("content-length"));
      if(largo > MAX_BYTES) return await fallo("muy-grande", false);
      bytes = new Uint8Array(await r.arrayBuffer());
    }catch(e){
      if(e instanceof SinSesion) throw e;
      return await fallo("archivo", true);
    }

    let token;
    try{ token = await permiso(ALCANCE_DRIVE); }catch(e){ console.error(e.message); return await fallo("google", true); }
    const r = await copiarComprobante(traer, token, { gastoId: gasto, anioId, persona: d.persona, destino: plan, archivo: { nombre, tipo: d.gasto.archivo_tipo, bytes } });
    if(!r.ok) return await fallo(r.motivo, r.reintentar);
    await marcar("copiado", r.id);
    return responder({ estado: "copiado", ya: r.ya });
  }catch(e){
    if(e instanceof SinSesion) return responder({ error: "sin-sesion" }, 401);
    console.error(e.message);
    return responder({ error: "base" }, 502);
  }
}
