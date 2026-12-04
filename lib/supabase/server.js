/**
 * Cliente Supabase de SERVIDOR con service_role (bypasea RLS).
 * EXCLUSIVO de API routes en el servidor (panel /admin).
 * NUNCA importar desde componentes de cliente: expondría la clave.
 */
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** true cuando el servidor tiene service_role configurado. */
export function isServiceConfigured() {
  return Boolean(URL && SERVICE_KEY);
}

let cached = null;

/**
 * Cliente service_role. Perezoso: devuelve null si no hay credenciales
 * para que el build y el entorno local no fallen.
 */
export function getServiceClient() {
  if (!isServiceConfigured()) return null;
  if (!cached) {
    cached = createClient(URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
