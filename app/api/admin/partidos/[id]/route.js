import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getServiceClient, isServiceConfigured } from "@/lib/supabase/server";
import {
  validarPartido,
  validarTransicionEstado,
  validarMarcador,
  ESTADOS,
} from "@/lib/torneo/validaciones";
import { puedePublicarResultado } from "@/lib/torneo/estadosPartido";
import { indexarPorId } from "@/lib/torneo/datos";

export const dynamic = "force-dynamic";

function guard(req) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!isServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase service_role no configurado en el servidor." },
      { status: 503 }
    );
  }
  return null;
}

async function getPartido(sb, id) {
  const { data, error } = await sb.from("partidos").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * PATCH: actualiza un partido.
 * - Cambios de programación (fecha, cancha, equipos, categoría) re-validan cruces.
 * - Cambio de estado respeta flujo programado → en_juego → finalizado.
 * - resultado_publicado solo permite cambiarlo si el partido está finalizado.
 */
export async function PATCH(req, { params }) {
  const denied = guard(req);
  if (denied) return denied;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const sb = getServiceClient();

  let actual;
  try {
    actual = await getPartido(sb, params.id);
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
  if (!actual) {
    return NextResponse.json({ ok: false, error: "Partido no encontrado." }, { status: 404 });
  }

  const patch = {};

  // --- Transición de estado ---
  if (body?.estado !== undefined && body.estado !== actual.estado) {
    const t = validarTransicionEstado(actual.estado, body.estado);
    if (!t.ok) {
      return NextResponse.json({ ok: false, error: t.errores.join(" ") }, { status: 409 });
    }
    patch.estado = body.estado;
  }

  // --- Marcador ---
  const quiereGoles = body?.goles_a !== undefined || body?.goles_b !== undefined;
  if (quiereGoles) {
    const golesA = body.goles_a !== undefined ? Number(body.goles_a) : actual.goles_a;
    const golesB = body.goles_b !== undefined ? Number(body.goles_b) : actual.goles_b;
    const m = validarMarcador(golesA, golesB);
    if (!m.ok) {
      return NextResponse.json({ ok: false, error: m.errores.join(" ") }, { status: 400 });
    }
    patch.goles_a = golesA;
    patch.goles_b = golesB;
  }

  // Si llega a finalizado sin goles explícitos, conserva los existentes (default 0).
  if (patch.estado === ESTADOS.FINALIZADO && !quiereGoles) {
    patch.goles_a = actual.goles_a ?? 0;
    patch.goles_b = actual.goles_b ?? 0;
  }

  // --- Publicación diferida de resultado ---
  if (body?.resultado_publicado !== undefined) {
    const estadoFinal = patch.estado || actual.estado;
    const simulado = { ...actual, estado: estadoFinal };
    if (body.resultado_publicado && !puedePublicarResultado(simulado)) {
      return NextResponse.json(
        { ok: false, error: "Solo se pueden publicar resultados de partidos finalizados." },
        { status: 409 }
      );
    }
    patch.resultado_publicado = Boolean(body.resultado_publicado);
  }

  // --- Cambios de programación: re-validar cruces ---
  const programacionKeys = ["fecha_hora", "cancha", "equipo_a_id", "equipo_b_id", "categoria_id", "numero_fecha", "fase", "ubicacion", "imagen_programacion_url"];
  const cambioProgramacion = programacionKeys.some(
    (k) => body?.[k] !== undefined && String(body[k]) !== String(actual[k] ?? "")
  );

  if (cambioProgramacion) {
    const candidato = {
      ...actual,
      ...patch,
      fecha_hora: body.fecha_hora ?? actual.fecha_hora,
      cancha: body.cancha ?? actual.cancha,
      equipo_a_id: body.equipo_a_id ?? actual.equipo_a_id,
      equipo_b_id: body.equipo_b_id ?? actual.equipo_b_id,
      categoria_id: body.categoria_id ?? actual.categoria_id,
      numero_fecha: Number(body.numero_fecha ?? actual.numero_fecha),
      fase: body.fase ?? actual.fase,
    };

    const [equiposRes, partidosDiaRes] = await Promise.all([
      sb.from("equipos").select("id, nombre, categoria_id"),
      (async () => {
        const fecha = new Date(candidato.fecha_hora);
        const inicio = new Date(fecha);
        inicio.setHours(0, 0, 0, 0);
        const fin = new Date(fecha);
        fin.setHours(23, 59, 59, 999);
        return sb
          .from("partidos")
          .select("id, fecha_hora, cancha, equipo_a_id, equipo_b_id")
          .neq("id", params.id)
          .gte("fecha_hora", inicio.toISOString())
          .lte("fecha_hora", fin.toISOString());
      })(),
    ]);
    if (equiposRes.error) {
      return NextResponse.json({ ok: false, error: equiposRes.error.message }, { status: 500 });
    }
    if (partidosDiaRes.error) {
      return NextResponse.json({ ok: false, error: partidosDiaRes.error.message }, { status: 500 });
    }

    const { ok, errores } = validarPartido(candidato, partidosDiaRes.data || [], {
      equiposPorId: indexarPorId(equiposRes.data || []),
    });
    if (!ok) {
      return NextResponse.json(
        { ok: false, error: "Conflicto de programación.", detalles: errores },
        { status: 409 }
      );
    }

    for (const k of ["fecha_hora", "cancha", "equipo_a_id", "equipo_b_id", "categoria_id", "fase", "ubicacion", "imagen_programacion_url"]) {
      if (body?.[k] !== undefined) patch[k] = candidato[k];
    }
    if (body?.numero_fecha !== undefined) patch.numero_fecha = candidato.numero_fecha;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, error: "Nada que actualizar." }, { status: 400 });
  }

  const { data, error } = await sb
    .from("partidos")
    .update(patch)
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    if (error.code === "23514") {
      return NextResponse.json(
        { ok: false, error: "Integridad de categoría violada: los equipos no pertenecen a la categoría del partido." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, partido: data });
}

/** DELETE: elimina un partido. */
export async function DELETE(req, { params }) {
  const denied = guard(req);
  if (denied) return denied;

  const sb = getServiceClient();
  const { error } = await sb.from("partidos").delete().eq("id", params.id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
