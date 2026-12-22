/* ======================================================================
   El puente de Gastos y la planilla «Rendición de gastos» (supabase/functions/_puente_gastos/puente.gs, etapa 3)
   ======================================================================
   El programita tal cual está escrito, en un Apps Script de mentira con un Drive y unas hojas de cálculo de mentira (SpreadsheetApp de
   verdad en miniatura: celdas, columnas ocultas, borrar filas, copiar un archivo), con personas, planillas y gastos inventados.
   Lo que se cuida: que solo abra «Rendición de gastos» de adentro de «Registro» (nunca la planilla de sueldos), que en «prueba» no toque la
   de la persona, que solo agregue (nada se pisa), que nada entre como fórmula, que no repita y que «Deshacer» borre solo lo suyo.
   ====================================================================== */
import fs from "node:fs";
import vm from "node:vm";

let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w);
  if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const FUENTE = fs.readFileSync(new URL("../_puente_gastos/puente.gs", import.meta.url), "utf8");
const CLAVE = "UnaClaveLargaInventadaParaLasPruebas2026";
const REGISTRO = "RegistroDeLaOrg0AbCd";
const SHEETS = "application/vnd.google-apps.spreadsheet";
const G = n => `c1000000-0000-4000-8000-00000000000${n}`;
const CABECERA = ["Fecha", "Concepto", "Actividad", "Tipo", "Cuenta", "Procesado", "Moneda", "Monto", "Cotización", "Subtotal ARS", "Forma de pago", "¿Quién pagó?", "Factura", "Observaciones"];
const dia = iso => new Date(iso + "T00:00:00Z");

/* ---------- Un Drive, unas hojas de cálculo y un Apps Script de mentira ---------- */
function armar({ solapas, cabeceraEn = 1, sinPlanilla = false } = {}){
  const m = { reloj: 1_700_000_000_000, n: 0, bloqueado: false, aperturas: [], copiasDeFormato: [], llamadasInsertar: [], fallas: {} };
  const id = () => "FakeId" + String(++m.n).padStart(4, "0") + "AbCdEf";
  const iterador = lista => { let i = 0; return { hasNext: () => i < lista.length, next: () => lista[i++] }; };

  /* Una hoja: una cuadrícula de valores (filas × columnas), con lo que hace falta de SpreadsheetApp */
  const hoja = (nombre, filas, maxFilas, maxCols) => {
    const h = { nombre, filas: filas.map(f => f.slice()), maxFilas: maxFilas || filas.length + 5, maxCols: maxCols || 14, ocultas: new Set(), reglas: new Map() };
    const celda = (r, c) => (h.filas[r - 1] && h.filas[r - 1][c - 1] !== undefined ? h.filas[r - 1][c - 1] : "");
    const poner = (r, c, v) => { while(h.filas.length < r) h.filas.push([]); while(h.filas[r - 1].length < c) h.filas[r - 1].push(""); h.filas[r - 1][c - 1] = v; };
    const noVacia = v => !(v === "" || v === null || v === undefined);
    // Una lista desplegable como las de Sheets: `estricta` es «Rechazar la entrada» (lo que tiene la planilla del usuario). Apps Script corta con este
    // error si se escribe algo que no está en una lista estricta (y no escribe nada de esa llamada).
    const regla = (r, c) => h.reglas.get(r + "," + c) || null;
    const A1 = (r, c) => String.fromCharCode(64 + c) + r;
    const revisar = (r, c, v) => {
      const g = regla(r, c);
      if(m.fallas.escribirCol === c) throw new Error("Service error: Spreadsheets");
      if(!g || !g.estricta || !noVacia(v)) return;
      const ops = g.rango ? g.rango.flat() : g.lista || [];
      if(g.otra || !ops.map(String).includes(String(v))) throw new Error(`The data you entered in cell ${A1(r, c)} violates the data validation rules set on this cell. Please enter one of the following values: ${ops.join(", ")}.`);
    };
    const reglaObj = g => !g ? null : {
      getCriteriaType: () => g.otra ? "TEXT_CONTAINS" : g.rango ? "VALUE_IN_RANGE" : "VALUE_IN_LIST",
      getCriteriaValues: () => g.otra ? ["x"] : g.rango ? [{ getValues: () => g.rango.map(f => f.slice()) }, true] : [g.lista.slice(), true],
      getAllowInvalid: () => !g.estricta,
    };
    h.ponerLista = (col, desde, hasta, g) => { for(let r = desde; r <= hasta; r++) h.reglas.set(r + "," + col, g); };
    h.obj = {
      getName: () => nombre,
      getLastRow: () => { let u = 0; h.filas.forEach((f, i) => { if(f.some(noVacia)) u = i + 1; }); return u; },
      getLastColumn: () => { let u = 0; h.filas.forEach(f => f.forEach((v, j) => { if(noVacia(v)) u = Math.max(u, j + 1); })); return u; },
      getMaxRows: () => h.maxFilas, getMaxColumns: () => h.maxCols,
      insertRowsAfter: (pos, n) => { m.llamadasInsertar.push(["filas", pos, n]); h.maxFilas += n; },
      insertColumnsAfter: (pos, n) => { m.llamadasInsertar.push(["columnas", pos, n]); h.maxCols += n; },
      hideColumns: c => { h.ocultas.add(c); },
      deleteRows: (desde, n) => { m.llamadasBorrar = (m.llamadasBorrar || []).concat([[nombre, desde, n]]); h.filas.splice(desde - 1, n); h.maxFilas -= n; },
      getRange: (r, c, nr = 1, nc = 1) => {
        if(m.fallas.rango) throw new Error(m.fallas.rango);
        if(r < 1 || c < 1 || r + nr - 1 > h.maxFilas || c + nc - 1 > h.maxCols) throw new Error("The coordinates or dimensions of the range are invalid.");
        return {
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => celda(r + i, c + j))),
          setValues: v => { if(v.length !== nr || v.some(f => f.length !== nc)) throw new Error("The number of rows in the data does not match the number of rows in the range.");
            v.forEach((f, i) => f.forEach((x, j) => revisar(r + i, c + j, x))); m.escrituras = (m.escrituras || 0) + 1; v.forEach((f, i) => f.forEach((x, j) => poner(r + i, c + j, x))); },
          setValue: v => { revisar(r, c, v); poner(r, c, v); },
          clearContent: () => { for(let i = 0; i < nr; i++) for(let j = 0; j < nc; j++) if(h.filas[r + i - 1] && h.filas[r + i - 1].length >= c + j) h.filas[r + i - 1][c + j - 1] = ""; },
          getDataValidation: () => reglaObj(regla(r, c)),
          getDataValidations: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => reglaObj(regla(r + i, c + j)))),
          // Pegar solo el formato (como en Sheets) también pega las listas desplegables de la fila de origen.
          copyTo: (destino, tipo, transpuesto) => { m.copiasDeFormato.push([nombre, r, c, nr, nc, tipo, transpuesto]);
            if(destino && destino._pos) for(let i = 0; i < destino._pos.nr; i++) for(let j = 0; j < destino._pos.nc; j++) {
              const g = regla(r, c + j); const k = (destino._pos.r + i) + "," + (destino._pos.c + j); if(g) h.reglas.set(k, g); else h.reglas.delete(k); } },
          _pos: { r, c, nr, nc },
        };
      },
    };
    return h;
  };
  const planilla = (archivo, hojas) => {
    archivo.hojas = hojas;
    archivo.libro = { getSheets: () => hojas.map(h => h.obj), getSheetByName: n => (hojas.find(h => h.nombre === n) || { obj: null }).obj, getSpreadsheetTimeZone: () => "America/Argentina/Buenos_Aires" };
  };
  const archivo = (nombre, tipo, padre) => {
    const a = { id: id(), nombre, tipo, descripcion: "", padre, hojas: null, libro: null };
    a.obj = { getId: () => a.id, getName: () => a.nombre, getMimeType: () => a.tipo, getDescription: () => a.descripcion, setDescription: d => { a.descripcion = d; return a.obj; },
      getParents: () => iterador(a.padre ? [a.padre.obj] : []),
      makeCopy: (n, carpeta) => {
        const dest = carpeta._interna; const c = archivo(n, a.tipo, dest); dest.archivos.push(c);
        if(a.hojas) planilla(c, a.hojas.map(h => { const n2 = hoja(h.nombre, h.filas, h.maxFilas, h.maxCols); h.reglas.forEach((g, k) => n2.reglas.set(k, g)); return n2; }));
        return c.obj;
      } };
    m.todos.push(a);
    return a;
  };
  m.todos = [];
  const carpeta = (nombre, padre, idFijo) => {
    const c = { id: idFijo || id(), nombre, padre, hijas: [], archivos: [], creada: ++m.reloj };
    c.obj = { getId: () => c.id, getName: () => c.nombre, getDateCreated: () => new Date(c.creada),
      getFolders: () => iterador(c.hijas.slice().reverse().map(h => h.obj)),
      getFiles: () => iterador(c.archivos.map(a => a.obj)),
      createFolder: n => { const h = carpeta(n, c); c.hijas.push(h); return h.obj; },
      createFile: () => { throw new Error("este archivo de mentira no sube"); },
      getParents: () => iterador(c.padre ? [c.padre.obj] : []), _interna: c };
    return c;
  };
  m.registro = carpeta("Registro", null, REGISTRO);
  m.raiz = carpeta("Mi unidad", null, "root");
  m.latam = carpeta("LatAm", m.raiz); m.raiz.hijas.push(m.latam); m.latam.hijas.push(m.registro); m.registro.padre = m.latam; m.latam.padre = m.raiz;
  m.carpeta = (n, padre = m.registro) => { const c = carpeta(n, padre); padre.hijas.push(c); return c; };
  m.archivoEn = (c, nombre, tipo = SHEETS) => { const a = archivo(nombre, tipo, c); c.archivos.push(a); return a; };
  m.buscar = (...camino) => camino.reduce((c, n) => c && c.hijas.find(h => h.nombre === n), m.registro);

  // Una solapa de diciembre con tres filas y otra de noviembre con dos: lo que hay en la planilla de Ana.
  const titulo = Array.from({ length: cabeceraEn - 1 }, () => ["Rendición de gastos · Ana", "", "", "", "", "", "", "", "", "", "", "", "", ""]);
  const fila = (f, c, a, t, mo, monto, forma, quien, fac, obs) => [dia(f), c, a, t, "Empleados", "", mo, monto, "", "", forma, quien, fac, obs];
  const dic = solapas && solapas.DIC26 || [
    fila("2026-12-01", "Hotel Rosario", "Visita", "Alojamiento", "USD", 210, "Tarjeta", "Organización", "Sí", "Tarjeta terminada en 4821"),
    fila("2026-12-02", "Cena", "Visita", "Comida", "USD", 42, "Efectivo", "Ana Pérez", "Sí", ""),
    fila("2026-12-03", "Taxi", "Visita", "Transporte", "USD", 8.5, "Efectivo", "Ana Pérez", "No", "Sin recibo"),
  ];
  const nov = solapas && solapas.NOV26 || [fila("2026-11-10", "Micro", "Visita", "Pasaje", "USD", 20, "Efectivo", "Ana Pérez", "Sí", "")];
  const armarHojas = () => [
    hoja("ENE26", [...titulo, CABECERA]), hoja("NOV26", [...titulo, CABECERA, ...nov]), hoja("DIC26", [...titulo, CABECERA, ...dic], 60, 14), hoja("Resumen", [["Total", 1]]),
  ];

  // «Registro › 2026 › Control de Gastos › Ana › Rendición de gastos» y, al lado, la planilla de sueldos (que no se puede tocar nunca).
  const a26 = m.carpeta("2026"), control = m.carpeta("Control de Gastos", a26), ana = m.carpeta("Ana", control);
  if(!sinPlanilla){ m.original = m.archivoEn(ana, "Rendición de gastos"); planilla(m.original, armarHojas()); }
  m.sueldos = m.archivoEn(ana, "Libro de movimientos y sueldo"); planilla(m.sueldos, [hoja("Hoja 1", [["Sueldo", 1000]])]);
  m.sueldosRendicion = m.archivoEn(ana, "Rendición de gastos - sueldo"); planilla(m.sueldosRendicion, [hoja("DIC26", [CABECERA, ["", "NO TOCAR"]])]);
  m.ana = ana; m.control = control;

  const props = { CLAVE, REGISTRO };
  const contexto = {
    ContentService: { createTextOutput: s => ({ texto: s, setMimeType(t){ this.tipo = t; return this; } }), MimeType: { JSON: "JSON" } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !m.bloqueado, releaseLock: () => {} }) },
    DriveApp: {
      getRootFolder: () => m.raiz.obj,
      getFolderById: i => { if(i === REGISTRO) return m.registro.obj; throw new Error("No se encontró el elemento con ID: " + i); },
      getFileById: i => { const a = m.todos.find(x => x.id === i); if(!a) throw new Error("No se encontró el elemento con ID: " + i); return a.obj; },
    },
    SpreadsheetApp: {
      CopyPasteType: { PASTE_FORMAT: "PASTE_FORMAT" },
      DataValidationCriteria: { VALUE_IN_LIST: "VALUE_IN_LIST", VALUE_IN_RANGE: "VALUE_IN_RANGE", TEXT_CONTAINS: "TEXT_CONTAINS" },
      openById: i => { m.aperturas.push(i); if(m.fallas.abrir) throw new Error(m.fallas.abrir); const a = m.todos.find(x => x.id === i); if(!a || !a.libro) throw new Error("No se encontró el documento con ID: " + i); return a.libro; },
      flush: () => {},
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, zona, f) => { if(f !== "yyyy-MM-dd") throw new Error("formato no previsto"); return d.toISOString().slice(0, 10); },
      parseDate: (t, zona, f) => { if(f !== "yyyy-MM-dd") throw new Error("formato no previsto"); return new Date(t + "T00:00:00Z"); },
    },
    Logger: { log: () => {} },
  };
  vm.createContext(contexto);
  const script = vm.runInContext(FUENTE + "\n;({ doPost })", contexto);
  m.post = cuerpo => JSON.parse(script.doPost({ postData: { contents: JSON.stringify(cuerpo) } }).texto);
  // Lo que hay en una hoja, para comparar (las fechas como texto).
  m.valores = (a, nombre) => a.hojas.find(h => h.nombre === nombre).filas.map(f => Array.from(f, v => (v instanceof Date ? v.toISOString().slice(0, 10) : v === undefined ? "" : v)));
  m.foto = a => JSON.stringify(a.hojas.map(h => [h.nombre, h.filas, [...h.ocultas], h.maxFilas, h.maxCols]));
  m.copias = () => (m.buscar("Pruebas de Toldot") ? m.buscar("Pruebas de Toldot").archivos : []);
  return m;
}

const PERSONA = ["Ana", "anita", "Ana Pérez"];
const base = (extra = {}) => ({ clave: CLAVE, registro: REGISTRO, anio: 2026, persona: PERSONA, solapa: "DIC26", modo: "real", ...extra });
const fila = (n, extra = {}) => ({ id: G(n), fecha: "2026-12-04", concepto: "Almuerzo " + n, actividad: "Visita", tipo: "Comida", moneda: "USD", monto: 20 + n, forma: "Efectivo", quien: "Ana Pérez", factura: "Sí", obs: "Gasto en AR $ 20.000.-", ...extra });
const ver = (m, extra = {}) => m.post({ ...base(), accion: "planilla_ver", filas: [fila(1)], ...extra });
const cargar = (m, extra = {}) => m.post({ ...base(), accion: "planilla_cargar", filas: [fila(1), fila(2)], ...extra });
const deshacer = (m, extra = {}) => m.post({ clave: CLAVE, registro: REGISTRO, accion: "planilla_deshacer", planilla: m.original.id, solapa: "DIC26", ids: [G(1)], ...extra });
const buscar = (m, extra = {}) => m.post({ clave: CLAVE, registro: REGISTRO, accion: "planilla_buscar", anio: 2026, personas: [PERSONA], ...extra });

/* ---------- Quién puede llamar ---------- */
{
  const m = armar(), antes = m.foto(m.original);
  for(const accion of ["planilla_ver", "planilla_cargar", "planilla_deshacer", "planilla_buscar"])
    eq(`${accion}: sin clave o con una que no es: «clave», y no se abre ninguna planilla`, [m.post({ ...base(), accion, clave: "" }).motivo, m.post({ ...base(), accion, clave: CLAVE + "x" }).motivo, m.aperturas.length], ["clave", "clave", 0]);
  eq("ver, cargar y buscar con otra carpeta «Registro»: «carpeta» (no es la de este programita)", [ver(m, { registro: "OtraCarpetaDeOtraOrg9" }).motivo, cargar(m, { registro: "OtraCarpetaDeOtraOrg9" }).motivo, buscar(m, { registro: "OtraCarpetaDeOtraOrg9" }).motivo], ["carpeta", "carpeta", "carpeta"]);
  eq("deshacer con otra carpeta «Registro»: «carpeta»", deshacer(m, { registro: "OtraCarpetaDeOtraOrg9" }).motivo, "carpeta");
  eq("nada cambió", [m.foto(m.original), m.aperturas.length, m.copias().length], [antes, 0, 0]);
}

/* ---------- Buscar la planilla de cada persona ---------- */
{
  const m = armar();
  eq("buscar: una planilla única, con sus solapas (solo las que parecen un mes)", buscar(m), { ok: true, resultados: [{ estado: "ok", solapas: ["ENE26", "NOV26", "DIC26"] }] });
  eq("buscar: nunca se abre la planilla de sueldos ni la «Rendición de gastos - sueldo»", [m.aperturas.includes(m.sueldos.id), m.aperturas.includes(m.sueldosRendicion.id), m.aperturas], [false, false, [m.original.id]]);
  eq("buscar: no crea nada (ni carpetas ni copias)", [m.registro.hijas.map(h => h.nombre), m.copias().length], [["2026"], 0]);
  const otra = m.carpeta("Diego", m.control); m.archivoEn(otra, "rendición DE gastos"); m.archivoEn(otra, "Rendición de gastos (copia)");
  const luz = m.carpeta("Lucía", m.control);
  const dos = m.carpeta("Olga", m.control); m.archivoEn(dos, "Rendición de gastos"); m.archivoEn(dos, "Rendicion de Gastos");
  const xl = m.carpeta("Pablo", m.control); m.archivoEn(xl, "Rendición de gastos", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const r = buscar(m, { personas: [PERSONA, ["Diego"], ["Lucía"], ["Olga"], ["Pablo"], ["Alguien Sin Carpeta"], ["Iván", "Ivan"]] });
  eq("buscar: sin mayúsculas ni tildes; una carpeta sin planilla es «falta»; dos con el mismo nombre, «varias»; un Excel no es una planilla; sin carpeta, «sin-carpeta»",
    r.resultados.map(x => x.estado), ["ok", "ilegible", "falta", "varias", "falta", "sin-carpeta", "sin-carpeta"]);
  eq("buscar: «Rendición de gastos (copia)» no cuenta como la planilla (el nombre tiene que ser el exacto)", r.resultados[1].estado, "ilegible");   // la de Diego se halló (una sola) pero no tiene hojas: se abre y falla
  eq("buscar: un año que no tiene carpeta, «sin-carpeta»", buscar(m, { anio: 2027 }).resultados, [{ estado: "sin-carpeta" }]);
  const pn = m.carpeta("Pérez Núñez", m.control); m.archivoEn(pn, "Rendición de gastos"); (() => { const a = m.todos.find(x => x.padre === pn); a.hojas = m.original.hojas; a.libro = m.original.libro; })();
  eq("buscar: por el apodo o el nombre entero también (el primero que coincida de la lista)", buscar(m, { personas: [["Zulema", "PEREZ NUNEZ"], ["x", "perez nunez"]] }).resultados.map(x => x.estado), ["ok", "ok"]);
  eq("buscar: pedido mal formado → «pedido»", [buscar(m, { personas: [] }).motivo, buscar(m, { personas: [[]] }).motivo, buscar(m, { personas: [[5]] }).motivo, buscar(m, { anio: "2026" }).motivo, buscar(m, { anio: 1999 }).motivo, buscar(m, { personas: new Array(101).fill(PERSONA) }).motivo],
    ["pedido", "pedido", "pedido", "pedido", "pedido", "pedido"]);
  const f = armar({ sinPlanilla: true });
  eq("buscar: la carpeta está pero la planilla no: «falta»", buscar(f).resultados, [{ estado: "falta" }]);
}

/* ---------- Ver: dónde seguiría y qué pasaría con cada fila ---------- */
{
  const m = armar(), antes = m.foto(m.original);
  const r = ver(m);
  eq("ver: dice la planilla, los títulos hasta «Observaciones» (con lo que no se llena) y dónde está cada columna", [r.ok, r.nombre, r.cabecera, r.columnas],
    [true, "Rendición de gastos", CABECERA, { fecha: 1, concepto: 2, actividad: 3, tipo: 4, moneda: 7, monto: 8, forma: 11, quien: 12, factura: 13, obs: 14 }]);
  eq("ver: la última fila con datos es la 4 (cabecera en la 1 y tres gastos) y lo nuevo empezaría en la 6, dejando la 5 en blanco", [r.ultima, r.desde], [4, 6]);
  eq("ver: una fila nueva es «nueva»", r.estados, ["nueva"]);
  eq("ver: en «real» no hay copia de prueba que mirar", r.copia, "no-aplica");
  eq("ver: no escribe nada, no abre la planilla de sueldos y no crea nada", [m.foto(m.original), m.aperturas.includes(m.sueldos.id), m.registro.hijas.map(h => h.nombre)], [antes, false, ["2026"]]);
  const p = ver(m, { modo: "prueba" });
  eq("ver en «prueba», sin copia todavía: lee la original y dice que se crearía (sin crear nada)", [p.ok, p.copia, p.desde, m.registro.hijas.map(h => h.nombre)], [true, "se-crea", 6, ["2026"]]);
  eq("ver: otra solapa (noviembre): la 3 es la última y seguiría en la 5", [ver(m, { solapa: "NOV26" }).ultima, ver(m, { solapa: "NOV26" }).desde], [2, 4]);
  eq("ver: una solapa solo con la cabecera: empieza justo debajo", [ver(m, { solapa: "ENE26" }).ultima, ver(m, { solapa: "ENE26" }).desde], [1, 2]);
  eq("ver: una solapa que no existe: «solapa» y cuáles hay", ver(m, { solapa: "FEB26" }), { ok: false, motivo: "solapa", solapas: ["ENE26", "NOV26", "DIC26"] });
  const t = armar({ cabeceraEn: 3 });
  const rt = ver(t);
  eq("ver: con renglones de título arriba, la cabecera se encuentra sola (fila 3) y la última es la 6", [rt.ok, rt.ultima, rt.desde], [true, 6, 8]);
  // Estados: ya cargado por Toldot, parecida a una que ya está, nueva.
  const e = armar();
  const hojaDic = e.original.hojas.find(h => h.nombre === "DIC26");
  hojaDic.filas[1].push("");   // la fila 2 (Hotel Rosario)
  hojaDic.filas[2][14] = G(1); hojaDic.maxCols = 20;  // la fila 3 lleva un ID en la columna 15 (la «Toldot» todavía no tiene título: no se toma como ID)
  const re = ver(e, { filas: [fila(1), fila(2, { fecha: "2026-12-02", concepto: "CENA", monto: 42 }), fila(3, { fecha: "2026-12-01", concepto: "hotel rosário", monto: 210 }), fila(4, { fecha: "2026-12-02", concepto: "Cena", monto: 43 }), fila(5, { fecha: "2026-12-02", concepto: "Otra cosa", monto: 42 }), fila(6, { fecha: "2026-12-05", concepto: "Cena", monto: 42 })] });
  eq("ver: sin la columna «Toldot» todavía, ninguna fila es «toldot»; con la misma fecha, monto y concepto (sin mayúsculas ni tildes) es «parecida»; con otro monto, otro concepto u otro día es «nueva»", re.estados, ["nueva", "parecida", "parecida", "nueva", "nueva", "nueva"]);
}
{
  // La columna oculta con los ID: lo cargado por Toldot se reconoce aunque el concepto o el monto hayan cambiado a mano.
  const m = armar();
  const mi = cargar(m, { filas: [fila(1), fila(2)] });
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26");
  hoja.filas.forEach(f => { if(f[1] === "Almuerzo 1") { f[1] = "Cambiado a mano"; f[7] = 999; } });
  eq("ver: lo ya cargado se reconoce por su ID aunque se haya cambiado a mano; lo demás, nuevo", ver(m, { filas: [fila(1), fila(2), fila(3)] }).estados, ["toldot", "toldot", "nueva"]);
}
{
  const m = armar();
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26");
  eq("ver: las fechas escritas a mano («2-12-2026») y los montos con signo y comas también se comparan", (() => {
    hoja.filas.push(["2-12-2026", "Peaje", "Visita", "Transporte", "", "", "USD", "$ 1,250.00", "", "", "Efectivo", "Ana", "Sí", ""]);
    return ver(m, { filas: [fila(1, { fecha: "2026-12-02", concepto: "peaje", monto: 1250 })] }).estados;
  })(), ["parecida"]);
  eq("ver: dos o más columnas sin título o con un título repetido no confunden (se usa la primera)", (() => {
    const t = armar(); const h = t.original.hojas.find(x => x.nombre === "DIC26"); h.filas[0][14] = "Monto"; h.maxCols = 20;
    return ver(t).columnas.monto;
  })(), 8);
  const c1 = armar();
  c1.original.hojas.find(h => h.nombre === "DIC26").filas[0][8] = "Cotizacion";
  eq("ver: una columna que se llama distinto (ej. «Observaciones» → «Notas») es «cabecera» con cuál falta, y no se escribe", (() => {
    const t = armar(); t.original.hojas.find(h => h.nombre === "DIC26").filas[0][13] = "Notas";
    return [ver(t).motivo, ver(t).faltan, cargar(t).motivo, t.foto(t.original) === armar().foto(armar().original)];
  })(), ["cabecera", ["obs"], "cabecera", false]);
  eq("ver: una hoja vacía o sin nada que parezca una cabecera: «cabecera»", (() => {
    const t = armar(); t.original.hojas.push({ nombre: "MAR26", filas: [["algo", "otra cosa"]], maxFilas: 10, maxCols: 5, ocultas: new Set() });
    t.original.hojas[t.original.hojas.length - 1].obj = { getName: () => "MAR26", getLastRow: () => 1, getLastColumn: () => 2, getMaxRows: () => 10, getMaxColumns: () => 5,
      getRange: () => ({ getValues: () => [["algo", "otra cosa"]] }) };
    return ver(t, { solapa: "MAR26" }).motivo;
  })(), "cabecera");
}

/* ---------- Ver: lo que se rechaza ---------- */
{
  const m = armar();
  const malos = { "un modo que no es": { modo: "otro" }, "sin modo": { modo: undefined }, "una solapa que no parece un mes": { solapa: "Resumen" }, "una solapa en minúscula": { solapa: "dic26" },
    "un año que no es un número": { anio: "2026" }, "un año con decimales": { anio: 2026.5 }, "sin nombres": { persona: [] }, "demasiados nombres": { persona: ["a", "b", "c", "d", "e", "f"] }, "un nombre que no es texto": { persona: [5] },
    "más de 200 filas": { filas: Array.from({ length: 201 }, (_, i) => fila(1)) } };
  for(const [que, extra] of Object.entries(malos)) eq(`ver rechaza ${que}: «pedido»`, ver(m, extra).motivo, "pedido");
  const filaMala = { "un ID que no es un UUID": { id: "123" }, "una fecha que no existe": { fecha: "2026-02-30" }, "una fecha escrita de otra forma": { fecha: "4/12/2026" }, "un concepto vacío": { concepto: "  " },
    "una actividad que no es de las cuatro": { actividad: "Congreso" }, "un tipo vacío": { tipo: "" }, "una moneda vacía": { moneda: "" }, "un monto que es texto": { monto: "20" }, "un monto infinito": { monto: Infinity },
    "una factura que no es Sí ni No": { factura: "Yes" }, "un concepto de más de 200 letras": { concepto: "x".repeat(201) }, "observaciones de más de 1000 letras": { obs: "x".repeat(1001) } };
  for(const [que, extra] of Object.entries(filaMala)) eq(`una fila con ${que}: «pedido»`, ver(m, { filas: [fila(1, extra)] }).motivo, "pedido");
  eq("sin la lista de filas o con algo que no es una lista: «pedido»", [ver(m, { filas: undefined }).motivo, ver(m, { filas: "x" }).motivo, ver(m, { filas: [null] }).motivo], ["pedido", "pedido", "pedido"]);
  eq("ver: de nada de eso se abrió una planilla", m.aperturas.length, 0);
}

/* ---------- Cargar en la copia de prueba ---------- */
{
  const m = armar(), antes = m.foto(m.original), copiaAntes = m.copias().length;
  const r = cargar(m, { modo: "prueba" });
  eq("prueba: se carga y dice dónde (solapa, filas 6 a 7), cuántas, que creó la copia y cómo se llama", [r.ok, r.solapa, r.desde, r.hasta, r.n, r.saltadas, r.copia, r.nombre], [true, "DIC26", 6, 7, 2, 0, "creada", "Prueba de Toldot - Ana - Rendición de gastos"]);
  const carpeta = m.buscar("Pruebas de Toldot");
  eq("prueba: la copia queda en «Registro › Pruebas de Toldot», con la marca de cuál es su original", [carpeta && carpeta.archivos.length, carpeta.archivos[0].descripcion, r.planilla === carpeta.archivos[0].id, m.registro.hijas.map(h => h.nombre)],
    [1, "toldot_prueba:" + m.original.id, true, ["2026", "Pruebas de Toldot"]]);
  eq("prueba: la planilla de la persona NO se toca (ni una celda, ni una columna oculta)", m.foto(m.original), antes);
  eq("prueba: no abre nunca la planilla de sueldos", [m.aperturas.includes(m.sueldos.id), m.aperturas.includes(m.sueldosRendicion.id), m.aperturas.includes(m.original.id)], [false, false, false]);
  const copia = carpeta.archivos[0], v = m.valores(copia, "DIC26");
  eq("prueba: la fila 5 queda en blanco y las nuevas, en la 6 y la 7, con cada dato en su columna (y vacías Cuenta, Procesado, Cotización y Subtotal ARS)",
    [v[4].every(x => x === "" || x === undefined), v[5].slice(0, 14), v[6].slice(0, 14)],
    [true, ["2026-12-04", "Almuerzo 1", "Visita", "Comida", "Empleados" && "", "", "USD", 21, "", "", "Efectivo", "Ana Pérez", "Sí", "Gasto en AR $ 20.000.-"],
      ["2026-12-04", "Almuerzo 2", "Visita", "Comida", "", "", "USD", 22, "", "", "Efectivo", "Ana Pérez", "Sí", "Gasto en AR $ 20.000.-"]]);
  eq("prueba: cada fila lleva el ID de su gasto en una columna nueva, oculta, que se llama «Toldot»", [v[0][14], v[5][14], v[6][14], [...copia.hojas.find(h => h.nombre === "DIC26").ocultas]], ["Toldot", G(1), G(2), [15]]);
  eq("prueba: la fecha se escribe como fecha de verdad (no como texto) y el monto como número", [copia.hojas.find(h => h.nombre === "DIC26").filas[5][0] instanceof Date, typeof copia.hojas.find(h => h.nombre === "DIC26").filas[5][7]], [true, "number"]);
  eq("prueba: copia el formato de la última fila con datos (la 4) a las filas nuevas (de la 6 a la 7)", m.copiasDeFormato.map(c => c.slice(0, 5)), [["DIC26", 4, 1, 1, 15]]);
  eq("prueba: las otras solapas de la copia quedan como estaban", [m.valores(copia, "NOV26").length, m.valores(copia, "ENE26").length], [2, 1]);

  const otra = cargar(m, { modo: "prueba", filas: [fila(3)] });
  eq("prueba, una segunda carga: usa la MISMA copia (no hace otra) y sigue después de la anterior, con una fila en blanco", [otra.ok, otra.copia, otra.desde, otra.hasta, m.copias().length, otra.planilla === r.planilla], [true, "existe", 9, 9, 1, true]);
  eq("prueba: la hoja de la copia tiene ahora las dos tandas, separadas por una fila en blanco", m.valores(copia, "DIC26").map(f => f[1] ?? "").slice(4), ["", "Almuerzo 1", "Almuerzo 2", "", "Almuerzo 3"]);
  const repetida = cargar(m, { modo: "prueba", filas: [fila(1), fila(2)] });
  eq("prueba: cargar de nuevo lo mismo no escribe nada (ya están por su ID): 0 filas, 2 salteadas", [repetida.ok, repetida.n, repetida.saltadas, m.valores(copia, "DIC26").length], [true, 0, 2, 9]);
  eq("prueba: dice cuáles escribió (para que Toldot anote solo esos)", [r.escritas, repetida.escritas], [[G(1), G(2)], []]);
  const mezcla = cargar(m, { modo: "prueba", filas: [fila(2), fila(4)] });
  eq("prueba: mezclando una cargada y una nueva, solo escribe la nueva", [mezcla.n, mezcla.saltadas, mezcla.desde, m.valores(copia, "DIC26").map(f => f[1] ?? "").slice(8)], [1, 1, 11, ["Almuerzo 3", "", "Almuerzo 4"]]);
  eq("prueba: la columna oculta no se crea dos veces", [...copia.hojas.find(h => h.nombre === "DIC26").ocultas], [15]);
  eq("ver en «prueba» con la copia ya hecha: mira la copia (no la original)", [ver(m, { modo: "prueba", filas: [fila(1), fila(9)] }).copia, ver(m, { modo: "prueba", filas: [fila(1), fila(9)] }).estados], ["existe", ["toldot", "nueva"]]);
  eq("y la original sigue igual", m.foto(m.original), antes);
}

/* ---------- Cargar en la planilla de verdad ---------- */
{
  const m = armar();
  const r = cargar(m, { modo: "real" });
  eq("real: escribe en la planilla de la persona (filas 6 y 7) y no hace ninguna copia", [r.ok, r.copia, r.desde, r.hasta, r.planilla === m.original.id, m.registro.hijas.map(h => h.nombre)], [true, "no-aplica", 6, 7, true, ["2026"]]);
  eq("real: quedan los dos gastos con su ID y la columna oculta", [m.valores(m.original, "DIC26").slice(5).map(f => [f[1], f[14]]), [...m.original.hojas.find(h => h.nombre === "DIC26").ocultas]], [[["Almuerzo 1", G(1)], ["Almuerzo 2", G(2)]], [15]]);
  eq("real: lo que ya estaba (las tres filas de arriba) no se tocó", m.valores(m.original, "DIC26").slice(0, 4).map(f => f.slice(0, 14)), armar().valores(armar().original, "DIC26").slice(0, 4).map(f => f.slice(0, 14)));
  eq("real: no toca la planilla de sueldos ni la otra «Rendición de gastos - sueldo»", [m.aperturas.includes(m.sueldos.id), m.aperturas.includes(m.sueldosRendicion.id), m.valores(m.sueldosRendicion, "DIC26")], [false, false, [CABECERA, ["", "NO TOCAR"]]]);
  eq("real: dos tandas, una detrás de otra con su fila en blanco", [cargar(m, { modo: "real", filas: [fila(5)] }).desde, m.valores(m.original, "DIC26").map(f => f[1] ?? "").slice(3)], [9, ["Taxi", "", "Almuerzo 1", "Almuerzo 2", "", "Almuerzo 5"]]);
}
{
  // En una solapa nueva, vacía: la primera fila va justo debajo de la cabecera (sin fila en blanco) y no se copia ningún formato.
  const m = armar();
  const r = cargar(m, { modo: "real", solapa: "ENE26" });
  eq("una solapa que solo tiene la cabecera: empieza en la fila 2, sin dejar una en blanco", [r.ok, r.desde, r.hasta], [true, 2, 3]);
  eq("y no hay una fila de arriba de donde copiar el formato", m.copiasDeFormato.length, 0);
}
{
  // La hoja no tiene filas de sobra: se agregan las que hacen falta.
  const m = armar({ solapas: { DIC26: [[dia("2026-12-01"), "Hotel", "Visita", "Alojamiento", "", "", "USD", 210, "", "", "Tarjeta", "Organización", "Sí", ""]] } });
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26"); hoja.maxFilas = 2; hoja.maxCols = 14;
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2), fila(3)] });
  eq("sin filas de sobra: agrega las que faltan (y una columna para la oculta) y escribe todo", [r.ok, r.desde, r.hasta, m.llamadasInsertar, hoja.maxFilas], [true, 4, 6, [["columnas", 14, 1], ["filas", 2, 4]], 6]);
  eq("y las tres quedaron escritas", m.valores(m.original, "DIC26").slice(3).map(f => f[1] ?? ""), ["Almuerzo 1", "Almuerzo 2", "Almuerzo 3"]);
}

/* ---------- Que no pise nada ---------- */
{
  // Debajo de los datos hay una fila de totales: ahí no se escribe encima (aunque la «última fila con datos» no la cuente).
  const m = armar();
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26");
  hoja.filas.push(["", "", "", "", "", "", "", 260.5, "", "", "", "", "", ""]);   // la fila 5: el total del mes (sin Fecha ni Concepto)
  hoja.filas.push([]); hoja.filas.push(["", "", "", "", "", "", "", "TOTAL", "", "", "", "", "", ""]);   // la fila 7
  const antes = m.foto(m.original);
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2)] });
  eq("celdas ocupadas en el lugar de las filas nuevas (la 6 y la 7): «filas-ocupadas» y no se escribe NADA (ni se crea la columna oculta)", [r.ok, r.motivo, m.foto(m.original)], [false, "filas-ocupadas", antes]);
  const sola = cargar(m, { modo: "real", filas: [fila(1)] });
  eq("con una sola fila, que cae en la 6 (libre), sí entra; la de totales de la 7 no se toca", [sola.ok, sola.desde, m.valores(m.original, "DIC26")[6][7]], [true, 6, "TOTAL"]);
}
{
  // Una columna con una fórmula en cada fila de abajo (como «Subtotal ARS»): alarga la hoja pero no cuenta como datos, y no se pisa.
  const m = armar();
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26");
  for(let i = 0; i < 20; i++) hoja.filas.push(["", "", "", "", "", "", "", "", "", "=H5*1", "", "", "", ""]);   // filas 5 a 24 con una fórmula en «Subtotal ARS»
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2)] });
  eq("una columna con fórmulas hasta el final de la hoja: la última fila con datos sigue siendo la 4 y se escribe en la 6 y la 7", [r.ok, r.desde, r.hasta], [true, 6, 7]);
  eq("las fórmulas de «Subtotal ARS» siguen ahí, sin tocar", [hoja.filas[5][9], hoja.filas[6][9], hoja.filas[10][9]], ["=H5*1", "=H5*1", "=H5*1"]);
}

/* ---------- Que nada entre como fórmula ---------- */
{
  const m = armar();
  const r = cargar(m, { modo: "real", filas: [
    fila(1, { concepto: "=HYPERLINK(\"http://x\",\"a\")", tipo: "+54 11", quien: "-Ana", obs: "@SUMA(A1)" }),
    fila(2, { concepto: "  =1+1", moneda: "=USD", forma: "+x" }),
    fila(3, { concepto: "Café con leche", obs: "Total = 5 - 3" }),
  ] });
  const v = m.valores(m.original, "DIC26").slice(5).map(f => f.slice(0, 14));
  eq("lo que empieza con =, +, - o @ se escribe como texto (con un apóstrofe adelante, que Sheets no muestra)", [v[0][1], v[0][3], v[0][11], v[0][13], v[1][1], v[1][6], v[1][10]], ["'=HYPERLINK(\"http://x\",\"a\")", "'+54 11", "'-Ana", "'@SUMA(A1)", "'=1+1", "'=USD", "'+x"]);
  eq("y lo que no empieza así, tal cual (un «=» o un «-» en el medio no importa)", [v[2][1], v[2][13]], ["Café con leche", "Total = 5 - 3"]);
  eq("los renglones de las observaciones (saltos de línea) se mantienen", (() => { const t = armar(); cargar(t, { modo: "real", filas: [fila(1, { obs: "Tarjeta terminada en 4821\nGasto en AR $ 150.000.-" })] }); return t.valores(t.original, "DIC26")[5][13]; })(), "Tarjeta terminada en 4821\nGasto en AR $ 150.000.-");
}

/* ---------- Lo que se rechaza al cargar ---------- */
{
  const m = armar(), antes = m.foto(m.original);
  eq("cargar sin filas, o con una mala, o con más de 200: «pedido», sin tocar nada",
    [cargar(m, { filas: [] }).motivo, cargar(m, { filas: [fila(1, { actividad: "Congreso" })] }).motivo, cargar(m, { filas: Array.from({ length: 201 }, () => fila(1)) }).motivo, cargar(m, { modo: "otro" }).motivo, cargar(m, { solapa: "Resumen" }).motivo],
    ["pedido", "pedido", "pedido", "pedido", "pedido"]);
  eq("una solapa que no existe: «solapa»", cargar(m, { solapa: "FEB26" }).motivo, "solapa");
  eq("otra persona sin carpeta: «sin-carpeta»; sin planilla: «sin-planilla»; con dos: «varias»", (() => {
    m.carpeta("Lucía", m.control); const d = m.carpeta("Olga", m.control); m.archivoEn(d, "Rendición de gastos"); m.archivoEn(d, "RENDICION DE GASTOS");
    return [cargar(m, { persona: ["Zulema"] }).motivo, cargar(m, { persona: ["Lucía"] }).motivo, cargar(m, { persona: ["Olga"] }).motivo];
  })(), ["sin-carpeta", "sin-planilla", "varias"]);
  eq("de nada de eso se escribió una celda ni se creó la carpeta de pruebas", [m.foto(m.original), m.copias().length], [antes, 0]);
  eq("modo «prueba» con la planilla de otra persona sin carpeta: no crea copia ni carpeta de pruebas", [cargar(m, { persona: ["Zulema"], modo: "prueba" }).motivo, m.buscar("Pruebas de Toldot")], ["sin-carpeta", undefined]);
  const o = armar(); o.bloqueado = true;
  eq("con otra copia en marcha (el cerrojo ocupado): «ocupado», y la planilla queda como estaba", [cargar(o).motivo, deshacer(o).motivo, o.foto(o.original) === armar().foto(armar().original)], ["ocupado", "ocupado", true]);
  const f = armar(); f.fallas.abrir = "Permission denied: you do not have access";
  eq("si Google no deja abrir la hoja: se dice con una palabra (permiso), nunca con lo que dijo", [cargar(f).motivo, ver(f).motivo], ["permiso", "permiso"]);
  const g = armar(); g.fallas.abrir = "Service invoked too many times in a short time";
  eq("y si pide esperar: «limite»", cargar(g).motivo, "limite");
}

/* ---------- Deshacer ---------- */
{
  const m = armar();
  const dos = cargar(m, { modo: "real", filas: [fila(1), fila(2)] }), tres = cargar(m, { modo: "real", filas: [fila(3), fila(4)] });
  eq("armado: dos tandas (filas 6-7 y 9-10)", [dos.desde, dos.hasta, tres.desde, tres.hasta, m.valores(m.original, "DIC26").map(f => f[1] ?? "").slice(3)], [6, 7, 9, 10, ["Taxi", "", "Almuerzo 1", "Almuerzo 2", "", "Almuerzo 3", "Almuerzo 4"]]);
  const r = deshacer(m, { ids: [G(3), G(4)] });
  eq("deshacer la última tanda: borra sus dos filas y la fila en blanco que las separaba; lo anterior queda igual", [r, m.valores(m.original, "DIC26").map(f => f[1] ?? "").slice(3)], [{ ok: true, borradas: 2 }, ["Taxi", "", "Almuerzo 1", "Almuerzo 2"]]);
  const r2 = deshacer(m, { ids: [G(1)] });
  eq("deshacer una sola fila del medio de una tanda: solo esa", [r2.borradas, m.valores(m.original, "DIC26").map(f => f[1] ?? "").slice(3)], [1, ["Taxi", "", "Almuerzo 2"]]);
  eq("deshacer una que ya no está: 0 (no es un error)", deshacer(m, { ids: [G(1)] }), { ok: true, borradas: 0 });
  deshacer(m, { ids: [G(2)] });
  eq("al deshacer la última fila de la primera tanda, la hoja vuelve a como estaba (sin la fila en blanco sobrante)", m.valores(m.original, "DIC26").map(f => f.slice(0, 14)), armar().valores(armar().original, "DIC26").map(f => f.slice(0, 14)));
}
{
  // Dos tandas seguidas: se deshace la de arriba y la de abajo queda separada de lo anterior por una sola fila en blanco.
  const m = armar();
  cargar(m, { modo: "real", filas: [fila(1), fila(2)] }); cargar(m, { modo: "real", filas: [fila(3)] });
  deshacer(m, { ids: [G(1), G(2)] });
  eq("deshacer la tanda de arriba con otra abajo: no quedan dos filas en blanco seguidas", m.valores(m.original, "DIC26").map(f => f[1] ?? "").slice(3), ["Taxi", "", "Almuerzo 3"]);
  eq("deshacer todo de una vez, varias tandas", (() => { const t = armar(); cargar(t, { modo: "real", filas: [fila(1)] }); cargar(t, { modo: "real", filas: [fila(2)] }); deshacer(t, { ids: [G(1), G(2)] }); return t.valores(t.original, "DIC26").map(f => f[1] ?? "").slice(3); })(), ["Taxi"]);
}
{
  const m = armar();
  cargar(m, { modo: "real", filas: [fila(1)] });
  // Una fila que cargó la persona a mano con un ID que no es de Toldot en esa columna, y otra con el mismo concepto: no se tocan.
  const hoja = m.original.hojas.find(h => h.nombre === "DIC26");
  hoja.filas[3][14] = "cualquier-cosa";
  const antes = JSON.stringify(hoja.filas);
  eq("deshacer solo borra filas con el ID de esos gastos (las de la persona, con otra cosa en esa columna o nada, no se tocan)", [deshacer(m, { ids: [G(5)] }).borradas, JSON.stringify(hoja.filas) === antes], [0, true]);
  eq("deshacer con pedidos mal formados: «pedido»", [deshacer(m, { ids: [] }).motivo, deshacer(m, { ids: ["x"] }).motivo, deshacer(m, { ids: undefined }).motivo, deshacer(m, { solapa: "dic26" }).motivo, deshacer(m, { planilla: "corto" }).motivo, deshacer(m, { ids: new Array(201).fill(G(1)) }).motivo],
    ["pedido", "pedido", "pedido", "pedido", "pedido", "pedido"]);
  eq("deshacer una solapa que no existe: «solapa»", deshacer(m, { solapa: "FEB26" }).motivo, "solapa");
}
{
  // Que no se pueda usar para tocar cualquier archivo: solo una «Rendición de gastos» de adentro de «Registro», o una copia de prueba de este programita.
  const m = armar();
  cargar(m, { modo: "real", filas: [fila(1)] });
  const f1 = m.foto(m.original), f2 = m.foto(m.sueldos), f3 = m.foto(m.sueldosRendicion);
  eq("deshacer en la planilla de sueldos: «carpeta», sin abrirla", [deshacer(m, { planilla: m.sueldos.id }).motivo, m.aperturas.filter(x => x === m.sueldos.id).length], ["carpeta", 0]);
  eq("deshacer en «Rendición de gastos - sueldo» (otro nombre): «carpeta»", deshacer(m, { planilla: m.sueldosRendicion.id }).motivo, "carpeta");
  eq("deshacer en un archivo que no existe: «carpeta»", deshacer(m, { planilla: "NoExisteEsteArchivo123" }).motivo, "carpeta");
  const afuera = armar(); const otraCarpeta = afuera.carpeta("Otra cosa", afuera.latam);   // adentro de «LatAm» pero afuera de «Registro»
  const intrusa = afuera.archivoEn(otraCarpeta, "Rendición de gastos"); (() => { intrusa.hojas = afuera.original.hojas; intrusa.libro = afuera.original.libro; })();
  eq("deshacer en una «Rendición de gastos» que está afuera de «Registro»: «carpeta»", deshacer(afuera, { planilla: intrusa.id }).motivo, "carpeta");
  const noHoja = armar(); const pdf = noHoja.archivoEn(noHoja.ana, "Rendición de gastos", "application/pdf");
  eq("deshacer en un archivo que no es una hoja de cálculo: «carpeta»", deshacer(noHoja, { planilla: pdf.id }).motivo, "carpeta");
  const c = armar(); cargar(c, { modo: "prueba", filas: [fila(1)] });
  eq("deshacer en una copia de prueba (se la reconoce por su marca): anda", [deshacer(c, { planilla: c.copias()[0].id }).borradas, c.valores(c.copias()[0], "DIC26").map(f => f[1] ?? "").slice(3)], [1, ["Taxi"]]);
  const d = armar(); const falsa = d.archivoEn(d.ana, "Otro nombre"); planilla2(falsa, d); falsa.descripcion = "una nota cualquiera";
  eq("y un archivo con otro nombre y sin esa marca no se deshace", deshacer(d, { planilla: falsa.id }).motivo, "carpeta");
  eq("nada de eso tocó las otras planillas", [m.foto(m.original), m.foto(m.sueldos), m.foto(m.sueldosRendicion)], [f1, f2, f3]);
  function planilla2(a, mm){ a.hojas = mm.original.hojas; a.libro = mm.original.libro; }
  const sin = armar(); cargar(sin, { modo: "real", filas: [fila(1)] }); sin.original.hojas.find(h => h.nombre === "DIC26").filas[0].pop(); sin.original.hojas.find(h => h.nombre === "DIC26").filas[0].length = 14;
  eq("una planilla sin la columna «Toldot»: nada que deshacer (0)", deshacer(sin).borradas, 0);
}
{
  // Cargar a un pedido que no es un JSON, a una acción que no existe: no se mueve nada.
  const m = armar();
  eq("una acción de planilla que no existe: «pedido»", m.post({ clave: CLAVE, accion: "planilla_borrar_todo" }).motivo, "pedido");
}

/* ---------- Las listas desplegables de la planilla (lo que pasó el 22/12/2026) ---------- */
// La planilla del usuario tiene listas estrictas («Rechazar la entrada») en varias columnas. Toldot mandaba «Ana Pérez» y «Sí» donde la lista dice
// «Ana» y «Si»: Google cortaba a la mitad y quedaban filas con media fila escrita (y la próxima vista las daba por «Ya está»). Acá, con una sigla inventada.
const LISTAS = { actividad: ["Rutina", "Visita", "Curso", "Seminario"], tipo: ["Reunión", "Comida", "Pasaje", "Alojamiento", "Transporte", "Compra de material", "Suscripción"],
  moneda: ["ARS", "USD"], forma: ["Efectivo", "Tarjeta", "Transferencia"], quien: ["Ana", "ORGX", "Otro"], factura: ["Si", "No"] };
const COL = { actividad: 3, tipo: 4, moneda: 7, forma: 11, quien: 12, factura: 13, obs: 14 };
// Las listas en las filas `desde`..`hasta` de una solapa (como las tiene la planilla: en toda la columna, también en las filas vacías).
const conListas = (m, { solapa = "DIC26", desde = 2, hasta = 60, estricta = true, cuales = LISTAS, archivo = m.original } = {}) => {
  const h = archivo.hojas.find(x => x.nombre === solapa);
  h.maxFilas = Math.max(h.maxFilas, hasta);
  for(const [campo, lista] of Object.entries(cuales)) h.ponerLista(COL[campo], desde, hasta, { lista, estricta });
  return h;
};
const fila5 = (m, desde = 6) => m.valores(m.original, "DIC26").slice(desde - 1).map(f => f.slice(0, 15));
{
  const m = armar(); conListas(m);
  const antes = m.foto(m.original);
  const v = ver(m, { filas: [fila(1), fila(2, { factura: "No" })] });
  eq("ver con listas: dice qué se escribiría distinto («Ana Pérez» → «Ana», «Sí» → «Si») y que no hay problemas", [v.ok, v.version, v.ajustes, v.problemas], [true, 2, [{ quien: "Ana", factura: "Si" }, { quien: "Ana" }], []]);
  eq("ver con listas no escribe nada", m.foto(m.original), antes);
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2, { factura: "No" })] });
  eq("cargar con listas estrictas: escribe las dos filas enteras, con lo que acepta cada lista", [r.ok, r.desde, r.hasta, r.escritas], [true, 6, 7, [G(1), G(2)]]);
  eq("y cada fila quedó completa: «Ana» y «Si»/«No», y el ID de Toldot", fila5(m).map(f => [f[1], f[11], f[12], f[14]]), [["Almuerzo 1", "Ana", "Si", G(1)], ["Almuerzo 2", "Ana", "No", G(2)]]);
}
{
  // Quién pagó: la persona, la organización u otra persona, con las palabras de la lista.
  const m = armar(); conListas(m);
  const v = ver(m, { filas: [
    fila(1, { quien: "Organización", pago: "organizacion" }),
    fila(2, { quien: "Organización" }),
    fila(3, { quien: "Carlos Gómez", pago: "otro" }),
    fila(4, { quien: "Otra persona", pago: "otro" }),
    fila(5, { quien: "anita", pago: "persona" }),
    fila(6, { quien: "Ana Pérez", pago: "persona", obs: "" }),
  ] });
  eq("quién pagó: la organización → su sigla (la única opción que no es la persona ni «Otro»), con o sin el dato de quién pagó",
    [v.ajustes[0].quien, v.ajustes[1].quien], ["ORGX", "ORGX"]);
  eq("quién pagó: otra persona con nombre → «Otro», y su nombre va a Observaciones (no se pierde)", v.ajustes[2], { quien: "Otro", obs: "Gasto en AR $ 20.000.-\nPagó: Carlos Gómez", factura: "Si" });
  eq("quién pagó: «Otra persona» sin nombre → «Otro», sin nota", v.ajustes[3], { quien: "Otro", factura: "Si" });
  eq("quién pagó: la persona por cualquiera de sus nombres → el de la lista", [v.ajustes[4].quien, v.ajustes[5].quien], ["Ana", "Ana"]);
  eq("y no hay problemas", v.problemas, []);
  const r = cargar(m, { modo: "real", filas: [fila(3, { quien: "Carlos Gómez", pago: "otro" })] });
  eq("cargar: lo que se escribe es lo mismo que mostró la vista", [r.ok, fila5(m)[0][11], fila5(m)[0][13]], [true, "Otro", "Gasto en AR $ 20.000.-\nPagó: Carlos Gómez"]);
}
{
  // Algo que la lista no acepta: no se escribe NINGUNA fila (ni la columna oculta) y se dice qué, en qué columna y qué acepta.
  const m = armar(); conListas(m);
  const antes = m.foto(m.original);
  const v = ver(m, { filas: [fila(1), fila(2, { moneda: "MX" }), fila(3, { moneda: "MX", tipo: "Congreso" })] });
  eq("ver: una moneda y un tipo que la lista no tiene son problemas (juntos por columna y valor, con sus filas y las opciones)", v.problemas, [
    { campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], filas: [1, 2] },
    { campo: "tipo", valor: "Congreso", opciones: LISTAS.tipo, filas: [2] }]);
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2, { moneda: "MX" })] });
  eq("cargar con un problema: «lista», con el problema, y no se escribe nada (tampoco la fila que sí entraba)", [r.ok, r.motivo, r.problemas, m.foto(m.original) === antes],
    [false, "lista", [{ campo: "moneda", valor: "MX", opciones: ["ARS", "USD"], filas: [1] }], true]);
  eq("una lista que no es estricta («Mostrar advertencia») no frena: lo que no está se escribe tal cual", (() => {
    const t = armar(); conListas(t, { estricta: false });
    const x = cargar(t, { modo: "real", filas: [fila(1, { moneda: "MX" })] });
    return [x.ok, fila5(t)[0][6], fila5(t)[0][11]];
  })(), [true, "MX", "Ana"]);
  eq("sin opción para la organización (la lista solo tiene a la persona y «Otro»): problema, no se adivina", (() => {
    const t = armar(); conListas(t, { cuales: { quien: ["Ana", "Otro"] } });
    return ver(t, { filas: [fila(1, { quien: "Organización", pago: "organizacion" })] }).problemas;
  })(), [{ campo: "quien", valor: "Organización", opciones: ["Ana", "Otro"], filas: [0] }]);
  eq("con dos opciones que podrían ser la organización: problema (tampoco se adivina)", (() => {
    const t = armar(); conListas(t, { cuales: { quien: ["Ana", "Diego", "ORGX", "Otro"] } });
    return ver(t, { filas: [fila(1, { quien: "Organización", pago: "organizacion" })] }).problemas.map(p => p.campo);
  })(), ["quien"]);
}
{
  // Otras formas de decir lo mismo, y las listas que salen de unas celdas.
  const m = armar(); conListas(m, { cuales: { moneda: ["Pesos", "U$S"], tipo: ["Comidas", "Pasajes"], factura: ["SI", "NO"] } });
  const v = ver(m, { filas: [fila(1, { moneda: "USD" }), fila(2, { moneda: "ARS", tipo: "Pasaje", factura: "No" })] });
  eq("moneda dicha de otra forma («USD» → «U$S», «ARS» → «Pesos»), la única opción que empieza igual («Comida» → «Comidas») y sin tildes ni mayúsculas («Sí» → «SI»)",
    v.ajustes, [{ tipo: "Comidas", moneda: "U$S", factura: "SI" }, { tipo: "Pasajes", moneda: "Pesos", factura: "NO" }]);
  const t = armar(); const h = t.original.hojas.find(x => x.nombre === "DIC26");
  h.ponerLista(COL.quien, 2, 60, { rango: [["Ana"], ["ORGX"], ["Otro"], [""]], estricta: true });
  eq("una lista tomada de unas celdas (no escrita a mano) también se lee", ver(t, { filas: [fila(1, { quien: "Organización", pago: "organizacion" })] }).ajustes, [{ quien: "ORGX" }]);
}
{
  // Las listas que se copian de la fila de arriba (con el formato) y las de una solapa vacía.
  const m = armar(); conListas(m, { desde: 2, hasta: 4 });   // solo en las filas con datos: las nuevas las reciben al copiar el formato
  const r = cargar(m, { modo: "real", filas: [fila(1)] });
  eq("las listas de la fila de arriba se tienen en cuenta (las nuevas las reciben al copiar el formato)", [r.ok, fila5(m)[0][11], fila5(m)[0][12]], [true, "Ana", "Si"]);
  const e = armar(); conListas(e, { solapa: "ENE26", desde: 2, hasta: 50 });
  const re = cargar(e, { modo: "real", solapa: "ENE26", filas: [fila(1, { fecha: "2026-01-10" })] });
  eq("en una solapa vacía, las listas de la primera fila nueva", [re.ok, re.desde, e.valores(e.original, "ENE26")[1][11]], [true, 2, "Ana"]);
}
{
  // Si Google corta a la mitad igual (una regla que no es una lista, un corte): se borra lo escrito y nunca quedan filas a medias.
  const m = armar(); const h = conListas(m, { cuales: {} });
  h.ponerLista(COL.quien, 2, 60, { otra: true, estricta: true });   // una regla que no es una lista (no se puede prever)
  const antes = m.valores(m.original, "DIC26").slice(0, 4).map(f => f.slice(0, 14));
  const r = cargar(m, { modo: "real", filas: [fila(1), fila(2)] });
  const despues = m.valores(m.original, "DIC26");
  eq("una regla que no se pudo prever: «lista», y las filas 6 y 7 quedan vacías (lo que alcanzó a escribir se borró)",
    [r.ok, r.motivo, despues.slice(5, 7).every(f => f.slice(0, 15).every(x => x === "")), despues.slice(0, 4).map(f => f.slice(0, 14))], [false, "lista", true, antes]);
  const c = armar(); c.fallas.escribirCol = COL.factura;
  const rc = cargar(c, { modo: "real", filas: [fila(1), fila(2)] });
  eq("un corte de Google a la mitad: «google», y tampoco quedan filas a medias", [rc.ok, rc.motivo, c.valores(c.original, "DIC26").slice(5, 7).every(f => f.slice(0, 15).every(x => x === ""))], [false, "google", true]);
  eq("la vista de después no ve nada «parecido» (no quedó ninguna media fila)", (() => { c.fallas = {}; return ver(c, { filas: [fila(1), fila(2)] }).estados; })(), ["nueva", "nueva"]);
}
{
  // En «prueba», lo mismo sobre la copia (la copia lleva las listas de la original).
  const m = armar(); conListas(m);
  const r = cargar(m, { modo: "prueba", filas: [fila(1, { quien: "Organización", pago: "organizacion" })] });
  const copia = m.copias()[0];
  eq("prueba con listas: la copia queda con la fila entera y la original sin tocar", [r.ok, m.valores(copia, "DIC26")[5][11], m.valores(copia, "DIC26")[5][12], m.valores(m.original, "DIC26").length], [true, "ORGX", "Si", 4]);
}
{
  const m = armar();
  eq("el dato de quién pagó, si viene, tiene que ser uno de los tres", [ver(m, { filas: [fila(1, { pago: "jefe" })] }).motivo, ver(m, { filas: [fila(1, { pago: "persona" })] }).ok], ["pedido", true]);
  eq("sin listas en la planilla, todo se escribe como antes (nada que ajustar)", [ver(m, { filas: [fila(1)] }).ajustes, ver(m, { filas: [fila(1)] }).problemas], [[null], []]);
}

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
