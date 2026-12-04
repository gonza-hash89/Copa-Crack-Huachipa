/**
 * Utilidades para combinar tablas del torneo (categorias, equipos,
 * partidos) sin depender de nombres de constraints de Supabase.
 */

export function indexarPorId(list = []) {
  return Object.fromEntries((list || []).map((r) => [r.id, r]));
}

/**
 * Une partidos con los nombres de equipos y categoría.
 * @returns {Array} partidos enriquecidos con equipo_a_nombre, etc.
 */
export function joinPartidos(partidos = [], equipos = [], categorias = []) {
  const eq = indexarPorId(equipos);
  const cat = indexarPorId(categorias);
  return (partidos || []).map((p) => ({
    ...p,
    categoria_nombre: cat[p.categoria_id]?.nombre || null,
    equipo_a_nombre: eq[p.equipo_a_id]?.nombre || null,
    equipo_a_logo: eq[p.equipo_a_id]?.logo_url || null,
    equipo_b_nombre: eq[p.equipo_b_id]?.nombre || null,
    equipo_b_logo: eq[p.equipo_b_id]?.logo_url || null,
  }));
}

/** Formatea ISO → "dd/mm/yyyy HH:MM" (hora local del navegador). */
export function formatFechaHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO → valor `datetime-local` ("YYYY-MM-DDTHH:MM") para inputs. */
export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Iniciales para fallback de escudo (ej. "Lucmar FC" → "LF"). */
export function iniciales(nombre = "") {
  const partes = String(nombre).trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}
