/* ======================================================================
   La copia de los comprobantes de Gastos a Drive (supabase/functions/_compartido/gastos_drive.mjs):
   cómo se llaman las carpetas y el archivo, a qué carpeta va cada uno, y que se use lo que ya
   existe y se cree solo lo que falta. Todo contra un Drive de mentira (que sabe listar,
   crear carpetas y subir archivos) y con nombres inventados.
   ====================================================================== */
import {
  limpiarNombre, nombreDeMes, nombreDelViaje, nombreDelArchivo, planDeDestino, motivoDe, normalizar, sinPrefijoComun, unirDestinos,
  carpetasDe, buscarOCrearCarpeta, subirComprobante, comprobarCarpeta, copiarComprobante, recorrerRuta, MESES,
} from "../_compartido/gastos_drive.mjs";
import { drive, REGISTRO, OTRA_RAIZ, CARPETA } from "./_drive_de_mentira.mjs";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

/* ---------- Nombres ---------- */
eq("limpiar: las barras y los dos puntos no van", limpiarNombre("a/b\\c:d*e?f\"g<h>i|j"), "a b c d e f g h i j");
eq("limpiar: espacios de más y de los costados", limpiarNombre("   Taxi   al   aeropuerto  "), "Taxi al aeropuerto");
eq("limpiar: saltos de línea y tabulaciones", limpiarNombre("uno\ndos\ttres"), "uno dos tres");
eq("limpiar: vacío, solo espacios o ausente es «Sin nombre»", [limpiarNombre(""), limpiarNombre("   "), limpiarNombre(null), limpiarNombre(undefined), limpiarNombre("///")], ["Sin nombre", "Sin nombre", "Sin nombre", "Sin nombre", "Sin nombre"]);
eq("limpiar: las tildes se conservan", limpiarNombre("São Paulo, Neuquén"), "São Paulo, Neuquén");
eq("limpiar: una «e» con tilde armada con dos signos queda como una sola letra", limpiarNombre("Café").length, 4);
eq("limpiar: se corta al largo pedido, sin espacio al final", limpiarNombre("abcde fghij", 6), "abcde");
eq("limpiar: el largo justo no se corta", limpiarNombre("abcdef", 6), "abcdef");

eq("mes: los doce con su cero y su nombre", Array.from({ length: 12 }, (_, i) => nombreDeMes(i + 1)),
  ["01. Enero", "02. Febrero", "03. Marzo", "04. Abril", "05. Mayo", "06. Junio", "07. Julio", "08. Agosto", "09. Septiembre", "10. Octubre", "11. Noviembre", "12. Diciembre"]);
eq("mes: fuera de 1 a 12 no hay carpeta", [nombreDeMes(0), nombreDeMes(13), nombreDeMes(-1), nombreDeMes(1.5), nombreDeMes("x"), nombreDeMes(null)], [null, null, null, null, null, null]);
eq("mes: llegan como texto también", nombreDeMes("09"), "09. Septiembre");
eq("mes: hay doce nombres", MESES.length, 12);

eq("viaje: solo el lugar", nombreDelViaje("La Paz", null), "La Paz");
eq("viaje: de otra persona, «Lugar - Persona»", nombreDelViaje("Chile", "Persona B"), "Chile - Persona B");
eq("viaje: una persona vacía o en blanco es solo el lugar", [nombreDelViaje("Chile", ""), nombreDelViaje("Chile", "   "), nombreDelViaje("Chile", undefined)], ["Chile", "Chile", "Chile"]);
eq("viaje: sin lugar es «Sin nombre»", nombreDelViaje("", null), "Sin nombre");
eq("viaje: las barras del lugar no rompen la carpeta", nombreDelViaje("Buenos Aires / Rosario", null), "Buenos Aires Rosario");
eq("viaje: lugar de más de 80 letras se corta", nombreDelViaje("x".repeat(100), null).length, 80);
eq("viaje: la persona de más de 40 letras se corta", nombreDelViaje("Chile", "y".repeat(60)), "Chile - " + "y".repeat(40));

eq("archivo: el nombre acordado, con el día y el mes sin cero", nombreDelArchivo({ fecha: "2026-09-05", concepto: "Taxi", actividad: "Curazao", nombreOriginal: "IMG_1.PDF" }), "5-9-2026 - Taxi - Curazao.pdf");
eq("archivo: un día de dos cifras", nombreDelArchivo({ fecha: "2026-11-25", concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "25-11-2026 - Cena - Rutina.jpg");
eq("archivo: sin fecha", nombreDelArchivo({ fecha: null, concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "Sin fecha - Cena - Rutina.jpg");
eq("archivo: una fecha mal escrita también es «Sin fecha»", nombreDelArchivo({ fecha: "5/9/2026", concepto: "Cena", actividad: "Rutina", nombreOriginal: "a.jpg" }), "Sin fecha - Cena - Rutina.jpg");
eq("archivo: la extensión sale del tipo si el nombre no la trae", nombreDelArchivo({ fecha: "2026-09-05", concepto: "Taxi", actividad: "X", nombreOriginal: "foto", tipo: "image/png" }), "5-9-2026 - Taxi - X.png");
eq("archivo: cada tipo conocido", ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].map(t => nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "sin", tipo: t })),
  ["2-1-2026 - c - a.pdf", "2-1-2026 - c - a.jpg", "2-1-2026 - c - a.png", "2-1-2026 - c - a.webp", "2-1-2026 - c - a.heic", "2-1-2026 - c - a.heif"]);
eq("archivo: un tipo desconocido y sin extensión queda sin extensión", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "sin", tipo: "text/plain" }), "2-1-2026 - c - a");
eq("archivo: la extensión del nombre original gana al tipo y va en minúscula", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "x.JPEG", tipo: "application/pdf" }), "2-1-2026 - c - a.jpeg");
eq("archivo: una «extensión» demasiado larga no se toma", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a", nombreOriginal: "x.estoesmuylargo", tipo: "image/png" }), "2-1-2026 - c - a.png");
eq("archivo: las barras del concepto no lo parten", nombreDelArchivo({ fecha: "2026-01-02", concepto: "Taxi/Uber", actividad: "a", nombreOriginal: "x.pdf" }), "2-1-2026 - Taxi Uber - a.pdf");
{
  const n = nombreDelArchivo({ fecha: "2026-01-02", concepto: "z".repeat(400), actividad: "Rutina", nombreOriginal: "x.pdf" });
  eq("archivo: con un concepto larguísimo el nombre no pasa de 150 letras", n.length <= 150, true);
  eq("archivo: …y conserva la fecha, la actividad y la extensión", [n.startsWith("2-1-2026 - z"), n.endsWith(" - Rutina.pdf")], [true, true]);
}
eq("archivo: la actividad se limpia y se corta a 60", nombreDelArchivo({ fecha: "2026-01-02", concepto: "c", actividad: "a".repeat(90) + "/", nombreOriginal: "x.pdf" }), "2-1-2026 - c - " + "a".repeat(60) + ".pdf");

/* ---------- A dónde va ---------- */
eq("destino: la rutina va en su mes", planDeDestino({ rutina: true, mesRutina: "2026-09-01", fechaGasto: "2026-10-03" }),
  { anio: 2026, mes: 9, carpetaMes: "09. Septiembre", carpetaHoja: "Rutina", actividad: "Rutina" });
eq("destino: un viaje va en el mes en que EMPIEZA, no en el de cada gasto", planDeDestino({ rutina: false, desde: "2026-03-28", fechaGasto: "2026-04-02", lugar: "La Paz" }),
  { anio: 2026, mes: 3, carpetaMes: "03. Marzo", carpetaHoja: "La Paz", actividad: "La Paz" });
eq("destino: un viaje que cruza de año va en el año en que empieza", planDeDestino({ rutina: false, desde: "2026-12-29", fechaGasto: "2027-01-03", lugar: "Quito" }).anio, 2026);
eq("destino: sin fecha de inicio se usa la del gasto", planDeDestino({ rutina: false, desde: null, fechaGasto: "2026-05-10", lugar: "Lima" }),
  { anio: 2026, mes: 5, carpetaMes: "05. Mayo", carpetaHoja: "Lima", actividad: "Lima" });
eq("destino: un viaje de otra persona lleva su nombre en la carpeta pero no en el archivo", planDeDestino({ rutina: false, desde: "2026-03-09", lugar: "Chile", deQuien: "Persona B" }),
  { anio: 2026, mes: 3, carpetaMes: "03. Marzo", carpetaHoja: "Chile - Persona B", actividad: "Chile" });
eq("destino: sin ninguna fecha, no se puede ubicar", planDeDestino({ rutina: false, lugar: "Lima" }), null);
eq("destino: la rutina sin su mes, no se puede ubicar (no se usa la fecha del gasto)", planDeDestino({ rutina: true, mesRutina: null, fechaGasto: "2026-05-10" }), null);
eq("destino: un mes que no existe, no", planDeDestino({ rutina: true, mesRutina: "2026-13-01" }), null);
eq("destino: una fecha mal escrita, no", planDeDestino({ rutina: false, desde: "marzo", lugar: "Lima" }), null);
eq("destino: un viaje sin lugar va a «Sin nombre»", planDeDestino({ rutina: false, desde: "2026-02-01", lugar: "" }).carpetaHoja, "Sin nombre");

/* ---------- Un viaje con varios destinos ---------- */
eq("destinos: un solo lugar queda con su título entero", unirDestinos(["Visita a Guayaquil"]), "Visita a Guayaquil");
eq("destinos: dos con «y»", unirDestinos(["Visita a Guayaquil", "Visita a Montañita"]), "Guayaquil y Montañita");
eq("destinos: tres con comas y una «y» al final", unirDestinos(["Visita a Guayaquil", "Visita a Montañita", "Visita a Quito"]), "Guayaquil, Montañita y Quito");
eq("destinos: cuatro y cinco", [unirDestinos(["A1", "B1", "C1", "D1"]), unirDestinos(["A1", "B1", "C1", "D1", "E1"])], ["A1, B1, C1 y D1", "A1, B1, C1, D1 y E1"]);
eq("destinos: «Lima Norte» y «Lima Sur» no pierden «Lima»", unirDestinos(["Lima Norte", "Lima Sur"]), "Lima Norte y Lima Sur");
eq("destinos: un tipo distinto no se recorta", unirDestinos(["Curso en Lima", "Visita a Quito"]), "Curso en Lima y Visita a Quito");
eq("destinos: sin vacíos, y sin nada es vacío", [unirDestinos(["", "  ", "Quito", "Loja"]), unirDestinos([]), unirDestinos(null)], ["Quito y Loja", "", ""]);
eq("destinos: lo que no entra en el largo pedido se cuenta («A, B y 2 más»)", unirDestinos(["Guayaquil", "Montañita", "Quito", "Cuenca"], 28), "Guayaquil, Montañita y 2 más");
eq("destinos: si ni dos entran, el primero y cuántos más", unirDestinos(["Guayaquil", "Montañita", "Quito"], 18), "Guayaquil y 2 más");
eq("destinos: un solo faltante dice «1 más»", unirDestinos(["Guayaquil", "Montañita", "Quitumbe del Norte"], 30), "Guayaquil, Montañita y 1 más");
eq("destinos: lo justo no se corta", unirDestinos(["Guayaquil", "Montañita"], 21), "Guayaquil y Montañita");
eq("sin prefijo: un lugar que empieza igual no se recorta, y siempre queda algo que dice algo", [sinPrefijoComun(["Lima Norte", "Lima Sur"]), sinPrefijoComun(["Visita a", "Visita a Quito"]), sinPrefijoComun(["Visita a Quito"])],
  [["Lima Norte", "Lima Sur"], ["Visita a", "Visita a Quito"], ["Visita a Quito"]]);
eq("destino: un viaje con varios lugares lleva los lugares juntos en la carpeta y en el archivo", planDeDestino({ rutina: false, desde: "2026-11-16", fechaGasto: "2026-11-19", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"] }),
  { anio: 2026, mes: 11, carpetaMes: "11. Noviembre", carpetaHoja: "Guayaquil y Montañita", actividad: "Guayaquil y Montañita" });
eq("destino: un solo lugar en la lista es como siempre", planDeDestino({ rutina: false, desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil"] }).carpetaHoja, "Visita a Guayaquil");
eq("destino: el nombre puesto a mano manda sobre los lugares", planDeDestino({ rutina: false, desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"], nombreViaje: "  Viaje a Ecuador " }),
  { anio: 2026, mes: 11, carpetaMes: "11. Noviembre", carpetaHoja: "Viaje a Ecuador", actividad: "Viaje a Ecuador" });
eq("destino: un nombre a mano vacío vuelve a los lugares", planDeDestino({ rutina: false, desde: "2026-11-16", lugar: "Visita a Guayaquil", destinos: ["Visita a Guayaquil", "Visita a Montañita"], nombreViaje: "   " }).carpetaHoja, "Guayaquil y Montañita");
eq("destino: un viaje de otra persona con varios lugares también lleva su nombre en la carpeta y no en el archivo", planDeDestino({ rutina: false, desde: "2026-11-16", lugar: "X", deQuien: "Persona B", destinos: ["Quito", "Loja"] }),
  { anio: 2026, mes: 11, carpetaMes: "11. Noviembre", carpetaHoja: "Quito y Loja - Persona B", actividad: "Quito y Loja" });
eq("destino: la rutina no tiene destinos (aunque llegaran)", planDeDestino({ rutina: true, mesRutina: "2026-11-01", destinos: ["A", "B"], nombreViaje: "X" }).carpetaHoja, "Rutina");
eq("destino: con muchos lugares largos la carpeta no pasa de 80 letras y el archivo, de 60", [(x => [x.carpetaHoja.length <= 80, x.actividad.length <= 60, /más$/.test(x.carpetaHoja)])(planDeDestino({ rutina: false, desde: "2026-11-16", lugar: "X",
  destinos: ["Guayaquil de las Pampas", "Montañita del Mar", "Quito de los Andes", "Cuenca la Antigua", "Loja la Musical"] }))], [[true, true, true]]);

/* ---------- Un Drive de mentira (_drive_de_mentira.mjs) ---------- */
const TOKEN = "token-de-prueba";
const GASTO = "11111111-2222-3333-4444-555555555555", GASTO2 = "66666666-7777-8888-9999-000000000000", GASTO3 = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const PDF = new TextEncoder().encode("%PDF-1.4 contenido de mentira");
const ARCHIVO = { nombre: "5-9-2026 - Taxi - Curazao.pdf", tipo: "application/pdf", bytes: PDF };
const VIAJE = planDeDestino({ rutina: false, desde: "2026-09-04", lugar: "Curazao" });
const RUTINA = planDeDestino({ rutina: true, mesRutina: "2026-09-01" });
const ent = (extra = {}) => ({ gastoId: GASTO, registroId: REGISTRO, nombres: ["Persona A"], destino: VIAJE, archivo: ARCHIVO, ...extra });
// «Registro» con el año 2026, su «Control de Gastos», la carpeta de «Persona A» y sus doce meses ya armados, como los tiene el equipo.
function anioArmado(opciones){
  const d = drive(opciones);
  const anio = d.carpeta("2026", REGISTRO), control = d.carpeta("Control de Gastos", anio.id), p = d.carpeta("Persona A", control.id);
  const meses = Object.fromEntries(MESES.map((m, i) => [i + 1, d.carpeta(nombreDeMes(i + 1), p.id)]));
  return { d, anio, control, p, meses };
}
const arbol = (d, padre, nivel = 0) => d.hijos(padre).flatMap(c => [`${"  ".repeat(nivel)}${c.name}`, ...arbol(d, c.id, nivel + 1)]);

/* ---------- Reconocer un nombre ---------- */
eq("normalizar: sin tildes, sin mayúsculas y con los espacios juntos", normalizar("  IVÁN   Pérez "), "ivan perez");
eq("normalizar: «Iván» es «ivan»", normalizar("Iván") === normalizar("ivan"), true);
eq("normalizar: la «ñ» también pierde su tilde (como la ve Drive al ordenar), pero «ñ» y «n» no se confunden con otra letra", [normalizar("Neuquén"), normalizar("Ñandú")], ["neuquen", "nandu"]);
eq("normalizar: nada o nulo es vacío", [normalizar(""), normalizar(null), normalizar(undefined)], ["", "", ""]);

/* ---------- Buscar y crear carpetas ---------- */
{
  const { d, anio, control, p, meses } = anioArmado();
  d.carpeta("Persona A", OTRA_RAIZ);
  eq("listar: las carpetas de adentro, de la más vieja a la más nueva", (await carpetasDe(d.fetch, TOKEN, p.id)).map(c => c.name).slice(0, 3), ["01. Enero", "02. Febrero", "03. Marzo"]);
  eq("listar: no trae las de otra raíz", (await carpetasDe(d.fetch, TOKEN, control.id)).map(c => c.id), [p.id]);
  d.archivo("Rendición de gastos - Ejemplo", control.id);
  eq("listar: no trae archivos, solo carpetas", (await carpetasDe(d.fetch, TOKEN, control.id)).length, 1);
  const papelera = d.carpeta("En la papelera", control.id); papelera.trashed = true;
  eq("listar: lo que está en la papelera no cuenta", (await carpetasDe(d.fetch, TOKEN, control.id)).map(c => c.name), ["Persona A"]);
  let falla; try{ await carpetasDe(d.fetch, TOKEN, "malo"); }catch(e){ falla = e; }
  eq("listar: un ID que no parece de Drive ni se pregunta", [!!falla, d.llamadas.some(l => /malo/.test(l.q || ""))], [true, false]);
  eq("listar: toda pregunta lleva el permiso de la cuenta y «todas las unidades»", d.llamadas.every(l => l.auth === `Bearer ${TOKEN}` && l.todos === "true" && l.incluye === "true"), true);
}
{
  const { d, p, meses } = anioArmado();
  const ya = await buscarOCrearCarpeta(d.fetch, TOKEN, p.id, "09. Septiembre");
  eq("crear: la que ya está se usa, no se crea otra", [ya.id, ya.creada, d.nombres(p.id).length], [meses[9].id, false, 12]);
  const nueva = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  eq("crear: la que falta se crea adentro de su carpeta, con el nombre pedido", [nueva.creada, nueva.nombre, d.nombres(meses[9].id)], [true, "Curazao", ["Curazao"]]);
  const otra = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  eq("crear: pedirla otra vez trae la misma", [otra.id === nueva.id, otra.creada, d.nombres(meses[9].id).length], [true, false, 1]);
  const mismoNombreAfuera = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[10].id, "Curazao");
  eq("crear: el mismo nombre en otro mes es otra carpeta", [mismoNombreAfuera.id !== nueva.id, mismoNombreAfuera.creada], [true, true]);
  let falla; try{ await buscarOCrearCarpeta(d.fetch, TOKEN, "malo", "x"); }catch(e){ falla = e; }
  eq("crear: con un ID malo no hace nada", [!!falla, d.llamadas.filter(l => l.metodo === "POST").length], [true, 2]);
  eq("crear: lo que se manda a Drive va como JSON", d.llamadas.filter(l => l.metodo === "POST").every(l => l.tipo === "application/json"), true);
  eq("crear: las preguntas (GET) no llevan tipo de contenido", d.llamadas.filter(l => l.metodo === "GET").every(l => l.tipo === undefined), true);
}
{
  // Reconocer una carpeta que ya está aunque el nombre no sea igual de escrito.
  const { d, control, p } = anioArmado();
  d.carpeta("Iván", control.id);
  const r1 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["Ivan"]);
  eq("reconocer: «Ivan» es la carpeta «Iván» (sin tildes) y no se crea otra", [r1.creada, r1.nombre, d.nombres(control.id)], [false, "Iván", ["Persona A", "Iván"]]);
  const r2 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["PERSONA a"]);
  eq("reconocer: sin importar mayúsculas", [r2.creada, r2.id], [false, p.id]);
  const r3 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["Apodo", "Persona A", "Persona A Pérez"]);
  eq("reconocer: se prueba cada nombre en orden y gana el primero que existe", [r3.creada, r3.id], [false, p.id]);
  const r4 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["Lola", "Dolores"]);
  eq("reconocer: si ninguno existe, se crea con el primero", [r4.creada, r4.nombre, d.nombres(control.id).includes("Lola"), d.nombres(control.id).includes("Dolores")], [true, "Lola", true, false]);
  const r5 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["Lola"]);
  eq("reconocer: la que se creó se reconoce después", [r5.creada, r5.id === r4.id], [false, true]);
  const r6 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["Brian", "brian", "BRIAN"]);
  eq("reconocer: nombres repetidos (solo cambian mayúsculas) crean una sola carpeta", [r6.creada, d.nombres(control.id).filter(n => normalizar(n) === "brian").length], [true, 1]);
  const r7 = await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["A/B"]);
  eq("reconocer: las barras del nombre no rompen la carpeta", [r7.nombre, d.nombres(control.id).includes("A B")], ["A B", true]);
  d.carpeta("D'Angelo casa", control.id);
  eq("reconocer: un nombre con comilla se reconoce", (await buscarOCrearCarpeta(d.fetch, TOKEN, control.id, ["D'Angelo casa"])).creada, false);
}
{
  // Dos copias a la vez crean la misma carpeta: las dos tienen que quedarse con la más vieja.
  const { d, meses } = anioArmado();
  d.trasCrear = a => { d.trasCrear = null; const rival = d.carpeta(a.name, meses[9].id); rival.createdTime = "000000"; };
  const r = await buscarOCrearCarpeta(d.fetch, TOKEN, meses[9].id, "Curazao");
  const mas = d.hijos(meses[9].id).sort((a, b) => a.createdTime.localeCompare(b.createdTime))[0];
  eq("crear: si dos crean a la vez, se queda con la más vieja", [r.id, r.creada], [mas.id, true]);
}
{
  const d = drive({ pagina: 1 });
  for(let i = 0; i < 8; i++) d.carpeta("Otra " + i, REGISTRO);
  const antes = d.llamadas.length;
  const r = await carpetasDe(d.fetch, TOKEN, REGISTRO);
  eq("listar: no sigue pidiendo páginas para siempre (tope de 5)", [r.length, d.llamadas.length - antes], [5, 5]);
  const d2 = drive({ pagina: 3 });
  for(let i = 0; i < 8; i++) d2.carpeta("Otra " + i, REGISTRO);
  eq("listar: trae las de todas las páginas, en orden", (await carpetasDe(d2.fetch, TOKEN, REGISTRO)).map(c => c.name), Array.from({ length: 8 }, (_, i) => "Otra " + i));
  const buscada = d2.carpeta("Persona A", REGISTRO);
  eq("buscar: una que está en la página 3 también se encuentra", (await buscarOCrearCarpeta(d2.fetch, TOKEN, REGISTRO, ["Persona A"])).id, buscada.id);
}

/* ---------- Subir un comprobante ---------- */
{
  const { d, p, meses } = anioArmado();
  const dest = d.carpeta("Curazao", meses[9].id);
  const r = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  const f = d.hijos(dest.id)[0];
  eq("subir: queda el archivo con su nombre, adentro de la carpeta y marcado con su gasto", [r.ya, f.name, f.appProperties.toldot_gasto, f.parents], [false, ARCHIVO.nombre, GASTO, [dest.id]]);
  eq("subir: el contenido llega entero", [Buffer.from(f.bytes).toString("latin1"), f.tipo], ["%PDF-1.4 contenido de mentira", "application/pdf"]);
  const otra = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  eq("subir: repetir la copia del mismo gasto no sube otro archivo", [otra.ya, otra.id === r.id, d.hijos(dest.id).length], [true, true, 1]);
  const choque = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO2 });
  eq("subir: otro gasto con el mismo nombre de archivo lleva « (2)»", [choque.nombre, choque.ya], ["5-9-2026 - Taxi - Curazao (2).pdf", false]);
  const tercero = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO3 });
  eq("subir: y el siguiente « (3)»", tercero.nombre, "5-9-2026 - Taxi - Curazao (3).pdf");
  const sinTipo = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: "sin extension", tipo: "", bytes: PDF, gastoId: "12121212-1212-1212-1212-121212121212" });
  eq("subir: sin tipo sube como archivo cualquiera", d.archivos.get(sinTipo.id).tipo, "application/octet-stream");
  d.archivo(".oculto", dest.id);
  const oculto = await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: ".oculto", tipo: "text/plain", bytes: PDF, gastoId: "34343434-3434-3434-3434-343434343434" });
  eq("subir: un nombre que empieza con punto y no tiene extensión lleva « (2)» al final", oculto.nombre, ".oculto (2)");
  eq("subir: lo que se sube va con su tipo de contenido propio (multipart)", d.llamadas.filter(l => l.ruta.startsWith("/upload")).every(l => /^multipart\/related; boundary=toldot/.test(l.tipo)), true);
  const otraCarpeta = d.carpeta("Otra", meses[9].id);
  const afuera = await subirComprobante(d.fetch, TOKEN, { padreId: otraCarpeta.id, nombre: ARCHIVO.nombre, tipo: ARCHIVO.tipo, bytes: PDF, gastoId: GASTO });
  eq("subir: la marca del gasto se busca solo en la carpeta donde se sube", [afuera.ya, d.hijos(otraCarpeta.id).length], [false, 1]);
  let falla; try{ await subirComprobante(d.fetch, TOKEN, { padreId: dest.id, nombre: "x.pdf", tipo: "application/pdf", bytes: PDF, gastoId: "no es un id" }); }catch(e){ falla = e; }
  eq("subir: un identificador de gasto raro no pasa a Drive", [!!falla, d.llamadas.filter(l => /no es un id/.test(l.q || "")).length], [true, 0]);
  eq("subir: toda subida lleva el permiso y «todas las unidades»", d.llamadas.filter(l => l.ruta.startsWith("/upload")).every(l => l.auth === `Bearer ${TOKEN}` && l.todos === "true"), true);
}

/* ---------- La copia entera ---------- */
{
  const { d, anio, control, p, meses } = anioArmado();
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  const hoja = d.hijos(meses[9].id)[0];
  eq("copiar un viaje: queda en año › Control de Gastos › persona › mes › viaje", [r.ok, r.ya, r.creadas, hoja.name, d.nombres(hoja.id)], [true, false, ["hoja"], "Curazao", [ARCHIVO.nombre]]);
  eq("copiar: lo que ya estaba no se vuelve a crear", [d.nombres(REGISTRO), d.nombres(anio.id), d.nombres(control.id), d.nombres(p.id).length], [["2026"], ["Control de Gastos"], ["Persona A"], 12]);
  const otra = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("copiar: repetirla no sube nada de nuevo", [otra.ok, otra.ya, otra.creadas, d.nombres(hoja.id).length, d.hijos(meses[9].id).length], [true, true, [], 1, 1]);
  const rutina = await copiarComprobante(d.fetch, TOKEN, ent({ gastoId: GASTO2, destino: RUTINA, archivo: { ...ARCHIVO, nombre: "12-9-2026 - Cena - Rutina.pdf" } }));
  eq("copiar: la rutina queda en persona › mes › Rutina", [rutina.ok, d.nombres(meses[9].id)], [true, ["Curazao", "Rutina"]]);
  const deOtra = await copiarComprobante(d.fetch, TOKEN, ent({ gastoId: GASTO3, destino: planDeDestino({ rutina: false, desde: "2026-03-09", lugar: "Chile", deQuien: "Persona B" }) }));
  eq("copiar: un viaje de otra persona va a «Lugar - Persona» en el mes de su inicio", [deOtra.ok, d.nombres(meses[3].id)], [true, ["Chile - Persona B"]]);
}
{
  // Todo lo que falta se crea: la primera vez que alguien rinde, y un año anterior o el que viene.
  const d = drive();
  const r = await copiarComprobante(d.fetch, TOKEN, ent({ nombres: ["Lola", "lola.m", "Dolores Martínez"] }));
  eq("copiar con «Registro» vacío: crea el año, «Control de Gastos», la persona, el mes y el viaje", [r.ok, r.creadas], [true, ["año", "control", "persona", "mes", "hoja"]]);
  eq("copiar: el árbol queda armado con los nombres de siempre", arbol(d, REGISTRO), ["2026", "  Control de Gastos", "    Lola", "      09. Septiembre", "        Curazao", "          5-9-2026 - Taxi - Curazao.pdf"]);
  eq("copiar: la carpeta de la persona se crea con el PRIMER nombre", d.nombres(d.hijos(d.hijos(d.hijos(REGISTRO)[0].id)[0].id)[0].parents[0]).includes("Lola"), true);
}
{
  const { d, control } = anioArmado();
  const r = await copiarComprobante(d.fetch, TOKEN, ent({ destino: planDeDestino({ rutina: false, desde: "2025-11-20", lugar: "Quito" }), archivo: { ...ARCHIVO, nombre: "21-11-2025 - Hotel - Quito.pdf" } }));
  eq("copiar algo de un año anterior: crea el 2025 con todo adentro", [r.ok, r.creadas.includes("año"), arbol(d, REGISTRO).filter(x => !x.startsWith("      ") || true).slice(-6)], [true, true, ["2025", "  Control de Gastos", "    Persona A", "      11. Noviembre", "        Quito", "          21-11-2025 - Hotel - Quito.pdf"]]);
  const sig = await copiarComprobante(d.fetch, TOKEN, ent({ gastoId: GASTO2, destino: planDeDestino({ rutina: true, mesRutina: "2027-01-01" }), archivo: { ...ARCHIVO, nombre: "4-1-2027 - Cena - Rutina.pdf" } }));
  eq("copiar en el año que viene: crea el 2027 sin que nadie lo cargue", [sig.ok, sig.creadas], [true, ["año", "control", "persona", "mes", "hoja"]]);
  eq("copiar: no toca el 2026 que ya estaba", d.nombres(control.id), ["Persona A"]);
}
{
  const { d, control, p } = anioArmado();
  d.carpeta("Iván", control.id);
  const r = await copiarComprobante(d.fetch, TOKEN, ent({ nombres: ["Ivan", "Iván Gómez"] }));
  const iv = d.hijos(control.id).find(c => c.name === "Iván");
  eq("copiar: una persona cuya carpeta ya existe con tilde usa esa y no crea «Ivan»", [r.ok, r.creadas.includes("persona"), d.nombres(control.id), d.hijos(iv.id).map(c => c.name)], [true, false, ["Persona A", "Iván"], ["09. Septiembre"]]);
}
{
  const { d, p, meses } = anioArmado();
  d.archivos.delete(meses[9].id);
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  const mes = d.hijos(p.id).find(c => c.name === "09. Septiembre");
  eq("copiar: si falta la carpeta del mes, la crea con su nombre", [r.ok, r.creadas, !!mes, d.nombres(mes.id)], [true, ["mes", "hoja"], true, ["Curazao"]]);
}
{
  const { d, meses } = anioArmado();
  const viejo = d.carpeta("CURAZAO", meses[9].id);
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("copiar: una carpeta de viaje que ya está con otras mayúsculas se usa y no se crea otra", [r.ok, r.creadas, d.nombres(meses[9].id), d.nombres(viejo.id)], [true, [], ["CURAZAO"], [ARCHIVO.nombre]]);
}
{
  const { d } = anioArmado();
  const sin = async extra => (await copiarComprobante(d.fetch, TOKEN, ent(extra)));
  eq("copiar: sin fecha de dónde sacar el mes", await sin({ destino: null }), { ok: false, motivo: "sin-fecha", reintentar: false });
  eq("copiar: sin la carpeta «Registro» cargada", [await sin({ registroId: null }), await sin({ registroId: "corto" })],
    [{ ok: false, motivo: "sin-registro", reintentar: false }, { ok: false, motivo: "sin-registro", reintentar: false }]);
  eq("copiar: sin ningún nombre para la persona", [await sin({ nombres: [] }), await sin({ nombres: ["", "  "] }), await sin({ nombres: null })],
    Array(3).fill({ ok: false, motivo: "sin-nombre", reintentar: false }));
  eq("copiar: sin archivo", [await sin({ archivo: null }), await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(0) } }), await sin({ archivo: { ...ARCHIVO, bytes: "texto" } })],
    Array(3).fill({ ok: false, motivo: "sin-archivo", reintentar: false }));
  eq("copiar: un archivo de más de 25 MB no se sube", await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(25 * 1024 * 1024 + 1) } }), { ok: false, motivo: "muy-grande", reintentar: false });
  eq("copiar: uno de justo 25 MB sí", (await sin({ archivo: { ...ARCHIVO, bytes: new Uint8Array(25 * 1024 * 1024) } })).ok, true);
}
{
  const d = drive();
  const r1 = await copiarComprobante(d.fetch, TOKEN, ent({ registroId: null })), r2 = await copiarComprobante(d.fetch, TOKEN, ent({ destino: null })), r3 = await copiarComprobante(d.fetch, TOKEN, ent({ nombres: [] }));
  eq("copiar: sin datos suficientes no se le pregunta nada a Drive ni se crea nada", [r1.ok, r2.ok, r3.ok, d.llamadas.length], [false, false, false, 0]);
}

/* ---------- Cuando Drive dice que no ---------- */
const fallaEn = (estado, cuerpo, cuando = () => true, extra = {}) => ({ cuando, estado, cuerpo, ...extra });
const caso = async (n, falla, esperado) => {
  const { d } = anioArmado();
  d.fallas.push(falla);
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  eq(n, [r.ok, r.motivo, r.reintentar], [false, ...esperado]);
};
await caso("error: 404 es que la carpeta no existe o no se compartió; que lo arregle alguien", fallaEn(404, { error: { message: "File not found: xyz" } }), ["carpeta", false]);
await caso("error: 403 sin permiso de escribir: que lo arregle alguien", fallaEn(403, { error: { message: "The user does not have sufficient permissions" } }), ["permiso", false]);
await caso("error: 403 por límite de pedidos: se reintenta", fallaEn(403, { error: { message: "User Rate Limit Exceeded" } }), ["limite", true]);
await caso("error: 403 por cuota: se reintenta", fallaEn(403, { error: { message: "Quota exceeded" } }), ["limite", true]);
await caso("error: 429: se reintenta", fallaEn(429, {}), ["limite", true]);
await caso("error: 401 (el permiso de un rato venció): se reintenta", fallaEn(401, {}), ["google", true]);
await caso("error: 400: lo rechazó Drive, no se reintenta", fallaEn(400, { error: { message: "Invalid value" } }), ["rechazado", false]);
await caso("error: 500: se reintenta", fallaEn(500, {}), ["google", true]);
await caso("error: 503: se reintenta", fallaEn(503, {}), ["google", true]);
await caso("error: la subida falla, se reintenta", fallaEn(500, {}, (m, u) => u.pathname.startsWith("/upload")), ["google", true]);
await caso("error: la subida sin permiso, que lo arregle alguien", fallaEn(403, { error: { message: "Insufficient permissions" } }, (m, u) => u.pathname.startsWith("/upload")), ["permiso", false]);
await caso("error: crear una carpeta sin permiso, que lo arregle alguien", fallaEn(403, { error: { message: "Insufficient permissions" } }, (m, u) => m === "POST" && u.pathname === "/drive/v3/files"), ["permiso", false]);
{
  const { d } = anioArmado();
  d.fallas.push(fallaEn(0, null, () => true, { cortar: true }));
  const r = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("error: un corte de red se reintenta y no devuelve lo que dijo el error (traía un nombre y un correo)", [r.ok, r.motivo, r.reintentar, JSON.stringify(r).includes("example.org"), JSON.stringify(r).includes("Ana")], [false, "google", true, false, false]);
}
{
  const { d, meses } = anioArmado();
  d.fallas.push(fallaEn(500, {}, (m, u) => u.pathname.startsWith("/upload"), { una: true }));
  const primera = await copiarComprobante(d.fetch, TOKEN, ent());
  const hoja = d.hijos(meses[9].id)[0];
  eq("reintento: tras una subida caída quedó la carpeta pero no el archivo", [primera.ok, d.hijos(hoja.id).length], [false, 0]);
  const segunda = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("reintento: la segunda vez usa la carpeta que ya está y sube el archivo", [segunda.ok, segunda.creadas, d.hijos(meses[9].id).length, d.nombres(hoja.id)], [true, [], 1, [ARCHIVO.nombre]]);
}
{
  // Un corte en medio de crear el camino: lo creado se reusa en el reintento (no quedan carpetas repetidas).
  const d = drive();
  d.fallas.push(fallaEn(500, {}, (m, u) => m === "POST" && u.pathname === "/drive/v3/files" && d.hijos(REGISTRO).length > 0 && d.llamadas.filter(l => l.metodo === "POST").length >= 3, { una: true }));
  const a = await copiarComprobante(d.fetch, TOKEN, ent());
  const b = await copiarComprobante(d.fetch, TOKEN, ent());
  eq("reintento: un corte a mitad del camino no deja carpetas repetidas", [a.ok, b.ok, arbol(d, REGISTRO)], [false, true, ["2026", "  Control de Gastos", "    Persona A", "      09. Septiembre", "        Curazao", "          5-9-2026 - Taxi - Curazao.pdf"]]);
}
eq("motivo: sin cuerpo no se rompe", motivoDe({ estado: 500 }), { motivo: "google", reintentar: true });
eq("motivo: lo que dice Google nunca sale", JSON.stringify(motivoDe({ estado: 403, cuerpo: { error: { message: "correo@example.org no puede" } } })).includes("example"), false);

/* ---------- A dónde iría, sin crear nada ---------- */
{
  const { d } = anioArmado();
  const r = await recorrerRuta(d.fetch, TOKEN, ent());
  eq("recorrer: todo lo que ya está figura como existente, con el nombre que tiene en Drive", r, { ok: true, ruta: [
    { nivel: "año", nombre: "2026", existe: true }, { nivel: "control", nombre: "Control de Gastos", existe: true }, { nivel: "persona", nombre: "Persona A", existe: true },
    { nivel: "mes", nombre: "09. Septiembre", existe: true }, { nivel: "hoja", nombre: "Curazao", existe: false }] });
  eq("recorrer: no crea ni sube nada", d.llamadas.filter(l => l.metodo !== "GET").length, 0);
  eq("recorrer: con varios nombres para la persona, usa el primero que existe aunque no sea el primero de la lista", (await recorrerRuta(d.fetch, TOKEN, ent({ nombres: ["Apodo", "Persona A", "Persona A Pérez"] }))).ruta[2], { nivel: "persona", nombre: "Persona A", existe: true });
  eq("recorrer: con un nombre de persona escrito distinto, muestra el que tiene en Drive", (await recorrerRuta(d.fetch, TOKEN, ent({ nombres: ["persona A"] }))).ruta[2], { nivel: "persona", nombre: "Persona A", existe: true });
}
{
  const d = drive();
  const r = await recorrerRuta(d.fetch, TOKEN, ent({ nombres: ["Lola", "Dolores"] }));
  eq("recorrer: con «Registro» vacío, todo se crearía (con el primer nombre) y no se pregunta de más", [r.ruta.map(x => x.existe), r.ruta[2].nombre, d.llamadas.length], [[false, false, false, false, false], "Lola", 1]);
}
{
  const { d, control } = anioArmado();
  d.carpeta("Iván", control.id);
  eq("recorrer: «Ivan» se reconoce como «Iván»", (await recorrerRuta(d.fetch, TOKEN, ent({ nombres: ["Ivan"] }))).ruta[2], { nivel: "persona", nombre: "Iván", existe: true });
  eq("recorrer: sin «Registro», sin fecha o sin nombre lo dice y no pregunta", [await recorrerRuta(d.fetch, TOKEN, ent({ registroId: null })), await recorrerRuta(d.fetch, TOKEN, ent({ destino: null })), await recorrerRuta(d.fetch, TOKEN, ent({ nombres: [] }))],
    [{ ok: false, motivo: "sin-registro", reintentar: false }, { ok: false, motivo: "sin-fecha", reintentar: false }, { ok: false, motivo: "sin-nombre", reintentar: false }]);
  const e = anioArmado(); e.d.fallas.push({ cuando: () => true, estado: 404, cuerpo: {} });
  eq("recorrer: si Drive dice que no, lo dice con una palabra", await recorrerRuta(e.d.fetch, TOKEN, ent()), { ok: false, motivo: "carpeta", reintentar: false });
  const f = anioArmado(); f.d.fallas.push({ cuando: () => true, cortar: true });
  eq("recorrer: un corte de red se reintenta", await recorrerRuta(f.d.fetch, TOKEN, ent()), { ok: false, motivo: "google", reintentar: true });
}

/* ---------- Elegir la carpeta «Registro» ---------- */
{
  const d = drive(); d.raizDe = () => ({ id: REGISTRO, name: "Registro", mimeType: CARPETA, trashed: false });
  eq("comprobar: una carpeta compartida con la cuenta", await comprobarCarpeta(d.fetch, TOKEN, REGISTRO), { caso: "ok", id: REGISTRO, nombre: "Registro" });
  eq("comprobar: un ID que no parece de Drive", await comprobarCarpeta(d.fetch, TOKEN, "corto"), { caso: "link" });
  eq("comprobar: ni preguntar si el ID no parece de Drive", d.llamadas.length, 1);
  eq("comprobar: una que no existe o no se compartió", await comprobarCarpeta(d.fetch, TOKEN, "NoExisteNiSeVeAbc"), { caso: "sinpermiso" });
  const archivo = d.archivo("planilla", REGISTRO); archivo.mimeType = "application/vnd.google-apps.spreadsheet";
  eq("comprobar: una planilla no es una carpeta", (await comprobarCarpeta(d.fetch, TOKEN, archivo.id)).caso, "nocarpeta");
  const vieja = d.carpeta("Vieja", REGISTRO); vieja.trashed = true;
  eq("comprobar: una en la papelera, no", (await comprobarCarpeta(d.fetch, TOKEN, vieja.id)).caso, "papelera");
  const lectura = d.carpeta("Solo lectura", REGISTRO); lectura.capabilities = { canAddChildren: false };
  eq("comprobar: si la cuenta no puede crear cosas adentro, no", (await comprobarCarpeta(d.fetch, TOKEN, lectura.id)).caso, "sinpermiso");
  d.fallas.push(fallaEn(403, { error: {} }, () => true, { una: true }));
  eq("comprobar: 403 es que no tiene permiso", (await comprobarCarpeta(d.fetch, TOKEN, REGISTRO)).caso, "sinpermiso");
  d.fallas.push(fallaEn(500, {}, () => true, { una: true }));
  eq("comprobar: un error de Google es un error de Google", (await comprobarCarpeta(d.fetch, TOKEN, REGISTRO)).caso, "google");
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
