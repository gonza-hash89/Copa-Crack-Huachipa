/**
 * Cliente Supabase PÚBLICO (anon key + RLS) para lectura.
 * Solo para uso en servidor (API routes) con la clave anon.
 * La escritura del panel admin usa `lib/supabase/server.js` (service role).
 */
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** true cuando hay credenciales públicas configuradas. */
export function isSupabaseConfigured() {
  return Boolean(URL && ANON_KEY);
}

let cached = null;

/**
 * Cliente anon (lectura protegida por RLS). Perezoso para que el build
 * funcione sin credenciales: en ese caso las rutas usan respaldo JSON.
 */
export function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (!cached) {
    cached = createClient(URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
