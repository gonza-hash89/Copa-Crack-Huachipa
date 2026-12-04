/**
 * Estados del partido y control de publicación diferida de resultados.
 *
 * Flujo del día del torneo:
 *   programado → en_juego → finalizado → (revisión) → resultado publicado
 *
 * Mientras un partido finalizado NO esté publicado, el marcador NO se
 * expone en la vista pública (ni en la tabla de posiciones).
 */

export const ESTADOS = Object.freeze({
  PROGRAMADO: "programado",
  EN_JUEGO: "en_juego",
  FINALIZADO: "finalizado",
});

export const ESTADOS_LABEL = Object.freeze({
  programado: "Programado",
  en_juego: "En juego",
  finalizado: "Finalizado",
});

/** Transiciones permitidas entre estados. */
export const TRANSICIONES = Object.freeze({
  programado: ["en_juego"],
  en_juego: ["finalizado"],
  finalizado: [],
});

export function esEstadoValido(estado) {
  return Object.values(ESTADOS).includes(estado);
}

export function puedeTransicion(desde, hasta) {
  if (!esEstadoValido(desde) || !esEstadoValido(hasta)) return false;
  return (TRANSICIONES[desde] || []).includes(hasta);
}

export function esEnJuego(partido) {
  return partido?.estado === ESTADOS.EN_JUEGO;
}

export function esFinalizado(partido) {
  return partido?.estado === ESTADOS.FINALIZADO;
}

/** true si el resultado ya fue revisado y habilitado para tabla. */
export function resultadoPublicado(partido) {
  return esFinalizado(partido) && partido?.resultado_publicado === true;
}

/** Solo un partido finalizado puede publicar/ocultar su resultado. */
export function puedePublicarResultado(partido) {
  return esFinalizado(partido);
}

/**
 * Forma PÚBLICA de un partido: oculta goles de partidos finalizados
 * aún no publicados (evita exponer goleadas sin revisar).
 */
export function partidoPublico(partido) {
  const base = {
    id: partido.id,
    categoria_id: partido.categoria_id,
    equipo_a_id: partido.equipo_a_id,
    equipo_b_id: partido.equipo_b_id,
    numero_fecha: partido.numero_fecha,
    fase: partido.fase,
    fecha_hora: partido.fecha_hora,
    cancha: partido.cancha,
    ubicacion: partido.ubicacion,
    imagen_programacion_url: partido.imagen_programacion_url || null,
    estado: partido.estado,
    resultado_publicado: partido.resultado_publicado === true,
    created_at: partido.created_at,
  };

  if (resultadoPublicado(partido)) {
    base.goles_a = partido.goles_a ?? 0;
    base.goles_b = partido.goles_b ?? 0;
    base.marcador_visible = true;
  } else {
    base.goles_a = null;
    base.goles_b = null;
    base.marcador_visible = false;
  }
  return base;
}

/** Etiqueta de resultado para la UI pública. */
export function etiquetaResultado(partido) {
  if (esEnJuego(partido)) return "En juego ahora";
  if (esFinalizado(partido)) {
    return resultadoPublicado(partido) ? "Resultado publicado" : "Finalizado · resultado en revisión";
  }
  return "Programado";
}
