/* ======================================================================
   «Verificar los permisos» y la prueba de Realtime cuentan las mismas tablas (30/11/2026)

   El 30/11/2026 el usuario corrió «Verificar los permisos» contra la base de verdad y dio rojo: la base publica en vivo (Realtime) dieciocho tablas y el verificador
   (`supabase/verificar/permisos.sql`) todavía esperaba las dieciséis de antes de que se sumaran `gastos_cambios` (el cambio de moneda) y `gastos_destinos` (los viajes
   con varios destinos). La base estaba bien: la lista del verificador era vieja. Esta prueba compara las dos listas (la del verificador y la de
   `supabase/pruebas/88-tiempo-real.sql`, que se cuida con cada cambio de la base) para que no vuelvan a separarse sin que nadie lo vea.
   ====================================================================== */
import fs from "node:fs";
import { fileURLToPath as __aRuta } from "node:url";
const RAIZ = __aRuta(new URL("../../", import.meta.url));
let pass = 0, fail = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), x = JSON.stringify(w); if(a === x) pass++; else { fail++; console.log(`✗ ${n}\n   esperado: ${x}\n   obtenido: ${a}`); } };

const lista = (archivo, despuesDe) => {
  const txt = fs.readFileSync(RAIZ + archivo, "utf8");
  const desde = despuesDe ? txt.indexOf(despuesDe) : 0;
  const m = /'((?:[a-z_]+,){5,}[a-z_]+)'/.exec(txt.slice(desde));
  return m ? m[1].split(",").sort() : [];
};
const verificador = lista("supabase/verificar/permisos.sql", "-- 4. Realtime");
const prueba = lista("supabase/pruebas/88-tiempo-real.sql", "las únicas publicadas");

eq("las dos listas tienen tablas (la prueba mide algo)", [verificador.length > 10, prueba.length > 10], [true, true]);
eq("el verificador de la base de verdad espera las mismas tablas en vivo que la prueba de la base", verificador, prueba);
eq("…y son dieciocho (las ocho de siempre, personas, las tres de la Agenda y las seis de Gastos)", verificador.length, 18);
eq("el texto del verificador dice dieciocho (no una cuenta vieja)", /dieciocho tablas de siempre/.test(fs.readFileSync(RAIZ + "supabase/verificar/permisos.sql", "utf8")), true);

console.log(`${pass} pasaron, ${fail} fallaron`);
process.exit(fail ? 1 : 0);
