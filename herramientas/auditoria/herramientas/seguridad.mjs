/* ======================================================================
   Seguridad y datos personales

   - Lo que se mete en el HTML sin escapar: cada ${...} de una plantilla
     que no pasa por esc() (ni es un número, una traducción o otra pieza ya
     armada). Es la puerta de un XSS: un título con <img onerror=...>.
   - Librerías de afuera sin «integridad» (SRI): si el CDN se compromete,
     corre código ajeno con la sesión de quien mira.
   - A qué servicios de afuera habla la app (una lista para mirar: uno
     nuevo, o uno que recibe datos, se discute).
   - Datos personales y llaves en el repo, que es PÚBLICO: correos,
     teléfonos, llaves de servicio.
   - Los workflows: permisos mínimos, y que los trabajos con llaves solo
     corran con el código de main.
   - La política de contenido (CSP) de la página.
   ====================================================================== */
import fs from "node:fs";
import { execSync } from "node:child_process";
import { RAIZ, html, js, lineaDeJs, hallazgo, entregar } from "./comun.mjs";
import { conHuellas } from "../../publicar/csp.mjs";

const out = [];

/* --- ${} sin escapar dentro de plantillas que arman HTML --- */
const SEGURO = /===|!==|^\s*(nl2br|highlightMentions|crossLine|esc|escAttr|t|fmt\w*|safeColor|safeImageSrc|safeFileDataUrl|fotoSegura|cityLabel|countryLabel|String\(Number|Number|Math\.\w+|encodeURIComponent)\(|^\s*(render\w*|\w+Html|html\w*|\w+Chip|\w+Pill|avatar\w*|iconoDe\w*|svg\w*|chevron\w*|\w+Btn|\w+Menu|\w+Block|\w+Row|\w+Section|grafico\w*|bloque\w*|seccion\w*|tira\w*|kpi|delta\w*|cabeza\w*)\b|^\s*[\w.]+\.(length|size)\s*$|^\s*-?\d|^\s*(i|j|n|idx|i \+ 1|total|count|cnt|pct)\s*$|\?\s*["'`]|^\s*["'`]|^\s*[\w.]+\.(includes|some|every|has|startsWith|endsWith)\([^()]*\)\s*$|^\s*[\w.]+\s*\?\s*esc\(.*:\s*esc\(/;
const reExp = /\$\{/g;
let m, revisar = 0;
while((m = reExp.exec(js))){
  // Solo plantillas que arman HTML: hay un "<" en los 300 caracteres de antes en la misma plantilla.
  const antes = js.slice(Math.max(0, m.index - 300), m.index);
  const ultimoBacktick = antes.lastIndexOf("`");
  if(ultimoBacktick < 0 || !/<[a-z]/i.test(antes.slice(ultimoBacktick))) continue;
  let prof = 1, j = m.index + 2;
  while(j < js.length && prof){ if(js[j] === "{") prof++; else if(js[j] === "}") prof--; j++; }
  const expr = js.slice(m.index + 2, j - 1).trim();
  if(SEGURO.test(expr) || expr.length > 160 || (/\.map\(/.test(expr) && /esc\(/.test(expr))) continue;
  // Solo lo que viene escrito por alguien: un título, un nombre, una
  // ciudad... Una variable con HTML ya armado es otra cosa (eso lo prueba
  // datos.mjs con la app andando, metiendo HTML en cada campo).
  if(!/\.(title|content|name|nickname|email|city|country|label|location|summary|description|texto|text|motivo|organizer|detail|fileName|titulo|nombre)\b/.test(expr)) continue;
  revisar++;
  if(revisar <= 60) out.push(hallazgo("seguridad", "medio", "Un dato escrito por alguien entra al HTML sin esc()", `index.html:${lineaDeJs(m.index)}`, "${" + expr + "}"));
}
if(revisar > 60) out.push(hallazgo("seguridad", "dato", `Y ${revisar - 60} más para revisar a mano`));

/* --- innerHTML --- */
out.push(hallazgo("seguridad", "dato", `Asignaciones a innerHTML: ${(js.match(/\.innerHTML\s*=/g) || []).length}`));

/* --- Librerías de afuera --- */
[...html.matchAll(/<script[^>]*\ssrc="(https?:[^"]+)"[^>]*>/g)].forEach(x => {
  if(!/integrity=/.test(x[0])) out.push(hallazgo("seguridad", "importante", "Script de afuera sin integridad (SRI)", x[1]));
});
[...js.matchAll(/cargarScript\(\s*([\w.]+)\s*(?:,\s*([\w.]+))?\s*\)/g)].forEach(x => {
  if(!x[2]) out.push(hallazgo("seguridad", "medio", "Librería que se carga sin integridad", x[1], "cargarScript sin el segundo argumento"));
});
// Un import() de una URL de afuera no admite integrity: la huella va en un
// <link rel="modulepreload" integrity="…"> con la misma URL, y el import()
// reusa esa carga. Sin ese link, la librería (supabase-js, la que maneja la
// sesión) entra sin huella. Lo vio a mano la auditoría del 10/10/2026: la
// herramienta solo miraba <script src> y cargarScript().
[...js.matchAll(/import\(\s*"(https?:[^"]+)"\s*\)/g)].forEach(x => {
  const preload = new RegExp(`<link[^>]*rel="modulepreload"[^>]*href="${x[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*integrity=`);
  if(!preload.test(html)) out.push(hallazgo("seguridad", "medio", "Librería que se carga sin integridad", x[1], "import() sin un <link rel=\"modulepreload\" integrity=…> para esa URL"));
});

/* --- Servicios de afuera --- */
const hosts = new Set([...html.matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(x => x[1].toLowerCase()));
const CONOCIDOS = /(supabase\.co|googleapis\.com|google\.com|gstatic\.com|jsdelivr\.net|unpkg\.com|sheetjs\.com|openstreetmap\.org|cartocdn\.com|mymemory\.translated\.net|github\.(io|com)|githubusercontent\.com|googleusercontent\.com|w3\.org|apple\.com|whatsapp\.com|wa\.me|cloudflare\.com|fonts\.)/;
const nuevos = [...hosts].filter(h => !CONOCIDOS.test(h));
out.push(hallazgo("seguridad", "dato", `Servicios de afuera nombrados: ${hosts.size}`, "", [...hosts].sort().join(", ")));
nuevos.forEach(h => out.push(hallazgo("seguridad", "bajo", "Un servicio de afuera que no está en la lista conocida", h, "¿qué datos recibe?")));

/* --- CSP --- */
const csp = (/<meta[^>]+http-equiv="Content-Security-Policy"[^>]+content="([^"]+)"/i.exec(html) || [])[1];
if(!csp) out.push(hallazgo("seguridad", "medio", "La página no tiene política de contenido (CSP)"));
else {
  if(!/object-src 'none'/.test(csp)) out.push(hallazgo("seguridad", "bajo", "La CSP no prohíbe object-src"));
  if(!/base-uri/.test(csp)) out.push(hallazgo("seguridad", "bajo", "La CSP no fija base-uri"));
  // Lo que la auditoría del 24/10/2026 vio a mano (S2): con 'unsafe-inline'
  // en script-src un XSS corre igual, y un CDN entero (jsDelivr, unpkg)
  // sirve cualquier paquete de cualquiera. Se mira la CSP que de verdad se
  // publica: el fuente dice 'unsafe-inline' a propósito y «Publicar el
  // sitio» le suma las huellas (herramientas/publicar/csp.mjs).
  let publicada = csp;
  try{ publicada = (/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(conHuellas(html)) || [])[1] || csp; }
  catch(e){ out.push(hallazgo("seguridad", "importante", "No se pudo armar la CSP que se publica", "herramientas/publicar/csp.mjs", e.message)); }
  const scriptSrc = ((/(?:^|;)\s*script-src ([^;]+)/.exec(publicada) || [])[1] || "").trim().split(/\s+/);
  if(scriptSrc.includes("'unsafe-inline'") && !scriptSrc.some(x => /^'sha(256|384|512)-/.test(x)))
    out.push(hallazgo("seguridad", "medio", "La CSP deja correr cualquier script escrito en la página ('unsafe-inline' sin huellas)", "", "un XSS no encontraría ninguna traba"));
  scriptSrc.filter(x => /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com)\/?$/.test(x))
    .forEach(x => out.push(hallazgo("seguridad", "bajo", "La CSP deja cargar scripts de un CDN entero", x, "conviene nombrar el archivo de cada librería")));
}
// Que otra página no pueda meter la app en un marco (clickjacking): GitHub
// Pages no manda X-Frame-Options y frame-ancestors en un <meta> no vale, así
// que lo único que queda es el script de la página (S3).
if(!/window\.top\s*!==\s*window\.self|self\s*!==\s*top|top\s*!==\s*self/.test(html))
  out.push(hallazgo("seguridad", "medio", "Otra página puede mostrar la app adentro de un marco", "", "sin X-Frame-Options ni un control en el script"));

/* --- Datos personales y llaves en el repo (es público) --- */
// Un teléfono se informa RECORTADO: el informe se lee y se copia a los
// documentos, y el 17/10/2026 un teléfono real del Mapeo quedó entero en
// docs/REDISENO.md (S4; ya había pasado el 10/10 con D4/R31). Con el archivo
// alcanza para encontrarlo. Y sube a «importante»: un teléfono real en el
// repo público es un dato de una persona a la vista de cualquiera.
const recortar = tel => tel.replace(/^(\D*\d+\D+\(?\d+\)?)[\s\S]*$/, "$1 …");
// Los inventados de las pruebas y la demo llevan un grupo 555 o 5555.
const INVENTADO = /(^|\D)9?5{3,4}/;
const archivos = execSync("git ls-files", { cwd: RAIZ, encoding: "utf8" }).split("\n").filter(f => f && !/\.(png|jpg|gz|zip|docx?|xlsx?|pdf)$/.test(f));
const CORREO_OK = /ciudad@gmail\.com|@adentro\.com|^atacante@|@(x\.com|([a-z0-9-]+\.)*example\.(com|org|net)|ejemplo\.|users\.noreply\.github\.com|noreply\.|anthropic\.com|group\.calendar\.google\.com|group\.v\.calendar\.google\.com|dominio\.com|pedro\.com|github\.com|y\.com|proyecto\.iam\.gserviceaccount\.com|resend\.dev)|^benny@team-latam\.com$|^-?info@team-latam\.com$|^(nueva|otra|ana|diego|lucia|moshe|juan|obs|nombre|name|nome|largo|veneno|pide|nadie)@/i;
// Números que no son de nadie: las coordenadas de un dibujo (el trazo de un
// SVG, «M11 13C20 13 26 16…») se parecen a un teléfono. Un .svg no tiene
// datos de personas, y una línea con <path, viewBox o svg+xml es un dibujo
// (20/11/2026: el logo de Toldot sumó 12 falsas alarmas).
const esDibujo = (f, txt, pos) => /\.svg$/.test(f) || /<path|<svg|svg\+xml|viewBox|stroke-width|\bd=["']M|`M\d/.test(txt.slice(txt.lastIndexOf("\n", pos) + 1, txt.indexOf("\n", pos) < 0 ? undefined : txt.indexOf("\n", pos)));
const vistosCorreo = new Map();
for(const f of archivos){
  let txt; try{ txt = fs.readFileSync(RAIZ + f, "utf8"); }catch(e){ continue; }
  for(const c of txt.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g)){
    if(CORREO_OK.test(c[0]) || /\.(png|js|css|mjs)$/.test(c[0])) continue;
    if(!vistosCorreo.has(c[0])) vistosCorreo.set(c[0], f);
  }
  // «sk_(?:live)_» y no la palabra junta: si no, esta misma línea se marcaba
  // como llave (7/10/2026).
  if(/service_role["']?\s*[:=]\s*["']ey|sk_(?:live)_|-----BEGIN [A-Z ]*PRIVATE KEY/.test(txt)) out.push(hallazgo("seguridad", "urgente", "Parece una llave secreta en el repo", f));
  // Un identificador (UUID) de una prueba tiene grupos de cifras separados por guiones y se parece a un teléfono (30/11/2026: nueve falsas alarmas en las
  // pruebas de Gastos). Lo que cae adentro de uno no se mira; alcanza con el principio (cuatro grupos), porque algunas pruebas lo arman por partes.
  const uuids = [...txt.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-/gi)].map(u => [u.index, u.index + u[0].length]);
  const enUuid = pos => uuids.some(([a, b]) => pos >= a && pos < b);
  // Grupos de 1 a 5 cifras separados por espacios o guiones, de 10 a 13 cifras
  // en total: así entra el «9» de los celulares de Argentina («+54 9 351 …»),
  // que el patrón de antes no veía, y por eso nombres y teléfonos del Mapeo
  // quedaron en las pruebas de la Agenda del 12 al 24/10/2026 (S4).
  for(const t of txt.matchAll(/(?<![\w.:\/#-])\+?\d{1,4}(?:[ -]\(?\d{1,5}\)?){2,5}(?![\w.:\/-])/g))
    if(!esDibujo(f, txt, t.index) && !enUuid(t.index) && !/^0{6,}/.test(t[0]) && t[0].replace(/\D/g, "").length >= 10 && t[0].replace(/\D/g, "").length <= 13 && !/\d{4}-\d{2}-\d{2}/.test(t[0]) && !INVENTADO.test(t[0]) && !/viewBox="$/.test(txt.slice(Math.max(0, t.index - 9), t.index)) && !/^0 0 /.test(t[0])) { out.push(hallazgo("datos personales", "importante", "Parece un teléfono", f, recortar(t[0]))); break; }
  for(const t of txt.matchAll(/(?<![\d.])\+?\d{2,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]\d{3,4}(?![\d.])/g))
    if(!enUuid(t.index) && !/\d{4}-\d{2}-\d{2}/.test(t[0]) && !INVENTADO.test(t[0]) && !/viewBox="$/.test(txt.slice(Math.max(0, t.index - 9), t.index))) { out.push(hallazgo("datos personales", "importante", "Parece un teléfono", f, recortar(t[0]))); break; }
  // El formato de Estados Unidos y Canadá, «(NNN) NNN-NNNN», con el código de
  // área entre paréntesis: el patrón de arriba no lo veía, y el 10/10/2026 un
  // teléfono real que estaba en un comentario del código viejo se copió, por
  // error, a los documentos de la auditoría sin que nada lo marcara. Los
  // inventados llevan 555 (como en herramientas/pruebas/ y en los ejemplos).
  for(const t of txt.matchAll(/(?<![\d.])(?:\+?1[\s-]?)?\(\d{3}\)\s?\d{3}[\s-]\d{4}(?![\d.])/g))
    if(!INVENTADO.test(t[0])) { out.push(hallazgo("datos personales", "importante", "Parece un teléfono", f, recortar(t[0]))); break; }
}
vistosCorreo.forEach((f, c) => out.push(hallazgo("datos personales", "bajo", "Un correo en el repo público", f, c)));

/* --- Workflows --- */
const flujos = archivos.filter(f => f.startsWith(".github/workflows/"));
for(const f of flujos){
  const y = fs.readFileSync(RAIZ + f, "utf8");
  if(!/^permissions:/m.test(y) && !/^\s+permissions:/m.test(y)) out.push(hallazgo("seguridad", "medio", "Workflow sin permisos declarados (hereda los de más)", f));
  // Cada trabajo que usa una llave tiene que correr solo con el código de main.
  const trabajos = y.split(/\n  (?=[a-z][\w-]*:\n)/).slice(1);
  for(const tr of trabajos){
    const nombre = tr.split(":")[0];
    if(/secrets\.(?!GITHUB_TOKEN)/.test(tr) && !/refs\/heads\/main/.test(tr) && !/^on:\s*\n\s+(schedule|workflow_dispatch)/m.test(y))
      out.push(hallazgo("seguridad", "importante", "Un trabajo con llaves que podría correr con código de otra rama", `${f} › ${nombre}`));
  }
}
entregar("seguridad", out);
