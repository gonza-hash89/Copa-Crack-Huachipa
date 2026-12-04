/**
 * Validaciones de programación de partidos (sin cruces indebidos).
 *
 * Reglas:
 *  - Un equipo no puede jugar contra sí mismo.
 *  - Ambos equipos deben pertenecer a la misma categoría del partido.
 *  - A la misma hora se permite hasta 2 partidos SOLO en canchas distintas.
 *  - Nada en la misma cancha y mismo horario.
 *  - Nada de un mismo equipo duplicado en el mismo horario.
 *
 * Módulo puro y reutilizable: pensado para el panel admin, cargas
 * masivas (CSV/JSON) y automatizaciones futuras (cron/programador).
 */
import { ESTADOS, esEstadoValido, puedeTransicion } from "./estadosPartido";

export const CANCHAS = Object.freeze(["Cancha 1", "Cancha 2"]);
export const MAX_PARTIDOS_SIMULTANEOS = 2;
export const FASES = Object.freeze(["Fase Regular", "Copa Oro", "Copa Plata"]);

/** Normaliza una fecha/hora a minuto exacto (ISO) o null si es inválida. */
export function normalizarHora(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  d.setSeconds(0, 0);
  return d.toISOString();
}

/**
 * Detecta conflictos de un partido contra una lista de existentes.
 * @param {{id?, fecha_hora, cancha, equipo_a_id, equipo_b_id}} nuevo
 * @param {Array} existentes partidos ya programados (pueden venir de BD)
 * @param {Record<string,{nombre?:string}>} [equiposPorId] para mensajes con nombre
 * @returns {{conflictos: string[], hora: string|null}}
 */
export function detectarConflictos(nuevo, existentes = [], equiposPorId = {}) {
  const conflictos = [];
  const hora = normalizarHora(nuevo.fecha_hora);
  if (!hora) return { conflictos, hora: null };

  const otros = (existentes || []).filter(
    (e) => e.id !== nuevo.id && normalizarHora(e.fecha_hora) === hora
  );

  // 1. Misma cancha y mismo horario
  otros
    .filter((e) => e.cancha && e.cancha === nuevo.cancha)
    .forEach(() => {
      conflictos.push(`La ${nuevo.cancha} ya tiene un partido programado a esta hora.`);
    });

  // 2. Mismo equipo en el mismo horario (cualquier categoría)
  const nombreA = equiposPorId[nuevo.equipo_a_id]?.nombre || "El equipo local";
  const nombreB = equiposPorId[nuevo.equipo_b_id]?.nombre || "El equipo visitante";
  for (const e of otros) {
    if (e.equipo_a_id === nuevo.equipo_a_id || e.equipo_b_id === nuevo.equipo_a_id) {
      conflictos.push(`${nombreA} ya tiene un partido a esta hora.`);
    }
    if (e.equipo_a_id === nuevo.equipo_b_id || e.equipo_b_id === nuevo.equipo_b_id) {
      conflictos.push(`${nombreB} ya tiene un partido a esta hora.`);
    }
  }

  // 3. Máximo 2 partidos simultáneos (en canchas distintas)
  if (otros.length >= MAX_PARTIDOS_SIMULTANEOS) {
    conflictos.push(
      `A esta hora ya hay ${MAX_PARTIDOS_SIMULTANEOS} partidos en curso de programación (máximo permitido, en canchas distintas).`
    );
  }

  return { conflictos: [...new Set(conflictos)], hora };
}

/**
 * Valida un partido completo antes de insertar/actualizar.
 * @param {object} nuevo partido a validar
 * @param {Array} existentes partidos ya programados (excluir el propio en updates)
 * @param {{equiposPorId?: Record<string,object>, equipos?: Array}} [ctx]
 * @returns {{ok: boolean, errores: string[]}}
 */
export function validarPartido(nuevo = {}, existentes = [], ctx = {}) {
  const errores = [];

  if (!nuevo.categoria_id) errores.push("La categoría es obligatoria.");
  if (!nuevo.equipo_a_id) errores.push("El equipo local es obligatorio.");
  if (!nuevo.equipo_b_id) errores.push("El equipo visitante es obligatorio.");
  if (
    nuevo.equipo_a_id &&
    nuevo.equipo_b_id &&
    nuevo.equipo_a_id === nuevo.equipo_b_id
  ) {
    errores.push("Un equipo no puede jugar contra sí mismo.");
  }

  const numFecha = Number(nuevo.numero_fecha);
  if (!Number.isInteger(numFecha) || numFecha < 1) {
    errores.push("El número de fecha debe ser un entero mayor o igual a 1.");
  }

  if (!normalizarHora(nuevo.fecha_hora)) {
    errores.push("La fecha y hora del partido es obligatoria y debe ser válida.");
  }

  if (!nuevo.cancha || !CANCHAS.includes(nuevo.cancha)) {
    errores.push(`La cancha es obligatoria (${CANCHAS.join(" o ")}).`);
  }

  if (nuevo.fase && !FASES.includes(nuevo.fase)) {
    errores.push(`La fase debe ser una de: ${FASES.join(", ")}.`);
  }

  // Integridad de categoría (espejo del trigger de BD)
  const equiposPorId =
    ctx.equiposPorId ||
    Object.fromEntries((ctx.equipos || []).map((e) => [e.id, e]));
  if (nuevo.categoria_id && equiposPorId[nuevo.equipo_a_id]) {
    const catA = equiposPorId[nuevo.equipo_a_id].categoria_id;
    if (catA && catA !== nuevo.categoria_id) {
      errores.push(
        `El equipo local pertenece a otra categoría (${equiposPorId[nuevo.equipo_a_id].nombre || "sin nombre"}).`
      );
    }
  }
  if (nuevo.categoria_id && equiposPorId[nuevo.equipo_b_id]) {
    const catB = equiposPorId[nuevo.equipo_b_id].categoria_id;
    if (catB && catB !== nuevo.categoria_id) {
      errores.push(
        `El equipo visitante pertenece a otra categoría (${equiposPorId[nuevo.equipo_b_id].nombre || "sin nombre"}).`
      );
    }
  }

  const { conflictos } = detectarConflictos(nuevo, existentes, equiposPorId);
  errores.push(...conflictos);

  return { ok: errores.length === 0, errores: [...new Set(errores)] };
}

/**
 * Valida un LOTE de partidos (carga masiva / automatización futura).
 * Revisa cada partido contra los existentes y contra los del propio lote.
 * @returns {{ok: boolean, resultados: Array<{index:number, ok:boolean, errores:string[]}>}}
 */
export function validarLote(lote = [], existentes = []) {
  const resultados = [];
  const acumulados = [...existentes];

  lote.forEach((p, index) => {
    const { ok, errores } = validarPartido(p, acumulados);
    resultados.push({ index, ok, errores });
    if (ok) acumulados.push({ ...p, id: p.id || `lote-${index}` });
  });

  return { ok: resultados.every((r) => r.ok), resultados };
}

/** Valida una transición de estado del partido. */
export function validarTransicionEstado(desde, hasta) {
  if (!esEstadoValido(desde)) return { ok: false, errores: ["Estado actual inválido."] };
  if (!esEstadoValido(hasta)) return { ok: false, errores: ["Estado destino inválido."] };
  if (desde === hasta) return { ok: true, errores: [] };
  if (!puedeTransicion(desde, hasta)) {
    return {
      ok: false,
      errores: [`Transición no permitida: ${desde} → ${hasta}.`],
    };
  }
  return { ok: true, errores: [] };
}

/** Validación de goles al finalizar. */
export function validarMarcador(golesA, golesB) {
  const a = Number(golesA);
  const b = Number(golesB);
  if (!Number.isInteger(a) || a < 0 || !Number.isInteger(b) || b < 0) {
    return { ok: false, errores: ["Los goles deben ser enteros mayores o iguales a 0."] };
  }
  return { ok: true, errores: [] };
}

export { ESTADOS };
