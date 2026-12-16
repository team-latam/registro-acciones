import { chromium } from "playwright";
import { fileURLToPath as __aRuta } from "node:url";
process.chdir(__aRuta(new URL(".", import.meta.url)));
const RAIZ = __aRuta(new URL("../..", import.meta.url));

/* ======================================================================
   La app entera, con la sesión iniciada, en un navegador de verdad

   carga_test.mjs carga la página sin entrar. Esta entra, con un Supabase
   de mentira en lugar del de la CDN (guarda todo en memoria y anota cada
   pedido), y la usa como la usa el equipo: el admin recorre todas las
   solapas, cambia una preferencia, publica una rutina, le da me gusta y
   sale; un integrante común ve lo suyo y nada de lo del admin; alguien
   nuevo queda esperando aprobación, con su pedido anotado.

   Sin un solo error de página en todo el camino. Es lo que no ve ninguna
   prueba de una función suelta: una variable que ya no existe, o que vale
   una cosa en una base y otra en la otra, se descubre recién cuando
   alguien toca el botón. Así pasó con las preferencias, que en Supabase
   no se guardaban (ver preferencias_test.mjs).
   ====================================================================== */
let pass=0, fail=0;
const eq=(n,g,w)=>{ const a=JSON.stringify(g), x=JSON.stringify(w);
  if(a===x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };
const deRed = t => /ERR_TUNNEL_CONNECTION_FAILED|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|ERR_FAILED|ERR_ABORTED|Failed to load resource|net::ERR_|Failed to fetch dynamically imported module|Failed to fetch/.test(t);

const PAGINA = "file://" + (process.env.INDEX || RAIZ + "index.html");
// La librería de Supabase se carga como script con huella (UMD, ver SUPABASE_CDN
// en index.html): acá se sirve la de mentira como script clásico que deja `supabase`.
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.3/dist/umd/supabase.js";
const FALSO_UMD = () => FALSO.replace("export function createClient", "function createClient") + "\nvar supabase = { createClient };";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

// El Supabase de mentira. Lo que hay en la base vive en window.__sb, que
// la prueba arma antes de cargar la página y mira después.
const FALSO = `
const estado = window.__sb;
estado.emitir = estado.emitir || ((tabla, tipo, fila) => (estado.suscripciones || []).filter(x => x.tabla === tabla && typeof x.cb === "function").forEach(x => x.cb({ eventType: tipo, new: fila, old: fila })));
const MARCA = "1970-01-01T00:00:00.000Z";
const claveDe = t => ({ members:"email", former_members:"email", access_requests:"email",
                        user_prefs:"email", app_config:"key" }[t] || "id");
const copia = x => x == null ? x : JSON.parse(JSON.stringify(x));
const quien = () => estado.sesion && estado.sesion.user.email;
// La hora la pone la base, como los disparadores de verdad.
const conHora = (tabla, f, nueva) => {
  const o = { ...f };
  Object.keys(o).forEach(k => { if(o[k] === MARCA) o[k] = new Date().toISOString(); });
  if(nueva && ["posts","replies","audit_log"].includes(tabla) && !o.created_at) o.created_at = new Date().toISOString();
  if(nueva && tabla === "access_requests" && !o.requested_at) o.requested_at = new Date().toISOString();
  if(nueva && ["personas", "agenda_listas", "instituciones", "contactos"].includes(tabla)){ if(!o.created_by) o.created_by = quien(); if(!o.created_at) o.created_at = new Date().toISOString(); }
  // Quién tocó por última vez una ficha de la Agenda (personas_controlar
  // y agenda_controlar, 18-personas.sql y 19-agenda.sql).
  if(!nueva && ["personas", "instituciones"].includes(tabla)){ o.tocado_por = quien(); o.tocado_el = new Date().toISOString(); }
  // Los gastos (27-gastos.sql): el autor y la hora los pone la base, con sus valores de fábrica.
  if(nueva && tabla === "gastos") Object.assign(o, { autor: quien(), creado_el: new Date().toISOString(),
    factura: o.factura ?? true, observaciones: o.observaciones ?? "", estado: o.estado || "borrador", pago: o.pago || "persona",
    moneda: o.moneda || "USD", rendido_moneda: o.rendido_moneda || "USD", concepto: o.concepto ?? "" });
  if(nueva && tabla === "gastos_movimientos"){
    const yo = (estado.tablas.members || []).find(m => m.email === quien());
    Object.assign(o, { cargado_por: quien(), creado_el: new Date().toISOString(), descripcion: o.descripcion ?? "",
      estado: yo && yo.role === "admin" ? (o.estado || "pendiente") : "pendiente" });
  }
  return o;
};
function ejecutar(q){
  const t = estado.tablas[q.tabla] = estado.tablas[q.tabla] || [];
  const k = claveDe(q.tabla);
  const cumple = f => q.filtros.every(([c, v]) => String(f[c]) === String(v));
  if(q.op === "select"){
    let r = t.filter(cumple);
    q.orden.forEach(() => {});
    r = [...r].sort((a, b) => {
      for(const [c, o] of q.orden){
        const x = String(a[c] ?? ""), y = String(b[c] ?? "");
        if(x !== y) return (o.ascending === false ? -1 : 1) * (x < y ? -1 : 1);
      }
      return 0;
    });
    const total = r.length;
    if(q.rango) r = r.slice(q.rango[0], q.rango[1] + 1);
    if(q.tope) r = r.slice(0, q.tope);
    return { data: q.uno ? copia(r[0] || null) : copia(r), error: null, count: q.contar ? total : null };
  }
  estado.escrituras.push([q.op, q.tabla, copia(q.datos), copia(q.filtros)]);
  if(q.op === "insert"){
    for(const f of [].concat(q.datos)){
      // El mismo comprobante dos veces, de la misma persona (gastos_comprobante_unico).
      if(q.tabla === "gastos" && f.archivo_hash && t.some(x => x.autor === quien() && x.archivo_hash === f.archivo_hash))
        return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
      if(t.some(x => String(x[k]) === String(f[k])))
        return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
      t.push(conHora(q.tabla, f, true));
    }
    return { data: null, error: null };
  }
  if(q.op === "upsert"){
    for(const f of [].concat(q.datos)){
      const i = t.findIndex(x => String(x[k]) === String(f[k]));
      if(i < 0) t.push(conHora(q.tabla, f, true));
      else if(!(q.opciones && q.opciones.ignoreDuplicates)) t[i] = { ...t[i], ...conHora(q.tabla, f, false) };
    }
    return { data: null, error: null };
  }
  if(q.op === "update"){
    t.forEach((f, i) => { if(cumple(f)) t[i] = { ...f, ...conHora(q.tabla, q.datos, false) }; });
    return { data: null, error: null };
  }
  if(q.op === "delete"){
    const quedan = t.filter(f => !cumple(f));
    if(q.tabla === "posts"){
      const idos = t.filter(cumple).map(f => f.id);
      estado.tablas.replies = (estado.tablas.replies || []).filter(r => !idos.includes(r.post_id));
    }
    // Lo de la Agenda se va con su institución o con su persona (on delete cascade).
    if(q.tabla === "instituciones" || q.tabla === "personas"){
      const idos = t.filter(cumple).map(f => f.id), col = q.tabla === "personas" ? "persona" : "institucion";
      estado.tablas.contactos = (estado.tablas.contactos || []).filter(c => !idos.includes(c[col]));
    }
    estado.tablas[q.tabla] = quedan;
    return { data: null, error: null };
  }
  return { data: null, error: { message: "operación desconocida " + q.op } };
}
function consulta(tabla){
  const q = { tabla, op: "select", filtros: [], orden: [], rango: null, tope: null, uno: false, contar: false };
  const b = {
    select(cols, op){ if(q.op === "select") q.contar = !!(op && op.count); return b; },
    eq(c, v){ q.filtros.push([c, v]); return b; },
    order(c, o){ q.orden.push([c, o || {}]); return b; },
    range(d, h){ q.rango = [d, h]; return b; },
    limit(n){ q.tope = n; return b; },
    maybeSingle(){ q.uno = true; return b; },
    single(){ q.uno = true; return b; },
    insert(f){ q.op = "insert"; q.datos = f; return b; },
    update(f){ q.op = "update"; q.datos = f; return b; },
    upsert(f, o){ q.op = "upsert"; q.datos = f; q.opciones = o || {}; return b; },
    delete(){ q.op = "delete"; return b; },
    then(ok, mal){ if(q.op === "select") (estado.consultas = estado.consultas || []).push(q.tabla);
      // Interruptores para probar lo que pasa cuando la base falla (los pone la prueba con window.__sb o con falla: de entrar()):
      //   fallo         las escrituras se rechazan (el valor es el código del error; true = 42501, sin permiso); mensajeFallo, su texto
      //   falloLectura  las lecturas fallan como si no hubiera red
      //   demora        milisegundos que tarda cada pedido
      //   demoraDe      lo mismo pero de una sola tabla: { app_config: 2500 } (pisa a «demora» para esa tabla)
      return new Promise(r => setTimeout(r, (estado.demoraDe && estado.demoraDe[q.tabla]) || estado.demora || 0)).then(() => {
        if(estado.fallo && q.op !== "select") return { data: null, error: { code: estado.fallo === true ? "42501" : String(estado.fallo),
          message: estado.mensajeFallo || (estado.fallo === true || estado.fallo === "42501" ? 'new row violates row-level security policy for table "' + q.tabla + '"' : "error de la base") } };
        if(estado.falloLectura && q.op === "select") return { data: null, error: { code: "", message: "TypeError: Failed to fetch" } };
        //   falloRed      las operaciones de esa lista (["delete"], por ejemplo) fallan como sin red, con el texto de Safari
        if(Array.isArray(estado.falloRed) && estado.falloRed.includes(q.op)) return { data: null, error: { code: "", message: "TypeError: Load failed" } };
        //   falloLecturaDe  solo fallan las lecturas de las tablas que empiezan así (por ejemplo "gastos")
        if(estado.falloLecturaDe && q.op === "select" && String(q.tabla).startsWith(estado.falloLecturaDe)) return { data: null, error: { code: "", message: "TypeError: Failed to fetch" } };
        return ejecutar(q); }).then(ok, mal); },
  };
  return b;
}
const conMeGusta = (tabla, id, puesto) => {
  const f = (estado.tablas[tabla] || []).find(x => x.id === id);
  if(!f) return { data: null, error: { code: "P0002", message: "no existe" } };
  const yo = quien(), l = (f.liked_by || []).filter(e => e !== yo);
  f.liked_by = puesto ? l.concat([yo]) : l;
  return { data: null, error: null };
};
export function createClient(url, clave){
  estado.cliente = [url, clave];
  return {
    auth: {
      // Con un access_token de mentira, como la de verdad: la app lo manda a
      // la función «calendario» (docs/AUDITORIA.md, U5).
      getSession: async () => ({ data: { session: estado.sesion ? { access_token: "sesion-de-mentira", ...copia(estado.sesion) } : null } }),
      onAuthStateChange(fn){ estado.oyentes.push(fn); return { data: { subscription: { unsubscribe(){} } } }; },
      signInWithOAuth: async o => { estado.logins.push(copia(o)); return { error: null }; },
      signInWithIdToken: async o => { estado.logins.push({ conToken: copia(o) }); if(estado.rechazarToken) return { error: { message: "Unacceptable audience" } };
        estado.sesion = { access_token: "sesion-de-mentira", user: { id: "uuid-google", email: "ana@x.com", user_metadata: { name: "Ana Pérez", picture: "https://lh3.googleusercontent.com/a" } } };
        estado.oyentes.forEach(f => f("SIGNED_IN", copia(estado.sesion))); return { error: null }; },
      signOut: async () => { estado.sesion = null; estado.oyentes.forEach(f => f("SIGNED_OUT", null)); return { error: null }; },
    },
    from: consulta,
    async rpc(nombre, args){
      estado.rpc.push([nombre, copia(args)]);
      await new Promise(r => setTimeout(r, 0));
      if(estado.falloRpc) return { data: null, error: { code: "42501", message: "permission denied for function " + nombre } };
      // La última entrada de cada persona, de TODO el registro (28-ultimas-entradas.sql).
      if(nombre === "ultimas_entradas"){
        const m = new Map();
        (estado.tablas.audit_log || []).filter(x => x.type === "login").forEach(x => { const t = Date.parse(x.created_at) || 0; if(!m.has(x.actor_email) || t > m.get(x.actor_email)) m.set(x.actor_email, t); });
        return { data: [...m].map(([email, t]) => ({ email, ultima: new Date(t).toISOString() })), error: null };
      }
      if(nombre === "me_gusta_posteo") return conMeGusta("posts", args.p_id, args.p_puesto);
      if(nombre === "me_gusta_comentario") return conMeGusta("replies", args.p_id, args.p_puesto);
      if(nombre === "guardar_preferencias"){
        const t = estado.tablas.user_prefs = estado.tablas.user_prefs || [];
        const f = t.find(x => x.email === quien());
        if(f) f.prefs = { ...f.prefs, ...args.p_parche }; else t.push({ email: quien(), prefs: { ...args.p_parche } });
        return { data: null, error: null };
      }
      if(nombre === "guardar_config"){
        const t = estado.tablas.app_config = estado.tablas.app_config || [];
        const f = t.find(x => x.key === args.p_clave);
        if(f) f.value = { ...f.value, ...args.p_parche }; else t.push({ key: args.p_clave, value: { ...args.p_parche } });
        return { data: null, error: null };
      }
      // «Algo no anda» y los errores anotados solos (22-problemas.sql): lo de la base, sin los topes.
      if(nombre === "contar_problema" || nombre === "anotar_error"){
        const t = estado.tablas.problemas = estado.tablas.problemas || [];
        const yo = quien(), ahora = new Date().toISOString();
        if(nombre === "contar_problema"){
          if(!String(args.p_mensaje || "").trim()) return { data: false, error: null };
          const m = (estado.tablas.members || []).find(x => x.email === yo);
          t.push({ id: "pr" + (t.length + 1), creado: ahora, ultimo: ahora, origen: "persona", autor: yo, nombre: m ? m.name : null, pantalla: args.p_pantalla, mensaje: args.p_mensaje,
                   tecnico: args.p_tecnico, estado: "nuevo", huella: null, veces: 1, personas: [yo] });
        } else {
          const f = t.find(x => x.origen === "automatico" && x.huella === args.p_huella && x.estado !== "resuelto");
          if(f){ f.veces++; f.ultimo = ahora; if(!f.personas.includes(yo)) f.personas.push(yo); }
          else t.push({ id: "pr" + (t.length + 1), creado: ahora, ultimo: ahora, origen: "automatico", autor: yo, nombre: null, pantalla: args.p_pantalla, mensaje: args.p_mensaje,
                        tecnico: args.p_tecnico, estado: "nuevo", huella: args.p_huella, veces: 1, personas: [yo] });
        }
        return { data: true, error: null };
      }
      // La copia de los comprobantes a Drive (31-gastos-drive.sql): qué falta copiar lo decide quien prueba (estado.porCopiar), como la base.
      if(nombre === "gastos_drive_por_copiar") return { data: (estado.porCopiar || []).slice(0, args.p_limite || 20), error: null };
      if(nombre === "gastos_drive_con_error") return { data: (estado.conError || []).slice(0, args.p_limite || 50), error: null };
      // Gastos y rendiciones (27-gastos.sql): lo mismo que la base, sin los controles de forma.
      if(nombre.startsWith("gastos_")){
        const T = n => (estado.tablas[n] = estado.tablas[n] || []);
        const yo = quien(), ahora = new Date().toISOString();
        // Admin o Finanzas (19/11/2026, es_gestor_gastos() de la base): lo mismo en las reglas de Gastos.
        const esAdmin = (estado.tablas.members || []).some(m => m.email === yo && (m.role === "admin" || m.role === "finance"));
        const mal = (code, message) => ({ data: null, error: { code, message } });
        if(estado.falloGastos) return mal("23514", estado.falloGastos);
        if(nombre === "gastos_rendicion_abrir"){
          if((args.p_post == null) === (args.p_mes == null)) return mal("22023", "Una actividad o un mes, uno de los dos");
          if(args.p_post){
            const post = T("posts").find(x => x.id === args.p_post);
            if(!post) return mal("P0002", "Esa actividad no existe");
            if(post.activity_type === "rutina") return mal("22023", "Los gastos de rutina van a la rutina del mes");
            const dv = T("gastos_destinos").find(x => x.autor === yo && x.post_id === args.p_post);
            if(dv) return { data: dv.rendicion_id, error: null };
            let r = T("gastos_rendiciones").find(x => x.autor === yo && x.post_id === args.p_post);
            if(!r) T("gastos_rendiciones").push(r = { id: "ren_" + Math.random().toString(36).slice(2, 10), autor: yo, post_id: args.p_post, rutina_mes: null,
              titulo: post.title || "", estado: "abierta", total_manual: {}, total_manual_confirmado: false, creada_el: ahora, tocada_el: ahora });
            return { data: r.id, error: null };
          }
          const mes = String(args.p_mes).slice(0, 7) + "-01";
          let r = T("gastos_rendiciones").find(x => x.autor === yo && x.rutina_mes === mes);
          if(!r) T("gastos_rendiciones").push(r = { id: "ren_" + Math.random().toString(36).slice(2, 10), autor: yo, post_id: null, rutina_mes: mes,
            titulo: "", estado: "abierta", total_manual: {}, total_manual_confirmado: false, creada_el: ahora, tocada_el: ahora });
          return { data: r.id, error: null };
        }
        // Viajes con varios destinos (32-gastos-destinos.sql): lo mismo que la base.
        if(nombre === "gastos_destino_sumar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_rendicion);
          if(!r || r.autor !== yo) return mal("42501", "Esa rendición no es tuya");
          if(!["abierta", "observada"].includes(r.estado)) return mal("23514", "Esa rendición ya se mandó");
          if(!r.post_id) return mal("23514", "Solo un viaje de una actividad puede tener varios destinos");
          const post = T("posts").find(x => x.id === args.p_post);
          if(!post) return mal("P0002", "Esa actividad no existe");
          const D = T("gastos_destinos");
          if(args.p_post === r.post_id || D.some(d => d.rendicion_id === r.id && d.post_id === args.p_post)) return mal("23514", "Ese destino ya está en este viaje");
          if(D.some(d => d.autor === yo && d.post_id === args.p_post && d.rendicion_id !== r.id)) return mal("23514", "Ese destino ya es parte de otro viaje con varios destinos");
          const r2 = T("gastos_rendiciones").find(x => x.autor === yo && x.post_id === args.p_post && x.id !== r.id);
          if(r2){
            if(!["abierta", "observada"].includes(r2.estado)) return mal("23514", "La rendición de esa actividad ya se mandó");
            if(T("gastos").some(g => g.rendicion_id === r2.id && g.estado === "aprobado")) return mal("23514", "La rendición de esa actividad tiene gastos aprobados");
            if(Object.keys(r2.total_manual || {}).length) return mal("23514", "La rendición de esa actividad tiene un total rápido: borralo antes de juntarla");
          }
          let principal = D.find(d => d.rendicion_id === r.id && d.post_id === r.post_id);
          if(!principal){
            const pp = T("posts").find(x => x.id === r.post_id);
            D.push(principal = { id: "dst_" + Math.random().toString(36).slice(2, 10), rendicion_id: r.id, autor: yo, post_id: r.post_id, titulo: (pp && pp.title) || r.titulo || "", creado_el: ahora });
            T("gastos").forEach(g => { if(g.rendicion_id === r.id && !g.destino_id) g.destino_id = principal.id; });
          }
          const nuevo = { id: "dst_" + Math.random().toString(36).slice(2, 10), rendicion_id: r.id, autor: yo, post_id: args.p_post, titulo: post.title || "", creado_el: new Date(Date.now() + 1).toISOString() };
          D.push(nuevo);
          let movidos = 0;
          if(r2){
            T("gastos").forEach(g => { if(g.rendicion_id === r2.id){ g.rendicion_id = r.id; g.destino_id = nuevo.id; movidos++; } });
            T("gastos_cambios").forEach(c => { if(c.rendicion_id === r2.id) c.rendicion_id = r.id; });
            estado.tablas.gastos_rendiciones = T("gastos_rendiciones").filter(x => x.id !== r2.id);
          }
          return { data: { destino: nuevo.id, movidos }, error: null };
        }
        if(nombre === "gastos_destino_sacar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_rendicion);
          if(!r || r.autor !== yo) return mal("42501", "Esa rendición no es tuya");
          if(!["abierta", "observada"].includes(r.estado)) return mal("23514", "Esa rendición ya se mandó");
          const d = T("gastos_destinos").find(x => x.id === args.p_destino && x.rendicion_id === r.id);
          if(!d) return mal("P0002", "Ese destino no es de esta rendición");
          if(d.post_id === r.post_id) return mal("23514", "El primer destino del viaje no se saca");
          if(T("gastos").some(g => g.destino_id === d.id)) return mal("23514", "Todavía hay gastos de ese destino: pasalos antes a otro");
          estado.tablas.gastos_destinos = T("gastos_destinos").filter(x => x.id !== d.id);
          if(T("gastos_destinos").filter(x => x.rendicion_id === r.id).length <= 1){
            T("gastos").forEach(g => { if(g.rendicion_id === r.id) g.destino_id = null; });
            estado.tablas.gastos_destinos = T("gastos_destinos").filter(x => x.rendicion_id !== r.id);
            r.nombre = null;
          }
          return { data: true, error: null };
        }
        if(nombre === "gastos_viaje_nombrar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_rendicion);
          if(!r || r.autor !== yo) return mal("42501", "Esa rendición no es tuya");
          if(!["abierta", "observada"].includes(r.estado)) return mal("23514", "Esa rendición ya se mandó");
          const v = String(args.p_nombre || "").trim();
          if(v.length > 120) return mal("23514", "El nombre del viaje no puede pasar de 120 letras");
          r.nombre = v || null;
          return { data: true, error: null };
        }
        if(nombre === "gastos_rendicion_borrar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          // La persona, la suya mientras la puede corregir; el admin fijo, cualquiera (también aprobada, 17/11).
          const fijo = yo === "benny@team-latam.com";
          if(!r || (r.autor !== yo && !fijo)) return mal("42501", "Esa rendición no es tuya");
          if(!["abierta", "observada"].includes(r.estado) && !fijo) return mal("23514", "Una rendición mandada o aprobada la borra solo el admin");
          const antes = T("gastos").length;
          estado.tablas.gastos = T("gastos").filter(g => g.rendicion_id !== r.id);
          estado.tablas.gastos_comentarios = T("gastos_comentarios").filter(c => estado.tablas.gastos.some(g => g.id === c.gasto_id));
          estado.tablas.gastos_destinos = T("gastos_destinos").filter(x => x.rendicion_id !== r.id);
          estado.tablas.gastos_rendiciones = T("gastos_rendiciones").filter(x => x.id !== r.id);
          return { data: antes - estado.tablas.gastos.length, error: null };
        }
        if(nombre === "gastos_rendicion_enviar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          if(!r || r.autor !== yo) return mal("42501", "Esa rendición no es tuya");
          if(!["abierta", "observada"].includes(r.estado)) return mal("23514", "Esa rendición ya se mandó");
          const gs = T("gastos").filter(g => g.rendicion_id === r.id);
          if(!gs.length && !Object.keys(r.total_manual || {}).length) return mal("23514", "No hay nada para mandar");
          const faltan = gs.filter(g => !["confirmado", "enviado", "aprobado"].includes(g.estado)).length;
          if(faltan) return mal("23514", "Faltan confirmar " + faltan + " gasto(s)");
          gs.filter(g => g.estado !== "aprobado").forEach(g => { g.estado = "enviado"; });   // lo aprobado no vuelve a revisión (18/11)
          r.estado = "enviada"; r.enviada_el = ahora;
          return { data: true, error: null };
        }
        // Sumarle algo a una que ya está en revisión (16/12/2026): lo confirmado pasa a la revisión, con la hora.
        if(nombre === "gastos_rendicion_sumar"){
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          if(!r || r.autor !== yo) return mal("42501", "Esa rendición no es tuya");
          if(r.estado !== "enviada") return mal("23514", "Se le suma algo a una rendición que está en revisión");
          const gs = T("gastos").filter(g => g.rendicion_id === r.id);
          const faltan = gs.filter(g => g.estado === "borrador").length;
          if(faltan) return mal("23514", "Faltan confirmar " + faltan + " gasto(s)");
          const nuevos = gs.filter(g => g.estado === "confirmado");
          if(!nuevos.length) return mal("23514", "No hay nada nuevo para sumar");
          nuevos.forEach(g => { g.estado = "enviado"; g.sumado_el = ahora; });
          return { data: nuevos.length, error: null };
        }
        if(nombre === "gastos_observar" || nombre === "gastos_comentar"){
          const g = T("gastos").find(x => x.id === args.p_gasto);
          const texto = String(args.p_texto || "").trim();
          if(!g) return mal("P0002", "Ese gasto no existe");
          if(nombre === "gastos_observar"){
            if(!esAdmin) return mal("42501", "Observa un admin");
            const r = T("gastos_rendiciones").find(x => x.id === g.rendicion_id);
            const puede = r && ((["enviado", "observado"].includes(g.estado) && ["enviada", "observada"].includes(r.estado))
              || (g.estado === "aprobado" && ["abierta", "enviada", "observada"].includes(r.estado)));
            if(!puede) return mal("23514", "Se observa un gasto de una rendición mandada (o uno aprobado de una reabierta)");
            g.estado = "observado"; if(r.estado !== "enviada") r.estado = "observada";   // en revisión se devuelve todo junto (D18, 19/11)
          } else if(g.autor !== yo && !esAdmin) return mal("42501", "Ese gasto no es tuyo");
          if(!texto) return mal("23514", "Hace falta un comentario");
          const id = "com_" + Math.random().toString(36).slice(2, 10);
          T("gastos_comentarios").push({ id, gasto_id: g.id, autor: yo, texto, creado_el: ahora });
          return { data: nombre === "gastos_comentar" ? id : true, error: null };
        }
        if(nombre === "gastos_rendicion_aprobar"){
          if(!esAdmin) return mal("42501", "Aprueba un admin");
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          if(!r || r.estado !== "enviada" || T("gastos").some(g => g.rendicion_id === r.id && g.estado === "observado")) return mal("23514", "Se aprueba una rendición mandada y sin observaciones pendientes");
          // La propia la aprueba otro admin; si no hay otro, el admin fijo (D17, 19/11).
          const otroAdmin = (estado.tablas.members || []).some(m => (m.role === "admin" || m.role === "finance") && m.email !== yo);
          if(r.autor === yo && !(yo === "benny@team-latam.com" && !otroAdmin)) return mal("42501", "La tuya la aprueba otro admin o Finanzas");
          if(T("gastos").some(g => g.rendicion_id === r.id && ["borrador", "confirmado"].includes(g.estado))) return mal("23514", "Le están sumando un comprobante: se aprueba cuando termine de sumarlo");
          T("gastos").filter(g => g.rendicion_id === r.id && g.estado !== "aprobado").forEach(g => { g.estado = "aprobado"; g.aprobado_el = g.aprobado_el || ahora; });
          r.estado = "aprobada"; r.aprobada_el = ahora; r.aprobada_por = yo;
          return { data: true, error: null };
        }
        if(nombre === "gastos_rendicion_devolver"){
          if(!esAdmin) return mal("42501", "Devuelve un admin");
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          if(!r || r.estado !== "enviada") return mal("23514", "Se devuelve una rendición que está en revisión");
          const n = T("gastos").filter(g => g.rendicion_id === r.id && g.estado === "observado").length;
          if(!n) return mal("23514", "Para devolverla, observá al menos un gasto");
          r.estado = "observada";
          return { data: n, error: null };
        }
        if(nombre === "gastos_rendicion_reabrir"){
          if(!esAdmin) return mal("42501", "Reabre un admin");
          const r = T("gastos_rendiciones").find(x => x.id === args.p_id);
          if(!r || r.estado !== "aprobada") return mal("23514", "Se reabre una rendición aprobada");
          r.estado = "abierta"; r.aprobada_el = null; r.aprobada_por = null;   // lo aprobado sigue aprobado (18/11)
          return { data: true, error: null };
        }
        // Importar lo histórico (27-gastos.sql): solo un admin (Finanzas no), entra todo junto, y se deshace por tanda.
        if(nombre === "gastos_importar" || nombre === "gastos_importar_deshacer"){
          const mm = (estado.tablas.members || []).find(x => x.email === yo);
          if(!(yo === "benny@team-latam.com" || (mm && mm.role === "admin"))) return mal("42501", nombre === "gastos_importar" ? "Importa un admin" : "Deshace un admin");
          if(nombre === "gastos_importar_deshacer"){
            const rs = T("gastos_rendiciones").filter(r => r.lote_id === args.p_lote), n = T("gastos").filter(g => g.lote_id === args.p_lote).length, nm = T("gastos_movimientos").filter(m => m.lote_id === args.p_lote).length;
            estado.tablas.gastos = T("gastos").filter(g => g.lote_id !== args.p_lote);
            estado.tablas.gastos_rendiciones = T("gastos_rendiciones").filter(r => r.lote_id !== args.p_lote);
            estado.tablas.gastos_movimientos = T("gastos_movimientos").filter(m => m.lote_id !== args.p_lote);
            return { data: { rendiciones: rs.length, gastos: n, movimientos: nm }, error: null };
          }
          if(T("gastos_rendiciones").some(r => r.lote_id === args.p_lote)) return mal("23514", "Esa tanda ya se importó");
          let ng = 0;
          args.p_rendiciones.forEach((r, i) => {
            const id = "imp_" + args.p_lote.slice(0, 4) + "_" + i;
            T("gastos_rendiciones").push({ id, autor: yo, post_id: r.post_id || null, rutina_mes: r.rutina_mes || null, titulo: r.titulo || "", estado: "aprobada", enviada_el: null,
              aprobada_el: ahora, aprobada_por: yo, total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, creada_el: ahora, tocada_el: ahora,
              historica: r.historica !== false, lote_id: args.p_lote, lugar: r.lugar || null, pais: r.pais || null, desde: r.desde || null, hasta: r.hasta || null });
            r.gastos.forEach((g, j) => { ng++; T("gastos").push({ id: id + "_g" + j, autor: yo, rendicion_id: id, fecha: g.fecha, concepto: g.concepto, tipo: g.tipo, moneda: g.moneda || "USD", monto: g.monto,
              rendido_moneda: g.rendido_moneda || g.moneda || "USD", rendido_monto: g.rendido_monto, pago: g.pago || "persona", pago_quien: null, forma_pago: g.forma_pago || null, tarjeta: null,
              factura: g.factura !== false, observaciones: g.observaciones || "", estado: "aprobado", aprobado_el: ahora, lote_id: args.p_lote, archivo: null, archivo_nombre: null,
              archivo_tipo: null, archivo_hash: null, lectura: null, creado_el: ahora, tocado_el: ahora }); });
          });
          (args.p_movimientos || []).forEach((m, k) => T("gastos_movimientos").push({ id: "impm_" + args.p_lote.slice(0, 4) + "_" + k, persona: yo, tipo: m.tipo, fecha: m.fecha, moneda: String(m.moneda).toUpperCase(), monto: m.monto,
            descripcion: m.descripcion || "", estado: "confirmado", cargado_por: yo, confirmado_por: yo, confirmado_el: ahora, creado_el: ahora, lote_id: args.p_lote, archivo: null, archivo_nombre: null, archivo_tipo: null }));
          return { data: { rendiciones: args.p_rendiciones.length, gastos: ng, movimientos: (args.p_movimientos || []).length }, error: null };
        }
        if(nombre === "gastos_movimiento_confirmar"){
          if(!esAdmin) return mal("42501", "Confirma un admin");
          const m = T("gastos_movimientos").find(x => x.id === args.p_id && x.estado === "pendiente");
          if(m){ m.estado = "confirmado"; m.confirmado_por = yo; m.confirmado_el = ahora; }
          return { data: !!m, error: null };
        }
      }
      // El enlace del informe mensual (23-informe-mensual.sql): vale 48 horas desde la marca de ESA persona.
      if(nombre === "informe_vigente"){
        if(estado.informeFalla) return { data: null, error: { message: "sin conexión" } };
        const m = (estado.tablas.informe_marcas || []).filter(x => x.email === quien() && x.mes === args.p_mes).map(x => Date.parse(x.enviado_el)).sort((a, b) => b - a)[0];
        const vigente = m != null && Date.now() - m < 48 * 3600000;
        return { data: vigente ? { vigente: true, vence: new Date(m + 48 * 3600000).toISOString() } : { vigente: false }, error: null };
      }
      if(nombre === "olvidar_preferencias"){
        estado.tablas.user_prefs = (estado.tablas.user_prefs || []).filter(x => x.email !== args.p_email);
        return { data: null, error: null };
      }
      if(nombre === "tamano_del_bucket") return { data: estado.tamano || { archivos: 3, bytes: 3 * 1024 * 1024 }, error: null };
      if(nombre === "unificar_cuentas"){
        const viejo = String(args.p_viejo).toLowerCase(), nuevo = args.p_nuevo;
        const m = (estado.tablas.members || []).find(x => x.email === nuevo);
        let cargados = 0, comentarios = 0;
        (estado.tablas.posts || []).forEach(f => {
          if(String(f.author_email || "").toLowerCase() === viejo){ f.author_email = nuevo; f.author_name = m.name; cargados++; }
          f.liked_by = [...new Set((f.liked_by || []).map(x => x.toLowerCase() === viejo ? nuevo : x))];
        });
        (estado.tablas.replies || []).forEach(f => {
          if(String(f.author_email || "").toLowerCase() === viejo){ f.author_email = nuevo; f.author_name = m.name; comentarios++; }
        });
        return { data: { cargados, comentarios }, error: null };
      }
      // Personas sin cuenta (18-personas.sql): unir dos fichas o pasarle
      // el historial a una cuenta. Igual que la base: reemplaza en cada
      // posteo, sin duplicar, y la ficha que se va desaparece.
      if(nombre === "unir_personas" || nombre === "vincular_persona"){
        const personas = estado.tablas.personas || [];
        const de = personas.find(x => x.id === (nombre === "unir_personas" ? args.p_de : args.p_id));
        if(!de) return { data: null, error: { code: "23514", message: "Esa persona no existe" } };
        let nuevo;
        if(nombre === "unir_personas"){
          const a = personas.find(x => x.id === args.p_a);
          if(!a || a === de) return { data: null, error: { code: "23514", message: "Hay que elegir dos personas distintas" } };
          a.email = a.email || de.email || null; a.note = a.note || de.note || null;
          nuevo = { persona: a.id, name: a.name };
        } else {
          const m = (estado.tablas.members || []).find(x => String(x.email).toLowerCase() === String(args.p_email).toLowerCase());
          if(!m) return { data: null, error: { code: "23514", message: "Esa cuenta no está en el equipo" } };
          nuevo = { email: m.email, name: m.name || m.email };
        }
        let n = 0;
        (estado.tablas.posts || []).forEach(f => {
          if(!Array.isArray(f.participants) || !f.participants.some(x => x && x.persona === de.id)) return;
          const vistos = new Set(), out = [];
          f.participants.map(x => x && x.persona === de.id ? nuevo : x).forEach(x => {
            const k = x.email ? String(x.email).toLowerCase() : x.persona ? "persona:" + x.persona : "nombre:" + String(x.name || "").toLowerCase();
            if(vistos.has(k)) return; vistos.add(k); out.push(x);
          });
          f.participants = out; n++;
        });
        // Con lugar en la Agenda, la ficha se queda y toma el correo (vincular_persona).
        if(nombre === "vincular_persona" && (estado.tablas.contactos || []).some(c => c.persona === de.id)) de.email = nuevo.email;
        else estado.tablas.personas = personas.filter(x => x !== de);
        return { data: n, error: null };
      }
      // Traer una lista entera a la Agenda (agenda_traer, 19-agenda.sql):
      // solo un admin; la gente se busca por nombre (sin tildes ni
      // mayúsculas) y, si ya estaba, suma los teléfonos que le faltan.
      if(nombre === "agenda_traer"){
        const yo = (estado.tablas.members || []).find(m => m.email === quien());
        if(!yo || yo.role !== "admin") return { data: null, error: { code: "42501", message: "Solo un admin puede traer una lista" } };
        if(estado.fallarTraer) return { data: null, error: { code: "23514", message: estado.fallarTraer } };
        const ahora = new Date().toISOString(), lid = "lista_" + Math.random().toString(36).slice(2, 10);
        const llave = s => [...String(s || "").normalize("NFD")].filter(c => c.charCodeAt(0) < 0x300 || c.charCodeAt(0) > 0x36f).join("").trim().toLowerCase();
        const digitos = s => [...String(s || "")].filter(c => c >= "0" && c <= "9").join("");
        const T = n => (estado.tablas[n] = estado.tablas[n] || []);
        T("agenda_listas").push({ id: lid, name: args.p_nombre, created_by: quien(), created_at: ahora });
        let ni = 0, nl = 0, nc = 0, k = 0; const creadas = new Set(), yaEstaban = new Set();
        // La persona de una lista: la que ya estaba (mismo nombre) o una nueva (agenda_persona_traida, 24-agenda-lugares-al-traer.sql).
        const personaDe = g => {
          let per = T("personas").find(x => llave(x.name) === llave(g.name));
          const nota = String(g.nota || "").trim().slice(0, 300) || null;
          if(per){ if(!creadas.has(per.id)) yaEstaban.add(per.id);
            // La nota se suma, no se pisa (25-agenda-notas-al-traer.sql).
            if(nota) per.note = !String(per.note || "").trim() ? nota : per.note.toLowerCase().includes(nota.toLowerCase()) ? per.note : (per.note + " · " + nota).slice(0, 300);
            (g.telefonos || []).forEach(tel => { const d = digitos(tel.n); per.telefonos = per.telefonos || [];
              if(per.telefonos.length < 6 && !per.telefonos.some(y => digitos(y.n) === d)) per.telefonos.push(tel); });
          } else {
            per = { id: lid + "_p" + (k++), name: g.name, email: null, note: nota, telefonos: copia(g.telefonos || []), idiomas: [], lista: lid, created_by: quien(), created_at: ahora };
            T("personas").push(per); creadas.add(per.id);
          }
          return per;
        };
        if(!(args.p_instituciones || []).length && !(args.p_lugares || []).length) return { data: null, error: { code: "23514", message: "La lista viene vacía" } };
        for(const i of (args.p_instituciones || [])){
          const iid = lid + "_i" + (ni++);
          T("instituciones").push({ id: iid, name: i.name, country: i.country, city: i.city || null, address: i.address || null, tipo: i.tipo || null,
            estado: i.estado || "activa", nota: null, lista: lid, created_by: quien(), created_at: ahora, tocado_por: null, tocado_el: null });
          (i.gente || []).forEach((g, orden) => {
            const per = personaDe(g);
            if(T("contactos").some(c => c.institucion === iid && c.persona === per.id)) return;
            T("contactos").push({ id: lid + "_c" + (nc++), institucion: iid, persona: per.id, cargo: g.cargo || null, orden, created_by: quien(), created_at: ahora });
          });
        }
        // La gente de una ciudad o de un país, sin institución (agenda_traer, p_lugares): no se repite en el mismo lugar.
        for(const l of (args.p_lugares || [])){
          nl++;
          (l.gente || []).forEach((g, orden) => {
            const per = personaDe(g);
            nc++;
            if(T("contactos").some(c => !c.institucion && c.persona === per.id && c.nivel === l.nivel && (c.country || "") === (l.country || "") && llave(c.city) === llave(l.city))) return;
            T("contactos").push({ id: lid + "_c" + (nc), institucion: null, persona: per.id, cargo: g.cargo || null, orden, nivel: l.nivel, country: l.country || null, city: l.city || null,
              zona: l.zona || null, lista: lid, created_by: quien(), created_at: ahora });
          });
        }
        return { data: { lista: lid, instituciones: ni, lugares: nl, contactos: nc, personas_nuevas: creadas.size, personas_que_ya_estaban: yaEstaban.size }, error: null };
      }
      // Sacar una lista de la Agenda (agenda_sacar_lista, 26-agenda-sacar-lista.sql): solo un admin.
      // Sin p_ejecutar cuenta qué pasaría; con él lo hace. De la gente de la lista se
      // conserva a quien figura en un evento, tiene nota, correo o idiomas, o está en otro lugar.
      if(nombre === "agenda_sacar_lista"){
        const yo = (estado.tablas.members || []).find(m => m.email === quien());
        if(!yo || yo.role !== "admin") return { data: null, error: { code: "42501", message: "Sacar una lista lo hace un admin" } };
        const T = n => (estado.tablas[n] = estado.tablas[n] || []);
        const lista = T("agenda_listas").find(l => l.id === args.p_lista);
        if(!lista) return { data: null, error: { code: "23514", message: "Esa lista no existe" } };
        const inst = T("instituciones").filter(i => i.lista === lista.id).map(i => i.id);
        const sale = c => c.institucion ? inst.includes(c.institucion) : c.lista === lista.id;
        const fuera = T("contactos").filter(sale);
        const enEvento = id => T("posts").some(x => (x.participants || []).some(e => e.persona === id));
        const cand = T("personas").filter(x => x.lista === lista.id).map(x => ({ id: x.id, ev: enEvento(x.id),
          dato: !!(String(x.note || "").trim() || x.email || (x.idiomas || []).length), otro: T("contactos").some(c => c.persona === x.id && !sale(c)) }));
        const borrar = cand.filter(x => !x.ev && !x.dato && !x.otro).map(x => x.id);
        const r = { lista: lista.id, nombre: lista.name, instituciones: inst.length, contactos: fuera.length,
          lugares: new Set(fuera.filter(c => !c.institucion).map(c => [c.nivel, c.country || "", String(c.city || "").toLowerCase(), c.zona || ""].join("|"))).size,
          personas_borrar: borrar.length, personas_conservar: cand.length - borrar.length, por_evento: cand.filter(x => x.ev).length,
          por_dato: cand.filter(x => x.dato && !x.ev).length, por_otro_lugar: cand.filter(x => x.otro && !x.ev && !x.dato).length,
          de_otra_procedencia: new Set(fuera.filter(c => !cand.some(x => x.id === c.persona)).map(c => c.persona)).size, hecho: !!args.p_ejecutar };
        if(args.p_ejecutar){
          estado.tablas.contactos = T("contactos").filter(c => !sale(c));
          estado.tablas.instituciones = T("instituciones").filter(i => i.lista !== lista.id);
          estado.tablas.personas = T("personas").filter(x => !borrar.includes(x.id));
          estado.tablas.agenda_listas = T("agenda_listas").filter(l => l.id !== lista.id);
        }
        return { data: r, error: null };
      }
      return { data: null, error: { code: "PGRST202", message: "no existe la función " + nombre } };
    },
    storage: { from(){ return {
      createSignedUrls: async rutas => ({ error: null, data: ((estado.firmadas = estado.firmadas || []).push(...rutas), rutas).map(r => ({ path: r, error: null,
        signedUrl: url + "/storage/v1/object/sign/adjuntos/" + r + "?token=prueba" })) }),
      // falloSubida: true, cada subida falla como sin red; un número, las próximas N (y después andan).
      upload: async (ruta, blob) => {
        if(estado.falloSubida){ estado.subidasFallidas = (estado.subidasFallidas || 0) + 1; if(typeof estado.falloSubida === "number") estado.falloSubida--;
          return { error: { message: "Load failed" } }; }
        estado.subidas.push([ruta, blob.type]); return { error: null }; },
      remove: async rutas => { estado.borradas.push(...rutas); return { error: null }; },
      list: async () => ({ data: [], error: null }),
      download: async ruta => { estado.descargas = (estado.descargas || 0) + 1; return /rota/.test(ruta) ? { data: null, error: { message: "Object not found" } } : { data: new Blob(["contenido de " + ruta]), error: null }; },
    }; } },
    channel(nombre){
      estado.canales++;
      // Guarda quién escucha qué tabla: una prueba puede simular el aviso de tiempo real de un cambio que hizo OTRA
      // persona con window.__sb.emitir("posts", "UPDATE", fila).
      const c = { on(tipo, filtro, cb){ (estado.suscripciones = estado.suscripciones || []).push({ tabla: filtro && filtro.table, cb }); return c; }, subscribe(fn){ setTimeout(() => fn && fn("SUBSCRIBED"), 0); return c; } };
      return c;
    },
    removeChannel(){ estado.canales--; },
  };
}`;

const ADMIN = "benny@team-latam.com";
// Y uno de otra ciudad de Uruguay.
const CIERRE_PDE_XML = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`
  + ["Formulario de Cierre de Viaje", "Lugar: Punta del Este, Uruguay", "Objetivos:"].map(t => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`).join("")
  + `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Objetivo</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Logrado</w:t></w:r></w:p></w:tc></w:tr>`
  + `<w:tr><w:tc><w:p><w:r><w:t>Conocer el club</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Sí</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`
  + ["Resumen Ejecutivo:", "En Punta del Este, todo listo.", "Conclusiones:", "Mandar el contrato."].map(t => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`).join("")
  + `</w:body></w:document>`;
// Otro Cierre inventado, del mismo viaje pero de otro país.
const CIERRE_AR_XML = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`
  + ["Formulario de Cierre de Viaje", "Lugar: Buenos Aires, Argentina", "Objetivos:"].map(t => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`).join("")
  + `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Objetivo</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Logrado</w:t></w:r></w:p></w:tc></w:tr>`
  + `<w:tr><w:tc><w:p><w:r><w:t>Ver el templo</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Sí</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`
  + ["Resumen Ejecutivo:", "En Buenos Aires todo en orden.", "Conclusiones:", "Volver en marzo."].map(t => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`).join("")
  + `</w:body></w:document>`;
// Un Formulario de Cierre inventado (el repo es público: nada real).
const CIERRE_XML = (() => {
  const p = t => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const fila = c => `<w:tr>${c.map(x => `<w:tc>${p(x)}</w:tc>`).join("")}</w:tr>`;
  return `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`
    + p("Formulario de Cierre de Viaje") + p("Lugar: Montevideo, Uruguay") + p("Objetivos:")
    + `<w:tbl>${fila(["Objetivo","Logrado"])}${fila(["1. Conocer la sede","Sí"])}${fila(["2. Revisar el acceso","Parcial"])}</w:tbl>`
    + p("Resumen Ejecutivo:") + p("La visita a la sede salió bien.") + p("Conclusiones:")
    + p("Mandar el plan de cámaras al rabino.") + p("Capacitar a los guardias.") + p("Revisar la iluminación.") + p("Sumar un segundo turno.")
    + `</w:body></w:document>`;
})();
const hace = dias => new Date(Date.now() - dias * 86400000).toISOString();
const dia = dias => hace(dias).slice(0, 10);
const BASE = () => ({
  members: [
    { email: ADMIN, name: "Benny", nickname: "benny", role: "admin", approved_at: "2025-01-10T12:00:00Z", calendar_shared: true },
    { email: "ana@x.com", name: "Ana Pérez", nickname: "ana", role: "member", approved_at: "2025-03-01T12:00:00Z", calendar_shared: true },
  ],
  posts: [
    { id: "p_reunion", title: "Reunión con la comunidad", content: "Charla abierta en el centro comunitario.",
      date: dia(2), start_date: dia(2), end_date: dia(2), start_time: "18:00:00", end_time: "20:00:00",
      activity_type: "visita", author_name: "Ana Pérez", author_email: "ana@x.com",
      scopes: [{ type: "ciudad", country: "Argentina", city: "Buenos Aires" }],
      images: ["posts/p_reunion/img0_1.jpg"], files: [], links: [], mentions: [], liked_by: [],
      milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(2) },
    { id: "p_proyecto", title: "Programa de becas", content: "Seguimiento del programa.",
      date: dia(10), start_date: dia(10), end_date: dia(40), activity_type: "visita",
      author_name: "Benny", author_email: ADMIN, is_project: true, project_status: "en_curso",
      milestones: [{ id: "h1", title: "Primera entrega", date: dia(-5), done: false }],
      scopes: [], images: [], files: [], links: [], mentions: [], liked_by: [ "ana@x.com" ],
      editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(10) },
  ],
  replies: [
    { id: "r_1", post_id: "p_reunion", content: "¡Qué bueno que se hizo!", author_name: "Benny",
      author_email: ADMIN, scopes: [], links: [], images: [], files: [], mentions: [], liked_by: [],
      system: false, created_at: hace(1) },
  ],
  access_requests: [
    { email: "nueva@x.com", name: "Nueva Persona", status: "pending", requested_at: hace(1) },
  ],
  former_members: [],
  audit_log: [
    { id: "a_1", type: "login", actor_email: "ana@x.com", actor_name: "Ana Pérez", created_at: hace(1) },
  ],
  app_config: [],
  user_prefs: [],
});

const b = await chromium.launch();

// Entra con quien se le diga y devuelve la página, sus errores y la base.
// `mod` retoca la base de mentira antes de cargar (para sumar algo que
// solo necesita una sección, sin tocar lo que las demás esperan);
// `viewport` abre la página con otro tamaño (un celular).
async function entrar(email, nombre, mod, viewport, pedidos){
  const base = BASE(); if(mod) mod(base);
  // `viewport.tactil`: un celular de verdad (pantalla táctil), para lo que
  // depende de (pointer:coarse).
  const p = await b.newPage(viewport ? (viewport.tactil ? { viewport: { width: viewport.width, height: viewport.height }, hasTouch: true, isMobile: true } : { viewport }) : {});
  const errores = [];
  p.on("pageerror", e => errores.push(String(e)));
  p.on("console", m => { if(m.type() === "error" && !deRed(m.text())) errores.push(m.text()); });
  await p.route(/^https?:\/\//, ruta => {
    const u = ruta.request().url();
    if(pedidos) pedidos.push(u);
    if(u === CDN) return ruta.fulfill({ contentType: "application/javascript", body: FALSO_UMD() });
    // La herramienta del .zip, de mentira: el "zip" es la lista de lo que
    // se le metió, para poder mirarla.
    // La herramienta que dibuja los Word, de mentira: escribe cuántos bytes le llegaron.
    // Lo que lee planillas, de mentira: una tabla con una celda.
    // Con un enlace javascript: y una imagen con onerror, como podría traer
    // una planilla armada a propósito: el visor los tiene que sacar.
    if(/xlsx\.full\.min\.js/.test(u)) return ruta.fulfill({ contentType: "application/javascript", body: `window.XLSX = { read: () => ({ SheetNames: ["Gastos"], Sheets: { Gastos: {} } }), utils: { sheet_to_html: () => '<table><tr><td>Planilla de mentira <a id="enlaceMalo" href="javascript:window.__xss=1">x</a><a id="enlaceBueno" href="https://ejemplo.org/a">y</a><img src="nada.png" onerror="window.__xss=2"></td></tr></table>' } };` });
    if(/docx-preview/.test(u)) return ruta.fulfill({ contentType: "application/javascript", body: `window.docx = { renderAsync: async (blob, el) => { el.innerHTML = '<section class="docx">Word de ' + blob.size + ' bytes <a id="wordMalo" href="javascript:void 0">l</a><iframe id="wordMarco"></iframe></section>'; } };` });
    // Y para leer un Word (el resumen de una visita): el "docx" de las
    // pruebas es directamente su document.xml.
    if(/jszip\.min\.js/.test(u)) return ruta.fulfill({ contentType: "application/javascript", body: `window.JSZip = class { constructor(){ this.n = []; }
      file(nombre){ this.n.push(nombre); return this; } async generateAsync(){ return new Blob([JSON.stringify(this.n.sort())]); }
      static async loadAsync(buf){ const xml = new TextDecoder().decode(buf); return { file: n => n === "word/document.xml" ? { async: async () => xml } : null }; } };` });
    if(/\/storage\/v1\/object\/sign\/.*\.docx/.test(u)) return ruta.fulfill({ contentType: "application/octet-stream", body: /cierre-ar/i.test(u) ? CIERRE_AR_XML : /cierre-pde/i.test(u) ? CIERRE_PDE_XML : /cierre/i.test(u) ? CIERRE_XML : "<nada/>" });
    if(/\/storage\/v1\/object\/sign\//.test(u)) return ruta.fulfill({ contentType: "image/png", body: PNG });
    // El calendario del equipo, por la función de Supabase: sin cambios.
    if(u.includes("/functions/v1/calendario"))
      return ruta.fulfill({ contentType: "application/json", body: JSON.stringify({ estado: 200, cuerpo: { items: [] } }) });
    if(/^https:\/\/www\.googleapis\.com\/calendar\//.test(u))
      return ruta.fulfill({ contentType: "application/json", body: JSON.stringify({ items: [] }) });
    return ruta.abort();
  });
  await p.addInitScript(([base, sesion]) => {
    window.__sb = { tablas: base, sesion, oyentes: [], rpc: [], escrituras: [], subidas: [], borradas: [],
                    logins: [], canales: 0 };
    // Las librerías de mentira no tienen la huella de las de verdad.
    window.__pruebasSinIntegridad = true;
    // Cuántas veces se redibuja la vista entera (docs/AUDITORIA.md, M7).
    window.__dibujados = 0;
    document.addEventListener("DOMContentLoaded", () => {
      const v = document.getElementById("viewRoot");
      if(v) new MutationObserver(() => { window.__dibujados++; }).observe(v, { childList: true });
    });
  }, [base, { user: { id: "uuid-" + email, email, user_metadata: { full_name: nombre } } }]);
  await p.goto(PAGINA);
  return { p, errores, base: () => p.evaluate(() => JSON.parse(JSON.stringify(window.__sb.tablas))),
           rpc: () => p.evaluate(() => window.__sb.rpc) };
}
const visible = async (p, sel) => !!(await p.$(sel)) && await p.isVisible(sel);
const esperarTexto = async (p, texto, ms = 8000) => {
  try{ await p.waitForFunction(x => document.body.innerText.includes(x), texto, { timeout: ms }); return true; }
  catch(e){ return false; }
};
const hasta = async (p, fn, arg, ms = 5000) => {
  try{ await p.waitForFunction(fn, arg, { timeout: ms }); return true; }catch(e){ return false; }
};

/* ---------- El admin ---------- */
{
  const { p, errores, base, rpc } = await entrar(ADMIN, "Benny");
  eq("admin: entra y ve los posteos del equipo", await esperarTexto(p, "Reunión con la comunidad"), true);
  await p.click('button[data-action="toggle-thread"][data-post-id="p_reunion"]');
  eq("admin: con el comentario adentro", await esperarTexto(p, "¡Qué bueno que se hizo!", 3000), true);
  // La tarjeta nueva (6/10/2026): nombre y cuándo arriba, la ciudad sola,
  // la documentación como pastilla después de los comentarios.
  {
    const tarjeta = await p.evaluate(() => {
      const c = document.querySelector('.post[data-post-id="p_reunion"]');
      const acc = [...c.querySelectorAll(".post-actions > *")].map(e => e.dataset.action || e.className.split(" ")[0]);
      const chip = c.querySelector(".post-chips .scope-chip");
      return { titulo: c.querySelector(".post-top .post-titulo").textContent.trim(), cuando: c.querySelector(".post-cuando").textContent.trim(),
        chip: chip.textContent.replace(/\s+/g, " ").trim(), chipTitle: chip.title, acc,
        proyecto: document.querySelector('.post[data-post-id="p_proyecto"] .post-cuando').textContent.trim() };
    });
    eq("tarjeta: el nombre arriba", tarjeta.titulo, "Reunión con la comunidad");
    eq("tarjeta: con hora, el día de la semana y el horario", /^\S+ \d{1,2} \S+( \d{4})? · 18:00–20:00$/.test(tarjeta.cuando), true);
    eq("tarjeta: sin hora, sin día de la semana y con el año", /^\d{1,2} \S+ \d{4}$/.test(tarjeta.proyecto), true);
    eq("tarjeta: la ciudad sola, con el país al pasar el mouse", [/📍 Buenos Aires$/.test(tarjeta.chip.replace(", Argentina", "")), tarjeta.chipTitle], [true, "Buenos Aires, Argentina"]);
    await p.click('.post[data-post-id="p_reunion"] .post-chips .scope-chip');
    eq("tarjeta: al tocar la ciudad se ve el país", await p.$eval('.post[data-post-id="p_reunion"] .post-chips .scope-chip', e => e.classList.contains("completo") && getComputedStyle(e.querySelector(".sc-resto")).display !== "none"), true);
    // «São Paulo , Brasil»: el chip es un flex con separación entre piezas, y el país como pieza aparte dejaba un
    // espacio antes de la coma (12/10/2026). Se mide el hueco entre el fin de la ciudad y el principio de «, país».
    const hueco = await p.$eval('.post[data-post-id="p_reunion"] .post-chips .scope-chip', chip => {
      const textos = []; const w = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
      for(let n; (n = w.nextNode());) if(n.textContent.trim()) textos.push(n);
      const ciudad = textos.find(n => /Buenos Aires/.test(n.textContent)), resto = textos.find(n => /^\s*,/.test(n.textContent));
      const caja = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      return { juntos: !!ciudad && !!resto, hueco: ciudad && resto ? Math.abs(caja(resto).left - caja(ciudad).right) : null, texto: chip.textContent.replace(/\s+/g, " ").trim() };
    });
    eq("tarjeta: la ciudad y «, país» quedan pegados (sin espacio antes de la coma)", [hueco.juntos, hueco.hueco !== null && hueco.hueco < 1.5, /Buenos Aires, Argentina$/.test(hueco.texto)], [true, true, true]);
  }
  // Las pestañas de arriba son cinco, las de todos los días. Lo de admin
  // (Administración) y lo personal (Mis preferencias) se llegan desde el
  // menú del avatar.
  await p.click('[data-action="toggle-user-menu"]');
  eq("admin: el menú del avatar ofrece Administración", !!(await p.$('.user-menu [data-action="goto-view"][data-view="admin"]')), true);
  await p.click('[data-action="toggle-user-menu"]');

  // Todas las solapas, una por una: cada una se dibuja y ninguna rompe.
  const vistas = await p.$$eval("nav.tabs button[data-view]", bs => bs.filter(x => !x.hidden && x.offsetParent).map(x => x.dataset.view));
  eq("admin: están las seis solapas (Gastos, entre Proyectos y Reportes, desde el 19/11)", vistas, ["feed","calendario","paises","proyectos","gastos","reportes"]);
  const vacias = [];
  for(const v of vistas){
    await p.click(`nav.tabs button[data-view="${v}"]`);
    await p.waitForTimeout(250);
    const largo = await p.evaluate(() => document.getElementById("viewRoot").innerText.trim().length);
    if(largo < 20) vacias.push(v);
  }
  eq("admin: cada solapa dibuja algo", vacias, []);
  // Calendario → "Ir a una fecha" (5/10/2026): el título del mes abre
  // una ventanita para escribir la fecha o elegir año y mes, en vez de ir
  // mes por mes con ‹ › hasta 2024.
  {
    await p.click('nav.tabs button[data-view="calendario"]');
    await p.waitForSelector('[data-action="cal-ir-abrir"]');
    const titulo = () => p.$eval(".cal-title", e => e.textContent.trim().toLowerCase());
    const foco = () => p.evaluate(() => document.activeElement.id || document.activeElement.dataset.action || "");
    await p.click('[data-action="cal-ir-abrir"]');
    eq("ir a fecha: se abre como diálogo, con el foco en el campo", [!!(await p.$('.cal-ir[role="dialog"]')), await foco()], [true, "calIrFecha"]);
    eq("y trae los doce meses", await p.$$eval('[data-action="cal-ir-mes"]', l => l.length), 12);
    await p.fill("#calIrFecha", "1/1/2024"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    eq("escribir 1/1/2024 + Enter lleva a enero de 2024, cierra y marca el día", [await titulo(), !!(await p.$(".cal-ir")), await p.$$eval(".cal-destino", l => l.map(e => e.dataset.date)), await foco()],
       ["enero de 2024", false, ["2024-01-01"], "cal-ir-abrir"]);
    await p.click('[data-action="cal-ir-abrir"]');
    await p.click('[data-action="cal-ir-anio"][data-key="2025"]');
    eq("elegir un año deja la ventanita abierta y cambia los meses", [!!(await p.$(".cal-ir")), await p.$eval('[data-action="cal-ir-mes"]', e => e.dataset.key)], [true, "2025-01"]);
    await p.click('[data-action="cal-ir-mes"][data-key="2025-03"]'); await p.waitForTimeout(100);
    eq("y un mes lleva ahí", await titulo(), "marzo de 2025");
    await p.click('[data-action="cal-ir-abrir"]');
    await p.fill("#calIrFecha", "31/2/2024"); await p.click('[data-action="cal-ir-fecha"]'); await p.waitForTimeout(100);
    eq("una fecha que no existe: avisa y no se mueve", [await p.$eval("#calIrAyuda", e => e.classList.contains("error")), await titulo()], [true, "marzo de 2025"]);
    await p.keyboard.press("Escape"); await p.waitForTimeout(100);
    eq("Escape cierra y devuelve el foco al título", [!!(await p.$(".cal-ir")), await foco()], [false, "cal-ir-abrir"]);
    const irA = async x => { await p.click('[data-action="cal-ir-abrir"]'); await p.fill("#calIrFecha", x); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
      const r = (await p.$(".cal-ir")) ? "error" : await titulo(); if(r === "error") await p.keyboard.press("Escape"); return r; };
    const leidas = [];
    for(const x of ["01-01-24", "1.1.2024", "2024-02-01", "3/2024", "29/2/2023", "hola"]) leidas.push(await irA(x));
    eq("las fechas escritas, día primero (y las que no existen avisan)", leidas, ["enero de 2024", "enero de 2024", "febrero de 2024", "marzo de 2024", "error", "error"]);
    await p.click('[data-action="cal-ir-abrir"]'); await p.fill("#calIrFecha", "2024"); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
    eq("un año solo pasa a la vista Año", await titulo(), "2024");
    await p.click('[data-action="cal-subview"][data-key="mes"]').catch(async () => { await p.click('[data-action="toggle-cal-view"]'); await p.click('[data-action="cal-subview"][data-key="mes"]'); });
    await p.click('[data-action="cal-today"]');
  }
  // Administración → Copia de seguridad (6/10/2026): baja una copia en el
  // momento, solo datos (.json) o con fotos y archivos (.zip).
  {
    await p.click('[data-action="toggle-user-menu"]');
    await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
    await p.click('.admin-menu [data-action="admin-go"][data-view="preferencias"][data-key="copia"]');
    await p.waitForSelector('[data-action="copia-datos"]');
    eq("copia: la sección está en el menú de Administración, con su título", await p.$eval(".admin-h2", e => e.textContent.trim()), "Copia de seguridad");
    const [bajada] = await Promise.all([p.waitForEvent("download"), p.click('[data-action="copia-datos"]')]);
    const fs = await import("node:fs");
    const datos = JSON.parse(fs.readFileSync(await bajada.path(), "utf8"));
    eq("copia: solo los datos baja un .json con fecha", /^registro-copia-\d{4}-\d{2}-\d{2}\.json$/.test(bajada.suggestedFilename()), true);
    eq("copia: con cada tabla, tal como está en la base", [Object.keys(datos.tablas).includes("posts"), datos.tablas.posts.length === (await base()).posts.length, datos.tablas.posts[0].author_email !== undefined, datos.por],
       [true, true, true, ADMIN]);
    eq("copia: y lo dice", await hasta(p, () => /Listo: \d+ filas/.test(document.querySelector(".copia-estado").textContent)), true);
    await p.evaluate(() => { const f = window.__sb.tablas.posts.find(x => x.id === "p_reunion"); f.files = [{ path: "posts/p_reunion/acta.pdf", name: "acta.pdf" }, { path: "posts/p_reunion/rota.pdf", name: "rota.pdf" }]; });
    await p.evaluate(() => document.querySelector('.admin-menu [data-action="admin-go"][data-view="preferencias"][data-key="copia"]').click());
    const [zip] = await Promise.all([p.waitForEvent("download"), p.click('[data-action="copia-completa"]')]);
    const adentro = JSON.parse(fs.readFileSync(await zip.path(), "utf8"));
    eq("copia completa: un .zip con los datos y las fotos y adjuntos que nombran los posteos", [/\.zip$/.test(zip.suggestedFilename()), adentro],
       [true, ["archivos/posts/p_reunion/acta.pdf", "archivos/posts/p_reunion/img0_1.jpg", "datos.json"]]);
    eq("copia completa: el que no se pudo bajar no corta el resto, y se avisa", await hasta(p, () => /1 no se pudo bajar/.test(document.querySelector(".copia-estado").textContent)), true);
  }
  // Países (4/10/2026): en la tarjeta, el número no se monta sobre el
  // nombre, y todas llevan la serie de 12 meses (aunque esté vacía), así
  // la grilla queda pareja.
  await p.evaluate(() => document.querySelector('nav.tabs button[data-view="paises"]').click());
  await p.waitForSelector(".country-card");
  eq("países: el número va debajo del nombre, sin pisarlo, y cada tarjeta tiene su serie",
    await p.$$eval(".country-card", cs => cs.every(c => {
      const n = c.querySelector(".name").getBoundingClientRect(), k = c.querySelector(".count").getBoundingClientRect();
      return k.top >= n.bottom - 1 && !!c.querySelector(".country-serie");
    })), true);
  await p.evaluate(() => document.querySelector('nav.tabs button[data-view="feed"]').click());

  // Administración: el Resumen muestra el pedido de acceso pendiente, y
  // cada sección del menú de al lado se dibuja.
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  eq("admin: el Resumen de Administración muestra el pedido pendiente", await esperarTexto(p, "Nueva Persona", 3000), true);
  const secciones = await p.$$eval('.admin-menu [data-action="admin-go"]', bs => bs.map(b => b.dataset.view + (b.dataset.key ? ":" + b.dataset.key : "")));
  eq("admin: el menú de Administración tiene todas las secciones", secciones,
     ["admin","solicitudes:usuarios","preferencias:brujula","auditoria","preferencias:tipos","preferencias:agenda","preferencias:gastos","preferencias:avanzado","preferencias:calendar","preferencias:copia","preferencias:correos","preferencias:problemas"]);
  for(const s of secciones){
    const [v, k] = s.split(":");
    await p.click(`.admin-menu [data-action="admin-go"][data-view="${v}"]${k ? `[data-key="${k}"]` : ""}`);
    await p.waitForTimeout(200);
    const largo = await p.evaluate(() => document.querySelector(".admin-body").innerText.trim().length);
    if(largo < 20) vacias.push(s);
  }
  eq("admin: cada sección de Administración dibuja algo", vacias, []);
  // «Avanzado» (AUDITORIA M12): junta Zonas, Lugares y Adjuntos, que se
  // tocan poco. Su portada las lista; adentro, el menú las muestra debajo.
  await p.click('.admin-menu [data-key="avanzado"]');
  eq("avanzado: su portada lista las tres secciones", await p.$$eval(".admin-avz", es => es.map(e => e.dataset.key)), ["zonas", "lugares", "adjuntos"]);
  eq("avanzado: y el menú las despliega debajo", await p.$$eval(".admin-menu .admin-item.hijo", es => es.map(e => e.dataset.key)), ["zonas", "lugares", "adjuntos"]);
  await p.click('.admin-avz[data-key="adjuntos"]');
  eq("avanzado: al entrar a una, queda marcada y «Avanzado» se ve abierto",
    await p.evaluate(() => [document.querySelector(".admin-menu .admin-item.active").dataset.key, !!document.querySelector('.admin-menu [data-key="avanzado"].abierto'), document.querySelector(".admin-h2").textContent]),
    ["adjuntos", true, "Adjuntos"]);
  await p.click('.admin-menu [data-key="tipos"]');
  eq("avanzado: fuera de ahí, se pliega", await p.$$eval(".admin-menu .admin-item.hijo", es => es.length), 0);
  await p.click('.admin-menu [data-action="admin-go"][data-view="solicitudes"]');
  eq("admin: en Personas está el equipo", await esperarTexto(p, "Ana Pérez", 3000), true);
  // Tanda 16, teclado: ↓ pasa a la fila siguiente, Enter abre la ficha y
  // lleva el foco adentro, Escape la cierra y devuelve el foco a la fila.
  const filasPersonas = await p.$$eval('.lp-row[data-action="usuario-abrir"]', es => es.map(e => e.dataset.email));
  await p.focus(`.lp-row[data-action="usuario-abrir"][data-email="${filasPersonas[0]}"]`);
  await p.keyboard.press("ArrowDown");
  eq("teclado: ↓ pasa el foco a la fila siguiente", await p.evaluate(() => document.activeElement.dataset.email), filasPersonas[1]);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(150);
  eq("teclado: Enter abre la ficha y el foco entra en ella",
    await p.evaluate(() => [!!document.querySelector(".lp-panel"), !!document.activeElement.closest(".lp-panel")]), [true, true]);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  eq("teclado: Escape cierra la ficha y el foco vuelve a la fila",
    await p.evaluate(() => [!!document.querySelector(".lp-panel"), document.activeElement.dataset.email]), [false, filasPersonas[1]]);
  // Unificar cuentas (5/10/2026): desde la ficha, todo lo de Ana pasa a
  // Benny, después de confirmar.
  await p.click('.lp-row[data-action="usuario-abrir"][data-email="ana@x.com"]');
  await p.waitForSelector("#unificarDestino");
  eq("unificar: el botón espera a que se elija la cuenta", await p.$eval('[data-action="unificar-cuentas"]', e => e.disabled), true);
  await p.selectOption("#unificarDestino", ADMIN);
  await p.click('[data-action="unificar-cuentas"]');
  await p.waitForSelector("#confirmOk", { state: "visible" });
  await p.click("#confirmOk");
  eq("unificar: lo que cargó Ana queda a nombre de Benny", await hasta(p, () =>
    (window.__sb.tablas.posts || []).find(x => x.id === "p_reunion").author_email === "benny@team-latam.com"), true);
  eq("unificar: y se llama a la base con los dos correos", (await rpc()).some(([n, a]) => n === "unificar_cuentas" && a.p_viejo === "ana@x.com" && a.p_nuevo === ADMIN), true);
  eq("unificar: avisa cuánto pasó", await esperarTexto(p, "pasaron de Ana Pérez a Benny", 3000), true);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  await p.click('[data-action="toggle-mentions-menu"]');
  await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  eq("teclado: Escape cierra la campanita y el foco vuelve a su botón",
    await p.evaluate(() => [!!document.querySelector(".mentions-menu"), document.activeElement.dataset.action]), [false, "toggle-mentions-menu"]);
  eq("accesibilidad: la campanita dice si está abierta, la sección activa se marca y hay un enlace para saltar al contenido",
    await p.evaluate(() => [document.querySelector('[data-action="toggle-mentions-menu"]').getAttribute("aria-expanded"),
      document.querySelector('.admin-menu .admin-item.active').getAttribute("aria-current"), !!document.querySelector('a.skip-link[href="#viewRoot"]')]), ["false", "page", true]);
  await p.click('button[data-action="acceso-section"][data-key="pendientes"]');
  eq("admin: y en Solicitudes, el pedido pendiente", await esperarTexto(p, "Nueva Persona", 3000), true);
  await p.click('.admin-menu [data-action="admin-go"][data-view="auditoria"]');
  eq("admin: en el registro de actividad aparece lo registrado", await esperarTexto(p, "Ana Pérez", 3000), true);
  eq("admin: los títulos de columna del registro van adentro de la tarjeta, no flotando arriba",
    await p.$eval(".audit-list", e => !!e.firstElementChild && e.firstElementChild.classList.contains("audit-columns-header")), true);
  await p.click('.admin-menu [data-key="avanzado"]'); await p.click('.admin-avz[data-key="lugares"]');
  eq("admin: Lugares usa la misma lista que Personas y Tipos", await p.$$eval('.lp-rows .lp-row [data-action="lugares-promote"]', es => es.length), 1);
  // Lo que está en el Registro pero no en el Calendar (5/10/2026): se
  // lista, y el botón intenta pasarlo (acá no hay Google, así que avisa
  // que no pudo, y no vincula nada).
  await p.click('.admin-menu [data-action="admin-go"][data-view="preferencias"][data-key="calendar"]');
  await p.waitForSelector(".cal-faltantes");
  eq("calendar: lista los eventos del Registro que no están en el Calendar",
    await p.$$eval(".cal-faltantes-lista li b", l => l.map(e => e.textContent)), ["Programa de becas", "Reunión con la comunidad"]);
  await p.click('[data-action="calendar-faltantes"]');
  eq("calendar: sin acceso a Google, avisa que no pudo y no vincula nada",
    await hasta(p, () => /No se pudieron pasar 2/.test((document.querySelector(".cal-faltantes-ok") || {}).textContent || "")
      && (window.__sb.tablas.posts || []).every(x => !x.calendar_event_id)), true);
  await p.click('.admin-menu [data-key="avanzado"]'); await p.click('.admin-avz[data-key="lugares"]');
  eq("admin: la ciudad escrita a mano figura en «Sin ubicación propia en el mapa», para pasar la lista y cargarle la coordenada",
    await p.evaluate(() => {
      const ciudad = document.querySelector('.lp-rows [data-action="lugares-promote"]').dataset.city;
      return [...document.querySelectorAll(".lugares-sin-ubicar li")].some(li => li.textContent.includes(ciudad));
    }), true);

  // Una preferencia personal, desde el menú del avatar: se ve y queda
  // guardada (ver preferencias_test).
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="configuracion"]');
  await p.waitForTimeout(200);
  const hayControl = !!(await p.$('select[data-pref="weekStart"]'));
  eq("admin: Configuración tiene el control del primer día de la semana", hayControl, true);
  // Mis preferencias se arma como Administración: menú al costado y
  // cabecera con título, línea y "¿Cómo funciona?" por sección.
  eq("prefs: Mis preferencias tiene menú al costado y cabecera como Administración",
    [await p.$$eval('.preferencias-view .admin-menu [data-action="config-section"]', bs => bs.map(b => b.dataset.key)),
     await p.$eval(".preferencias-view .admin-cabecera .admin-h2", e => e.textContent.trim())],
    [["calendario","notificaciones","capas"], "Calendario"]);
  await p.click('.preferencias-view .admin-menu [data-action="config-section"][data-key="notificaciones"]');
  await p.waitForTimeout(150);
  eq("prefs: cada sección trae su título y su explicación plegada",
    [await p.$eval(".admin-cabecera .admin-h2", e => e.textContent.trim()), !!(await p.$(".admin-cabecera .admin-ayuda")), !!(await p.$(".settings-card"))],
    ["Notificaciones", true, true]);
  // El perfil de una persona (tocar un nombre en el Inicio) se arma como
  // la ficha de Personas: nombre solo (sin el "·" suelto), @usuario ·
  // email, datos en grilla y "Ver todo lo que cargó".
  await p.click('#tabs button[data-view="feed"]');
  await p.waitForTimeout(200);
  await p.click('[data-action="show-user-profile"]');
  await p.waitForTimeout(200);
  eq("perfil: el cuadro se arma como la ficha, sin el punto suelto después del nombre",
    await p.evaluate(() => { const o = document.getElementById("userProfileOverlay"); const n = document.getElementById("userProfileNameLabel");
      return [!o.hidden, n ? n.textContent.includes("·") : null, !!o.querySelector(".up-kv"), !!o.querySelector(".up-sub .up-nick"), !!o.querySelector('[data-action="ver-posteos-de"]')]; }),
    [true, false, true, true, true]);
  eq("perfil: abierto desde el Inicio no tiene «‹»: no hay adónde volver", await p.$eval("#userProfileBack", e => e.hidden), true);
  await p.click('#userProfileOverlay [data-action="ver-posteos-de"]');
  await p.waitForTimeout(200);
  eq("perfil: 'Ver todo lo que cargó' cierra el cuadro y deja el Inicio filtrado por esa persona",
    await p.evaluate(() => [document.getElementById("userProfileOverlay").hidden, !!document.querySelector('.fb-ficha-abrir[data-cat="persona"]')]), [true, true]);
  await p.click('.fb-ficha-x[data-cat="persona"]');
  await p.waitForTimeout(150);
  // De vuelta a Mis preferencias › Calendario, que es donde sigue la prueba.
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="configuracion"]');
  await p.click('.preferencias-view .admin-menu [data-action="config-section"][data-key="calendario"]');
  await p.waitForTimeout(150);
  if(hayControl){
    await p.selectOption('select[data-pref="weekStart"]', "1");
    await hasta(p, () => (window.__sb.tablas.user_prefs || []).length > 0);
    const prefs = (await base()).user_prefs.find(f => f.email === ADMIN);
    eq("admin: la preferencia queda guardada en la base", prefs && prefs.prefs.weekStart, 1);
    eq("admin: por la función de la base, sin decir de quién (sale de la sesión)",
       (await rpc()).filter(r => r[0] === "guardar_preferencias" && "weekStart" in r[1].p_parche).map(r => Object.keys(r[1])), [["p_parche"]]);
  }

  // Publicar una rutina, como se hace todos los días.
  await p.click('nav.tabs button[data-view="feed"]');
  await p.waitForSelector("#rutinaContent");
  await p.fill("#rutinaContent", "Visita a la escuela del barrio");
  await p.click("#rutinaPublish");
  const publicada = await hasta(p, () => (window.__sb.tablas.posts || []).some(x => x.content === "Visita a la escuela del barrio"));
  eq("admin: la rutina se guarda en la base", publicada, true);
  const fila = (await base()).posts.find(x => x.content === "Visita a la escuela del barrio") || {};
  eq("admin: como rutina, a su nombre", [fila.activity_type, fila.author_email], ["rutina", ADMIN]);
  eq("admin: y aparece en el Feed sin recargar", await esperarTexto(p, "Visita a la escuela del barrio", 3000), true);
  // Quién la cargó lo anota la base sola (registrar_posteo, probado en
  // supabase/pruebas/97-registro-de-posteos.sql): la app ya no escribe
  // esa entrada, ni podría (la base se la rechaza).
  await new Promise(r => setTimeout(r, 300));
  eq("admin: la app no anota a mano la carga en el registro (lo hace la base)",
    ((await base()).audit_log || []).filter(a => /^post_/.test(a.type)).length, 0);

  // Me gusta en un posteo de otro.
  const boton = await p.$('button[data-action="toggle-like"][data-post-id="p_reunion"]:not([data-reply-id])');
  eq("admin: puede darle me gusta a un posteo", !!boton, true);
  if(boton){
    await boton.click();
    const conMeGusta = await hasta(p, () => ((window.__sb.tablas.posts.find(x => x.id === "p_reunion") || {}).liked_by || []).length === 1);
    eq("admin: el me gusta queda guardado", conMeGusta, true);
    eq("admin: y se ve en el botón", await hasta(p,
       () => /\(1\)/.test((document.querySelector('.post[data-post-id="p_reunion"] .post-actions .gusta') || {}).textContent || "")), true);
  }

  // El menú ⋯ de la tarjeta: Editar, Repetir, Convertir en proyecto,
  // Cancelar y Borrar viven ahí (a la vista quedan Me gusta, Responder y
  // los comentarios). "Repetir este evento" abre el composer como evento
  // NUEVO con los datos del otro: mismo título, sin editingPost.
  await p.click('[data-action="toggle-post-menu"][data-post-id="p_reunion"]');
  const enMenu = await p.evaluate(() => [...document.querySelectorAll(".post-menu .post-menu-item")].map(b => b.dataset.action));
  eq("admin: el menú ⋯ ofrece editar, repetir y borrar", ["edit-post","duplicate-post","delete-post"].every(a => enMenu.includes(a)), true);
  eq("admin: y Borrar va último", enMenu[enMenu.length - 1], "delete-post");
  await p.click('.post-menu [data-action="duplicate-post"]');
  eq("admin: Repetir abre el composer con el mismo título", await hasta(p, () => (document.getElementById("cTitle") || {}).value === "Reunión con la comunidad"), true);
  eq("admin: como evento nuevo, no como edición", await p.evaluate(() => document.getElementById("postModalTitle").textContent.includes("otro")), true);
  eq("admin: y el menú ⋯ quedó cerrado", await p.evaluate(() => !document.querySelector(".post-menu")), true);
  await p.click('[data-action="cancel-composer"]');
  await hasta(p, () => document.getElementById("postModalOverlay").hidden);

  eq("con sesión, la barra de la app vuelve", await p.evaluate(() =>
     [document.body.classList.contains("en-portada"), getComputedStyle(document.querySelector("header.topbar")).display !== "none"]), [false, true]);
  eq("admin: el login quedó anotado en Actividad", (await base()).audit_log.some(a => a.type === "login" && a.actor_email === ADMIN), true);

  // Salir.
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="sign-out"]');
  const salio = await hasta(p, () => !document.body.innerText.includes("Reunión con la comunidad"));
  if(!salio) console.log("   (en pantalla: " + JSON.stringify((await p.evaluate(() => document.body.innerText)).slice(0, 400)) + ")");
  eq("admin: al salir vuelve a la pantalla de entrada", salio, true);
  // La portada no adelanta cómo es la app por dentro: sin la barra de
  // arriba ni el pie (tanda 18).
  eq("portada: sin la barra de la app ni su pie, con la frase",
     await hasta(p, () => getComputedStyle(document.querySelector("header.topbar")).display === "none"
       && getComputedStyle(document.querySelector("footer.appfoot")).display === "none"
       && !!document.querySelector(".gate-portada .gate-frase")), true);
  eq("admin: y las solapas de admin ya no se ven", [await visible(p, "#tabAuditoria"), await visible(p, "#tabSolicitudes"),
     await visible(p, "#tabPreferencias")], [false, false, false]);
  eq("admin: y no quedan firmas de adjuntos guardadas en el navegador",
     await p.evaluate(() => localStorage.getItem("registro.firmas.v1")), null);

  eq("admin: sin un solo error en todo el camino", errores, []);
  await p.close();
}

/* ---------- Revisar lo de Calendar: la pantalla se retiró (12/10/2026) ---------- */
// El usuario terminó de ordenar los 875 eventos que llegaron de Calendar y prefirió editarlos uno por uno:
// la pantalla, sus botones y su ayuda ya no están. La lista de lo sacado y las funciones de la base quedan
// (la sincronización la lee), y el menú de Administración sigue con todo lo demás.
{
  const importado = (id, titulo) => ({ id: "cal_" + id, title: titulo, content: "", date: "2025-02-04", start_date: "2025-02-04", end_date: "2025-02-04",
    activity_type: "otro", author_name: "Google Calendar", author_email: "", calendar_event_id: id, scopes: [], images: [], files: [],
    links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(30) });
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.posts.push(importado("ev1", "Visita Tucumán - Ana"), importado("ev2", "CB Mendoza (7 personas)"));
    base.calendar_sugerencias = [{ evento: "ev1", grupo: "actividad", tipo: "visita", lugares: [], personas: [], confianza: "alta" }];
    base.calendar_sacados = [{ evento: "ev9", titulo: "Algo que se sacó", sacado_por: ADMIN, sacado_el: hace(5) }];
  });
  await esperarTexto(p, "Reunión con la comunidad");
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.waitForSelector('.admin-menu [data-action="admin-go"]');
  eq("Calendar: el menú de Administración ya no tiene «Revisar lo de Calendar»",
     [await p.$$eval('.admin-item[data-view="revisarcal"]', l => l.length), await p.$$eval(".admin-menu", l => l.map(m => /Revisar lo de Calendar/.test(m.textContent)))], [0, [false]]);
  eq("Calendar: ni la ayuda ni los botones de la pantalla quedaron en ningún lado",
     await p.evaluate(() => [document.querySelectorAll('[data-action^="rv-"]').length, /Usar lo sugerido|Sacar del Registro/.test(document.body.innerText)]), [0, false]);
  eq("Calendar: sin un solo error en todo el camino", errores, []);
  await p.close();
}

/* ---------- Un integrante común ---------- */
{
  // El admin editó la Reunión de Ana hace unas horas (tanda 17).
  const { p, errores, base } = await entrar("ana@x.com", "Ana Pérez", base => {
    base.posts[0].last_edited_at = hace(0.2); base.posts[0].last_edited_by = "Benny"; base.posts[0].last_edited_by_email = ADMIN;
  });
  eq("integrante: entra y ve los posteos", await esperarTexto(p, "Programa de becas"), true);
  // Tanda 17: editar está abierto a todo el equipo; cancelar, solo para el
  // autor, los participantes, los editores y los admins. Ana puede editar
  // el proyecto del admin pero no cancelarlo; el suyo, las dos cosas.
  const menuDe = async id => {
    await p.click(`.post[data-post-id="${id}"] [data-action="toggle-post-menu"]`);
    await p.waitForTimeout(150);
    const acciones = await p.evaluate(id => [...document.querySelectorAll(`.post[data-post-id="${id}"] .post-menu [data-action]`)].map(b => b.dataset.action), id);
    await p.keyboard.press("Escape"); await p.waitForTimeout(100);
    return acciones;
  };
  const menuAjeno = await menuDe("p_proyecto"), menuPropio = await menuDe("p_reunion");
  eq("integrante: puede editar el evento de otro, pero no cancelarlo", [menuAjeno.includes("edit-post"), menuAjeno.includes("cancel-post")], [true, false]);
  eq("integrante: el suyo lo edita y lo cancela", [menuPropio.includes("edit-post"), menuPropio.includes("cancel-post")], [true, true]);
  eq("tarjeta: dice quién la editó por última vez y cuándo",
    await p.$eval('.post[data-post-id="p_reunion"] .post-editado', e => e.textContent.includes("editado") && e.title.startsWith("Editado por Benny")), true);
  await p.click('[data-action="toggle-mentions-menu"]');
  await p.waitForTimeout(150);
  eq("campanita: avisa los cambios que otros hicieron en tus eventos",
    await p.evaluate(() => [[...document.querySelectorAll(".mentions-menu .bell-section")].map(e => e.textContent).includes("Cambios en tus eventos"),
      /Editó/.test(document.querySelector(".mentions-menu").textContent), !!document.querySelector('.bell-filtros [data-key="cambios"]')]), [true, true, true]);
  await p.click('[data-action="toggle-mentions-menu"]');
  // Lo visto queda en su cuenta, no solo en este navegador: así en el
  // celular tampoco le aparece como nuevo.
  await hasta(p, () => (window.__sb.tablas.user_prefs || []).some(f => f.email === "ana@x.com" && f.prefs.visto_changesSeenAt));
  const vistos = ((await base()).user_prefs.find(f => f.email === "ana@x.com") || {}).prefs || {};
  eq("campanita: lo visto se guarda en la cuenta (vale en todos sus aparatos)",
    ["visto_mentionsSeenAt", "visto_repliesSeenAt", "visto_changesSeenAt", "visto_upcomingSeenIds"].every(k => k in vistos), true);
  await p.click('[data-action="toggle-user-menu"]');
  eq("integrante: el menú del avatar no ofrece Administración", !!(await p.$('.user-menu [data-action="goto-view"][data-view="admin"]')), false);
  await p.click('.user-menu [data-action="goto-view"][data-view="configuracion"]');
  eq("integrante: llega a Mis preferencias", await hasta(p, () => !!document.querySelector('select[data-pref="weekStart"]')), true);
  const vistas = await p.$$eval("nav.tabs button[data-view]", bs => bs.filter(x => !x.hidden && x.offsetParent).map(x => x.dataset.view));
  for(const v of vistas){ await p.click(`nav.tabs button[data-view="${v}"]`); await p.waitForTimeout(200); }
  eq("integrante: recorre sus solapas (con Gastos, abierto al equipo desde el 19/11)", vistas, ["feed","calendario","paises","proyectos","gastos","reportes"]);
  eq("integrante: sin un solo error", errores, []);
  await p.close();
}

/* ---------- La campanita ---------- */
{
  // Un evento cerca (con el aviso de 7 días prendido), una respuesta de
  // Ana a un proyecto del admin y una mención al admin en el posteo de Ana.
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.user_prefs.push({ email: ADMIN, prefs: { notifyLead: 7 * 24 * 60 } });
    base.replies.push({ id: "r_2", post_id: "p_proyecto", content: "Avance: 30 postulantes.", author_name: "Ana Pérez",
      author_email: "ana@x.com", scopes: [], links: [], images: [], files: [], mentions: [], liked_by: [],
      system: false, created_at: hace(0.1) });
    base.posts[0].mentions = [ADMIN]; base.posts[0].content += " @benny";
  });
  await esperarTexto(p, "Reunión con la comunidad");
  const secciones = () => p.$$eval(".mentions-menu .bell-section", es => es.map(e => e.textContent));
  const nuevos = () => p.$$eval(".mentions-menu .mention-item.nuevo", es => es.length);
  await p.click('[data-action="toggle-mentions-menu"]');
  eq("campanita: las tres secciones, los eventos primero", await secciones(), ["Próximos eventos", "Respuestas a tus actividades", "Menciones"]);
  // Nunca se había abierto: la respuesta y la mención llevan "Nuevo"; el
  // evento no, que no es algo que alguien le haya dicho.
  eq("campanita: lo que no se vio lleva la marca Nuevo", await nuevos(), 2);
  await p.click('.bell-filtros [data-action="bell-filtro"][data-key="respuestas"]');
  eq("campanita: el filtro deja solo las respuestas", await secciones(), ["Respuestas a tus actividades"]);
  eq("campanita: y el panel sigue abierto", await visible(p, ".mentions-menu"), true);
  await p.click('.bell-filtros [data-action="bell-filtro"][data-key="todo"]');
  await p.click('[data-action="toggle-mentions-menu"]');
  eq("campanita: se cierra con el mismo botón", await visible(p, ".mentions-menu"), false);
  await p.click('[data-action="toggle-mentions-menu"]');
  eq("campanita: al reabrir, lo de antes ya no es nuevo", await nuevos(), 0);
  eq("campanita: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Administración: la sugerencia del Caribe, el menú ⋯ de los tipos, acceso por adelantado ---------- */
{
  const { p, errores, base } = await entrar(ADMIN, "Benny");
  await esperarTexto(p, "Reunión con la comunidad");
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.click('.admin-menu [data-key="avanzado"]'); await p.click('.admin-avz[data-key="zonas"]');
  eq("zonas: con las islas mezcladas en el Norte, aparece la sugerencia de separar el Caribe", await visible(p, ".sugerencia-caribe"), true);
  await p.click('[data-action="zonas-caribe"]');
  const caribe = await p.$$eval('.zone-chips[data-zone-key="caribe"] .zc-chip', es => es.length);
  const norte = await p.$$eval('.zone-chips[data-zone-key="norte"] .zc-chip', es => es.length);
  // El Norte de fábrica tiene 40 países: 25 islas y 15 del continente.
  eq("zonas: armarla pasa las 25 islas a una zona Caribe nueva y el Norte queda con el resto", [caribe, norte], [25, 15]);
  eq("zonas: queda a la vista como cambios sin guardar, y la sugerencia ya no se muestra",
    [await p.$eval(".zonas-cambios", e => /25 cambios sin guardar/.test(e.textContent)), await visible(p, ".sugerencia-caribe")], [true, false]);
  await p.click('[data-action="zonas-reset"]');
  eq("zonas: descartar los cambios la vuelve a mostrar", await visible(p, ".sugerencia-caribe"), true);
  await p.click('[data-action="zonas-caribe-no"]');
  eq("zonas: 'Ahora no' la esconde", await visible(p, ".sugerencia-caribe"), false);
  // Dar acceso por adelantado (tanda 11): el correo queda en el equipo
  // antes de que la persona entre por primera vez.
  await p.click('.admin-menu [data-action="admin-go"][data-view="solicitudes"]');
  await p.click('[data-action="acceso-section"][data-key="pendientes"]');
  await p.fill("#preEmail", "Nuevo@x.com");
  await p.fill("#preName", "Nuevo Integrante");
  await p.click('[data-action="preaprobar"]');
  eq("acceso: el correo cargado queda en el equipo (en minúsculas)", await hasta(p, () => (window.__sb.tablas.members || []).some(m => m.email === "nuevo@x.com")), true);
  const nuevo = (await base()).members.find(m => m.email === "nuevo@x.com") || {};
  eq("acceso: con su nombre, como integrante y con @nickname", [nuevo.name, nuevo.role, nuevo.nickname], ["Nuevo Integrante", "member", "nuevo"]);
  eq("acceso: y la pantalla lo confirma", await hasta(p, () => /nuevo@x.com ya tiene acceso/.test((document.querySelector(".preaprobar-ok") || {}).textContent || "")), true);
  eq("acceso: queda anotado en el registro de actividad", await hasta(p, admin => (window.__sb.tablas.audit_log || []).some(a => a.type === "access_approved" && a.target_email === "nuevo@x.com" && a.actor_email === admin), ADMIN), true);
  await p.fill("#preEmail", "nuevo@x.com");
  await p.click('[data-action="preaprobar"]');
  eq("acceso: cargarlo de nuevo avisa que ya está", await hasta(p, () => /ya está en el equipo/.test((document.querySelector(".preaprobar .form-error") || {}).textContent || "")), true);
  // Tipos: una lista con lo mínimo y, al tocar un tipo, su ficha al
  // costado con todo (nombre, ícono, Calendar, documentos, orden,
  // archivar; eliminar solo si no se usa).
  await p.click('.admin-menu [data-action="admin-go"][data-view="preferencias"][data-key="tipos"]');
  const orden = () => p.$$eval('.lp-row[data-action="tipo-abrir"] .lp-who b', es => es.map(e => e.textContent));
  eq("tipos: arrancan en el orden de fábrica", (await orden()).slice(0, 2), ["Visita", "Curso"]);
  eq("tipos: sin ficha abierta hasta tocar un tipo", await visible(p, ".lp-panel"), false);
  eq("tipos: '+ Agregar tipo' va en la cabecera, a la altura del título, sin un renglón propio",
    [!!(await p.$('.admin-cabecera [data-action="tipo-nuevo"]')), !!(await p.$(".tipos-top"))], [true, false]);
  await p.click('.lp-row[data-action="tipo-abrir"][data-key="visita"]');
  eq("tipos: tocar Visita abre su ficha, con su nombre para editar", await p.$eval('.lp-panel [data-action="tipos-label"][data-key="visita"]', e => e.value), "Visita");
  // Al tocar con el mouse, el foco vuelve por programa a la fila recién
  // dibujada; el navegador le pintaría el anillo de teclado (y la esquina
  // redondeada de la lista lo recortaba con picos blancos). No va.
  eq("tipos: la fila tocada con el mouse recupera el foco pero sin el anillo del navegador",
    await p.evaluate(() => { const a = document.activeElement; return [a.dataset.action, a.dataset.key, a.classList.contains("sin-anillo"), getComputedStyle(a).outlineStyle]; }),
    ["tipo-abrir", "visita", true, "none"]);
  eq("tipos: la ficha no ofrece eliminarla (hay actividades) y dice por qué",
    [!!(await p.$('.lp-panel [data-action="tipos-remove"]')), await p.$eval(".lp-pf", e => /No se puede eliminar: hay 2 actividades con este tipo/.test(e.textContent))],
    [false, true]);
  await p.click('.lp-panel [data-action="tipos-move"][data-key="visita"][data-dir="1"]');
  eq("tipos: 'Bajar' la pone segunda y la ficha sigue abierta", [(await orden()).slice(0, 2), await visible(p, ".lp-panel")], [["Curso", "Visita"], true]);
  eq("tipos: y abajo avisa que hay cambios sin guardar", await p.$eval(".tipos-acciones", e => /Cambios sin guardar/.test(e.textContent)), true);
  // Archivar (tanda 11): Congreso no tiene posteos; archivado deja de
  // ofrecerse al cargar un evento, pero sigue en la lista para desarchivar.
  await p.click('.lp-row[data-action="tipo-abrir"][data-key="congreso"]');
  eq("tipos: un tipo sin posteos sí se puede eliminar desde su ficha", !!(await p.$('.lp-panel [data-action="tipos-remove"][data-key="congreso"]')), true);
  await p.click('.lp-panel [data-action="tipos-archive"][data-key="congreso"]');
  eq("tipos: archivar marca la fila", await p.$$eval(".lp-row.archivado .lp-who b", es => es.map(e => e.textContent)), ["Congreso"]);
  await p.click('[data-action="tipos-save"]');
  eq("tipos: al guardar, la base recibe archived:true en ese tipo", await hasta(p, () => {
    const c = (window.__sb.tablas.app_config || []).find(x => x.key === "preferences");
    return !!(c && c.value && Array.isArray(c.value.activityTypes) && c.value.activityTypes.some(t => t.key === "congreso" && t.archived === true));
  }), true);
  const tiposGuardados = ((await base()).app_config.find(x => x.key === "preferences") || { value: {} }).value.activityTypes || [];
  eq("tipos: los demás se guardan con la forma de siempre, sin la marca", tiposGuardados.filter(t => "archived" in t).map(t => t.key), ["congreso"]);
  await p.click('[data-action="toggle-fab"]');
  await p.click('.fab-action[data-action="new-evento"]');
  eq("tipos: el formulario de evento nuevo ya no ofrece Congreso", await hasta(p, () => {
    const ops = [...document.querySelectorAll(".type-picker .type-opt")].map(e => e.textContent.trim());
    return ops.length > 0 && !ops.some(x => /Congreso/.test(x)) && ops.some(x => /Visita/.test(x));
  }), true);
  // "No pasarlo a Google Calendar" (4/10/2026): queda solo en el Registro,
  // sin crear el evento en el Calendar compartido.
  eq("evento: la casilla «No pasarlo a Google Calendar» está, sin marcar", await p.$eval("#cSinCalendar", e => e.checked).catch(() => null), false);
  await p.fill("#cTitle", "Evento viejo sin Calendar");
  await p.fill("#cPlaceQuery", "Uruguay");
  await p.waitForSelector('#postForm [data-action="pick-place"]');
  await p.click('#postForm [data-action="pick-place"]');
  await p.check("#cSinCalendar");
  const avisoAntes = await p.evaluate(() => [...document.querySelectorAll(".calendar-notice")].map(e => e.textContent).join("|"));
  await p.click('#postForm button[type="submit"]');
  eq("evento: se guarda marcado sin Calendar", await hasta(p, () =>
    (window.__sb.tablas.posts || []).some(x => x.title === "Evento viejo sin Calendar" && x.sin_calendar === true)), true);
  await p.waitForTimeout(1200);
  eq("evento: y no intenta pasarlo al Calendar (no hay aviso de Calendar)",
    await p.evaluate(a => [...document.querySelectorAll(".calendar-notice")].map(e => e.textContent).join("|"), avisoAntes).then(t => t === avisoAntes || !/Calendar/.test(t)), true);
  await p.click('[data-action="toggle-fab"]');
  await p.click('.fab-action[data-action="new-evento"]');
  await p.waitForSelector("#cTitle");
  // Comentarios es opcional (4/10/2026): con título, fecha y lugar alcanza.
  eq("evento: el campo de comentarios dice que es opcional",
    await p.$$eval("#postForm label", ls => ls.some(l => l.textContent.trim() === "Comentarios (opcional)")), true);
  // Los botones de abajo quedan pegados al borde mientras el formulario
  // scrollea, y el cuadro de comentarios (con z-index por el resaltado de
  // las @menciones) se les pasaba por encima (5/10/2026).
  eq("evento: el cuadro de comentarios no tapa la franja de Cancelar / Publicar", await p.evaluate(() => {
    const form = document.getElementById("postForm");
    const ta = form.querySelector("textarea.mention-input");
    const pie = form.querySelector(".modal-actions");
    ta.style.height = "900px";
    let vista = false, tapa = false;
    for(let y = 0; y <= form.scrollHeight; y += 20){
      form.scrollTop = y;
      const a = ta.getBoundingClientRect(), b = pie.getBoundingClientRect();
      if(a.top < b.top + 4 && a.bottom > b.bottom - 4){
        vista = true;
        for(const x of [b.left + 4, b.left + b.width / 2, b.right - 4]){
          const el = document.elementFromPoint(x, b.top + b.height / 2);
          if(!el || !el.closest(".modal-actions")) tapa = true;
        }
      }
    }
    ta.style.height = ""; form.scrollTop = 0;
    return vista && !tapa;
  }), true);
  await p.fill("#cTitle", "Evento sin comentarios");
  await p.fill("#cPlaceQuery", "Uruguay");
  await p.waitForSelector('#postForm [data-action="pick-place"]');
  await p.click('#postForm [data-action="pick-place"]');
  await p.click('#postForm button[type="submit"]');
  eq("evento: se publica sin comentarios, con el contenido vacío", await hasta(p, () =>
    (window.__sb.tablas.posts || []).some(x => x.title === "Evento sin comentarios" && x.content === "")), true);
  await p.keyboard.press("Escape");
  eq("admin: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Un comentario huérfano y a quién le gusta (5/10/2026) ---------- */
// Una rutina con "Ver 1 comentario" abría el hilo vacío: el comentario
// respondía a otro que ya se había borrado y no se dibujaba en ningún lado.
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.posts.push({ id: "p_rutina", title: "", content: "Rutina con un comentario suelto",
      date: dia(1), start_date: dia(1), end_date: dia(1), activity_type: "rutina",
      author_name: "Benny", author_email: ADMIN, scopes: [], images: [], files: [], links: [], mentions: [],
      liked_by: ["ana@x.com"], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(1) });
    base.replies.push({ id: "r_huerfano", post_id: "p_rutina", reply_to_id: "r_borrado", content: "Respuesta a uno que ya no está",
      author_name: "Ana Pérez", author_email: "ana@x.com", scopes: [], links: [], images: [], files: [], mentions: [], liked_by: [],
      system: false, created_at: hace(1) });
  });
  await esperarTexto(p, "Rutina con un comentario suelto");
  await p.click('button[data-action="toggle-thread"][data-post-id="p_rutina"]');
  eq("hilo: el comentario cuyo padre se borró igual se ve", await esperarTexto(p, "Respuesta a uno que ya no está", 3000), true);
  // El número al lado de «Me gusta» (5/10/2026): al pasar el mouse, los
  // primeros tres, uno por renglón; al apretarlo, la lista entera, sin
  // dar me gusta; y desde la lista, el perfil de cada uno.
  const gustan = '.post[data-post-id="p_rutina"] .post-actions .gustan';
  await p.hover(gustan);
  eq("me gusta: al pasar por el número, una burbuja con quiénes",
    await p.$eval(gustan + " .gustan-tip", e => getComputedStyle(e).display !== "none" ? [...e.children].map(c => c.textContent) : null), ["Ana Pérez"]);
  await p.click(gustan);
  eq("me gusta: apretar el número abre la lista", await hasta(p, () => !document.getElementById("likesOverlay").hidden), true);
  eq("me gusta: con cada uno, su nombre y su @apodo",
    await p.$$eval("#likesOverlay .lk-row", rs => rs.map(r => r.querySelector(".lk-txt").innerText.replace(/\s+/g, " ").trim())), ["Ana Pérez @ana"]);
  eq("me gusta: y no da me gusta", ((await p.evaluate(() => window.__sb.tablas.posts.find(x => x.id === "p_rutina").liked_by))), ["ana@x.com"]);
  await p.keyboard.press("Escape");
  eq("me gusta: Escape la cierra y el foco vuelve al número",
    await p.evaluate(s => document.getElementById("likesOverlay").hidden && document.activeElement === document.querySelector(s), gustan), true);
  await p.click(gustan);
  await p.click('#likesOverlay .lk-row[data-email="ana@x.com"]');
  eq("me gusta: tocar a alguien abre su perfil", await hasta(p, () =>
    document.getElementById("likesOverlay").hidden && !document.getElementById("userProfileOverlay").hidden &&
    /Ana Pérez/.test(document.getElementById("userProfileBody").textContent)), true);
  // El «‹» del perfil (6/10/2026): vuelve a la lista; Escape también; la ✕
  // cierra todo.
  eq("perfil: desde la lista de Me gusta tiene «‹» para volver", await p.$eval("#userProfileBack", e => !e.hidden && getComputedStyle(e).display !== "none"), true);
  await p.click("#userProfileBack");
  eq("perfil: «‹» vuelve a la lista de Me gusta", await p.evaluate(() =>
    document.getElementById("userProfileOverlay").hidden && !document.getElementById("likesOverlay").hidden), true);
  await p.click('#likesOverlay .lk-row[data-email="ana@x.com"]');
  await p.keyboard.press("Escape");
  eq("perfil: Escape también vuelve un paso", await p.evaluate(() =>
    document.getElementById("userProfileOverlay").hidden && !document.getElementById("likesOverlay").hidden), true);
  await p.click('#likesOverlay .lk-row[data-email="ana@x.com"]');
  await p.click("#userProfileClose");
  eq("perfil: la ✕ cierra todo", await p.evaluate(() =>
    document.getElementById("userProfileOverlay").hidden && document.getElementById("likesOverlay").hidden), true);
  eq("hilo: sin un solo error", errores, []);
  await p.close();
}

/* ---------- El resumen de una visita (6/10/2026) ---------- */
// La app lee el Formulario de Cierre en Word y arma el resumen de la
// visita (resumen ejecutivo, objetivos, lo que sigue) y el del país.
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.posts.push({ id: "p_visita", title: "Visita a la sede", content: "x",
      date: dia(20), start_date: dia(20), end_date: dia(18), activity_type: "visita",
      author_name: "Ana Pérez", author_email: "ana@x.com", scopes: [{ type: "ciudad", country: "Uruguay", city: "Montevideo" }],
      images: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      files: [{ name: "Formulario de Cierre - Montevideo.docx", kind: "doc", path: "posts/p_visita/cierre.docx", subidoEl: hace(17) },
              { name: "Memoria Completa - Montevideo.docx", kind: "doc", path: "posts/p_visita/memoria.docx", subidoEl: hace(16) }],
      created_at: hace(25) });
  });
  await esperarTexto(p, "Visita a la sede");
  const tarjeta = '.post[data-post-id="p_visita"]';
  eq("resumen: sin leer todavía, la tarjeta no muestra ninguno", !!(await p.$(tarjeta + " .rs-pill")), false);
  await p.click(tarjeta + ' [data-action="toggle-post-menu"]');
  await p.click(tarjeta + ' [data-action="leer-resumen"]');
  eq("resumen: «Leer el resumen de los documentos» lo guarda en la base", await hasta(p, () => {
    const r = (window.__sb.tablas.posts.find(x => x.id === "p_visita") || {}).resumen;
    const x = r && r.partes && r.partes[0];
    return !!x && r.partes.length === 1 && x.tipo === "cierre" && x.objetivos.length === 2 && x.pasos.length === 4;
  }), true);
  eq("resumen: el de la Memoria no se usa (manda el Cierre)", (await p.evaluate(() => window.__sb.tablas.posts.find(x => x.id === "p_visita").resumen.partes[0].fuente.name)), "Formulario de Cierre - Montevideo.docx");
  eq("resumen: la tarjeta lo ofrece con cuántos objetivos se lograron", await hasta(p, s => /Resumen · 1\/2/.test((document.querySelector(s + " .rs-pill") || {}).textContent || ""), tarjeta), true);
  eq("resumen: queda abierto después de leerlo", await p.$$eval(tarjeta + " .rs-panel .rs-obj li", ls => ls.map(l => l.innerText.replace(/\s+/g, " ").trim())), ["Sí Conocer la sede", "Parcial Revisar el acceso"]);
  eq("resumen: con el resumen ejecutivo", await p.$eval(tarjeta + " .rs-txt", e => e.textContent.trim()), "La visita a la sede salió bien.");
  eq("resumen: «lo que sigue» muestra tres y el resto en «+1 más»",
    [await p.$$eval(tarjeta + " .rs-pasos li", ls => ls.length), await p.$eval(tarjeta + ' [data-action="resumen-todos-pasos"]', e => e.textContent.trim())], [3, "+1 más"]);
  eq("resumen: y un enlace para abrir la Memoria completa", !!(await p.$(tarjeta + ' .rs-pie [data-action="resumen-abrir"][data-pos="1"]')), true);
  await p.click(tarjeta + ' .rs-pasos li:first-child input[data-action="resumen-paso"]');
  eq("resumen: tildar un paso lo guarda como hecho, con quién", await hasta(p, () => {
    const x = window.__sb.tablas.posts.find(y => y.id === "p_visita").resumen.partes[0].pasos[0];
    return x.estado === "hecho" && x.por === "benny@team-latam.com";
  }), true);
  eq("resumen: y no cuenta como edición del evento", (await p.evaluate(() => window.__sb.tablas.posts.find(y => y.id === "p_visita").last_edited_by || null)), null);
  await p.click(tarjeta + ' .rs-pasos li:first-child [data-action="resumen-no-tarea"]');
  eq("resumen: «No es tarea» lo saca de los pendientes", await hasta(p, () =>
    window.__sb.tablas.posts.find(y => y.id === "p_visita").resumen.partes[0].pasos[1].estado === "no"), true);
  // El resumen del país: Países → Uruguay.
  await p.click('nav.tabs button[data-view="paises"]');
  await p.evaluate(() => { const x = document.createElement("button"); x.dataset.action = "paises-subview"; x.dataset.key = "lista"; document.body.appendChild(x); x.click(); x.remove(); });
  await p.click('[data-action="drill-country"][data-country="Uruguay"]');
  // La ficha del país (6/10/2026): todo sin salir de Países.
  eq("ficha: el país tiene su ficha", await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Uruguay"), true);
  eq("ficha: visitas, objetivos y lo que sigue", await p.$$eval(".fl-stat b", bs => bs.map(x => x.textContent.trim())).then(v => [v[0], v[2], v[3]]), ["1", "1 de 2", "2"]);
  eq("ficha: la lectura rápida cuenta los objetivos de la última visita",
    await p.$$eval(".fl-lectura li", ls => ls.some(l => /1 de 2 objetivos/.test(l.textContent))), true);
  eq("ficha: lo que sigue dice de qué visita salió", await p.$$eval(".fl-main .rs-pasos li small", s => s.length === 2 && s.every(x => /Visita a la sede/.test(x.textContent))), true);
  eq("ficha: en la línea de tiempo, la visita con su resumen y su 1/2",
    await p.$eval('.fl-it[data-post-id="p_visita"]', e => [e.querySelector(".tt").textContent.trim(), e.querySelector(".rs").textContent.trim(), e.querySelector(".rs-ok").textContent.trim()]),
    ["Visita a la sede", "La visita a la sede salió bien.", "1/2"]);
  await p.click('.fl-it[data-post-id="p_visita"]');
  eq("ficha: tocar un ítem lo abre ahí mismo, sin ir al Inicio", await hasta(p, () =>
    !document.getElementById("fichaPostOverlay").hidden && !!document.querySelector('#fichaPostBody .post[data-post-id="p_visita"]') && !!document.querySelector(".ficha-lugar")), true);
  // La ventana (6/10/2026): la tarjeta entera, sin barra propia, con la
  // cabecera que dice de dónde se vino, y el menú ⋯ sin cortar.
  eq("ventana: sin alto tope ni barra propia, y dice de qué ficha se vino", await p.evaluate(() => [
    getComputedStyle(document.querySelector(".ficha-post-modal")).maxHeight, getComputedStyle(document.getElementById("fichaPostBody")).overflowY,
    (document.getElementById("fichaPostDesde") || {}).textContent || null]), ["none", "visible", "De la ficha de Uruguay"]);
  // En el medio de la pantalla si es más baja (9/10/2026, como las demás ventanas: arrancaba
  // pegada arriba); si no entra, arranca 24 px abajo del borde y se desplaza entera.
  await p.setViewportSize({ width: 1280, height: 1000 });
  eq("ventana: más baja que la pantalla, queda en el medio", await hasta(p, () => { const r = document.querySelector(".ficha-post-modal").getBoundingClientRect(); return r.height + 48 < innerHeight && Math.abs(r.top - (innerHeight - r.bottom)) <= 2; }), true);
  await p.setViewportSize({ width: 1280, height: 300 });
  eq("ventana: más alta que la pantalla, arranca 24 px abajo del borde y se desplaza entera", await hasta(p, () => { const o = document.getElementById("fichaPostOverlay"), r = document.querySelector(".ficha-post-modal").getBoundingClientRect(); return r.height > innerHeight && Math.round(r.top) === 24 && o.scrollHeight > o.clientHeight; }), true);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.click('#fichaPostBody [data-action="toggle-post-menu"]');
  eq("ventana: el menú ⋯ se ve entero", await p.evaluate(() => {
    const it = document.querySelector('#fichaPostBody .post-menu-item[data-action="edit-post"]');
    if(!it) return "sin menú";
    const r = it.getBoundingClientRect();
    const abajo = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
    return abajo && abajo.closest(".post-menu-item") === it;
  }), true);
  await p.keyboard.press("Escape");
  await hasta(p, () => !document.querySelector("#fichaPostBody .post-menu"));
  if(!(await p.evaluate(() => document.getElementById("fichaPostOverlay").hidden))) await p.keyboard.press("Escape");
  eq("ficha: Escape lo cierra", await p.evaluate(() => document.getElementById("fichaPostOverlay").hidden), true);
  // Una rutina en Uruguay: la app pregunta si cumple algo pendiente.
  await p.click('nav.tabs button[data-view="feed"]');
  await p.waitForSelector("#rutinaContent");
  await p.fill("#rutinaContent", "Se envió el plan de cámaras al rabino");
  await p.fill("#rutinaPlaceQuery", "Montevideo");
  await p.waitForSelector('[data-action="pick-place"]');
  await p.click('[data-action="pick-place"]');
  await p.click("#rutinaPublish");
  eq("cumple: después de la rutina pregunta si cumple algo pendiente en Uruguay", await hasta(p, () => !document.getElementById("cumpleOverlay").hidden), true);
  eq("cumple: con los pendientes de sus visitas (no los hechos ni los que no son tarea)",
    await p.$$eval("#cumpleOverlay .cp-fila .t", ts => ts.map(x => x.textContent.trim())), ["Revisar la iluminación.", "Sumar un segundo turno."]);
  await p.click('#cumpleOverlay .cp-fila:nth-child(2)');
  eq("cumple: elegir uno lo marca hecho, con la rutina al lado", await hasta(p, () => {
    const posts = window.__sb.tablas.posts;
    const rutina = posts.find(x => x.content === "Se envió el plan de cámaras al rabino");
    const x = posts.find(y => y.id === "p_visita").resumen.partes[0].pasos[3];
    return !!rutina && x.estado === "hecho" && x.rutina === rutina.id;
  }), true);
  eq("cumple: y se cierra", await p.evaluate(() => document.getElementById("cumpleOverlay").hidden), true);
  eq("resumen: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Un viaje por dos países: un Cierre por cada uno ---------- */
// Pedido del usuario (6/10/2026): un evento por Santo Domingo, Kingston y
// Montego Bay tenía un Cierre por lugar, y la app se quedaba con uno solo.
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.posts.push({ id: "p_viaje", title: "Montevideo y Buenos Aires", content: "x",
      date: dia(40), start_date: dia(40), end_date: dia(35), activity_type: "visita",
      author_name: "Benny", author_email: ADMIN,
      scopes: [{ type: "ciudad", country: "Uruguay", city: "Montevideo" }, { type: "ciudad", country: "Argentina", city: "Buenos Aires" }],
      images: [], links: [], mentions: [], liked_by: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      milestones: [{ id: "h1", label: "Mandar el presupuesto", date: dia(10), done: false }, { id: "h2", label: "Pedir la autorización", date: dia(50), done: true }],
      files: [{ name: "Formulario de Cierre - Montevideo, Uruguay.docx", kind: "doc", path: "posts/p_viaje/cierre-uy.docx", subidoEl: hace(34) },
              { name: "Formulario de Cierre - Buenos Aires, Argentina.docx", kind: "doc", path: "posts/p_viaje/cierre-ar.docx", subidoEl: hace(33) }],
      is_project: true, project_status: "open",
      created_at: hace(45) });
    // Algo de todo el equipo, que en una ciudad solo entra si se pide.
    base.posts.push({ id: "p_latam", title: "Reunión regional de todo el equipo", content: "x",
      date: dia(5), start_date: dia(5), end_date: dia(5), activity_type: "otro", author_name: "Benny", author_email: ADMIN,
      scopes: [{ type: "todo" }], images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(6) });
    // Y otra visita, a Punta del Este, ya leída.
    base.posts.push({ id: "p_pde", title: "Punta del Este", content: "x",
      date: dia(10), start_date: dia(10), end_date: dia(9), activity_type: "visita", author_name: "Benny", author_email: ADMIN,
      scopes: [{ type: "ciudad", country: "Uruguay", city: "Punta Del Este" }],
      images: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      files: [{ name: "Formulario de Cierre - Punta del Este.docx", kind: "doc", path: "posts/p_pde/cierre-pde.docx", subidoEl: hace(8) }],
      created_at: hace(12) });
    // Y otro proyecto en Montevideo, con un hito que todavía no llegó.
    base.posts.push({ id: "p_proy2", title: "Plan de cámaras de Montevideo", content: "x",
      date: dia(30), start_date: dia(30), end_date: dia(30), activity_type: "otro", author_name: "Benny", author_email: ADMIN,
      scopes: [{ type: "ciudad", country: "Uruguay", city: "Montevideo" }], is_project: true, project_status: "open",
      milestones: [{ id: "h3", label: "Instalar las cámaras", date: dia(-20), done: false, owners: [ADMIN] }],
      images: [], files: [], links: [], mentions: [], liked_by: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(31) });
  });
  await esperarTexto(p, "Montevideo y Buenos Aires");
  await p.click('nav.tabs button[data-view="paises"]');
  await p.evaluate(() => { const x = document.createElement("button"); x.dataset.action = "paises-subview"; x.dataset.key = "lista"; document.body.appendChild(x); x.click(); x.remove(); });
  await p.click('[data-action="drill-country"][data-country="Argentina"]');
  await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Argentina");
  const stats = () => p.$$eval(".fl-stat b", bs => bs.map(x => x.textContent.trim()));
  eq("viaje: sin leer, la visita dice «sin Cierre»", await p.$eval('.fl-it[data-post-id="p_viaje"] .rs-ok', e => e.textContent.trim()), "sin Cierre");
  await p.click('.fl-it[data-post-id="p_viaje"]');
  await p.click('#fichaPostBody [data-action="toggle-post-menu"]');
  await p.click('#fichaPostBody [data-action="leer-resumen"]');
  eq("viaje: leerlo desde la ventana guarda los dos Cierres", await hasta(p, () => {
    const r = window.__sb.tablas.posts.find(x => x.id === "p_viaje").resumen;
    return !!r && r.partes.length === 2;
  }), true);
  await p.keyboard.press("Escape");
  eq("viaje: Argentina cuenta solo su Cierre", await hasta(p, () => {
    const v = [...document.querySelectorAll(".fl-stat b")].map(x => x.textContent.trim());
    return v[2] === "1 de 1" && v[3] === "1";
  }), true);
  eq("viaje: con su resumen en la línea de tiempo y su marca",
    await p.$eval('.fl-it[data-post-id="p_viaje"]', e => [e.querySelector(".rs").textContent.trim(), e.querySelector(".rs-ok").textContent.trim()]), ["En Buenos Aires todo en orden.", "1/1"]);
  await p.click('.fl-migas [data-action="drill-clear"]');
  await p.click('[data-action="drill-country"][data-country="Uruguay"]');
  eq("viaje: y Uruguay, solo el suyo (Punta del Este todavía sin leer)", await hasta(p, () => {
    const v = [...document.querySelectorAll(".fl-stat b")].map(x => x.textContent.trim());
    return v[0] === "2" && v[2] === "1 de 2" && v[3] === "4";
  }), true);
  await p.click('.fl-it[data-post-id="p_pde"]');
  await p.click('#fichaPostBody [data-action="toggle-post-menu"]');
  await p.click('#fichaPostBody [data-action="leer-resumen"]');
  await p.keyboard.press("Escape");
  eq("ciudades: Uruguay junta las dos ciudades", await hasta(p, () => {
    const v = [...document.querySelectorAll(".fl-stat b")].map(x => x.textContent.trim());
    return v[2] === "2 de 3" && v[3] === "5";
  }), true);
  eq("ciudades: la ficha del país lista sus ciudades", await p.$$eval('.fl-hijo[data-action="drill-city"]', es => es.map(e => e.dataset.city).sort()), ["Montevideo", "Punta Del Este"]);
  await p.click('.fl-hijo[data-city="Punta Del Este"]');
  eq("ciudades: al entrar a Punta del Este, su ficha (sin ir al Inicio)", await hasta(p, () =>
    (document.querySelector(".ficha-lugar h2") || {}).textContent === "Punta del Este" && /Uruguay/.test(document.querySelector(".fl-migas").textContent)), true);
  eq("ciudades: solo con lo suyo", await stats().then(v => [v[0], v[2], v[3]]), ["1", "1 de 1", "1"]);
  await p.click('.fl-migas [data-action="drill-country"]');
  await p.click('.fl-hijo[data-city="Montevideo"]');
  eq("ciudades: Montevideo, solo el Cierre que la nombra", await hasta(p, () => {
    const v = [...document.querySelectorAll(".fl-stat b")].map(x => x.textContent.trim());
    return (document.querySelector(".ficha-lugar h2") || {}).textContent === "Montevideo" && v[2] === "1 de 2";
  }), true);
  // Los proyectos y sus hitos en «Lo que pasó» (pedido del usuario,
  // 6/10/2026): rombos con su estado, un filtro por proyecto que atenúa al
  // resto (eligió «atenuado», no ocultar) y la tarjeta del costado.
  eq("hitos: los hitos de los proyectos entran en la línea, cada uno con su estado",
    await p.$$eval(".fl-it.t-hito", es => es.map(e => [e.dataset.proyecto, e.querySelector(".tt").textContent.trim(), e.querySelector(".fl-hito-estado").textContent.trim()])),
    [["p_proy2", "Instalar las cámaras", "Pendiente"], ["p_viaje", "Mandar el presupuesto", "Vencido"], ["p_viaje", "Pedir la autorización", "✓ Cumplido"]]);
  eq("hitos: con la clase de cada estado (vencido en rojo, hecho relleno)", await p.$$eval(".fl-it.t-hito", es => es.map(e => e.className.replace("fl-it t-hito ", ""))), ["pendiente", "vencido", "hecho"]);
  eq("hitos: cada hito dice de qué proyecto es y quién lo tiene a cargo", await p.$eval('.fl-it.t-hito[data-proyecto="p_proy2"] .mt', e => e.textContent.replace(/\s+/g, " ").trim()), "◆ Hito · de Plan de cámaras de Montevideo · Benny");
  eq("hitos: el posteo del proyecto dice cuántos hitos lleva", await p.$eval('.fl-it[data-post-id="p_viaje"] .mt', e => /📋 Proyecto · 1\/2 hitos/.test(e.textContent)), true);
  eq("hitos: la lectura rápida los cuenta", await p.$eval(".fl-lectura", e => /2 proyectos abiertos con 2 hitos pendientes, 1 de ellos vencido \(Mandar el presupuesto\)\./.test(e.textContent.replace(/\s+/g, " "))), true);
  eq("hitos: la fila de proyectos: «Todos los hitos», uno por proyecto y «Sin hitos»",
    await p.$$eval(".fl-proy .fl-chip", es => es.map(e => [e.dataset.id, e.textContent.trim(), e.classList.contains("on")])),
    [["", "📋 Todos los hitos · 3", true], ["p_proy2", "Plan de cámaras de Montevideo · 0/1", false], ["p_viaje", "Montevideo y Buenos Aires · 1/2", false], ["ninguno", "Sin hitos", false]]);
  eq("hitos: al costado, cada proyecto con su avance, sus vencidos y el próximo hito",
    await p.$$eval(".fl-pj-item", es => es.map(e => [e.dataset.id, e.querySelector(".fl-pj-bar i").style.width, e.querySelector("small").textContent.replace(/\s+/g, " ").trim()])).then(v => [v[0][0], v[0][1], /^0\/1 hito · próximo: Instalar las cámaras, \d{1,2} \S+$/.test(v[0][2]), v[1]]),
    ["p_proy2", "0%", true, ["p_viaje", "50%", "1/2 hitos · 1 vencido"]]);
  eq("hitos: la tarjeta dice cuántos siguen abiertos", await p.$eval(".fl-pj", e => { const h = e.closest(".fl-card").querySelector(".fl-tit"); return [h.querySelector(".fl-lado-t").textContent.trim(), h.querySelector(".fl-h3-nota").textContent.trim()]; }), ["Proyectos en Montevideo", "2 abiertos"]);
  await p.click('.fl-proy .fl-chip[data-id="p_viaje"]');
  eq("hitos: elegir un proyecto deja sus hitos y atenúa a los demás proyectos y sus hitos", await hasta(p, () =>
    document.querySelector('.fl-it.t-hito[data-proyecto="p_proy2"]').classList.contains("apagado")
    && document.querySelector('.fl-it[data-post-id="p_proy2"]').classList.contains("apagado")
    && !document.querySelector('.fl-it.t-hito[data-proyecto="p_viaje"]').classList.contains("apagado")
    && !document.querySelector('.fl-it[data-post-id="p_viaje"]').classList.contains("apagado")
    && document.querySelector('.fl-pj-item[data-id="p_viaje"]').classList.contains("on")), true);
  eq("hitos: con la nota de qué se está mostrando", await p.$eval(".fl-nota", e => e.textContent.replace(/\s+/g, " ").trim()), "Mostrando solo los hitos de Montevideo y Buenos Aires; los demás proyectos quedan atenuados. Ver todos");
  await p.click('.fl-nota [data-action="ficha-proyecto"]');
  eq("hitos: «Ver todos» vuelve a todos", await hasta(p, () => !document.querySelector(".fl-it.apagado") && !document.querySelector(".fl-nota")), true);
  await p.click('.fl-pj-item[data-id="p_proy2"]');
  eq("hitos: desde la tarjeta del costado se elige igual", await hasta(p, () =>
    document.querySelector('.fl-pj-item[data-id="p_proy2"]').classList.contains("on") && document.querySelector('.fl-it[data-post-id="p_viaje"]').classList.contains("apagado")), true);
  await p.click('.fl-pj-item[data-id="p_proy2"]');
  eq("hitos: tocar el mismo otra vez vuelve a todos", await hasta(p, () => !document.querySelector(".fl-it.apagado")), true);
  await p.click('.fl-proy .fl-chip[data-id="ninguno"]');
  eq("hitos: «Sin hitos» los saca de la línea", await hasta(p, () => !document.querySelector(".fl-it.t-hito") && document.querySelectorAll(".fl-it").length === 2), true);
  await p.click('.fl-proy .fl-chip[data-id=""]');
  await hasta(p, () => document.querySelectorAll(".fl-it.t-hito").length === 3);
  await p.click('.fl-it.t-hito[data-proyecto="p_viaje"]');
  eq("hitos: tocar un hito abre la ventana del proyecto con sus hitos a la vista", await hasta(p, () =>
    !document.getElementById("fichaPostOverlay").hidden && !!document.querySelector('#fichaPostBody [data-action="project-manage"]')
    && /Mandar el presupuesto/.test(document.getElementById("fichaPostBody").textContent)), true);
  // La cabecera de la ventana queda pegada al borde al scrollear (captura
  // del usuario, 6/10/2026: quedaba 24px abajo y por la franja asomaba lo
  // que ya había pasado).
  await p.setViewportSize({ width: 1280, height: 420 });
  eq("ventana: al scrollear, la cabecera queda pegada al borde de arriba", await p.evaluate(() => {
    const o = document.getElementById("fichaPostOverlay"); o.scrollTop = 150;
    const c = o.querySelector(".fp-cabeza");
    return o.scrollTop > 0 && Math.round(c.getBoundingClientRect().top) === Math.round(o.getBoundingClientRect().top); }), true);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.keyboard.press("Escape");
  // Excluir (pedido del usuario): lo regional no entra si no se pide, y
  // un tipo se oculta con un toque.
  eq("excluir: por defecto, solo lo de acá", await p.$eval('.fl-seg [aria-checked="true"]', e => e.dataset.nivel), "0");
  await p.click('.fl-seg [data-nivel="3"]');
  eq("excluir: «+ Toda LatAm» suma lo de todo el equipo", await hasta(p, () => document.querySelectorAll(".fl-it").length > 1 && !!document.querySelector(".fl-it.amplio")), true);
  eq("excluir: lo de todo el equipo se ve atenuado y con su etiqueta", await p.$eval('.fl-it[data-post-id="p_latam"] .fl-amplio', e => e.textContent.trim()), "Toda LatAm");
  await p.click('.fl-chip[data-tipo="visita"]');
  eq("excluir: ocultar Visitas las saca de la línea de tiempo", await hasta(p, () =>
    !document.querySelector('.fl-it.t-visita') && document.querySelector('.fl-chip[data-tipo="visita"]').classList.contains("fuera")), true);
  await p.click('.fl-chip-todo');
  await p.click('.fl-seg [data-nivel="0"]');
  await p.click('[data-action="ficha-cargar"]');
  eq("ficha: «Cargar algo acá» abre el formulario con el lugar ya puesto", await hasta(p, () =>
    !!document.getElementById("postForm") && /Montevideo/.test(document.getElementById("postForm").textContent)), true);
  await p.keyboard.press("Escape");
  // La ficha de una zona (segunda parte, 6/10/2026): desde las migas de
  // un país, o desde la fila de zonas de la lista.
  await p.click('.fl-migas [data-action="drill-zone"]');
  eq("zona: desde las migas del país se llega a la ficha de la región", await hasta(p, () =>
    (document.querySelector(".ficha-lugar h2") || {}).textContent === "Región Sur"), true);
  // En esta sesión hay dos visitas con Cierre: la de dos países (1/2 en
  // Montevideo + 1/1 en Buenos Aires) y la de Punta del Este (1/1).
  eq("zona: junta los Cierres de todos sus países", await stats().then(v => [v[2], v[3]]), ["3 de 4", "6"]);
  eq("zona: al costado, sus países, cada uno con su ficha", await p.$$eval('.fl-hijo[data-action="drill-country"]', es => es.map(e => e.dataset.country).sort()), ["Argentina", "Uruguay"]);
  await p.click('.fl-main [data-action="ficha-desplegar"][data-que="pasos"]');
  // El Cierre de Buenos Aires no nombra ninguna ciudad conocida: la ciudad
  // sale del lugar de la visita.
  eq("zona: los pendientes dicen de qué país y ciudad son",
    await p.$$eval(".fl-main .rs-pasos li small", ss => ss.some(x => /^Uruguay · Montevideo/.test(x.textContent.trim())) && ss.some(x => /^Argentina · Buenos Aires/.test(x.textContent.trim()))), true);
  await p.click('.fl-main [data-action="ficha-desplegar"][data-que="pasos"]');
  eq("zona: «Mostrar menos» vuelve a los cuatro primeros", await p.$$eval(".fl-main .rs-pasos li", ls => ls.length), 4);
  eq("zona: qué incluir es solo la región o también toda LatAm", await p.$$eval(".fl-seg .place-seg-btn span", ss => ss.map(x => x.textContent.trim())), ["Solo Región Sur", "+ Toda LatAm"]);
  await p.click('.fl-hijo[data-country="Argentina"]');
  eq("zona: tocar un país abre su ficha, con la región en las migas", await hasta(p, () =>
    (document.querySelector(".ficha-lugar h2") || {}).textContent === "Argentina" && !!document.querySelector('.fl-migas [data-action="drill-zone"][data-zona="sur"]')), true);
  await p.click('.fl-migas [data-action="drill-clear"]');
  eq("zona: la lista de Países arranca con las tres zonas", await p.$$eval(".paises-zona", es => es.map(e => e.dataset.zona)), ["sur", "central", "norte"]);
  eq("zona: con cuántas actividades tiene cada una", await p.$eval('.paises-zona[data-zona="sur"] small', e => /^\d+ actividades$/.test(e.textContent.trim())), true);
  await p.click('.paises-zona[data-zona="sur"]');
  eq("zona: y cada una lleva a su ficha", await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Región Sur"), true);
  // «Reporte del lugar»: se imprime con todo desplegado y sin botones.
  await p.evaluate(() => { window.print = () => { window.__impreso = { pasos: document.querySelectorAll(".fl-main .rs-pasos li").length, botones: !!document.querySelector(".fl-mas") }; }; });
  const antesDeImprimir = await p.$$eval(".fl-main .rs-pasos li", ls => ls.length);
  await p.click('[data-action="ficha-imprimir"]');
  eq("reporte: al imprimir se despliegan todos los pendientes y hechos", await hasta(p, n => window.__impreso && window.__impreso.pasos > n, antesDeImprimir), true);
  eq("reporte: y después vuelve a lo de antes", await hasta(p, n => document.querySelectorAll(".fl-main .rs-pasos li").length === n && !!document.querySelector(".fl-mas"), antesDeImprimir), true);
  await p.emulateMedia({ media: "print" });
  eq("reporte: en papel, sin botones ni selectores, a una columna y con el encabezado", await p.evaluate(() => {
    const oculto = s => [...document.querySelectorAll(s)].every(e => getComputedStyle(e).display === "none");
    return { sinBotones: oculto(".fl-acciones, .fl-seg, .fl-chips, .fl-mas, .fl-migas, .topbar, .bottom-nav"),
      unaColumna: getComputedStyle(document.querySelector(".fl-grid")).display === "block",
      incluye: getComputedStyle(document.querySelector(".fl-incluye-print")).display === "block" && /^Incluye: Solo Región Sur/.test(document.querySelector(".fl-incluye-print").textContent),
      cabecera: getComputedStyle(document.querySelector(".rep-print-title")).display === "flex" && /Ficha de Región Sur/.test(document.querySelector(".rep-print-title").textContent) };
  }), { sinBotones: true, unaColumna: true, incluye: true, cabecera: true });
  await p.emulateMedia({ media: "screen" });
  await p.click('nav.tabs button[data-view="feed"]');
  // Ya quedó abierto al leerlo (como cuando se lee desde la tarjeta).
  if(await p.$eval('.post[data-post-id="p_viaje"] .rs-pill', e => e.getAttribute("aria-expanded")) !== "true") await p.click('.post[data-post-id="p_viaje"] .rs-pill');
  eq("viaje: en la tarjeta, cada Cierre con su lugar", await p.$$eval('.post[data-post-id="p_viaje"] .rs-lugar', ls => ls.map(l => l.textContent.trim())),
    ["📍 Montevideo, Uruguay", "📍 Buenos Aires, Argentina"]);
  eq("viaje: y la cuenta de la tarjeta suma los dos", await p.$eval('.post[data-post-id="p_viaje"] .rs-pill', e => e.textContent.trim()), "📋 Resumen · 2/3");
  // «Convertir en proyecto» desde la ventana (el usuario, 6/10/2026): se
  // guarda, la ventana se cierra sola y se llega al proyecto, con el
  // camino de vuelta a la ficha.
  await p.click('nav.tabs button[data-view="paises"]');
  await p.click('[data-action="drill-country"][data-country="Uruguay"]');
  await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Uruguay");
  await p.click('.fl-it[data-post-id="p_pde"]');
  await p.click('#fichaPostBody [data-action="toggle-post-menu"]');
  await p.click('#fichaPostBody [data-action="project-create"]');
  eq("ventana: «Convertir en proyecto» cierra la ventana y lleva al proyecto", await hasta(p, () =>
    document.getElementById("fichaPostOverlay").hidden && !!document.querySelector('nav.tabs button[data-view="proyectos"].active')
    && /Punta del Este/.test((document.querySelector(".project-detail") || {}).textContent || "")), true);
  eq("ventana: y deja el camino de vuelta", await p.$eval(".volver-ficha", e => e.textContent.trim()), "← Volver a la ficha de Uruguay");
  await p.click(".volver-ficha");
  eq("ventana: «Volver» abre de nuevo la ficha de Uruguay, y el camino se va", await hasta(p, () =>
    (document.querySelector(".ficha-lugar h2") || {}).textContent === "Uruguay" && !document.querySelector(".volver-ficha")), true);
  // «Gestionar proyecto» desde la ventana: lo mismo, aunque Proyectos ya
  // fuera la sección de abajo.
  await p.click('nav.tabs button[data-view="paises"]');
  await p.click('[data-action="drill-country"][data-country="Uruguay"]');
  await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Uruguay");
  await p.click('.fl-it[data-post-id="p_viaje"]');
  if(!(await p.$('#fichaPostBody [data-action="project-manage"]'))) await p.click('#fichaPostBody [data-action="toggle-project"]');
  await p.click('#fichaPostBody [data-action="project-manage"]');
  eq("ventana: «Gestionar proyecto» cierra la ventana y abre Proyectos", await hasta(p, () =>
    document.getElementById("fichaPostOverlay").hidden && !!document.querySelector('nav.tabs button[data-view="proyectos"].active')), true);
  eq("viaje: sin un solo error", errores, []);
  await p.close();
}

/* ---------- La ficha, de a tandas; el costado que acompaña; quiénes; el mapa ---------- */
// Pedidos del usuario (6/10/2026): «Lo que pasó» se carga como el Inicio,
// la columna de la derecha acompaña el scroll, «Google Calendar» no es
// una persona en «Quiénes trabajaron acá», y el mapa llega hasta abajo.
{
  const MVD = [{ type: "ciudad", country: "Uruguay", city: "Montevideo" }];
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    for(let i = 0; i < 35; i++) base.posts.push({ id: "p_r" + i, title: "", content: "Rutina vieja " + i,
      date: dia(400 + i), start_date: dia(400 + i), end_date: dia(400 + i), activity_type: "rutina", author_name: "Ana Pérez", author_email: "ana@x.com",
      scopes: MVD, images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(400 + i) });
    // Dos eventos traídos de Google Calendar: el organizador de uno es
    // alguien del equipo; el del otro es el calendario mismo.
    base.posts.push({ id: "p_gcal", title: "Reunión traída del calendario", content: "", date: dia(3), start_date: dia(3), end_date: dia(3), activity_type: "otro",
      author_name: "Google Calendar", author_email: "", organizer: "Ana Pérez", calendar_event_id: "ev1", scopes: MVD,
      participants: [{ email: ADMIN, name: "Benny" }, { email: "", name: "Invitado de afuera" }],
      images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(3) });
    // Una visita que cargó Benny sin decir quién fue (la captura del
    // usuario del 7/10/2026: «Última visita… por Benny», y Benny solo había
    // creado el evento).
    base.posts.push({ id: "p_vis", title: "Visita a Montevideo", content: "", date: dia(2), start_date: dia(2), end_date: dia(2), activity_type: "visita",
      author_name: "Benny", author_email: ADMIN, scopes: MVD, participants: [],
      images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(2) });
    base.posts.push({ id: "p_gcal2", title: "Otra traída del calendario", content: "", date: dia(4), start_date: dia(4), end_date: dia(4), activity_type: "otro",
      author_name: "Google Calendar", author_email: "", organizer: "LatAm", calendar_event_id: "ev2", scopes: MVD,
      participants: [], images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(4) });
  });
  await esperarTexto(p, "Reunión traída del calendario");
  await p.click('nav.tabs button[data-view="paises"]');
  await p.evaluate(() => { const x = document.createElement("button"); x.dataset.action = "drill-city"; x.dataset.country = "Uruguay"; x.dataset.city = "Montevideo"; document.body.appendChild(x); x.click(); x.remove(); });
  await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Montevideo");
  eq("tandas: arranca con 30 filas y el botón «Ver más»", await p.evaluate(() => [document.querySelectorAll(".fl-it").length, !!document.querySelector('.fl-main [data-action="ficha-ver-mas"]')]), [30, true]);
  await p.evaluate(() => document.querySelector('[data-action="ficha-ver-mas"]').scrollIntoView());
  eq("tandas: al bajar hasta el botón se liberan solas las que faltan", await hasta(p, () => document.querySelectorAll(".fl-it").length === 38 && !document.querySelector('[data-action="ficha-ver-mas"]')), true);
  // Desde el 7/10/2026 cuenta quien FUE, no quien cargó (ni el organizador
  // en Calendar, que es quien lo agendó): los participantes; en las
  // rutinas, quien las escribió.
  eq("quiénes: los participantes con cuenta y quien escribió cada rutina; no quien solo cargó o agendó un evento",
    await p.$$eval(".fl-gente > div", es => es.map(e => [e.querySelector(".nm").textContent.trim(), e.querySelector(".cn").textContent.trim()])), [["Ana Pérez", "35"], ["Benny", "1"]]);
  eq("quiénes: en la línea, cada evento dice quiénes fueron, y si no se cargó nadie, nada", await p.evaluate(() => [
    document.querySelector('.fl-it[data-post-id="p_gcal"] .mt').textContent.replace(/\s+/g, " ").trim(), document.querySelector('.fl-it[data-post-id="p_gcal2"] .mt').textContent.replace(/\s+/g, " ").trim(),
    document.querySelector('.fl-it[data-post-id="p_vis"] .mt').textContent.replace(/\s+/g, " ").trim()]),
    ["✨ Otro · Benny y Invitado de afuera", "✨ Otro", "🧳 Visita"]);
  eq("la lectura rápida: la última visita no dice «por» quien solo la cargó",
    await p.$eval(".fl-lectura li", e => e.textContent.replace(/\s+/g, " ").trim()).then(x => [/^.*Última visita hace/.test(x), /por /.test(x)]), [true, false]);
  eq("costado: la columna de la derecha acompaña el scroll", await p.$eval(".fl-lado", e => getComputedStyle(e).position), "sticky");
  await p.emulateMedia({ media: "print" });
  eq("costado: en papel, no", await p.$eval(".fl-lado", e => getComputedStyle(e).position), "static");
  await p.emulateMedia({ media: "screen" });
  // Países › Mapa llega hasta el borde de abajo. Leaflet no llega al
  // sandbox: uno de mentira, con lo justo para que el mapa se dibuje.
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.evaluate(() => {
    const mapa = { llamadas: [], setView(){ return this; }, addLayer(){ return this; }, invalidateSize(){ this.llamadas.push("invalidateSize"); return this; }, fitBounds(){ return this; }, on(){ return this; } };
    window.__mapa = mapa;
    window.L = { map: () => mapa, tileLayer: () => ({ addTo(){ return this; } }), divIcon: o => o, marker: () => ({ bindPopup(){ return this; } }),
      markerClusterGroup: () => ({ clearLayers(){}, addLayer(){} }) };
  });
  await p.click('.fl-migas [data-action="drill-clear"]');
  await p.click('[data-action="paises-subview"][data-key="mapa"]');
  eq("mapa: ocupa hasta el borde de abajo de la pantalla, y se le avisa a Leaflet", await hasta(p, () => {
    const el = document.getElementById("map"); if(!el) return false;
    const r = el.getBoundingClientRect();
    const abajo = parseFloat(getComputedStyle(document.querySelector("main")).paddingBottom);
    return window.scrollY === 0 && Math.abs(r.bottom + abajo - window.innerHeight) <= 1 && window.__mapa.llamadas.includes("invalidateSize");
  }), true);
  await p.setViewportSize({ width: 1280, height: 760 });
  eq("mapa: y se acomoda si cambia el tamaño de la ventana", await hasta(p, () => {
    const r = document.getElementById("map").getBoundingClientRect();
    return Math.abs(r.bottom + parseFloat(getComputedStyle(document.querySelector("main")).paddingBottom) - window.innerHeight) <= 1;
  }), true);
  eq("tandas: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Documentos opcionales (6/10/2026) ---------- */
// «Otro» estaba en casi todos los tipos "por si alguien quiere subir algo
// más" y contaba como faltante. Ahora un documento puede ser opcional:
// queda en la lista, pero no cuenta ni falta.
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.app_config.push({ key: "preferences", value: { activityTypes: [
      { key: "visita", label: "Visita", icon: "🧳", docs: [{ id: "plan", label: "Plan de viaje" }, { id: "reporte", label: "Reporte" }, { id: "otro", label: "Otro" }] },
      { key: "otro", label: "Otro", icon: "✨", docs: [{ id: "otro", label: "Otro" }] } ] } });
    base.posts.push({ id: "p_otro", title: "Charla informal", content: "x", date: dia(3), start_date: dia(3), end_date: dia(3), activity_type: "otro",
      author_name: "Benny", author_email: ADMIN, scopes: [], images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(3) });
  });
  await esperarTexto(p, "Reunión con la comunidad");
  const pill = sel => p.$eval(sel + " .doc-linea", e => ({ txt: e.textContent.replace(/\s+/g, " ").trim(), tarde: e.classList.contains("tarde"), title: e.title }));
  eq("opcional: «Otro» no cuenta para la cuenta ni como faltante", await pill('.post[data-post-id="p_reunion"]'),
    { txt: "📄 0/2 documentos · faltan", tarde: true, title: "Documentación: ○ Plan de viaje · ○ Reporte · ○ Otro (opcional)" });
  await p.click('.post[data-post-id="p_reunion"] .doc-linea');
  eq("opcional: en la lista está igual, marcado y con su «Adjuntar»", await hasta(p, () => {
    const d = document.querySelector('.post[data-post-id="p_reunion"] .doc-abierto'); if(!d) return false;
    const filas = [...d.querySelectorAll(".doc-fila")];
    return filas.length === 3 && d.querySelector(".doc-panel-tit").textContent.trim() === "📄 Documentación · 0/2"
      && (filas[2].querySelector(".doc-tag") || {}).textContent === "opcional" && !!filas[2].querySelector(".doc-adjuntar") && !filas[0].querySelector(".doc-tag"); }), true);
  eq("opcional: un tipo con solo documentos opcionales no muestra fracción ni le falta nada", await pill('.post[data-post-id="p_otro"]'),
    { txt: "📄 documentos", tarde: false, title: "Documentación: ○ Otro (opcional)" });
  // Administración › Tipos de actividad: la casilla.
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.click('.admin-menu button:has-text("Tipos")');
  eq("opcional: la lista de tipos lo dice", await p.$eval('.lp-row[data-key="visita"] .lp-who span', e => e.textContent.trim()), "Plan de viaje · Reporte · Otro (opcional)");
  await p.click('.lp-row[data-key="visita"]');
  eq("opcional: en la ficha del tipo, una casilla por documento, con «Otro» ya marcado", await p.$$eval('.lp-panel [data-action="tipo-doc-opcional"]', es => es.map(e => e.checked)), [false, false, true]);
  await p.uncheck('.lp-panel [data-action="tipo-doc-opcional"][data-idx="2"]');
  eq("opcional: destildarla queda como cambio sin guardar", await hasta(p, () => !!document.querySelector(".zonas-cambios")), true);
  await p.fill('.lp-panel .doc-nuevo-input', "Otros");
  await p.click('.lp-panel [data-action="tipo-doc-add"]');
  eq("opcional: un documento nuevo llamado «Otros» arranca opcional", await hasta(p, () => {
    const cs = [...document.querySelectorAll('.lp-panel [data-action="tipo-doc-opcional"]')]; return cs.length === 4 && cs[3].checked && !cs[2].checked; }), true);
  await p.click('[data-action="tipos-save"]');
  eq("opcional: se guarda tal cual en la configuración", await hasta(p, () => {
    const c = (window.__sb.tablas.app_config || []).find(x => x.key === "preferences"); const d = c && c.value.activityTypes[0].docs;
    return !!d && d.length === 4 && d[0].opcional === false && d[2].opcional === false && d[3].opcional === true; }), true);
  await p.click('nav.tabs button[data-view="feed"]');
  eq("opcional: y la tarjeta cuenta como se dejó", await hasta(p, () => {
    const e = document.querySelector('.post[data-post-id="p_reunion"] .doc-linea'); return !!e && e.textContent.replace(/\s+/g, " ").trim() === "📄 0/3 documentos · faltan"; }), true);
  eq("opcional: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Ciudades al costado: hasta cinco y «Ver más» (6/10/2026) ---------- */
{
  const CIUDADES = ["Avellaneda", "Bahia Blanca", "Bariloche", "Basavilbaso", "Catamarca", "Cipolletti", "Concepción del Uruguay", "Concordia", "Cordoba"];
  const { p, errores } = await entrar(ADMIN, "Benny", base => CIUDADES.forEach((c, i) => base.posts.push({ id: "p_c" + i, title: "", content: "Rutina en " + c,
    date: dia(5 + i), start_date: dia(5 + i), end_date: dia(5 + i), activity_type: "rutina", author_name: "Benny", author_email: ADMIN,
    scopes: [{ type: "ciudad", country: "Argentina", city: c }], images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {}, created_at: hace(5 + i) })));
  await esperarTexto(p, "Rutina en Avellaneda");
  await p.click('nav.tabs button[data-view="paises"]');
  await p.evaluate(() => { const x = document.createElement("button"); x.dataset.action = "drill-country"; x.dataset.country = "Argentina"; document.body.appendChild(x); x.click(); x.remove(); });
  await hasta(p, () => (document.querySelector(".ficha-lugar h2") || {}).textContent === "Argentina");
  eq("ciudades: hasta cinco a la vista, y «Ver más»", [await p.$$eval(".fl-hijos .fl-hijo", es => es.map(e => e.dataset.city)), await p.$eval('.fl-mas[data-que="hijos"]', e => e.textContent.trim())], [CIUDADES.slice(0, 5), "Ver más"]);
  await p.click('.fl-mas[data-que="hijos"]');
  eq("ciudades: «Ver más» muestra todas, y ofrece «Ver menos»", await hasta(p, () => document.querySelectorAll(".fl-hijos .fl-hijo").length === 9 && document.querySelector('.fl-mas[data-que="hijos"]').textContent.trim() === "Ver menos"), true);
  // Desplegada, la lista se desplaza adentro de la tarjeta, no la columna.
  eq("ciudades: desplegada, se desplaza adentro de la tarjeta con su propia barra", await p.$eval(".fl-hijos", e => ({ scroll: getComputedStyle(e).overflowY, hayMas: e.scrollHeight > e.clientHeight, alto: e.clientHeight < 400 })), { scroll: "auto", hayMas: true, alto: true });
  await p.evaluate(() => { document.querySelector(".fl-hijos").scrollTop = 500; });
  eq("ciudades: y al final de la lista se llega a la última", await hasta(p, () => { const e = document.querySelector(".fl-hijos"); const u = e.lastElementChild.getBoundingClientRect(); const r = e.getBoundingClientRect(); return u.bottom <= r.bottom + 1 && u.top >= r.top; }), true);
  await p.click('.fl-mas[data-que="hijos"]');
  eq("ciudades: «Ver menos» vuelve a cinco, sin barra", await hasta(p, () => document.querySelectorAll(".fl-hijos .fl-hijo").length === 5 && getComputedStyle(document.querySelector(".fl-hijos")).overflowY === "visible"), true);
  eq("ciudades: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Correos que ya no están en el equipo (6/10/2026) ---------- */
// Una cuenta borrada a mano dejó una rutina que nadie podía editar: no
// estaba en Personas ni entre los ex integrantes, así que no había desde
// dónde pasar lo suyo a otra cuenta.
{
  const { p, errores, rpc } = await entrar(ADMIN, "Benny", base => {
    base.posts.push({ id: "p_borrado", title: "", content: "Rutina de una cuenta borrada",
      date: dia(3), start_date: dia(3), end_date: dia(3), activity_type: "rutina",
      author_name: "Borrado", author_email: "borrado@x.com", scopes: [], images: [], files: [], links: [], mentions: [],
      liked_by: ["borrado@x.com"], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {},
      created_at: hace(3) });
  });
  await esperarTexto(p, "Rutina de una cuenta borrada");
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.click('.admin-menu [data-action="admin-go"][data-view="solicitudes"][data-key="usuarios"]');
  eq("sin cuenta: Personas muestra el correo que no es de nadie", await esperarTexto(p, "Correos que ya no están en el equipo", 3000), true);
  eq("sin cuenta: con cuántas veces aparece (su rutina y su me gusta)",
    await p.$$eval(".sin-cuenta-fila .lp-who", es => es.map(e => e.innerText.replace(/\s+/g, " ").trim())), ["borrado@x.com aparece 2 veces"]);
  eq("sin cuenta: los del equipo no aparecen ahí", await p.$$eval(".sin-cuenta-fila", es => es.some(e => /ana@x\.com|benny@/.test(e.textContent.split("Pasar")[0]))), false);
  await p.selectOption('.sin-cuenta .unificar-destino[data-email="borrado@x.com"]', ADMIN);
  await p.click('.sin-cuenta [data-action="unificar-cuentas"][data-email="borrado@x.com"]');
  await p.waitForSelector("#confirmOk", { state: "visible" });
  await p.click("#confirmOk");
  eq("sin cuenta: su rutina pasa a la cuenta elegida", await hasta(p, () =>
    (window.__sb.tablas.posts || []).find(x => x.id === "p_borrado").author_email === "benny@team-latam.com"), true);
  eq("sin cuenta: se llama a la base con ese correo", (await rpc()).some(([n, a]) => n === "unificar_cuentas" && a.p_viejo === "borrado@x.com" && a.p_nuevo === ADMIN), true);
  eq("sin cuenta: sin un solo error", errores, []);
  await p.close();
}

/* ---------- El Inicio en escritorio: columna lateral y buscador ---------- */
{
  // Un evento de Ana pasado mañana (lo de la base es de hace dos días) y
  // el hito del proyecto con su etiqueta como la guarda la app (label).
  const { p, errores, base } = await entrar(ADMIN, "Benny", base => {
    base.posts.push({ ...base.posts[0], id: "p_taller", title: "Taller de pasado mañana", images: [],
      date: dia(-2), start_date: dia(-2), end_date: dia(-2), created_at: hace(0.5) });
    base.posts[1].milestones = [{ id: "h1", label: "Primera entrega", date: dia(-5), done: false }];
  });
  await esperarTexto(p, "Reunión con la comunidad");
  const cuantas = () => p.$$eval("#viewRoot article.post", es => es.length);
  eq("escritorio: la columna lateral está a la vista, con sus cuatro cajas (con pocos datos, «Tendencias» dice que todavía no hay de qué hablar: D23)",
    await p.$$eval(".feed-side .fs-box h4:not(.fs-sub)", es => es.map(e => e.textContent.replace(/^\S+\s/, ""))),
    ["Próximos eventos", "Hitos por vencer", "Tendencias", "Accesos directos"]);
  eq("escritorio: lo que se viene lista el taller de pasado mañana y el hito por vencer", await p.$$eval(".feed-side .fs-item .fs-what", es => es.map(e => e.textContent.trim())),
    ["🧳 Taller de pasado mañana", "Primera entrega"]);
  // Acceso directo "Mis actividades": del admin es solo el proyecto.
  await p.click('.feed-side [data-action="feed-quick"][data-key="mine"]');
  eq("escritorio: 'Mis actividades' deja solo lo del admin, con su ficha en la barra de filtros",
    [await cuantas(), await p.$eval('.fb-ficha-abrir[data-cat="persona"]', e => e.textContent.trim())], [1, "👤 Mis actividades"]);
  // Guardar ese filtro con nombre: queda en la columna y en las preferencias.
  await p.click('[data-action="feed-saved-start"]');
  await p.type("#savedFilterName", "Lo mío");
  await p.keyboard.press("Enter");
  eq("escritorio: el filtro guardado aparece en la columna", await hasta(p, () => [...document.querySelectorAll(".fs-saved .fs-link")].some(e => e.textContent.trim() === "Lo mío")), true);
  // La escritura a la base es asincrónica: se espera a que llegue, no se
  // mira la foto de inmediato (con la máquina cargada llegaba después).
  await hasta(p, email => (window.__sb.tablas.user_prefs || []).some(u => u.email === email && u.prefs && Array.isArray(u.prefs.savedFilters) && u.prefs.savedFilters.length), ADMIN);
  const guardado = ((await base()).user_prefs.find(u => u.email === ADMIN) || { prefs: {} }).prefs.savedFilters;
  eq("escritorio: y en las preferencias de la persona, con el acceso directo adentro", guardado && guardado.map(g => [g.name, g.quien]), [["Lo mío", "mine"]]);
  await p.click('[data-action="clear-filters"]');
  // Son 3: dos que ya pasaron y el taller de pasado mañana, que desde el
  // 6/10/2026 va en la solapa «Próximos» (M4).
  eq("escritorio: limpiar filtros apaga también el acceso directo (2 en «Lo que pasó» y 1 en «Próximos»)",
    [await cuantas(), await p.$$eval(".feed-solapas .fs-n", es => es.map(e => e.textContent.trim()))], [2, ["2", "1"]]);
  await p.click('.fs-saved [data-action="feed-saved-apply"]');
  eq("escritorio: aplicar el guardado vuelve a dejar una tarjeta", await cuantas(), 1);
  await p.click('[data-action="clear-filters"]');
  // El buscador general: proyectos y países desde la barra de arriba.
  await p.click("#globalSearchInput");
  await p.type("#globalSearchInput", "becas");
  eq("buscador: con 'becas' ofrece el proyecto", await hasta(p, () => [...document.querySelectorAll("#globalResults .gs-item b")].some(b => b.textContent === "Programa de becas")), true);
  eq("buscador: agrupado como Proyectos", await p.$$eval("#globalResults .gs-group", es => es.map(e => e.textContent)), ["Proyectos"]);
  await p.click('#globalResults [data-action="gs-project"]');
  eq("buscador: elegirlo abre el proyecto y cierra el panel",
    [await p.$eval("nav.tabs button.active", e => e.dataset.view), await p.$eval("#globalResults", e => e.hidden), await p.$eval("#globalSearchInput", e => e.value)],
    ["proyectos", true, ""]);
  await p.click("#globalSearchInput");
  await p.type("#globalSearchInput", "argent");
  eq("buscador: con 'argent' ofrece el país", await hasta(p, () => !!document.querySelector('#globalResults [data-action="gs-country"][data-country="Argentina"]')), true);
  await p.click('#globalResults [data-action="gs-country"]');
  eq("buscador: elegir el país abre el Feed filtrado por Argentina",
    [await p.$eval("nav.tabs button.active", e => e.dataset.view), await p.$eval('.fb-ficha-abrir[data-cat="lugar"]', e => e.textContent.trim())], ["feed", "📍 Argentina"]);
  eq("escritorio: sin un solo error", errores, []);
  await p.close();
}

/* ---------- La documentación en la tarjeta (6/10/2026) ---------- */
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => base.app_config.push({ key: "preferences", value: { activityTypes: [
    { key: "visita", label: "Visita", icon: "🧳", docs: [{ id: "plan", label: "Plan de viaje" }, { id: "reporte", label: "Reporte" }] }] } }));
  await esperarTexto(p, "Reunión con la comunidad");
  const acc = await p.$$eval('.post[data-post-id="p_reunion"] .post-actions > *', l => l.map(e => e.dataset.action || e.className.split(" ")[0]));
  eq("documentación: una pastilla en las acciones, después de los comentarios", acc.indexOf("toggle-docs") > acc.indexOf("toggle-thread") && acc.indexOf("toggle-thread") >= 0, true);
  eq("documentación: el evento ya pasó y falta todo, así que va en amarillo y dice que faltan",
    await p.$eval('.post[data-post-id="p_reunion"] .doc-linea', e => [e.classList.contains("tarde"), e.textContent.replace(/\s+/g, " ").trim()]), [true, "📄 0/2 documentos · faltan"]);
  eq("documentación: cerrada, no ocupa la tarjeta", await p.$('.post[data-post-id="p_reunion"] .doc-abierto'), null);
  // Como la ciudad con su país (19/10/2026): cerrada la pastilla dice solo «0/2»; el resto aparece al tocarla.
  const visto = () => p.$eval('.post[data-post-id="p_reunion"] .doc-linea', e => e.innerText.replace(/\s+/g, " ").trim());
  eq("documentación: cerrada, la pastilla muestra solo la cuenta", await visto(), "📄 0/2");
  await p.click('.post[data-post-id="p_reunion"] .doc-linea');
  eq("documentación: al tocarla, la pastilla suma «documentos · faltan»", await hasta(p, () => {
    const e = document.querySelector('.post[data-post-id="p_reunion"] .doc-linea'); return e.innerText.replace(/\s+/g, " ").trim() === "📄 0/2 documentos · faltan"; }), true);
  eq("documentación: al tocarla, la lista se abre debajo de las acciones",
    await hasta(p, () => { const c = document.querySelector('.post[data-post-id="p_reunion"]'); const d = c.querySelector(".doc-abierto"); return !!d && d.previousElementSibling.classList.contains("post-actions") && d.querySelectorAll(".doc-fila").length === 2; }), true);
  await p.click('.post[data-post-id="p_reunion"] .doc-linea');
  eq("documentación: al volver a tocarla, vuelve a mostrar solo la cuenta", await hasta(p, () => {
    const e = document.querySelector('.post[data-post-id="p_reunion"] .doc-linea'); return e.innerText.replace(/\s+/g, " ").trim() === "📄 0/2"; }), true);
  // Varios archivos por documento y el visor (6/10/2026).
  await p.close();
  {
    const { p: q, errores: err2 } = await entrar(ADMIN, "Benny", base => { base.app_config.push({ key: "preferences", value: { activityTypes: [
      { key: "visita", label: "Visita", icon: "🧳", docs: [{ id: "plan", label: "Plan de viaje" }, { id: "reporte", label: "Reporte" }] }] } });
      base.posts.find(x => x.id === "p_reunion").files = [
        { name: "Plan viejo.pdf", kind: "pdf", doc: "plan", path: "posts/p_reunion/plan1.pdf" },
        { name: "Plan de viaje definitivo con un nombre muy largo.docx", kind: "doc", doc: "plan", path: "posts/p_reunion/plan2.docx" },
        { name: "Reporte.pdf", kind: "pdf", doc: "reporte", path: "posts/p_reunion/rep.pdf" },
        { name: "Planilla de gastos de octubre.xlsx", kind: "planilla", path: "posts/p_reunion/x7f3a9.xlsx" },
        { name: "Presentación del curso.pptx", kind: "presentacion", path: "posts/p_reunion/pres.pptx" } ]; });
    await esperarTexto(q, "Reunión con la comunidad");
    // Lo que se baja conserva el nombre con que se cargó, no el del bucket.
    // Y todo archivo abre el visor (6/10/2026): una planilla se ve como tabla.
    await q.click(`.post[data-post-id="p_reunion"] .post-file-link`);
    eq("una planilla adjunta abre el visor y se ve como tabla",
      await hasta(q, () => !document.getElementById("filePreviewOverlay").hidden && /Planilla de mentira/.test(document.getElementById("filePreviewWord").textContent)), true);
    await q.waitForTimeout(150);
    eq("planilla armada: el enlace javascript: pierde su destino, el de verdad queda y abre aparte, y la imagen no ejecuta nada",
      await q.evaluate(() => [document.getElementById("enlaceMalo")?.hasAttribute("href"), document.getElementById("enlaceBueno")?.getAttribute("href"),
        document.getElementById("enlaceBueno")?.getAttribute("target"), window.__xss === undefined, !!document.querySelector("#filePreviewWord img[onerror]")]),
      [false, "https://ejemplo.org/a", "_blank", true, false]);
    const [bajada] = await Promise.all([q.waitForEvent("download"), q.click("#filePreviewDownload")]);
    eq("bajar un archivo conserva el nombre con que se cargó", bajada.suggestedFilename(), "Planilla de gastos de octubre.xlsx");
    // Deslizar con el dedo pasa al siguiente: de la planilla al PowerPoint,
    // que no se puede mostrar y avisa cómo bajarlo.
    const deslizar = (dx) => q.evaluate(dx => { const o = document.getElementById("filePreviewOverlay"); const t = o.querySelector(".visor-hoja");
      const toque = x => new Touch({ identifier: 1, target: t, clientX: x, clientY: 300 });
      t.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [toque(200)], changedTouches: [toque(200)] }));
      t.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [toque(200 + dx)] })); }, dx);
    await deslizar(-120);
    eq("deslizar el dedo hacia la izquierda pasa al siguiente archivo", await q.evaluate(() => [document.getElementById("filePreviewTitle").textContent, document.getElementById("filePreviewCounter").textContent]), ["Presentación del curso.pptx", "2 / 2"]);
    eq("un PowerPoint abre el visor igual, con el aviso y la forma de bajarlo", await q.evaluate(() => [!!document.querySelector(".visor-nada"), /no se puede mostrar/.test(document.getElementById("filePreviewWord").textContent)]), [true, true]);
    await deslizar(120);
    eq("y hacia la derecha vuelve al anterior", await q.evaluate(() => document.getElementById("filePreviewTitle").textContent), "Planilla de gastos de octubre.xlsx");
    await deslizar(-20);
    eq("un toque corto no cambia nada", await q.evaluate(() => document.getElementById("filePreviewTitle").textContent), "Planilla de gastos de octubre.xlsx");
    eq("el contador va siempre de izquierda a derecha (en hebreo salía «2/1»)", await q.evaluate(() => getComputedStyle(document.getElementById("filePreviewCounter")).direction), "ltr");
    await q.keyboard.press("Escape");
    const tarjeta = '.post[data-post-id="p_reunion"]';
    await q.click(`${tarjeta} .doc-linea`);
    await q.waitForSelector(`${tarjeta} .doc-abierto`);
    const fila = () => q.$$eval(`${tarjeta} .doc-fila`, l => l.map(e => ({ archivo: (e.querySelector(".doc-archivo") || {}).textContent?.trim(), mas: (e.querySelector(".doc-mas") || {}).textContent?.trim() || null, agregar: !!e.querySelector(".doc-agregar") })));
    eq("varios por documento: se ve el último subido, «+1 más» y el + para sumar otro", (await fila())[0],
       { archivo: "📘 Plan de viaje definitivo con un nombre muy largo.docx", mas: "+1 más ▾", agregar: true });
    eq("con uno solo no hay «más»", (await fila())[1].mas, null);
    await q.click(`${tarjeta} .doc-mas`);
    eq("«+1 más» despliega el anterior", await q.$$eval(`${tarjeta} .doc-anteriores .doc-archivo`, l => l.map(e => e.textContent.trim())), ["📄 Plan viejo.pdf"]);
    await q.click(`${tarjeta} .doc-fila .doc-archivo`);
    eq("tocar un Word abre el visor oscuro (como las fotos) y lo dibuja",
      await hasta(q, () => { const o = document.getElementById("filePreviewOverlay"); return !o.hidden && /Word de \d+ bytes/.test(document.getElementById("filePreviewWord").textContent); }), true);
    eq("Word armado: el enlace javascript: pierde su destino y el marco embebido se va",
      await q.evaluate(() => [document.getElementById("wordMalo")?.hasAttribute("href"), !!document.getElementById("wordMarco")]), [false, false]);
    eq("visor: el nombre, y el contador entre los documentos del evento",
      await q.evaluate(() => [document.getElementById("filePreviewTitle").textContent, document.getElementById("filePreviewCounter").textContent]),
      ["Plan de viaje definitivo con un nombre muy largo.docx", "1 / 3"]);
    const zoom = () => q.evaluate(() => Number(document.querySelector("#filePreviewWord section.docx").style.zoom || 1));
    const antes = await zoom();
    await q.click("#filePreviewMas"); await q.click("#filePreviewMas");
    const despues = await zoom();
    await q.click("#filePreviewMenos");
    eq("visor: con un Word aparecen − % + y cambian el tamaño", [await q.evaluate(() => !document.getElementById("filePreviewZoom").hidden), despues > antes, (await zoom()) < despues], [true, true, true]);
    eq("visor: el porcentaje dice el tamaño", await q.evaluate(() => document.getElementById("filePreviewPct").textContent), Math.round((await zoom()) * 100) + "%");
    await q.click("#filePreviewPct");
    eq("visor: tocar el porcentaje vuelve al tamaño inicial", await zoom(), antes);
    eq("visor: el iPhone no agranda la letra por su cuenta", await q.evaluate(() => { const c = getComputedStyle(document.getElementById("filePreviewWord")); return c.webkitTextSizeAdjust || c.textSizeAdjust; }), "100%");
    await q.keyboard.press("ArrowRight");
    eq("visor: la flecha → pasa al siguiente (un PDF, en el marco)", await q.evaluate(() => [document.getElementById("filePreviewTitle").textContent, document.getElementById("filePreviewFrame").hidden, document.getElementById("filePreviewCounter").textContent]),
      ["Plan viejo.pdf", false, "2 / 3"]);
    eq("visor: en un PDF no hay A− / A+ (el navegador ya trae lo suyo)", await q.evaluate(() => document.getElementById("filePreviewZoom").hidden), true);
    await q.keyboard.press("Escape");
    eq("visor: Esc cierra y el foco vuelve a lo que se tocó", await q.evaluate(() => [document.getElementById("filePreviewOverlay").hidden, document.activeElement.classList.contains("doc-archivo")]), [true, true]);
    // Ventana flotante (opción B): sin fondo negro, la página atrás bloqueada.
    await q.click(`${tarjeta} .doc-fila .doc-archivo`);
    eq("visor: ventana blanca sobre la página apenas atenuada (sin fondo negro)",
      await hasta(q, () => { const o = document.getElementById("filePreviewOverlay"); if(o.hidden) return false; const a = Number((getComputedStyle(o).backgroundColor.match(/[\d.]+\)$/) || ["1)"])[0].replace(")", "")); return a < 0.3 && !!o.querySelector(".visor-ventana .visor-barra"); }), true);
    eq("visor: la página de atrás no se puede tocar mientras está abierto",
      await q.evaluate(() => { const r = document.querySelector(".post-actions").getBoundingClientRect(); const e = document.elementFromPoint(r.left + 5, r.top + 5); return !!e && !!e.closest("#filePreviewOverlay"); }), true);
    await q.mouse.click(5, 300);
    eq("visor: tocar la página de atrás lo cierra", await q.evaluate(() => document.getElementById("filePreviewOverlay").hidden), true);
    // Las fotos, con la misma ventana.
    await q.click(`${tarjeta} img[data-action="open-lightbox"]`);
    eq("fotos: la misma ventana, con su barra y sin fondo negro",
      await hasta(q, () => { const l = document.getElementById("lightbox"); if(!l.classList.contains("show")) return false; const a = Number((getComputedStyle(l).backgroundColor.match(/[\d.]+\)$/) || ["1)"])[0].replace(")", "")); return a < 0.3 && document.getElementById("lightboxTitle").textContent === "Foto"; }), true);
    await q.click("#lightboxImg");
    eq("fotos: tocar la foto no la cierra", await q.evaluate(() => document.getElementById("lightbox").classList.contains("show")), true);
    await q.keyboard.press("Escape");
    eq("fotos: Esc la cierra", await q.evaluate(() => document.getElementById("lightbox").classList.contains("show")), false);
    await q.click(`${tarjeta} img[data-action="open-lightbox"]`);
    await q.click("#lightboxClose");
    eq("fotos: la ✕ también", await q.evaluate(() => document.getElementById("lightbox").classList.contains("show")), false);
    eq("varios por documento y visor: sin un solo error", err2, []);
    await q.close();
  }
  eq("documentación: sin un solo error", errores, []);
}

/* ---------- En un celular ---------- */
{
  const ANCHO = 390;
  const { p, errores } = await entrar(ADMIN, "Benny", null, { width: ANCHO, height: 844 });
  await esperarTexto(p, "Reunión con la comunidad");
  eq("celular: en la tarjeta la fecha va arriba del nombre, y abajo solo los íconos con su número",
    await p.evaluate(() => { const c = document.querySelector('.post[data-post-id="p_reunion"]');
      const arriba = c.querySelector(".post-cuando").getBoundingClientRect().top < c.querySelector(".post-titulo").getBoundingClientRect().top;
      const nombres = [...c.querySelectorAll(".post-actions .pa-l")].every(e => getComputedStyle(e).display === "none");
      const hilo = [...c.querySelector('[data-action="toggle-thread"]').children].find(e => getComputedStyle(e).display !== "none").textContent.trim();
      return [arriba, nombres, hilo]; }), [true, true, "💬 1"]);
  eq("celular: las pestañas de arriba se esconden y aparece la barra de abajo",
    [await visible(p, "nav.tabs"), await visible(p, ".bottom-nav")], [false, true]);
  eq("celular: la barra trae Inicio, Calendario, Países y Más, con el hueco del + en el medio",
    await p.$$eval(".bottom-nav > *", es => es.map(e => e.classList.contains("bn-gap") ? "+" : e.dataset.view || e.dataset.action)),
    ["feed", "calendario", "+", "paises", "toggle-more-menu"]);
  // 6/10/2026: píldora de vidrio que flota. Desde el 20/11/2026 (Z5, D27-A) cada ícono lleva su nombre
  // a la vista, debajo (antes solo íconos, con los nombres para los lectores de pantalla).
  eq("celular: la barra flota separada de los bordes, con vidrio, y cada ícono lleva su nombre a la vista",
    await p.evaluate(() => { const n = document.querySelector(".bottom-nav"), r = n.getBoundingClientRect(), c = getComputedStyle(n);
      const txt = document.querySelector('.bn-item[data-view="feed"] .bn-txt'), rt = txt.getBoundingClientRect();
      return [r.left >= 8, innerHeight - r.bottom >= 8, c.backdropFilter !== "none", rt.width > 20 && rt.height > 8, txt.textContent.trim()]; }),
    [true, true, true, true, "Inicio"]);
  // El + tiene que caer en el medio exacto de la pantalla, sobre el hueco
  // de la barra, y no corrido (pisaba "Países": la caja que lo envuelve es
  // tan ancha como las acciones que despliega, y se centraba el + dentro
  // de esa caja en vez de la caja en la pantalla).
  const fab = await p.$eval(".fab-main", e => { const r = e.getBoundingClientRect(); return { centro: r.left + r.width / 2, abajo: r.bottom }; });
  const hueco = await p.$eval(".bottom-nav .bn-gap", e => { const r = e.getBoundingClientRect(); return { izq: r.left, der: r.right }; });
  eq("celular: el + está centrado en la pantalla", Math.abs(fab.centro - ANCHO / 2) <= 2, true);
  eq("celular: y sobre el hueco de la barra", fab.centro > hueco.izq && fab.centro < hueco.der, true);
  await p.click(".fab-main");
  eq("celular: al abrirlo, las acciones aparecen", await hasta(p, () => !!document.querySelector(".fab-wrap.open .fab-action")), true);
  // Tanda 15: el panel de la campanita entra entero en la pantalla (colgado
  // del botón se salía 16px por un costado; en hebreo, por el otro), y un
  // @usuario va aislado como texto LTR (en hebreo la @ se iba al final:
  // "diego@").
  await p.click('[data-action="toggle-mentions-menu"]');
  await p.waitForSelector(".mentions-menu", { timeout: 3000 });
  const panelCampana = await p.evaluate(() => { const r = document.querySelector(".mentions-menu").getBoundingClientRect(); return { izq: Math.round(r.left), der: Math.round(r.right) }; });
  eq("celular: el panel de la campanita entra entero en la pantalla", panelCampana.izq >= 0 && panelCampana.der <= ANCHO, true);
  await p.click('[data-action="toggle-mentions-menu"]');
  // (El @ del autor ya no está en la tarjeta: la regla se prueba sobre uno puesto a mano.)
  eq("celular: un @usuario va aislado como texto de izquierda a derecha",
    await p.evaluate(() => { const m = document.createElement("span"); m.className = "mention-tag"; m.textContent = "@diego"; document.getElementById("viewRoot").append(m); const cs = getComputedStyle(m); const r = [cs.direction, cs.unicodeBidi]; m.remove(); return r; }), ["ltr", "isolate"]);
  // Tanda 21: con el teclado abierto queda media pantalla, y es para el
  // campo. Al escribir se esconden la barra de abajo y el +, y el header
  // deja de quedar pegado arriba; al salir del campo, todo vuelve.
  await p.click(".fab-main");
  await p.evaluate(() => scrollTo(0, 0));
  await p.focus("#rutinaContent");
  eq("celular: al escribir, se esconden la barra de abajo y el + y el header se va con la página",
    await p.evaluate(() => [document.documentElement.classList.contains("teclado"), getComputedStyle(document.querySelector(".bottom-nav")).display,
      getComputedStyle(document.querySelector(".fab-wrap")).display, getComputedStyle(document.querySelector("header.topbar")).position]),
    [true, "none", "none", "static"]);
  await p.setViewportSize({ width: ANCHO, height: 420 });
  eq("celular: --vvh sigue el alto que de verdad se ve",
    await hasta(p, () => getComputedStyle(document.documentElement).getPropertyValue("--vvh").trim() === "420px"), true);
  await p.evaluate(() => document.activeElement.blur());
  await p.setViewportSize({ width: ANCHO, height: 844 });
  eq("celular: al salir del campo, la barra y el header vuelven",
    await hasta(p, () => !document.documentElement.classList.contains("teclado") && getComputedStyle(document.querySelector(".bottom-nav")).display === "flex"
      && getComputedStyle(document.querySelector("header.topbar")).position === "sticky"), true);
  eq("celular: un casillero no cuenta como escribir (no saca la barra)",
    await p.evaluate(() => { const c = document.createElement("input"); c.type = "checkbox"; document.getElementById("viewRoot").append(c); c.focus(); const r = document.documentElement.classList.contains("teclado"); c.remove(); return r; }), false);
  await p.click('[data-action="goto-view"][data-view="calendario"]').catch(() => {});
  await p.click('[data-action="toggle-more-menu"]');
  await p.click('.bn-sheet [data-view="proyectos"]');
  eq("celular: Proyectos arranca en Tarjetas (la línea de tiempo no entra)",
    await hasta(p, () => document.querySelector('[data-action="proyectos-vista"][data-key="tarjetas"].active') !== null), true);
  eq("celular: sin un solo error", errores, []);
  await p.close();
}

/* ---------- El Feed carga solo al acercarse al final ---------- */
{
  // 22 posteos: entran 15, y al bajar hasta el final tienen que aparecer
  // los otros 7 sin tocar "Ver más".
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    for(let i = 0; i < 20; i++) base.posts.push({ ...base.posts[0], id: "p_relleno_" + i, title: "Posteo de relleno " + i,
      images: [], date: dia(20 + i), start_date: dia(20 + i), end_date: dia(20 + i), created_at: hace(20 + i) });
  });
  await esperarTexto(p, "Reunión con la comunidad");
  const cuantas = () => p.$$eval("#viewRoot article.post", es => es.length);
  const hayVerMas = async () => !!(await p.$('[data-action="feed-load-more"]'));
  eq("feed: arranca con 15 tarjetas y el botón Ver más de respaldo", [await cuantas(), await hayVerMas()], [15, true]);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  eq("feed: al llegar al final carga solo las que faltan, sin tocar nada",
    await hasta(p, () => document.querySelectorAll("#viewRoot article.post").length === 22), true);
  eq("feed: y cuando no queda nada por cargar, el botón desaparece", await hayVerMas(), false);
  // Después de la última tarjeta viene el pie casi enseguida: un respiro
  // estándar (24px de main + el margen de la tarjeta), no el cuarto de
  // pantalla vacío que había antes.
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const hueco = await p.evaluate(() => {
    const arts = document.querySelectorAll("#viewRoot article.post");
    return Math.round(document.querySelector("footer.appfoot").getBoundingClientRect().top - arts[arts.length - 1].getBoundingClientRect().bottom);
  });
  eq("feed: entre la última tarjeta y el pie hay un respiro chico (≤ 48px)", hueco <= 48 && hueco >= 16, true);
  eq("feed: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Un id armado no mete nada en la pantalla (docs/AUDITORIA.md, U3) ----------
   El id lo elige quien escribe, y la app lo pone en decenas de atributos
   de cada tarjeta. Sin escaparlo, un id con comillas cerraba el atributo y
   sumaba los suyos. La base ahora rechaza esa forma (03-validacion.sql,
   posts_id_forma); la app lo escapa igual, por si alguna fila vieja la tiene. */
{
  const raro = 'p_raro"><b id="inyectado">x</b><i x="';
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    const molde = base.posts.find(x => x.id === "p_reunion");
    base.posts.push({ ...JSON.parse(JSON.stringify(molde)), id: raro, title: "Posteo con id raro", images: [] });
    base.replies.push({ ...base.replies[0], id: 'r_raro"><u id="inyectado2">', post_id: raro, content: "Comentario con id raro" });
  });
  eq("id raro: el posteo aparece", await esperarTexto(p, "Posteo con id raro"), true);
  await p.evaluate(raro => document.querySelector(`button[data-action="toggle-thread"][data-post-id="${CSS.escape(raro)}"]`)?.click(), raro);
  await esperarTexto(p, "Comentario con id raro", 3000);
  eq("id raro: no aparece ningún elemento inyectado", await p.evaluate(() => [!!document.getElementById("inyectado"), !!document.getElementById("inyectado2")]), [false, false]);
  eq("id raro: la tarjeta guarda el id entero en su atributo", await p.evaluate(raro => [...document.querySelectorAll("article.post")].some(a => a.dataset.postId === raro), raro), true);
  eq("id raro: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Volver arriba, el cuadro que no tapa, la tabla que entra (docs/AUDITORIA.md, I1 e I9) ---------- */
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    for(let i = 0; i < 25; i++) base.posts.push({ ...JSON.parse(JSON.stringify(base.posts[0])), id: "p_relleno" + i, title: "Relleno " + i, images: [], created_at: hace(30 + i) });
  });
  await esperarTexto(p, "Relleno 3");
  await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(150);
  eq("escritorio: el cuadro «¿Qué hiciste hoy?» ya no queda fijo arriba", await p.$eval(".quick-composer", e => getComputedStyle(e).position), "static");
  await p.click('nav.tabs button[data-view="calendario"]');
  eq("escritorio: una pestaña de arriba lleva al principio de la vista", await hasta(p, () => scrollY === 0, null, 3000), true);
  eq("sin un solo error", errores, []);
  await p.close();
}
{
  const { p, errores } = await entrar(ADMIN, "Benny", base => {
    base.members.push({ email: "lucia@x.com", name: "Lucía Fernández Goldberg de la Torre", nickname: "lucia", role: "member", approved_at: "2025-03-01T12:00:00Z" });
    base.posts[0].author_email = "lucia@x.com"; base.posts[0].author_name = "Lucía Fernández Goldberg de la Torre";
  }, { width: 390, height: 844 });
  await esperarTexto(p, "Reunión con la comunidad");
  await p.evaluate(() => { document.querySelector('.bn-item[data-action="toggle-more-menu"]').click(); });
  await p.waitForTimeout(150);
  await p.evaluate(() => document.querySelector('.bn-sheet-item[data-view="reportes"]').click());
  await p.waitForSelector(".rep-equipo table", { timeout: 5000 }).catch(() => {});
  eq("celular: «Por persona del equipo» entra entera en la pantalla", await p.evaluate(() => { const t = document.querySelector(".rep-equipo table"); return !!t && t.getBoundingClientRect().right <= document.documentElement.clientWidth; }), true);
  eq("celular: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Un arranque más liviano (docs/AUDITORIA.md, I8) ---------- */
{
  const pedidos = [];
  const { p, errores } = await entrar(ADMIN, "Benny", null, null, pedidos);
  await esperarTexto(p, "Reunión con la comunidad");
  await p.waitForTimeout(1200);
  eq("al entrar la vista se dibuja pocas veces (antes once: cada tabla que llegaba la redibujaba entera)", await p.evaluate(() => window.__dibujados <= 6 ? "pocas" : window.__dibujados), "pocas");
  eq("al entrar no se baja nada del mapa (antes, cinco pedidos a unpkg en cada visita)", pedidos.filter(u => /unpkg\.com\/leaflet/.test(u)), []);
  const consultas = await p.evaluate(() => window.__sb.consultas || []);
  const iPosts = consultas.indexOf("posts"), iReplies = consultas.indexOf("replies");
  eq("los comentarios se piden a la par de los posteos, no después", iReplies >= 0 && iPosts >= 0 && Math.abs(iReplies - iPosts) <= 3, true);
  await p.click('nav.tabs button[data-view="paises"]');
  await p.click('[data-action="paises-subview"][data-key="mapa"]');
  await p.waitForTimeout(800);
  eq("al abrir el mapa recién ahí se pide Leaflet", pedidos.some(u => /unpkg\.com\/leaflet@[\d.]+\/dist\/leaflet\.js/.test(u)), true);
  eq("y como desde acá no llegan, avisa que el mapa no se pudo cargar", await esperarTexto(p, "El mapa no se pudo cargar", 5000), true);
  eq("sin un solo error", errores, []);
  await p.close();
}

/* ---------- Cuánto hay guardado, y avisar antes de bajarlo todo (docs/AUDITORIA.md, M8) ---------- */
{
  const { p, errores } = await entrar(ADMIN, "Benny");
  await esperarTexto(p, "Reunión con la comunidad");
  await p.evaluate(() => { window.__sb.tamano = { archivos: 812, bytes: 640 * 1024 * 1024 }; });
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.click('.admin-menu [data-action="admin-go"][data-view="preferencias"][data-key="copia"]');
  eq("copia: dice cuánto hay guardado contra el GB del plan gratis", await esperarTexto(p, "812 · 640 MB de 1 GB", 4000), true);
  await p.click('[data-action="copia-completa"]');
  eq("copia completa: con más de 200 MB pregunta antes, con cuánto va a bajar", await hasta(p, () => /812 fotos y archivos, unos 640 MB/.test(document.body.innerText), null, 4000), true);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  eq("y si no se confirma, no baja nada", await p.evaluate(() => window.__sb.descargas || 0), 0);
  eq("sin un solo error", errores, []);
  await p.close();
}

/* ---------- Teclado y lectores de pantalla (docs/AUDITORIA.md, M5) ---------- */
{
  const { p, errores } = await entrar(ADMIN, "Benny");
  await esperarTexto(p, "Reunión con la comunidad");
  const sinRol = await p.evaluate(() => [...document.querySelectorAll("#viewRoot [data-action]")]
    .filter(e => !["BUTTON","A","INPUT","SELECT","TEXTAREA","LABEL","OPTION"].includes(e.tagName) && !/^(button|link|checkbox|radio|option|tab|menuitem|switch)$/.test(e.getAttribute("role") || ""))
    .map(e => e.tagName.toLowerCase() + "." + e.dataset.action));
  eq("en el Inicio, todo lo que se toca es un botón o se anuncia como tal", [...new Set(sinRol)], []);
  await p.focus('.post[data-post-id="p_reunion"] .post-chips .scope-chip');
  await p.keyboard.press("Enter");
  eq("una ciudad de la tarjeta se abre con Enter, como con un clic", await p.$eval('.post[data-post-id="p_reunion"] .post-chips .scope-chip', e => e.classList.contains("completo")), true);
  await p.focus('.post[data-post-id="p_reunion"] img[data-action="open-lightbox"]');
  await p.keyboard.press(" ");
  eq("y una foto con Espacio", await hasta(p, () => document.getElementById("lightbox").classList.contains("show"), null, 3000), true);
  eq("los ✕ dicen qué hacen", await p.evaluate(() => [...document.querySelectorAll(".rm")].filter(b => !b.getAttribute("aria-label") && !b.getAttribute("title")).length), 0);
  eq("sin un solo error", errores, []);
  await p.close();
}

/* ---------- El menú ⋯ de la tarjeta entra en la pantalla del celular (6/10/2026) ---------- */
{
  // Con «hace N horas» y documentos, la fila de abajo no entra y el ⋯ baja
  // solo a un renglón, pegado al borde: el menú se abría hacia afuera.
  const { p, errores } = await entrar(ADMIN, "Benny", b => {
    b.posts.forEach(f => {
      f.last_edited_at = hace(0.5); f.last_edited_by = "Benny"; f.last_edited_by_email = ADMIN;
      f.liked_by = [ADMIN, "ana@x.com"];
      f.files = [{ name: "Formulario de Cierre.docx", path: "posts/" + f.id + "/cierre.docx", doc: "reporte", subidoEl: hace(2) }];
      f.resumen = { v: 2, partes: [{ tipo: "cierre", fuente: { name: "Formulario de Cierre.docx", subidoEl: hace(2) }, lugar: "", duracion: "", ejecutivo: "Bien.",
        objetivos: [], pasos: [{ id: "x1", t: "Mandar el plan", estado: "pendiente" }, { id: "x2", t: "Llamar", estado: "hecho" }, { id: "x3", t: "Otra", estado: "pendiente" }] }] };
    });
  }, { width: 320, height: 640 });
  await p.waitForSelector('.post [data-action="toggle-post-menu"]');
  const ids = await p.$$eval('.post [data-action="toggle-post-menu"]', bs => bs.map(b => b.dataset.postId));
  const fuera = [];
  for(const id of ids){
    await p.click(`.post [data-action="toggle-post-menu"][data-post-id="${id}"]`);
    await p.waitForSelector(".post-menu");
    const r = await p.$eval(".post-menu", m => { const x = m.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right), document.documentElement.clientWidth]; });
    if(r[0] < 0 || r[1] > r[2]) fuera.push(id + ": " + r.join(","));
    await p.click(`.post [data-action="toggle-post-menu"][data-post-id="${id}"]`);
  }
  eq("celular: el menú ⋯ de cada tarjeta se abre adentro de la pantalla", fuera, []);
  // Los tipos del formulario, tres por fila: antes «Otro» quedaba solo en
  // un tercer renglón (pedido del usuario, 6/10/2026).
  await p.click("#fabMain"); await p.click('[data-action="new-evento"]');
  await p.waitForSelector(".type-picker .type-opt");
  eq("celular: los tipos de actividad entran en filas de a tres",
    await p.$$eval(".type-picker .type-opt", es => { const filas = new Set(es.map(e => Math.round(e.getBoundingClientRect().top))); return filas.size === Math.ceil(es.length / 3); }), true);
  await p.keyboard.press("Escape");
  eq("celular: sin un solo error", errores, []);
  await p.close();
}

/* ---------- iPhone: tocar un campo no agranda la página (6/10/2026) ---------- */
{
  // Safari agranda la página sola al tocar un campo con letra de menos de
  // 16 px, y el formulario quedaba cortado a la derecha.
  const { p, errores } = await entrar(ADMIN, "Benny", null, { width: 390, height: 844, tactil: true });
  await p.waitForSelector("#fabMain");
  await p.click("#fabMain"); await p.click('[data-action="new-evento"]');
  await p.waitForSelector("#cPlaceQuery");
  const chicos = await p.evaluate(() => [...document.querySelectorAll("input, select, textarea")]
    .filter(e => e.offsetParent && !["checkbox","radio","file","range","color","hidden"].includes(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16)
    .map(e => e.id || e.className));
  eq("iPhone: todo campo para escribir tiene 16 px o más (si no, Safari hace zoom)", chicos, []);
  eq("iPhone: y el título sigue más grande", await p.$eval("#cTitle", e => parseFloat(getComputedStyle(e).fontSize) > 16), true);
  eq("iPhone: sin un solo error", errores, []);
  await p.close();
}

/* ---------- La IP del login la pone la base (AUDITORIA M1) ---------- */
{
  const pedidos = [];
  const { p, base } = await entrar("ana@x.com", "Ana Pérez", null, null, pedidos);
  eq("login: se anota", await hasta(p, () => (window.__sb.tablas.audit_log || []).some(f => f.type === "login" && f.actor_email === "ana@x.com" && f.id !== "a_1")), true);
  eq("login: sin preguntarle la IP a nadie de afuera", pedidos.filter(u => /ipify/.test(u)), []);
  const fila = (await base()).audit_log.find(f => f.type === "login" && f.id !== "a_1") || {};
  eq("login: y la app no manda ninguna IP", "ip" in fila ? fila.ip : null, null);
  await p.close();
}

/* ---------- Un posteo con lugares y hitos de forma rara (AUDITORIA B5) ---------- */
{
  const { p, errores } = await entrar(ADMIN, "Benny", b => b.posts.push({
    id: "p_raro", title: "Proyecto raro", content: "Con datos de otra forma.",
    date: dia(3), start_date: dia(3), end_date: dia(30), activity_type: "visita",
    author_name: "Benny", author_email: ADMIN, is_project: true, project_status: "en_curso",
    milestones: [{ id: "hx", date: dia(-2) }, { id: "hy", label: "Con dueño raro", date: dia(5), owner: { nombre: "Ana" } }, null],
    scopes: [{ type: "barrio", name: "X" }, { type: "ciudad", country: "Argentina", city: "Cordoba" }],
    images: [], files: [], links: [], mentions: [], liked_by: [], editors: [], participants: [],
    recurrence_skip: [], recurrence_moves: {}, created_at: hace(1) }));
  await p.waitForSelector('.post[data-post-id="p_raro"]');
  const texto = await p.evaluate(() => document.body.innerText);
  eq("datos raros: ni undefined ni [object Object] en el Inicio", /undefined|\[object Object\]/.test(texto), false);
  eq("datos raros: Córdoba con tilde", await p.$eval('.post[data-post-id="p_raro"]', e => e.innerText.includes("Córdoba")), true);
  eq("datos raros: el lugar desconocido no deja un chip vacío", await p.$$eval('.post[data-post-id="p_raro"] .scope-chip', cs => cs.length), 1);
  await p.evaluate(() => document.querySelector('nav.tabs button[data-view="proyectos"]')?.click());
  await p.waitForTimeout(300);
  eq("datos raros: tampoco en Proyectos", await p.evaluate(() => /undefined|\[object Object\]/.test(document.body.innerText)), false);
  eq("datos raros: sin un solo error", errores, []);
  await p.close();
}

/* ---------- Quitarle el acceso a alguien borra sus preferencias (AUDITORIA B6) ---------- */
{
  const { p } = await entrar(ADMIN, "Benny", b => b.user_prefs.push({ email: "ana@x.com", prefs: { visto_changesSeenAt: 1 } }));
  await p.waitForSelector('[data-action="toggle-user-menu"]');
  await p.click('[data-action="toggle-user-menu"]');
  await p.click('.user-menu [data-action="goto-view"][data-view="admin"]');
  await p.click('.admin-menu [data-action="admin-go"][data-view="solicitudes"]');
  await p.click('.lp-row[data-action="usuario-abrir"][data-email="ana@x.com"]');
  await p.click('[data-action="revoke-access"][data-email="ana@x.com"]');
  await p.waitForSelector("#confirmOk", { state: "visible" });
  await p.click("#confirmOk");
  eq("quitar acceso: sale del equipo", await hasta(p, () => !(window.__sb.tablas.members || []).some(m => m.email === "ana@x.com")), true);
  eq("quitar acceso: y sus preferencias se borran", await hasta(p, () => !(window.__sb.tablas.user_prefs || []).some(f => f.email === "ana@x.com")), true);
  await p.close();
}

/* ---------- Alguien que entra por primera vez ---------- */
{
  const { p, errores, base } = await entrar("pedro@x.com", "Pedro Gómez");
  const pidio = await hasta(p, () => (window.__sb.tablas.access_requests || []).some(r => r.email === "pedro@x.com"));
  eq("alguien nuevo: queda anotado su pedido de acceso", pidio, true);
  const pedido = (await base()).access_requests.find(r => r.email === "pedro@x.com") || {};
  eq("alguien nuevo: pendiente, con su nombre", [pedido.status, pedido.name], ["pending", "Pedro Gómez"]);
  eq("alguien nuevo: no ve ningún posteo", await p.evaluate(() => document.body.innerText.includes("Reunión con la comunidad")), false);
  eq("alguien nuevo: sin un solo error", errores, []);
  await p.close();
}

await b.close();
console.log(`\n${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
