/* ======================================================================
   La app con un Supabase de mentira y datos parecidos a los reales

   Lo comparten las pruebas (barrido.mjs) y la auditoría
   (herramientas/auditoria/herramientas/): entrar con alguien, en el tamaño y el idioma
   que se pida, recorrer todas las pantallas, y medir lo que queda cortado.
   El Supabase de mentira es el mismo de app_dom_test.mjs (se saca de ahí
   en cada corrida, no se copia); la página es el index.html de verdad, o
   la que diga INDEX.
   ====================================================================== */
import { chromium } from "playwright";
import { fileURLToPath as __aRuta } from "node:url";
import fs from "node:fs";

const RAIZ = __aRuta(new URL("../..", import.meta.url));



const src = fs.readFileSync(RAIZ + "herramientas/pruebas/app_dom_test.mjs", "utf8");
const FALSO = src.slice(src.indexOf("const FALSO = `") + "const FALSO = `".length, src.indexOf("}`;\n\nconst ADMIN") + 1);
const PAGINA = "file://" + (process.env.INDEX || RAIZ + "index.html");
// La librería de Supabase se carga como script con huella (UMD, ver SUPABASE_CDN
// en index.html): acá se sirve la de mentira como script clásico que deja `supabase`.
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.3/dist/umd/supabase.js";
const FALSO_UMD = () => FALSO.replace("export function createClient", "function createClient") + "\nvar supabase = { createClient };";
// Una foto de 480x320 (JPEG gris con un rectángulo) para que las tarjetas tengan imagen real.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

export const ADMIN = "benny@team-latam.com";
// AHORA_FIJO (milisegundos): arma todos los datos con el mismo «ahora». Lo usa achicar_test, que compara dos corridas: sin
// esto, dos actividades «del mismo instante» quedaban con 1 ms de diferencia en un proceso y empatadas en el otro, y el
// empate se resolvía en otro orden (una diferencia que no era de la página).
export const hace = d => new Date((process.env.AHORA_FIJO ? +process.env.AHORA_FIJO : Date.now()) - d * 86400000).toISOString();
export const dia = d => hace(d).slice(0, 10);
export const PERS = [
  { email: ADMIN, name: "Benny Rosenthal", nickname: "benny", role: "admin" },
  { email: "ana@team-latam.com", name: "Ana Pérez", nickname: "ana", role: "member" },
  { email: "diego@team-latam.com", name: "Diego Martínez", nickname: "diego", role: "member" },
  { email: "lucia@team-latam.com", name: "Lucía Fernández Goldberg", nickname: "lucia", role: "member" },
  { email: "moshe@team-latam.com", name: "Moshe Levi", nickname: "moshe", role: "member" },
];
const per = i => ({ email: PERS[i].email, name: PERS[i].name });
const vacio = { images: [], files: [], links: [], mentions: [], liked_by: [], milestones: [], editors: [], participants: [], recurrence_skip: [], recurrence_moves: {} };
let n = 0;
export const post = (o) => {
  n++;
  const id = o.id || "p" + n;
  const sd = o.start || dia(o.d ?? 0), ed = o.end || sd;
  return { id, date: sd, start_date: sd, end_date: ed, author_name: PERS[o.a ?? 0].name, author_email: PERS[o.a ?? 0].email,
    activity_type: o.type || "visita", title: o.title, content: o.content || "", created_at: o.created || hace(o.d ?? 0),
    scopes: o.scopes || [], ...vacio, ...o.extra };
};
export const ciudad = (country, city) => ({ type: "ciudad", country, city });
export const pais = country => ({ type: "pais", country });
const POSTS = [
  post({ title: "Visita a la comunidad de Rosario", d: 2, a: 1, type: "visita", scopes: [ciudad("Argentina", "Rosario")],
    content: "Reunión con la comisión directiva, recorrida por la sede y el colegio. Se acordó un plan de trabajo para el verano.\n\nQuedó pendiente la charla con los padres.",
    extra: { start_time: "09:00:00", end_time: "17:00:00", images: ["posts/p1/img0_1.jpg", "posts/p1/img1_2.jpg"], liked_by: [ADMIN, PERS[2].email, PERS[3].email],
      participants: [per(2), per(3)], files: [{ path: "posts/p1/plan-rosario.docx", name: "Plan de viaje Rosario 2026.docx", doc: "plan", uploaded_at: hace(5) },
        { path: "posts/p1/cierre-rosario.docx", name: "Formulario de Cierre Rosario.docx", doc: "reporte", uploaded_at: hace(1) }],
      resumen: { v: 2, partes: [{ tipo: "cierre", fuente: { name: "Formulario de Cierre Rosario.docx", subidoEl: hace(1) }, lugar: "Rosario, Argentina", duracion: "",
        ejecutivo: "La visita permitió retomar el vínculo con la comisión y relevar el estado de la sede. El equipo local está motivado.",
        objetivos: [{ t: "Relevar la sede y el colegio", logrado: "si" }, { t: "Acordar el plan de verano", logrado: "si" }, { t: "Charla con los padres", logrado: "no" }],
        pasos: [{ id: "x1", t: "Mandar el plan de verano por escrito a la comisión", estado: "pendiente" }, { id: "x2", t: "Coordinar la charla con los padres para marzo", estado: "pendiente" }, { id: "x3", t: "Enviar el informe de la sede", estado: "hecho" }] }] } } }),
  post({ title: "Curso de Team Leader", d: -12, start: dia(-12), end: dia(-16), a: 0, type: "curso", scopes: [ciudad("Uruguay", "Montevideo")],
    content: "Cuarta edición del curso. Inscriptos: 18.", extra: { start_time: "09:00:00", end_time: "18:00:00", participants: [per(1), per(4)], calendar_event_id: "abc123" } }),
  post({ title: "Seminario regional de seguridad comunitaria para instituciones del Cono Sur y Brasil", d: -40, start: dia(-40), end: dia(-42), a: 2, type: "seminario",
    scopes: [{ type: "region", region: "Cono Sur" }], content: "Convocatoria abierta.", extra: { location: "Hotel Panamericano, Buenos Aires", participants: [per(0), per(1), per(2), per(3), per(4)] } }),
  post({ title: "Congreso Latinoamericano", d: -90, start: dia(-90), end: dia(-93), a: 0, type: "congreso", scopes: [{ type: "todo" }], content: "", extra: { location: "Panamá" } }),
  post({ title: "Reunión virtual con Lima", d: 5, a: 3, type: "virtual", scopes: [ciudad("Perú", "Lima")], content: "Seguimiento del plan de emergencia.", extra: { start_time: "15:00:00", end_time: "16:00:00", liked_by: [ADMIN] } }),
  post({ title: "Visita a San Pablo", d: 20, start: dia(20), end: dia(17), a: 0, type: "visita", scopes: [ciudad("Brasil", "São Paulo")], content: "Recorrida por tres instituciones. Faltó una.",
    extra: { images: ["posts/p6/img0_1.jpg"], files: [{ path: "posts/p6/plan.docx", name: "Plan de viaje SP.docx", doc: "plan", uploaded_at: hace(25) }], participants: [per(2)], last_edited_by: PERS[1].name, last_edited_by_email: PERS[1].email, last_edited_at: hace(3) } }),
  post({ title: "Visita a Santiago", d: 60, start: dia(60), end: dia(58), a: 1, type: "visita", scopes: [ciudad("Chile", "Santiago")], content: "Primera visita del año.", extra: { images: ["posts/p7/img0_1.jpg"], participants: [{ persona: "per_guypo", name: "Guypo" }] } }),
  post({ title: "Curso de primeros auxilios", d: 75, start: dia(75), end: dia(75), a: 2, type: "curso", scopes: [ciudad("Argentina", "Córdoba")], content: "", extra: { participants: [per(1)] } }),
  post({ title: "Visita a Montevideo", d: 130, start: dia(130), end: dia(128), a: 0, type: "visita", scopes: [ciudad("Uruguay", "Montevideo")], content: "Reunión con los directores.", extra: { images: ["posts/p9/img0_1.jpg"] } }),
  post({ title: "Visita a Ciudad de México", d: 200, start: dia(200), end: dia(196), a: 3, type: "visita", scopes: [ciudad("México", "Ciudad de México")], content: "Cuatro instituciones en tres días.", extra: { participants: [per(0)] } }),
  post({ title: "Shiur semanal", d: 1, a: 4, type: "rutina", scopes: [], content: "Clase de los martes, 12 personas. Hablamos del plan para las fiestas." }),
  post({ title: "Llamado con la comisión de Córdoba", d: 3, a: 1, type: "rutina", scopes: [ciudad("Argentina", "Córdoba")], content: "Llamado de 40 minutos. Piden una visita en noviembre." }),
  post({ title: "Reunión de equipo", d: 4, a: 0, type: "rutina", scopes: [], content: "Repaso de la agenda de octubre y noviembre. @ana se ocupa de Rosario.", extra: { mentions: ["ana@team-latam.com"] } }),
  post({ title: "Capacitación anual – Instituciones de Bolivia", d: -70, start: dia(-70), end: dia(-72), a: 2, type: "curso", scopes: [ciudad("Bolivia", "Santa Cruz")], content: "" }),
  post({ title: "Visita cancelada a Asunción", d: -8, start: dia(-8), end: dia(-9), a: 1, type: "visita", scopes: [ciudad("Paraguay", "Asunción")], content: "Se posterga por paro de aerolíneas.", extra: { cancelled: true, cancelled_at: hace(1), cancelled_by: ADMIN } }),
  post({ title: "Charla en Bariloche", d: 15, a: 0, type: "otro", scopes: [ciudad("Argentina", "Bariloche")], content: "Charla con jóvenes.", extra: { author_name: "Google Calendar", author_email: null, calendar_event_id: "gc_1" } }),
  post({ title: "Reunión con Diego", d: 30, a: 0, type: "otro", scopes: [], content: "", extra: { author_name: "Google Calendar", author_email: null, calendar_event_id: "gc_2" } }),
  post({ title: "Viaje Caribe 2025", d: 400, start: dia(400), end: dia(396), a: 0, type: "visita", scopes: [ciudad("Panamá", "Ciudad de Panamá"), ciudad("Costa Rica", "San José")], content: "Gira por Centroamérica." }),
  post({ title: "Visita a Rosario 2025", d: 380, start: dia(380), end: dia(378), a: 1, type: "visita", scopes: [ciudad("Argentina", "Rosario")], content: "Visita del año pasado." }),
  post({ title: "Curso de Team Leader 2025", d: 350, start: dia(350), end: dia(346), a: 0, type: "curso", scopes: [ciudad("Uruguay", "Montevideo")], content: "Tercera edición." }),
  post({ title: "Visita a Quito", d: 500, start: dia(500), end: dia(498), a: 3, type: "visita", scopes: [ciudad("Ecuador", "Quito")], content: "" }),
  post({ title: "Visita a Caracas", d: 800, start: dia(800), end: dia(797), a: 0, type: "visita", scopes: [ciudad("Venezuela", "Caracas")], content: "" }),
  // Proyectos
  post({ id: "proj1", title: "Plan de cámaras Rosario", d: 30, start: dia(30), end: dia(-60), a: 0, type: "visita", scopes: [ciudad("Argentina", "Rosario")], content: "Instalación de cámaras en la sede y el colegio.",
    extra: { is_project: true, project_status: "open", milestones: [{ id: "h1", label: "Presupuesto aprobado", date: dia(20), done: true, owners: [] }, { id: "h2", label: "Compra de equipos", date: dia(5), done: false, owners: [PERS[1].email] }, { id: "h3", label: "Instalación", date: dia(-20), done: false, owners: [] }, { id: "h4", label: "Capacitación de guardias", date: dia(-50), done: false, owners: [] }] } }),
  post({ id: "proj2", title: "Programa de becas 2026", d: 120, start: dia(120), end: dia(-120), a: 1, type: "curso", scopes: [{ type: "todo" }], content: "Becas para formación de Team Leaders.",
    extra: { is_project: true, project_status: "open", milestones: [{ id: "h5", label: "Convocatoria", date: dia(100), done: true, owners: [] }, { id: "h6", label: "Selección", date: dia(40), done: true, owners: [] }, { id: "h7", label: "Primera cohorte", date: dia(-30), done: false, owners: [] }] } }),
  post({ id: "proj3", title: "Manual de procedimientos", d: 300, start: dia(300), end: dia(150), a: 2, type: "otro", scopes: [], content: "Hecho.",
    extra: { is_project: true, project_status: "done", milestones: [{ id: "h8", label: "Borrador", date: dia(250), done: true, owners: [] }, { id: "h9", label: "Publicación", date: dia(150), done: true, owners: [] }] } }),
];
const REPLIES = [
  { id: "r1", post_id: "p1", content: "¡Excelente! ¿Pudieron ver el tema del portón?", author_name: PERS[0].name, author_email: ADMIN, created_at: hace(1) },
  { id: "r2", post_id: "p1", content: "Sí, quedó para el presupuesto de noviembre.", author_name: PERS[1].name, author_email: PERS[1].email, created_at: hace(0.9), parent_id: "r1" },
  { id: "r3", post_id: "p1", content: "Me sumo a la charla con los padres si es en marzo.", author_name: PERS[2].name, author_email: PERS[2].email, created_at: hace(0.5), liked_by: [ADMIN] },
  { id: "r4", post_id: "p6", content: "Faltó la de Campinas, la reprogramamos.", author_name: PERS[0].name, author_email: ADMIN, created_at: hace(18) },
  { id: "r5", post_id: "p2", content: "Benny Rosenthal cambió la fecha de fin.", author_name: "Sistema", author_email: ADMIN, created_at: hace(2), system: true },
].map(r => ({ scopes: [], links: [], images: [], files: [], mentions: [], liked_by: [], system: false, ...r }));

// Los gastos de ejemplo: el admin con una rendición abierta (un gasto por
// confirmar, uno con PDF en otra moneda y uno que pagó la organización), su
// rutina del mes aprobada y uno sin vincular; Ana con una rendición mandada y
// plata anotada por confirmar; Diego con un gasto observado.
const GASTOS = () => {
  const g = (o) => ({ autor: ADMIN, rendicion_id: null, fecha: null, concepto: "", tipo: null, moneda: "USD", monto: null, rendido_moneda: "USD", rendido_monto: null,
    pago: "persona", forma_pago: null, tarjeta: null, factura: true, observaciones: "", estado: "borrador", archivo: null, archivo_nombre: null,
    archivo_tipo: "image/jpeg", archivo_hash: null, lectura: null, creado_el: hace(3), tocado_el: hace(3), ...o });
  const r = (o) => ({ autor: ADMIN, post_id: null, rutina_mes: null, titulo: "", estado: "abierta", enviada_el: null, aprobada_el: null, aprobada_por: null,
    total_manual: {}, total_manual_confirmado: false, total_manual_por: null, total_manual_el: null, creada_el: hace(5), tocada_el: hace(5), ...o });
  const mes = dia(0).slice(0, 7) + "-01";
  return {
    gastos_rendiciones: [
      r({ id: "ren_mvd", post_id: "p9", titulo: "Visita a Montevideo" }),
      r({ id: "ren_rutina", rutina_mes: mes, estado: "aprobada", enviada_el: hace(2), aprobada_el: hace(1), aprobada_por: ADMIN }),
      r({ id: "ren_ana", autor: PERS[1].email, post_id: "p1", titulo: "Visita a la comunidad de Rosario", estado: "enviada", enviada_el: hace(1) }),
      r({ id: "ren_diego", autor: PERS[2].email, post_id: "p1", titulo: "Visita a la comunidad de Rosario", estado: "observada", enviada_el: hace(2) }),
    ],
    gastos: [
      g({ id: "gx1", rendicion_id: "ren_mvd", fecha: dia(130), concepto: "Taxi al aeropuerto", archivo: "gastos/gx1/comprobante_1.jpg", archivo_nombre: "IMG_20260705_101500.jpg",
        archivo_hash: "a".repeat(64), lectura: { fuente: "nombre", fecha: dia(130), concepto: "" } }),
      g({ id: "gx2", rendicion_id: "ren_mvd", fecha: dia(129), concepto: "Hotel Rambla, dos noches", tipo: "alojamiento", moneda: "UYU", monto: 12000, rendido_monto: 300,
        forma_pago: "tarjeta", tarjeta: "5555", estado: "confirmado", archivo: "gastos/gx2/comprobante_2.pdf", archivo_nombre: "Factura hotel.pdf", archivo_tipo: "application/pdf", archivo_hash: "b".repeat(64) }),
      g({ id: "gx3", rendicion_id: "ren_mvd", fecha: dia(129), concepto: "Cena con los directores", tipo: "comida", monto: 45.5, pago: "organizacion", forma_pago: "tarjeta",
        estado: "confirmado", archivo: "gastos/gx3/comprobante_3.jpg", archivo_nombre: "cena.jpg", archivo_hash: "c".repeat(64) }),
      g({ id: "gx4", rendicion_id: "ren_rutina", fecha: dia(4), concepto: "Remís a la reunión de equipo", tipo: "transporte", monto: 20, forma_pago: "efectivo",
        estado: "aprobado", archivo: "gastos/gx4/comprobante_4.jpg", archivo_nombre: "remis.jpg", archivo_hash: "d".repeat(64) }),
      g({ id: "gx5", autor: PERS[1].email, rendicion_id: "ren_ana", fecha: dia(3), concepto: "Micro a Rosario", tipo: "pasaje", moneda: "ARS", monto: 150000, rendido_monto: 150,
        forma_pago: "tarjeta", tarjeta: "5556", estado: "enviado", archivo: "gastos/gx5/comprobante_5.jpg", archivo_nombre: "micro.jpg", archivo_hash: "e".repeat(64) }),
      g({ id: "gx6", autor: PERS[1].email, rendicion_id: "ren_ana", fecha: dia(2), concepto: "Almuerzo en la sede", tipo: "comida", moneda: "ARS", monto: 20000, rendido_monto: 20,
        forma_pago: "efectivo", estado: "enviado", archivo: "gastos/gx6/comprobante_6.jpg", archivo_nombre: "almuerzo.jpg", archivo_hash: "f".repeat(64) }),
      g({ id: "gx7", autor: PERS[2].email, rendicion_id: "ren_diego", fecha: dia(2), concepto: "Cena", tipo: "comida", moneda: "ARS", monto: 30000, rendido_monto: 30,
        estado: "observado", archivo: "gastos/gx7/comprobante_7.jpg", archivo_nombre: "cena.jpg", archivo_hash: "1".repeat(64) }),
      g({ id: "gx8", fecha: dia(1), archivo: "gastos/gx8/comprobante_8.jpg", archivo_nombre: "foto.jpg", archivo_hash: "2".repeat(64) }),
    ],
    gastos_comentarios: [
      { id: "gc1", gasto_id: "gx7", autor: ADMIN, texto: "Falta la factura: ¿la podés subir de nuevo?", creado_el: hace(1) },
    ],
    // La copia a Drive (31-gastos-drive.sql), prendida y con «Registro» cargada: tres gastos de la visita a Montevideo con su estado (así las
    // pantallas muestran la tarjeta de Administración › Gastos con «Cómo va» y las marcas de cada gasto).
    gastos_drive_ajustes: [{ una: true, activo: true, activo_desde: hace(20), registro: "RegistroDeLaOrg0AbCd", cambiado_el: hace(20), cambiado_por: ADMIN }],
    gastos_drive: [
      { gasto_id: "gx1", estado: "copiado", drive_id: "ArchivoEnDriveGx1", motivo: null, intentos: 1, ultimo_intento: hace(2), copiado_el: hace(2) },
      { gasto_id: "gx2", estado: "pendiente", drive_id: null, motivo: "google", intentos: 2, ultimo_intento: hace(1), copiado_el: null },
      { gasto_id: "gx3", estado: "error", drive_id: null, motivo: "permiso", intentos: 1, ultimo_intento: hace(1), copiado_el: null },
    ],
    // Un cambio de moneda en Montevideo (etapa 4): USD 100 por UYU 3,950, ya con la comisión.
    gastos_cambios: [
      { id: "cb1", rendicion_id: "ren_mvd", autor: ADMIN, fecha: dia(130), entregado_moneda: "USD", entregado_monto: 100, recibido_moneda: "UYU", recibido_monto: 3950,
        observaciones: "Casa de cambio del aeropuerto", archivo: null, archivo_nombre: null, archivo_tipo: null, creado_el: hace(130), tocado_el: hace(130) },
    ],
    gastos_movimientos: [
      { id: "mv1", persona: ADMIN, tipo: "recibido", fecha: dia(135), moneda: "USD", monto: 500, descripcion: "Adelanto para la visita a Montevideo", estado: "confirmado",
        cargado_por: ADMIN, confirmado_por: ADMIN, confirmado_el: hace(135), creado_el: hace(135) },
      { id: "mv2", persona: PERS[1].email, tipo: "recibido", fecha: dia(5), moneda: "USD", monto: 200, descripcion: "Adelanto para Rosario", estado: "pendiente",
        cargado_por: PERS[1].email, confirmado_por: null, confirmado_el: null, creado_el: hace(5) },
    ],
  };
};
export const BASE = () => ({
  members: PERS.map((p, i) => ({ ...p, approved_at: "2025-01-10T12:00:00Z", calendar_shared: i < 3, last_seen_at: hace(i * 9) })),
  posts: POSTS, replies: REPLIES,
  access_requests: [{ email: "nueva@gmail.com", name: "Nueva Persona", status: "pending", requested_at: hace(1) }, { email: "otra@team-latam.com", name: "Otra Más", status: "pending", requested_at: hace(3) }],
  former_members: [],
  audit_log: [
    { id: "a1", type: "login", actor_email: PERS[1].email, actor_name: PERS[1].name, created_at: hace(0.2) },
    { id: "a2", type: "post_created", actor_email: PERS[1].email, actor_name: PERS[1].name, created_at: hace(2), details: { title: "Visita a la comunidad de Rosario", activity_type: "visita" } },
    { id: "a3", type: "login", actor_email: ADMIN, actor_name: PERS[0].name, created_at: hace(1) },
    { id: "a4", type: "post_edited", actor_email: PERS[1].email, actor_name: PERS[1].name, created_at: hace(3), details: { title: "Visita a San Pablo" } },
    { id: "a5", type: "login", actor_email: PERS[2].email, actor_name: PERS[2].name, created_at: hace(1.5) },
  ],
  app_config: [{ key: "preferences", value: { activityTypes: [
    { key: "visita", label: "Visita", icon: "🧳", calendarSync: true, docs: [{ id: "plan", label: "Plan de viaje" }, { id: "reporte", label: "Reporte" }, { id: "memoria", label: "Memoria" }, { id: "otro", label: "Otro", opcional: true }] },
    { key: "curso", label: "Curso", icon: "📘", calendarSync: true, docs: [{ id: "programa", label: "Programa" }, { id: "lista", label: "Lista de asistentes" }] },
    { key: "seminario", label: "Seminario", icon: "🎤", calendarSync: true, docs: [{ id: "programa", label: "Programa" }] },
    { key: "congreso", label: "Congreso", icon: "🏛️", calendarSync: true, docs: [] },
    { key: "virtual", label: "Virtual", icon: "💻", calendarSync: true, docs: [] },
    { key: "otro", label: "Otro", icon: "✨", calendarSync: true, docs: [] },
  ], gastos: { prendido: true } } }],
  user_prefs: [],
  // Gastos y rendiciones (27-gastos.sql), prendidos para los admins. Todo inventado.
  ...GASTOS(),
  // Personas sin cuenta (18-personas.sql): una en un evento y una sola.
  personas: [{ id: "per_guypo", name: "Guypo", email: null, note: "Coordinador local en Santiago", created_by: ADMIN, created_at: hace(30) },
    { id: "per_dario", name: "Darío", email: "dario@x.com", note: null, created_by: PERS[1].email, created_at: hace(8) },
    // La Agenda (19-agenda.sql): gente inventada, con teléfonos de mentira.
    { id: "per_rab1", name: "Shlomo Rabinovich", email: null, note: null, telefonos: [{ n: "+54 9 341 555 0101", wa: true }], idiomas: ["es", "he"], lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "per_rab2", name: "Tzvi Goldman", email: "tzvi@ejemplo.org", note: "Atiende de 9 a 13", telefonos: [{ n: "+54 9 11 5555 0102", wa: true }, { n: "+54 11 4444 0103", wa: false }], idiomas: ["es"], lista: "lista1", created_by: ADMIN, created_at: hace(5),
      tocado_por: PERS[1].email, tocado_el: hace(2) },
    { id: "per_pres", name: "Daniel Kohan", email: null, note: null, telefonos: [{ n: "+54 9 341 555 0104", wa: true }], idiomas: [], lista: null, created_by: PERS[1].email, created_at: hace(3) },
    { id: "per_rab3", name: "Menachem Levy", email: null, note: null, telefonos: [{ n: "+598 99 555 105", wa: true }], idiomas: [], lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    // Gente de un lugar, sin institución (20-contactos-por-lugar.sql).
    { id: "per_julia", name: "Julia Ficción", email: null, note: null, telefonos: [{ n: "+55 11 5555 1099", wa: true }], idiomas: ["pt"], lista: null, created_by: ADMIN, created_at: hace(1) },
    { id: "per_dana", name: "Dana Bergman", email: null, note: null, telefonos: [{ n: "+56 9 5555 0101", wa: true }], idiomas: ["es", "en"], lista: null, created_by: PERS[1].email, created_at: hace(1) }],
  agenda_listas: [{ id: "lista1", name: "Directorio de prueba", created_by: ADMIN, created_at: hace(5) }],
  instituciones: [
    { id: "ins_ros", name: "Beit Jabad Rosario", country: "Argentina", city: "Rosario", address: "Calle Falsa 123", tipo: "Centro Comunitario", estado: "activa", nota: null, lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "ins_ba1", name: "Jabad Central", country: "Argentina", city: "Buenos Aires", address: "Avenida Siempreviva 742", tipo: "Centro Comunitario", estado: "activa", nota: null, lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "ins_ba2", name: "Beit Jabad Belgrano", country: "Argentina", city: "Buenos Aires", address: null, tipo: "Sinagoga", estado: "cerrada", nota: "Cerró en 2025", lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "ins_bar", name: "Beit Jabad Bariloche", country: "Argentina", city: "Bariloche", address: "Calle del Lago 9", tipo: "Jabad para Israelíes", estado: "temporada", nota: null, lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "ins_mvd", name: "Jabad Uruguay", country: "Uruguay", city: "Montevideo", address: "Rambla 100", tipo: "Centro Comunitario", estado: "activa", nota: null, lista: "lista1", created_by: ADMIN, created_at: hace(5) },
    { id: "ins_cba", name: "Centro Juvenil Córdoba", country: "Argentina", city: "Córdoba", address: null, tipo: "Centro Juvenil", estado: "activa", nota: null, lista: null, created_by: PERS[1].email, created_at: hace(2) },
  ],
  contactos: [
    { id: "con1", institucion: "ins_ros", persona: "per_rab1", cargo: "Rab a cargo", orden: 0, created_at: hace(5) },
    { id: "con2", institucion: "ins_ros", persona: "per_pres", cargo: "Presidente", orden: 1, created_at: hace(3) },
    { id: "con3", institucion: "ins_ba1", persona: "per_rab2", cargo: "Rab a cargo", orden: 0, created_at: hace(5) },
    { id: "con4", institucion: "ins_ba2", persona: "per_rab2", cargo: "Rab a cargo", orden: 0, created_at: hace(5) },
    { id: "con5", institucion: "ins_bar", persona: "per_rab1", cargo: "Rab a cargo", orden: 0, created_at: hace(5) },
    { id: "con6", institucion: "ins_mvd", persona: "per_rab3", cargo: "Rab a cargo", orden: 0, created_at: hace(5) },
    { id: "con7", institucion: null, nivel: "pais", country: "Brasil", city: null, zona: null, persona: "per_julia", cargo: "R Hadraja", orden: 0, created_at: hace(1) },
    { id: "con8", institucion: null, nivel: "latam", country: null, city: null, zona: null, persona: "per_julia", cargo: "Directora", orden: 0, created_at: hace(1) },
    { id: "con9", institucion: null, nivel: "region", country: null, city: null, zona: "sur", persona: "per_dana", cargo: "R KM", orden: 0, created_at: hace(1) },
    { id: "con10", institucion: null, nivel: "ciudad", country: "Argentina", city: "Rosario", zona: null, persona: "per_pres", cargo: "Presidente de la comunidad", orden: 0, created_at: hace(1) },
  ],
});

// Abre el navegador (uno para toda la corrida). Con `utf8: true` arranca en un
// idioma de sistema UTF-8: sin él (LANG vacío, como en este sandbox) Chromium
// llama «download» a cualquier archivo cuyo nombre tenga una letra que no sea
// ASCII (ñ, tildes, hebreo), y no se puede probar el nombre de lo que se baja.
export const abrirNavegador = ({ utf8 = false } = {}) =>
  chromium.launch(utf8 ? { env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } } : {});
// Entra a la app con quien se le diga. `base` reemplaza los datos (por
// ejemplo, los variados de herramientas/auditoria/herramientas/datos.mjs).
// Opciones: `cpu` = cuántas veces más lento el procesador (4 = un celular medio; la auditoría mide la carga así),
// `iniciar` = un texto de JS que corre en la página ANTES de que cargue (para medir desde el primer instante) y
// `pagina` = otra dirección para la página (por ejemplo, servida por http: desde un archivo local un navegador
// no deja crear trabajadores, y el lector de comprobantes corre en uno; ver lector_test.mjs), `ua` = el «user agent» del teléfono que se imita (iPhone o Android: la app
// elige según eso cómo se suben los comprobantes) y `escala` = los píxeles por punto de la pantalla (2 o 3 en los celulares; 1 por defecto).
export async function entrar(b, email, nombre, { viewport, dark, lang, sinSesion, base: otra, query = "", falla, cpu, iniciar, pagina, ua, escala } = {}) {
  const base = otra || BASE();
  const p = await b.newPage({ viewport: viewport || { width: 1440, height: 900 }, colorScheme: dark ? "dark" : "light", deviceScaleFactor: escala || 1, userAgent: ua || undefined, hasTouch: !!(viewport && viewport.width < 800), isMobile: !!(viewport && viewport.width < 800) });
  const errores = [];
  p.on("pageerror", e => errores.push(String(e)));
  p.on("console", m => { if(m.type() === "error" && !/ERR_|Failed to load resource|Failed to fetch/.test(m.text())) errores.push(m.text()); });
  const local = pagina ? new URL(pagina).origin : null;
  await p.route(/^https?:\/\//, ruta => {
    const u = ruta.request().url();
    if (local && u.startsWith(local + "/")) return ruta.continue();
    if (u === CDN) return ruta.fulfill({ contentType: "application/javascript", body: FALSO_UMD() });
    if (/\/storage\/v1\/object\/sign\//.test(u)) return ruta.fulfill({ contentType: "image/png", body: PNG });
    if (u.includes("/functions/v1/calendario")) return ruta.fulfill({ contentType: "application/json", body: JSON.stringify({ estado: 200, cuerpo: { items: [] } }) });
    if (/googleapis\.com\/calendar\//.test(u)) return ruta.fulfill({ contentType: "application/json", body: JSON.stringify({ items: [] }) });
    return ruta.abort();
  });
  await p.addInitScript(([base, sesion, lang, dark, falla]) => {
    window.__sb = { tablas: base, sesion, oyentes: [], rpc: [], escrituras: [], subidas: [], borradas: [], logins: [], canales: 0 };
    if(falla) window.__sb[falla] = true;
    window.__pruebasSinIntegridad = true;   // la librería de mentira no es la de verdad: su huella no cuadra (ver supabase_integridad_test)
    try { if (lang) localStorage.setItem("ra_lang", lang); if (dark) localStorage.setItem("ra_theme", "dark"); } catch (e) {}
  }, [base, sinSesion ? null : { user: { id: "uuid-" + email, email, user_metadata: { full_name: nombre } } }, lang || "", !!dark, falla || ""]);
  if(cpu && cpu > 1){ const cdp = await p.context().newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu }); }
  if(iniciar) await p.addInitScript(iniciar);
  // Esperas inteligentes (24/11/2026). Dormir a ciegas era más de la mitad del tiempo de toda la suite: las pruebas esperan
  // «un rato» para que la app termine de dibujar. Ahora la página lleva la cuenta de lo que la app tiene en marcha (temporizadores
  // de hasta 2 s, pedidos, animaciones que terminan y cambios en la página) y cada espera se corta apenas no hay nada, sin pasarse
  // nunca de lo que dormía antes. Con el procesador frenado (`cpu`) o sin sesión se mantiene la espera fija de siempre, y
  // PAUSA_FIJA=1 la devuelve para todo (por si una prueba nueva depende del tiempo).
  const quieta = !cpu && !sinSesion && !process.env.PAUSA_FIJA;
  if(quieta){
    await p.addInitScript(() => {
      if(window.__q) return;
      const q = window.__q = { timers: new Set(), fetches: 0, mut: performance.now() };
      const st = window.setTimeout, ct = window.clearTimeout;
      window.setTimeout = function(fn, ms, ...a){
        if(typeof fn !== "function" || (Number(ms) || 0) > 2000) return st.call(this, fn, ms, ...a);
        const id = st.call(this, function(...x){ q.timers.delete(id); return fn.apply(this, x); }, ms, ...a);
        q.timers.add(id); return id;
      };
      window.clearTimeout = function(id){ q.timers.delete(id); return ct.call(this, id); };
      const f = window.fetch;
      window.fetch = function(...a){ q.fetches++; const r = f.apply(this, a); const fin = () => { q.fetches--; q.mut = performance.now(); }; r.then(fin, fin); return r; };
      new MutationObserver(() => { q.mut = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const fija = p.waitForTimeout.bind(p);
    p.dormir = fija;                                  // dormir de verdad (para lo que mide tiempo real, como esperar a que un desplazamiento se detenga)
    p.waitForTimeout = async ms => {
      if(!(ms <= 1500)) return fija(ms);              // una espera larga espera algo largo: se respeta
      try{
        await p.waitForFunction(([quieto]) => { const q = window.__q; if(!q) return true;
          const animando = document.getAnimations().some(a => a.playState === "running" && Number.isFinite(a.effect && a.effect.getComputedTiming().endTime));
          return q.timers.size === 0 && q.fetches === 0 && !animando && performance.now() - q.mut >= quieto; }, [Math.min(60, ms)], { timeout: ms, polling: 25 });
      }catch(e){ /* se acabó el tiempo de siempre: se sigue */ }
    };
  }
  await p.goto((pagina || PAGINA) + query);
  if(quieta) await p.waitForFunction(() => document.querySelector("#viewRoot") && document.querySelector("#viewRoot").children.length > 0, null, { timeout: 15000, polling: 25 }), await p.waitForTimeout(400);
  else { p.dormir = ms => p.waitForTimeout(ms); await p.waitForTimeout(1200); }
  return { p, errores };
}

export const click = async (p, sel) => { try { await p.click(sel, { timeout: 2500 }); return true; } catch (e) { return false; } };
export const tab = async (p, v) => {
  const ok = await p.evaluate(v => { const b = document.querySelector(`nav.tabs button[data-view="${v}"]`); if (b && b.offsetParent) { b.click(); return true; }
    const m = document.querySelector(`.bn-item[data-view="${v}"]`); if (m && m.offsetParent) { m.click(); return true; }
    const mas = document.querySelector('.bn-item[data-action="toggle-more-menu"]'); if (mas) { mas.click(); } return false; }, v);
  if (!ok) { await p.waitForTimeout(250); await p.evaluate(v => { const h = document.querySelector(`.bn-sheet-item[data-view="${v}"]`); h && h.click(); }, v); }
  await p.waitForTimeout(350);
};
export const admin = async (p, view, key) => {
  await p.evaluate(([view, key]) => { const b = document.querySelector(`.admin-menu [data-action="admin-go"][data-view="${view}"]${key ? `[data-key="${key}"]` : ""}`); b && b.click(); }, [view, key || ""]);
  await p.waitForTimeout(400);
};
export const irAdmin = async p => { await click(p, '[data-action="toggle-user-menu"]'); await click(p, '.user-menu [data-action="goto-view"][data-view="admin"]'); await p.waitForTimeout(400); };



// Mide, en el estado actual, todo lo que queda cortado.
export async function revisarRecortes(p, estado){
  await p.keyboard.press("Shift");
  return p.evaluate(async (estado) => {
    const vw = document.documentElement.clientWidth;
    const fallas = [];
    const visible = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const nombre = e => (e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : "") + (e.dataset.action ? "[" + e.dataset.action + "]" : "")).slice(0, 70);
    // Los ancestros que recortan, y si es un carrusel a propósito.
    const recortes = e => {
      const out = [];
      for(let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement){
        const cs = getComputedStyle(a);
        if(cs.overflowX !== "visible" || cs.overflowY !== "visible" || cs.contain.includes("paint") || cs.clipPath !== "none"){
          // Un carrusel a propósito: se desliza de costado. Las filas de arriba
          // de la semana del Calendario (.cal-grid-row) no tienen barra, pero
          // se mueven junto con la grilla: lo de los días de más allá está
          // corrido, no cortado.
          const carruselX = (/auto|scroll/.test(cs.overflowX) || a.classList.contains("cal-grid-row")) && a.scrollWidth > a.clientWidth + 1;
          const scrollY = /auto|scroll/.test(cs.overflowY) && a.scrollHeight > a.clientHeight + 1;
          out.push({ a, r: a.getBoundingClientRect(), cs, carruselX, scrollY, bl: parseFloat(cs.borderLeftWidth) || 0, br: parseFloat(cs.borderRightWidth) || 0, bt: parseFloat(cs.borderTopWidth) || 0, bb: parseFloat(cs.borderBottomWidth) || 0 });
          if(carruselX) break;
        }
        if(cs.position === "fixed") break;
      }
      return out;
    };
    const controles = [...document.querySelectorAll("input:not([type=hidden]), select, textarea, button, [role=button], a[href], summary, .scope-chip, .chip")].filter(visible);
    for(const e of controles){
      const r = e.getBoundingClientRect();
      // 1) El control mismo, cortado a lo ancho (por un recorte que no es un carrusel) o fuera de la pantalla.
      for(const c of recortes(e)){
        if(c.carruselX) continue;
        const izq = c.r.left + c.bl, der = c.r.right - c.br;
        if(r.left < izq - 1 || r.right > der + 1){ fallas.push({ tipo: "control cortado a lo ancho", el: nombre(e), por: nombre(c.a), px: Math.round(Math.max(izq - r.left, r.right - der)) }); break; }
      }
      if(document.documentElement.scrollWidth <= vw + 1 && !recortes(e).some(c => c.carruselX) && getComputedStyle(e).position !== "fixed" && (r.right > vw + 1 || r.left < -1)) fallas.push({ tipo: "fuera de la pantalla", el: nombre(e), px: Math.round(Math.max(r.right - vw, -r.left)) });
    }
    // 2) El anillo de foco de cada campo de texto y de cada select.
    const campos = [...document.querySelectorAll("input:not([type=hidden]):not([type=file]), select, textarea, button, a[href], summary, [tabindex='0']")].filter(visible).filter(e => !e.disabled);
    for(const e of campos){
      const r0 = e.getBoundingClientRect();
      e.focus({ preventScroll: true });
      if(!e.matches(":focus-visible")){ e.blur(); continue; }
      const cs = getComputedStyle(e);
      let ext = 0;
      if(cs.outlineStyle !== "none") ext = Math.max(ext, (parseFloat(cs.outlineWidth) || 0) + (parseFloat(cs.outlineOffset) || 0));
      const bs = cs.boxShadow;
      if(bs && bs !== "none"){ const m = [...bs.matchAll(/(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?![^,]*inset)/g)]; m.forEach(x => { ext = Math.max(ext, Math.abs(+x[1]) + (+x[3]) + (+x[4])); }); }
      e.blur();
      if(ext <= 0) continue;
      for(const c of recortes(e)){
        if(c.carruselX) continue;
        const izq = c.r.left + c.bl, der = c.r.right - c.br, arr = c.r.top + c.bt, aba = c.r.bottom - c.bb;
        const cortaX = r0.left - ext < izq - 0.5 || r0.right + ext > der + 0.5;
        // A lo alto solo si el campo entero se ve (si está a medio desplazar, es normal).
        const enteroY = r0.top >= arr && r0.bottom <= aba;
        const cortaY = enteroY && (r0.top - ext < arr - 0.5 || r0.bottom + ext > aba + 0.5);
        if(cortaX || cortaY){ fallas.push({ tipo: "anillo de foco cortado" + (cortaX ? " (costado)" : " (arriba/abajo)"), el: nombre(e), por: nombre(c.a), ext }); break; }
      }
    }
    // 3) Una caja que se desplaza hacia abajo y, sin querer, también de costado (30/11/2026). Lo de arriba la tomaba por un
    //    carrusel y la dejaba pasar: así se escapó la ventana del gasto en el iPhone (los rótulos cortados a la izquierda).
    //    Un carrusel de verdad se desplaza solo de costado; la grilla de la semana del Calendario, para los dos lados a propósito.
    for(const a of document.querySelectorAll("body *")){
      if(a.scrollWidth <= a.clientWidth + 1 || a.scrollHeight <= a.clientHeight + 1 || !visible(a) || a.matches(".cal-grid-body")) continue;
      const cs = getComputedStyle(a);
      if(/auto|scroll/.test(cs.overflowX) && /auto|scroll/.test(cs.overflowY)) fallas.push({ tipo: "se desplaza hacia abajo y también se corre de costado", el: nombre(a), px: a.scrollWidth - a.clientWidth });
    }
    if(document.documentElement.scrollWidth > vw + 1){
      // Quién la estira: lo que asoma por fuera del contenido (#viewRoot),
      // a la izquierda o a la derecha, sin contar lo fijo ni lo que está
      // dentro de un carrusel. Se nombra lo más chico (las hojas).
      const vr = (document.getElementById("viewRoot") || document.body).getBoundingClientRect();
      const fijo = e => { for(let a = e; a && a !== document.body; a = a.parentElement){ if(getComputedStyle(a).position === "fixed") return true; } return false; };
      const asoman = [...document.querySelectorAll("body *")].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && (r.left < vr.left - 2 || r.right > vr.right + 2) && !fijo(e) && !e.closest(".skip-link") && !recortes(e).some(c => c.carruselX);
      });
      const hojas = asoman.filter(e => !asoman.some(o => o !== e && e.contains(o)));
      fallas.push({ tipo: "la página entera se corre de costado", px: document.documentElement.scrollWidth - vw,
        el: hojas.slice(0, 3).map(e => nombre(e) + " «" + (e.textContent || "").trim().slice(0, 40) + "»").join(" ; ") });
    }
    return fallas.map(f => ({ estado, ...f }));
  }, estado);
}
// Recorre la app entera: el Inicio, las dos ventanas de cargar, editar
// un evento, responder, los filtros, cada vista del Calendario, Países y
// la ficha de un país, Proyectos, Reportes (y sus filtros y Comparar), cada
// sección de Administración, las fichas y Mis preferencias. En cada
// parada llama a `paso(p, nombre)`: ahí se mide lo que se quiera.
export const cerrar = async p => { for(let i = 0; i < 3; i++){ await p.keyboard.press("Escape"); await p.waitForTimeout(120); } };
// Brújula (Administración › Brújula, desde el 23/11/2026): el catálogo sale de la base y quién tiene acceso se lee de Drive por la función
// `brujula`. Acá las dos cosas de mentira, con gente inventada (@example.org), para que los recorridos también pasen por esa pantalla
// (la auditoría del 24/11/2026 encontró que ningún recorrido la visitaba: ni recortes, ni nombres para el lector, ni letra mínima, ni oscuro).
const BJ = { c1: "CarpetaUnoAbCdEf", c2: "CarpetaDosGhIjKl", pl1: "PlanillaUnoAbCdEf", pl2: "PlanillaDosGhIjKl" };
export async function brujulaDeMentira(p){
  await p.evaluate(BJ => { const t = window.__sb.tablas, ya = "2026-11-01T00:00:00Z";
    t.brujula_carpetas = [{ id: BJ.c1, nombre: "Brújula Cloud", nombre_drive: "Brújula Cloud", orden: 1, activa: true, planillas: [BJ.pl1], creada: ya, creada_por: "benny@team-latam.com" },
      { id: BJ.c2, nombre: "CARE", nombre_drive: "CARE", orden: 2, activa: true, planillas: [BJ.pl1, BJ.pl2], creada: ya, creada_por: "benny@team-latam.com" }];
    t.brujula_planillas = [{ id: BJ.pl1, nombre: "Users grande", orden: 1 }, { id: BJ.pl2, nombre: "Users CARE", orden: 2 }];
    t.brujula_paquetes = [{ id: "paq-todo", nombre: "Todo Brújula", orden: 1 }];
    t.brujula_paquete_carpetas = [{ id: "pc1", paquete: "paq-todo", carpeta: BJ.c1 }, { id: "pc2", paquete: "paq-todo", carpeta: BJ.c2 }]; }, BJ);
  const persona = (correo, nombre, o = {}) => ({ correo, nombre, idioma: "Español", comunidad: "", carpetas: {}, permisos: {}, editor: false, planillas: [], pendiente: false, error: "", ...o });
  const leido = () => ({ leido: new Date().toISOString(),
    carpetas: [{ id: BJ.c1, nombre: "Brújula Cloud", orden: 1, activa: true, planillas: [BJ.pl1], estado: "ok", personas: 3 }, { id: BJ.c2, nombre: "CARE", orden: 2, activa: true, planillas: [BJ.pl1, BJ.pl2], estado: "ok", personas: 1 }],
    planillas: [{ id: BJ.pl1, nombre: "Users grande", orden: 1, estado: "ok", filas: 3, pendientes: 2 }, { id: BJ.pl2, nombre: "Users CARE", orden: 2, estado: "ok", filas: 0, pendientes: 0 }],
    personas: [
      persona("valeria@example.org", "Valeria Montes", { comunidad: "Buenos Aires", carpetas: { [BJ.c1]: "reader", [BJ.c2]: "reader" }, permisos: { [BJ.c1]: "pv1", [BJ.c2]: "pv2" }, planillas: [{ planilla: BJ.pl1, fila: 2, enviado: true }] }),
      persona("camila@example.org", "Camila Ortega", { carpetas: { [BJ.c1]: "reader" }, permisos: { [BJ.c1]: "pc1" } }),
      persona("hannah@example.org", "Hannah Cole", { idioma: "Inglés", pendiente: true, planillas: [{ planilla: BJ.pl1, fila: 3, enviado: false }] }),
      persona("joaquin@example.org", "Joaquín Salas", { pendiente: true, error: "Error: no se pudo compartir", planillas: [{ planilla: BJ.pl1, fila: 4, enviado: false }] }),
      persona("equipo@example.org", "Equipo", { carpetas: { [BJ.c1]: "writer" }, permisos: { [BJ.c1]: "pq1" }, editor: true })] });
  await p.route(/\/functions\/v1\/brujula/, ruta => {
    const cuerpo = JSON.parse(ruta.request().postData() || "{}");
    return ruta.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cuerpo.accion === "leer" ? leido() : {}) });
  });
}
export async function recorrerApp(p, paso){
  await paso(p, ("Inicio"));
  for(const [n, sel, sub] of [["Nuevo evento", '#fabMain', '[data-action="new-evento"]'], ["Nueva rutina", '#fabMain', '[data-action="new-rutina"]']]){
    await click(p, sel); await click(p, sub); await p.waitForTimeout(500);
    await paso(p, (n));
    // desplazar el formulario hasta abajo, por si lo de abajo se corta
    await p.evaluate(() => document.querySelectorAll(".modal, .modal-body, [role=dialog]").forEach(m => { m.scrollTop = m.scrollHeight; }));
    await p.waitForTimeout(150); await paso(p, (n + " (abajo)"));
    await cerrar(p);
  }
  if(await click(p, '.post[data-post-id="p1"] [data-action="toggle-post-menu"]')){ await click(p, '.post[data-post-id="p1"] [data-action="edit-post"]'); await p.waitForTimeout(600); await paso(p, ("Editar evento")); await cerrar(p); }
  if(await click(p, '.post[data-post-id="p1"] [data-action="toggle-reply"], .post[data-post-id="p1"] [data-action="toggle-thread"]')){ await p.waitForTimeout(300); await paso(p, ("Responder")); }
  if(await click(p, '#fbFiltros')){ await p.waitForTimeout(300); await paso(p, ("Filtros"));
    if(await click(p, '.fp-item[data-cat="lugar"]')){ await p.waitForTimeout(250); await paso(p, ("Filtros: lugar")); }
    await cerrar(p); }
  await tab(p, "calendario"); await p.waitForTimeout(400); await paso(p, ("Calendario mes"));
  for(const v of ["semana", "agenda", "anio", "dia"]){
    if(await click(p, '[data-action="toggle-cal-view"]')){ await click(p, `[data-action="cal-subview"][data-key="${v}"]`); await p.waitForTimeout(300); await paso(p, ("Calendario " + v)); }
  }
  if(await click(p, '[data-action="cal-ir-abrir"]')){ await p.waitForTimeout(200); await paso(p, ("Ir a una fecha")); await cerrar(p); }
  await tab(p, "paises"); await p.waitForTimeout(400); await paso(p, ("Países"));
  if(await click(p, '[data-action="drill-country"]')){ await p.waitForTimeout(500); await paso(p, ("Ficha país")); }
  // La Agenda (8/10/2026): la ficha de una ciudad con sus contactos, y la
  // ventana con cada una de sus vistas. En el celular, la tarjeta de
  // contactos viene plegada: se abre para medirla.
  // Con un clic de la página: en el celular la tarjeta «Ciudades» viene plegada y el botón no se ve.
  if(await p.evaluate(() => { const b = document.querySelector('[data-action="drill-city"][data-city="Rosario"]'); if(b) b.click(); return !!b; })){ await p.waitForTimeout(500);
    await p.evaluate(() => { const b = document.querySelector('.fl-pliegue[data-que="contactos"][aria-expanded="false"]'); if(b && b.offsetParent) b.click(); }); await p.waitForTimeout(200);
    await paso(p, ("Ficha ciudad")); }
  await tab(p, "paises"); await p.waitForTimeout(300);
  if(await click(p, '.paises-agenda')){ await p.waitForTimeout(400); await paso(p, ("Agenda"));
    if(await click(p, '.ag-fila [data-action="agenda-ver-persona"]')){ await p.waitForTimeout(300); await paso(p, ("Agenda: persona")); await click(p, '[data-action="agenda-volver"]'); await p.waitForTimeout(200); }
    if(await click(p, '.ag-fila [data-action="agenda-ver-inst"]')){ await p.waitForTimeout(300); await paso(p, ("Agenda: institución")); await click(p, '[data-action="agenda-volver"]'); await p.waitForTimeout(200); }
    if(await click(p, '.ag-cab [data-action="agenda-sumar"]')){ await p.waitForTimeout(300); await paso(p, ("Agenda: sumar"));
      if(await click(p, '[data-action="agenda-inst-nueva"]')){ await p.waitForTimeout(300); await paso(p, ("Agenda: otra institución")); } }
    await cerrar(p); }
  await tab(p, "proyectos"); await p.waitForTimeout(400); await paso(p, ("Proyectos"));
  if(await click(p, '[data-action="project-open"]')){ await p.waitForTimeout(400); await paso(p, ("Proyecto abierto")); await cerrar(p); }
  await tab(p, "reportes"); await p.waitForTimeout(500); await paso(p, ("Reportes"));
  if(await click(p, '[data-action="reporte-filtros"]')){ await p.waitForTimeout(200); await paso(p, ("Reportes filtros")); await cerrar(p); }
  if(await click(p, '[data-action="reporte-modo"][data-key="comparar"]')){ await p.waitForTimeout(300); await paso(p, ("Reportes comparar")); }
  await irAdmin(p);
  for(const [v, k] of [["admin"], ["solicitudes", "usuarios"], ["auditoria"], ["preferencias", "tipos"], ["preferencias", "avanzado"], ["preferencias", "zonas"], ["preferencias", "lugares"], ["preferencias", "adjuntos"], ["preferencias", "calendar"], ["preferencias", "copia"], ["preferencias", "correos"], ["preferencias", "agenda"], ["preferencias", "gastos"], ["preferencias", "problemas"]]){
    await p.evaluate(([v, k]) => { const b = document.querySelector(`[data-action="admin-go"][data-view="${v}"]${k ? `[data-key="${k}"]` : ""}`); b && b.click(); }, [v, k || ""]);
    await p.waitForTimeout(350); await paso(p, ("Admin " + (k || v)));
  }
  // Brújula: la lista de personas, las carpetas, el formulario de invitar y la ficha de una persona.
  await brujulaDeMentira(p);
  await p.evaluate(() => { const b = document.querySelector('[data-action="admin-go"][data-view="preferencias"][data-key="brujula"]'); b && b.click(); });
  await p.waitForTimeout(700); await paso(p, ("Admin brujula"));
  if(await click(p, '[data-action="bj-tab"][data-key="carpetas"]')){ await p.waitForTimeout(350); await paso(p, ("Admin brujula: carpetas")); await click(p, '[data-action="bj-tab"][data-key="personas"]'); await p.waitForTimeout(250); }
  if(await click(p, '[data-action="bj-invitar-abrir"]')){ await p.waitForTimeout(350); await paso(p, ("Admin brujula: invitar")); await click(p, '[data-action="bj-volver"]'); await p.waitForTimeout(250); }
  if(await click(p, '.bj-fila:not(.bj-cab) [data-action="bj-persona"]')){ await p.waitForTimeout(350); await paso(p, ("Admin brujula: una persona")); await click(p, '[data-action="bj-volver"]'); await p.waitForTimeout(250); }
  // Volver a Personas: el recorrido de arriba termina en otra sección, y sin
  // esto la «ficha persona» (hasta el 7/10/2026) era la copia de seguridad.
  const personas = () => p.evaluate(() => { const b = document.querySelector('[data-action="admin-go"][data-view="solicitudes"][data-key="usuarios"]'); b && b.click(); }).then(() => p.waitForTimeout(350));
  await personas();
  await p.evaluate(() => { const b = document.querySelector('.lp-row[data-action="usuario-abrir"]'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Admin ficha persona"));
  await personas();
  await p.evaluate(() => { const b = document.querySelector('[data-action="acceso-section"][data-key="sincuenta"]'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Admin sin cuenta"));
  await p.evaluate(() => { const b = document.querySelector('.lp-row[data-action="persona-abrir"]'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Admin ficha sin cuenta"));
  await p.evaluate(() => { const b = document.querySelector('[data-action="admin-go"][data-view="preferencias"][data-key="tipos"]'); b && b.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('[data-action="tipo-abrir"], .lp-row'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Admin ficha tipo"));
  await p.evaluate(() => { const b = document.querySelector('.user-menu [data-action="goto-view"][data-view="configuracion"], [data-action="goto-view"][data-view="configuracion"]'); b && b.click(); });
  await click(p, '[data-action="toggle-user-menu"]'); await p.evaluate(() => { const b = document.querySelector('.user-menu [data-view="configuracion"]'); b && b.click(); }); await p.waitForTimeout(400); await paso(p, ("Mis preferencias"));
  // Gastos (en el menú de arriba desde el 19/11): las rendiciones, una abierta con la ventana de un gasto, la cuenta y lo que hay para aprobar.
  if(await p.evaluate(() => { const b = document.querySelector('#tabs button[data-view="gastos"]:not([hidden])'); if(b) b.click(); return !!b; })){
    await p.waitForTimeout(400); await paso(p, ("Gastos"));
    await click(p, '[data-action="gastos-grupo"][data-id="ren_mvd"]');
    if(await click(p, '[data-action="gastos-abrir-rendicion"][data-id="ren_mvd"]')){ await p.waitForTimeout(300); await paso(p, ("Gastos: rendición"));
      if(await click(p, '[data-action="gasto-abrir"][data-id="gx2"]')){ await p.waitForTimeout(300); await paso(p, ("Gastos: un gasto")); await cerrar(p); }
      if(await click(p, '[data-action="gastos-lista-abrir"]')){ await p.waitForTimeout(300); await paso(p, ("Gastos: revisar en lista")); await click(p, '[data-action="gastos-lista-cerrar"]'); await p.waitForTimeout(200); } }
    await p.evaluate(() => { const b = document.querySelector('[data-action="gastos-seccion"][data-key="cuenta"]'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Gastos: cuenta"));
    await p.evaluate(() => { const b = document.querySelector('[data-action="gastos-seccion"][data-key="aprobar"]'); b && b.click(); }); await p.waitForTimeout(300); await paso(p, ("Gastos: para aprobar"));
  }
}
