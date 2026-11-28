/* ======================================================================
   Un Drive de mentira para las pruebas de la copia de comprobantes de Gastos
   (gastos_drive.mjs y gastos_drive_funcion.mjs). Sabe listar (con páginas y papelera), crear carpetas,
   subir archivos (multipart), dar los datos de una carpeta, y fallar cuando se le pide. Anota cada llamada.
   ====================================================================== */
export const REGISTRO = "RegistroDeLaOrg0AbCd", OTRA_RAIZ = "OtraRaizDeDriveXYZ";
export const CARPETA = "application/vnd.google-apps.folder";
export function drive({ pagina = 100 } = {}){
  const d = { archivos: new Map(), llamadas: [], fallas: [], n: 0, tiempo: 0, trasCrear: null };
  const nuevo = (nombre, tipo, padres, extra = {}) => { const id = "Id" + String(++d.n).padStart(3, "0") + "AbCdEfGhIj"; const a = { id, name: nombre, mimeType: tipo, parents: padres, createdTime: String(++d.tiempo).padStart(6, "0"), trashed: false, appProperties: {}, ...extra }; d.archivos.set(id, a); return a; };
  d.carpeta = (nombre, padre) => nuevo(nombre, CARPETA, [padre]);
  d.archivo = (nombre, padre, extra) => nuevo(nombre, "application/pdf", [padre], extra);
  d.hijos = padre => [...d.archivos.values()].filter(a => a.parents.includes(padre) && !a.trashed);
  d.nombres = padre => d.hijos(padre).map(a => a.name);
  d.raices = [REGISTRO, OTRA_RAIZ];
  const desescapar = t => t.replace(/\\'/g, "'").replace(/\\\\/g, "\\");
  d.fetch = async (url, init = {}) => {
    const u = new URL(url), metodo = init.method || "GET";
    d.llamadas.push({ metodo, ruta: u.pathname, q: u.searchParams.get("q"), todos: u.searchParams.get("supportsAllDrives"), incluye: u.searchParams.get("includeItemsFromAllDrives"), auth: init.headers && init.headers.Authorization, tipo: init.headers && init.headers["Content-Type"] });
    const falla = d.fallas.find(f => f.cuando(metodo, u));
    if(falla){ if(falla.una) d.fallas.splice(d.fallas.indexOf(falla), 1); if(falla.cortar) throw new Error("se cayó la red de Ana Pérez <ana@example.org>"); return resp(falla.estado, falla.cuerpo || {}); }
    if(metodo === "GET" && u.pathname === "/drive/v3/files"){
      const q = u.searchParams.get("q") || "";
      const padre = (/'([^']+)' in parents/.exec(q) || [])[1];
      const soloCarpetas = q.includes(`mimeType = '${CARPETA}'`);
      const nom = /name = '((?:[^'\\]|\\.)*)'/.exec(q); // «name contains» no se usa más
      const marca = /appProperties has \{ key='([^']+)' and value='([^']+)' \}/.exec(q);
      let r = [...d.archivos.values()].filter(a => (!padre || a.parents.includes(padre)));
      if(q.includes("trashed = false")) r = r.filter(a => !a.trashed);
      if(q.includes("trashed = true")) r = r.filter(a => a.trashed);
      if(soloCarpetas) r = r.filter(a => a.mimeType === CARPETA);
      if(nom) r = r.filter(a => a.name.toLowerCase() === desescapar(nom[1]).toLowerCase());
      if(marca) r = r.filter(a => a.appProperties[marca[1]] === marca[2]);
      r.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
      const desde = Number(u.searchParams.get("pageToken") || 0), tam = Math.min(Number(u.searchParams.get("pageSize") || 100), pagina);
      const files = r.slice(desde, desde + tam).map(a => ({ id: a.id, name: a.name, createdTime: a.createdTime }));
      return resp(200, { files, ...(desde + tam < r.length ? { nextPageToken: String(desde + tam) } : {}) });
    }
    const unoSolo = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
    if(metodo === "GET" && unoSolo){
      const a = d.archivos.get(unoSolo[1]) || (d.raices.includes(unoSolo[1]) ? d.raizDe && d.raizDe(unoSolo[1]) : null);
      return a ? resp(200, { id: a.id, name: a.name, mimeType: a.mimeType, trashed: a.trashed, capabilities: a.capabilities || { canAddChildren: true } }) : resp(404, { error: { message: "File not found" } });
    }
    if(metodo === "POST" && u.pathname === "/drive/v3/files"){
      const c = JSON.parse(init.body);
      if(![...d.archivos.keys(), ...d.raices].includes(c.parents[0])) return resp(404, { error: { message: "File not found" } });
      const a = d.carpeta(c.name, c.parents[0]);
      if(d.trasCrear) d.trasCrear(a);
      return resp(200, { id: a.id });
    }
    if(metodo === "POST" && u.pathname === "/upload/drive/v3/files"){
      const texto = Buffer.from(init.body).toString("latin1");
      // Los metadatos son JSON en UTF-8 (con ñ y tildes en los nombres); el archivo va en binario: por eso se leen de dos maneras.
      const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n--/s.exec(Buffer.from(init.body).toString("utf8"))[1]);
      const inicio = texto.indexOf("\r\n\r\n", texto.indexOf("\r\n\r\n") + 4) + 4, fin = texto.lastIndexOf("\r\n--");
      const a = d.archivo(meta.name, meta.parents[0], { appProperties: meta.appProperties || {} });
      a.bytes = Buffer.from(texto.slice(inicio, fin), "latin1"); a.tipo = /Content-Type: ([^\r]+)\r\n\r\n/.exec(texto.slice(texto.indexOf("--", 5)))?.[1];
      return resp(200, { id: a.id, name: a.name });
    }
    return resp(500, {});
  };
  const resp = (estado, cuerpo) => ({ status: estado, ok: estado >= 200 && estado < 300, json: async () => cuerpo });
  return d;
}
