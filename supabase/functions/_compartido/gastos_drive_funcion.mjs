/* ======================================================================
   La función `gastos-drive` de Supabase: copiar los comprobantes de Gastos a Drive
   ======================================================================
   Etapa 2 del módulo de Gastos (docs/rendicion-gastos/README.md, «Etapa 2»). Toda la lógica de las carpetas y del
   archivo está en gastos_drive.mjs; esto es lo que la conecta con la app y con la base.

   Pedidos (todos con la sesión de quien llama; ninguno usa una llave de servicio):
     { accion: "copiar", gasto }               copia el comprobante de ese gasto a su carpeta de Drive y anota cómo salió
     { accion: "previsualizar", gasto }        (admin) a dónde iría ese comprobante y cómo se llamaría, sin crear ni subir nada
     { accion: "comprobar-registro", link }    (admin) ¿ese link es de una carpeta donde Toldot puede crear cosas?

   Quién puede: no lo decide esta función: se lo pregunta a la base CON LA SESIÓN de quien llama. `gastos_drive_destino` contesta
   null si el gasto no es de quien llama (ni de un gestor), y `puede_gestionar_gastos_drive` dice si es admin. La función lee el
   comprobante del bucket con esa misma sesión (la política del bucket decide) y lo sube a Drive con la cuenta de servicio de
   Gastos, que solo ve lo que se le compartió (o, si está cargado el puente —GASTOS_PUENTE_URL y GASTOS_PUENTE_CLAVE—, se lo manda a un Google Apps Script
   de la cuenta dueña de «Registro», que crea las carpetas y sube el archivo: una cuenta de servicio no puede subir archivos a una carpeta común de «Mi unidad»,
   30/11/2026; supabase/functions/_puente_gastos/). A dónde va sale de la base (la carpeta «Registro» que cargó un admin, y los
   nombres de quien cargó el gasto), nunca de lo que mande el navegador: el navegador solo dice QUÉ gasto. «Copiar» pide a
   Google el permiso de escribir; lo demás, solo el de leer.

   Es JavaScript sin nada de Node ni de Deno: se prueba con un Google, un Supabase y un bucket de mentira en
   supabase/functions/_pruebas/gastos_drive_funcion.mjs.
   ====================================================================== */
import { encabezados } from "./web.mjs";
import { leerCuenta, permisoDeGoogle } from "./google.mjs";
import { idDeLink } from "./brujula.mjs";
import { ALCANCE_DRIVE, planDeDestino, nombreDelArchivo, comprobarCarpeta, copiarComprobante, copiarPorPuente, leerPuente, recorrerRuta } from "./gastos_drive.mjs";

export const ALCANCE_LECTURA = "https://www.googleapis.com/auth/drive.readonly";
const GASTO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_BYTES = 25 * 1024 * 1024;
class SinSesion extends Error {}

const ACCIONES = ["copiar", "previsualizar", "comprobar-registro"];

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
  if(accion !== "comprobar-registro" && !GASTO_ID.test(gasto)) return responder({ error: "pedido" }, 400);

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
    /* ---------- Comprobar el link de «Registro» (solo un admin) ---------- */
    if(accion === "comprobar-registro"){
      if((await rpc("puede_gestionar_gastos_drive")) !== true) return responder({ error: "no-admin" }, 403);
      const id = idDeLink(pedido.link);
      if(!id) return responder({ caso: "link" });
      let token;
      try{ token = await permiso(ALCANCE_LECTURA); }catch(e){ console.error(e.message); return responder({ error: "google-permiso" }, 502); }
      const r = await comprobarCarpeta(traer, token, id);
      return r.caso === "google" ? responder({ error: "google" }, 502) : responder(r);
    }

    /* ---------- A dónde iría un comprobante ---------- */
    const d = await rpc("gastos_drive_destino", { p_gasto: gasto });
    if(d === null) return responder({ error: "no-encontrado" }, 404);
    if(accion === "copiar" && !d.activo) return responder({ estado: "apagado" });
    // Para mirar a dónde iría algo hay que ser admin: la base le da el detalle completo a un admin aun con la copia apagada, y a nadie más.
    if(accion === "previsualizar" && (await rpc("puede_gestionar_gastos_drive")) !== true) return responder({ error: "no-admin" }, 403);
    if(!d.listo) return responder(accion === "copiar" ? { estado: "todavia", motivo: d.motivo } : { listo: false, motivo: d.motivo });
    const plan = planDeDestino({ rutina: d.rutina, mesRutina: d.mes_rutina, desde: d.desde, fechaGasto: d.gasto.fecha, lugar: d.lugar, deQuien: d.de_quien, destinos: d.destinos, nombreViaje: d.nombre_viaje });
    const nombre = plan ? nombreDelArchivo({ fecha: d.gasto.fecha, concepto: d.gasto.concepto, actividad: plan.actividad, nombreOriginal: d.gasto.archivo_nombre, tipo: d.gasto.archivo_tipo }) : null;
    const ent = { registroId: d.registro, nombres: d.nombres, destino: plan };

    if(accion === "previsualizar"){
      // Sin crear ni subir nada: cada paso del camino con su nombre y si ya existe.
      const falta = !plan ? "sin-fecha" : !d.registro ? "sin-registro" : null;
      if(falta) return responder({ listo: true, activo: !!d.activo, plan: null, falta, nombre });
      let r;
      try{ r = await recorrerRuta(traer, await permiso(ALCANCE_LECTURA), ent); }catch(e){ r = { ok: false, motivo: "google" }; }
      return responder({ listo: true, activo: !!d.activo, plan: { anio: plan.anio, mes: plan.carpetaMes, hoja: plan.carpetaHoja, nombre, ruta: r.ok ? r.ruta : null },
        falta: r.ok ? null : r.motivo });
    }

    /* ---------- Copiar ---------- */
    const marcar = (estado, idDrive, motivo) => rpc("gastos_drive_marcar", { p_gasto: gasto, p_estado: estado, p_drive_id: idDrive ?? null, p_motivo: motivo ?? null });
    // Lo que no salió: si vale la pena volver a probar solo queda «pendiente»; si no, «error» (lo arregla un admin).
    const fallo = async (motivo, reintentar) => {
      await marcar(reintentar ? "pendiente" : "error", null, motivo);
      return responder({ estado: reintentar ? "pendiente" : "error", motivo });
    };
    if(!d.registro) return await fallo("sin-registro", false);
    if(!plan) return await fallo("sin-fecha", false);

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

    const entrada = { ...ent, gastoId: gasto, archivo: { nombre, tipo: d.gasto.archivo_tipo, bytes } };
    let r;
    const puente = leerPuente(env("GASTOS_PUENTE_URL"), env("GASTOS_PUENTE_CLAVE"));
    if(puente) r = await copiarPorPuente(traer, puente, entrada);   // sin pedirle a Google el permiso de escribir: el que escribe es el puente
    else{
      let token;
      try{ token = await permiso(ALCANCE_DRIVE); }catch(e){ console.error(e.message); return await fallo("google", true); }
      r = await copiarComprobante(traer, token, entrada);
    }
    if(!r.ok) return await fallo(r.motivo, r.reintentar);
    await marcar("copiado", r.id);
    return responder({ estado: "copiado", ya: r.ya, creadas: r.creadas });
  }catch(e){
    if(e instanceof SinSesion) return responder({ error: "sin-sesion" }, 401);
    console.error(e.message);
    return responder({ error: "base" }, 502);
  }
}
