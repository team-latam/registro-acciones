// La función `gastos-drive` de Supabase: copia los comprobantes de Gastos a Google Drive, con la cuenta de servicio de
// Gastos, a pedido de la app y con la sesión de quien llama. Toda la lógica está en ../_compartido/gastos_drive_funcion.mjs
// (y las carpetas, en gastos_drive.mjs), con sus pruebas; esto solo la conecta. Ver docs/rendicion-gastos/README.md, «Etapa 2».
import { atender } from "../_compartido/gastos_drive_funcion.mjs";

Deno.serve(req => atender(req, { env: k => Deno.env.get(k) }));
