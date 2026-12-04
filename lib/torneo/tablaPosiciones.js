/**
 * Cálculo de tabla de posiciones SOLO con resultados publicados.
 * Un partido cuenta si está finalizado y resultado_publicado = true;
 * los finalizados pendientes de revisión NO influyen en la tabla.
 */
import { resultadoPublicado } from "./estadosPartido";

const PUNTOS_VICTORIA = 3;
const PUNTOS_EMPATE = 1;

/**
 * @param {Array} partidos partidos del torneo (con estado y resultado_publicado)
 * @param {Array} equipos equipos del torneo
 * @param {string} [categoriaId] filtrar por categoría (opcional)
 * @returns {Array} filas ordenadas: pts, dg, gf, nombre
 */
export function calcularTabla(partidos = [], equipos = [], categoriaId = null) {
  const stats = new Map();

  const ensure = (id) => {
    if (!stats.has(id)) {
      stats.set(id, {
        id,
        pj: 0,
        pg: 0,
        pe: 0,
        pp: 0,
        gf: 0,
        gc: 0,
        dg: 0,
        pts: 0,
      });
    }
    return stats.get(id);
  };

  // Incluir equipos sin partidos (aparecen con ceros)
  (equipos || [])
    .filter((e) => !categoriaId || e.categoria_id === categoriaId)
    .forEach((e) => ensure(e.id));

  (partidos || []).forEach((p) => {
    if (!resultadoPublicado(p)) return; // solo publicados
    if (categoriaId && p.categoria_id !== categoriaId) return;
    const ga = Number(p.goles_a ?? 0);
    const gb = Number(p.goles_b ?? 0);
    const a = ensure(p.equipo_a_id);
    const b = ensure(p.equipo_b_id);

    a.pj += 1;
    b.pj += 1;
    a.gf += ga;
    a.gc += gb;
    b.gf += gb;
    b.gc += ga;

    if (ga > gb) {
      a.pg += 1;
      b.pp += 1;
      a.pts += PUNTOS_VICTORIA;
    } else if (ga < gb) {
      b.pg += 1;
      a.pp += 1;
      b.pts += PUNTOS_VICTORIA;
    } else {
      a.pe += 1;
      b.pe += 1;
      a.pts += PUNTOS_EMPATE;
      b.pts += PUNTOS_EMPATE;
    }
  });

  const eq = Object.fromEntries((equipos || []).map((e) => [e.id, e]));

  return [...stats.values()]
    .map((s) => ({
      ...s,
      dg: s.gf - s.gc,
      nombre: eq[s.id]?.nombre || "Equipo",
      logo_url: eq[s.id]?.logo_url || null,
    }))
    .sort(
      (x, y) =>
        y.pts - x.pts ||
        y.dg - x.dg ||
        y.gf - x.gf ||
        x.nombre.localeCompare(y.nombre)
    )
    .map((row, i) => ({ ...row, pos: i + 1 }));
}
