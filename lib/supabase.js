/**
 * Compatibilidad: la ruta /api/opiniones importa "@/lib/supabase".
 * La implementación vive en lib/supabase/client.js (lectura pública anon).
 */
export { isSupabaseConfigured, getSupabase } from "@/lib/supabase/client";
