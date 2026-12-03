/* ======================================================================
   La función `gastos-planilla` de Supabase: cargar una rendición aprobada a la planilla «Rendición de gastos»
   ======================================================================
   Etapa 3 del módulo de Gastos (docs/rendicion-gastos/README.md, «Etapa 3»). La lógica que no depende de nada de afuera está en
   gastos_planilla.mjs; esto es lo que la une con la app, con la base y con el puente (supabase/functions/_puente_gastos/, el Apps Script de
   la cuenta dueña de «Registro»: es el único que abre y escribe la planilla).

   Pedidos (todos con la sesión de quien llama; ninguno usa una llave de servicio; solo un administrador):
     { accion: "vista", rendicion, filas, como? }   qué se cargaría y dónde, SIN escribir nada: la planilla y la solapa, en qué fila seguiría, las filas
                                                    como se verían y cuáles ya están (cargadas por Toldot, o parecidas a una que ya tenía la planilla)
     { accion: "cargar", rendicion, filas, como? }  escribe las filas nuevas (en la copia de prueba o en la planilla de la persona, según el modo de la base)
                                                    y anota la carga para poder deshacerla
     { accion: "deshacer", carga }                  borra de la planilla solo las filas que cargó esa carga
     { accion: "buscar" }                           ¿está la planilla de cada persona que rinde? (para «Planillas encontradas»)
   `filas` las arma la app, en castellano y listas para escribir (gastos_planilla.mjs). `como` es «fin» (todo en el mes en que termina el viaje) o
   «cada» (cada gasto en su mes): se pregunta solo cuando el viaje cruza de mes.

   Quién puede, a dónde va y en qué modo: no lo decide esta función ni el navegador: lo dice la base CON LA SESIÓN de quien llama
   (`gastos_planilla_destino`: la carpeta «Registro», los nombres con los que se busca la carpeta de la persona, el modo y cuáles gastos son de esa
   rendición y están aprobados). El navegador solo manda las filas, y cada una tiene que ser de un gasto de esa rendición. Esta función nunca escribe
   la planilla de la persona si la base dice «prueba».

   Es JavaScript sin nada de Node ni de Deno: se prueba con un Supabase y un puente de mentira en supabase/functions/_pruebas/gastos_planilla_funcion.mjs.
   ====================================================================== */
import { encabezados } from "./web.mjs";
import { leerPuente } from "./gastos_drive.mjs";
import { esUuid, validarFilas, repartir, opcionesDeMes, celdasDe, totalesPorMoneda, pedirAlPuente } from "./gastos_planilla.mjs";

class SinSesion extends Error {}
const ACCIONES = ["vista", "cargar", "deshacer", "buscar"];
const urlDeLaPlanilla = id => `https://docs.google.com/spreadsheets/d/${id}/edit`;

export async function atender(req, { env, fetch: traer = fetch, ahora = Date.now } = {}){
  const h = encabezados(req.headers.get("origin"));
  const responder = (datos, estado = 200) => new Response(JSON.stringify(datos), { status: estado, headers: h });
  if(req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if(req.method !== "POST") return responder({ error: "metodo" }, 405);

  const autorizacion = req.headers.get("authorization") || "";
  const apikey = req.headers.get("apikey") || "";
  if(!/^Bearer \S+$/.test(autorizacion) || !apikey) return responder({ error: "sin-sesion" }, 401);

  const url = env("SUPABASE_URL");
  const puente = leerPuente(env("GASTOS_PUENTE_URL"), env("GASTOS_PUENTE_CLAVE"));
  if(!url) return responder({ error: "sin-configurar" }, 503);
  // Sin el puente no hay quien escriba la planilla (la cuenta de servicio no puede crear archivos en «Mi unidad»).
  if(!puente) return responder({ error: "sin-puente" }, 503);

  let pedido;
  try{ pedido = await req.json(); }catch(e){ return responder({ error: "pedido" }, 400); }
  const accion = pedido && pedido.accion;
  if(!ACCIONES.includes(accion)) return responder({ error: "pedido" }, 400);
  if((accion === "vista" || accion === "cargar") && !esUuid(pedido.rendicion)) return responder({ error: "pedido" }, 400);
  if(accion === "deshacer" && !esUuid(pedido.carga)) return responder({ error: "pedido" }, 400);
  let filas = null;
  if(accion === "vista" || accion === "cargar"){
    const v = validarFilas(pedido.filas);
    if(!v.ok) return responder({ error: "pedido" }, 400);
    filas = v.filas;
  }

  const conSesion = { apikey, Authorization: autorizacion, "Content-Type": "application/json" };
  const base = async (ruta, opciones) => {
    const r = await traer(`${url}/rest/v1/${ruta}`, { headers: conSesion, ...opciones });
    if(r.status === 401) throw new SinSesion();
    if(!r.ok) throw new Error(`base ${r.status}`);
    return r.json();
  };
  const rpc = (nombre, args) => base(`rpc/${nombre}`, { method: "POST", body: JSON.stringify(args || {}) });
  const alPuente = cuerpo => pedirAlPuente(traer, puente, cuerpo);

  try{
    // Solo un administrador (el fijo o el de rol): se lo pregunta a la base con la sesión de quien llama.
    if((await rpc("puede_gestionar_gastos_planilla")) !== true) return responder({ error: "no-admin" }, 403);

    /* ---------- ¿Está la planilla de cada persona? ---------- */
    if(accion === "buscar"){
      const ajustes = await base("gastos_drive_ajustes?select=registro");
      const registro = ajustes && ajustes[0] && ajustes[0].registro;
      if(!registro) return responder({ listo: false, motivo: "sin-registro" });
      const personas = await rpc("gastos_planilla_personas");
      if(!Array.isArray(personas)) return responder({ error: "no-admin" }, 403);
      if(!personas.length) return responder({ listo: true, personas: [] });
      const anio = new Date(ahora()).getUTCFullYear();
      const r = await alPuente({ accion: "planilla_buscar", registro, anio, personas: personas.slice(0, 100).map(p => p.nombres) });
      if(!r.ok || !Array.isArray(r.resultados)) return responder({ listo: false, motivo: r.motivo || "google" });
      return responder({ listo: true, anio, personas: personas.slice(0, 100).map((p, i) => ({ autor: p.autor, estado: (r.resultados[i] || {}).estado || "ilegible", solapas: (r.resultados[i] || {}).solapas || [] })) });
    }

    /* ---------- Deshacer una carga ---------- */
    if(accion === "deshacer"){
      const cargas = await base(`gastos_planilla_cargas?id=eq.${pedido.carga}&select=id,planilla,solapa,deshecha_el,gastos_planilla_filas(gasto_id)`);
      const carga = Array.isArray(cargas) ? cargas[0] : null;
      if(!carga) return responder({ error: "no-encontrado" }, 404);
      if(carga.deshecha_el) return responder({ ok: true, ya: true, borradas: 0 });
      const ajustes = await base("gastos_drive_ajustes?select=registro");
      const registro = ajustes && ajustes[0] && ajustes[0].registro;
      if(!registro) return responder({ ok: false, motivo: "sin-registro" });
      const ids = (carga.gastos_planilla_filas || []).map(f => f.gasto_id);
      const r = await alPuente({ accion: "planilla_deshacer", registro, planilla: carga.planilla, solapa: carga.solapa, ids });
      if(!r.ok) return responder({ ok: false, motivo: r.motivo });
      await rpc("gastos_planilla_deshecha", { p_carga: carga.id });
      return responder({ ok: true, borradas: r.borradas || 0 });
    }

    /* ---------- Vista previa y carga: a dónde va esa rendición ---------- */
    const d = await rpc("gastos_planilla_destino", { p_rendicion: pedido.rendicion });
    if(d === null) return responder({ error: "no-encontrado" }, 404);
    const base0 = { activo: !!d.activo, modo: d.modo };
    if(!d.listo) return responder({ ...base0, listo: false, motivo: d.motivo });
    // Cada fila tiene que ser de un gasto de esa rendición (aprobado): el navegador no puede mandar filas sueltas.
    const delaRendicion = new Set(d.gastos), cargados = new Set(d.cargados || []);
    if(filas.some(f => !delaRendicion.has(f.id))) return responder({ error: "pedido" }, 400);
    if(!d.registro) return responder({ ...base0, listo: false, motivo: "sin-registro" });
    const como = pedido.como === "cada" ? "cada" : "fin";
    const grupos = repartir(filas, como);
    const mirar = g => alPuente({ accion: "planilla_ver", registro: d.registro, anio: g.anio, persona: d.nombres, solapa: g.solapa, modo: d.modo, filas: g.filas });
    // Qué pasa con cada fila: ya cargada (por Toldot), parecida a una que la planilla ya tenía, o nueva.
    const estadoDe = (f, i, ver) => cargados.has(f.id) || ver.estados[i] === "toldot" ? "ya-cargada" : ver.estados[i] === "parecida" ? "parecida" : "nueva";

    if(accion === "vista"){
      const salida = [];
      for(const g of grupos){
        const ver = await mirar(g);
        if(!ver.ok || !Array.isArray(ver.estados) || ver.estados.length !== g.filas.length)
          return responder({ ...base0, listo: false, motivo: ver.motivo || "google", solapa: g.solapa, solapas: ver.solapas, faltan: ver.faltan });
        const cabecera = Array.isArray(ver.cabecera) ? ver.cabecera.map(x => String(x ?? "")) : [];
        salida.push({ solapa: g.solapa, anio: g.anio, planilla: String(ver.nombre ?? ""), copia: ver.copia, ultima: ver.ultima, desde: ver.desde, cabecera,
          filas: g.filas.map((f, i) => ({ id: f.id, estado: estadoDe(f, i, ver), celdas: celdasDe(cabecera, ver.columnas, f) })) });
      }
      const nuevas = salida.flatMap(g => g.filas.map((f, i) => ({ ...f, fila: grupos.find(x => x.solapa === g.solapa).filas[i] }))).filter(f => f.estado === "nueva");
      return responder({ ...base0, listo: true, antes: !!d.antes, rutina: !!d.rutina, como, opciones: opcionesDeMes(filas), grupos: salida,
        resumen: { nuevas: nuevas.length, repetidas: filas.length - nuevas.length, totales: totalesPorMoneda(nuevas.map(f => f.fila)) } });
    }

    /* ---------- Cargar ---------- */
    if(!d.activo) return responder({ ...base0, estado: "apagado" });
    const hechas = [];
    let saltadas = 0;
    for(const g of grupos){
      const ver = await mirar(g);
      if(!ver.ok || !Array.isArray(ver.estados) || ver.estados.length !== g.filas.length) return responder({ ...base0, ok: false, motivo: ver.motivo || "google", solapa: g.solapa, cargas: hechas });
      const nuevas = g.filas.filter((f, i) => estadoDe(f, i, ver) === "nueva");
      saltadas += g.filas.length - nuevas.length;
      if(!nuevas.length) continue;
      const w = await alPuente({ accion: "planilla_cargar", registro: d.registro, anio: g.anio, persona: d.nombres, solapa: g.solapa, modo: d.modo, filas: nuevas });
      if(!w.ok) return responder({ ...base0, ok: false, motivo: w.motivo, solapa: g.solapa, cargas: hechas });
      // Se anota solo lo que el puente dice que escribió Y era de lo que se le pidió (nunca un ID que no mandamos).
      const pedidas = new Set(nuevas.map(f => f.id));
      const escritas = Array.isArray(w.escritas) ? [...new Set(w.escritas.filter(x => pedidas.has(x)))] : [];
      saltadas += nuevas.length - escritas.length;   // lo que el puente no escribió (por ejemplo, porque justo apareció parecida) cuenta como saltada
      if(!escritas.length) continue;
      let carga;
      try{
        carga = await rpc("gastos_planilla_anotar", { p_rendicion: pedido.rendicion, p_modo: d.modo, p_planilla: w.planilla, p_solapa: g.solapa, p_desde: w.desde, p_hasta: w.hasta, p_gastos: escritas });
      }catch(e){
        if(e instanceof SinSesion) throw e;
        // Se escribió en la planilla y la base no alcanzó a anotarlo: la próxima vista las reconoce por su ID (columna oculta) y no se repiten.
        console.error(e.message);
        return responder({ ...base0, ok: false, motivo: "anotar", solapa: g.solapa, escrito: true, cargas: hechas }, 502);
      }
      hechas.push({ carga, solapa: g.solapa, desde: w.desde, hasta: w.hasta, n: escritas.length, planilla: String(w.nombre ?? ""), copia: w.copia, url: urlDeLaPlanilla(w.planilla) });
    }
    return responder({ ...base0, ok: true, estado: "cargado", cargas: hechas, saltadas });
  }catch(e){
    if(e instanceof SinSesion) return responder({ error: "sin-sesion" }, 401);
    console.error(e.message);
    return responder({ error: "base" }, 502);
  }
}
