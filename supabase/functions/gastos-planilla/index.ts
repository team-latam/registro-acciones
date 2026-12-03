// La función `gastos-planilla` de Supabase: carga una rendición aprobada a la planilla «Rendición de gastos» de la persona (o a una copia de prueba),
// a pedido de la app y con la sesión de un administrador; la planilla la escribe el puente (Apps Script, supabase/functions/_puente_gastos/). Toda la
// lógica está en ../_compartido/gastos_planilla_funcion.mjs (y las filas y los meses, en gastos_planilla.mjs), con sus pruebas; esto solo la conecta.
// Ver docs/rendicion-gastos/README.md, «Etapa 3».
import { atender } from "../_compartido/gastos_planilla_funcion.mjs";

Deno.serve(req => atender(req, { env: k => Deno.env.get(k) }));
