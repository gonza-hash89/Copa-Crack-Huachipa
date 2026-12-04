import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getServiceClient, isServiceConfigured } from "@/lib/supabase/server";
import { validarPartido, ESTADOS } from "@/lib/torneo/validaciones";
import { joinPartidos, indexarPorId } from "@/lib/torneo/datos";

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

/**
 * Carga contexto para validar: equipos, categorías y partidos existentes
 * del mismo día (para detectar cruces de cancha/horario/equipo).
 */
async function cargarContexto(sb, fechaHora) {
  const [equiposRes, catsRes] = await Promise.all([
    sb.from("equipos").select("id, nombre, categoria_id, activo"),
    sb.from("categorias").select("id, nombre"),
  ]);
  if (equiposRes.error) throw equiposRes.error;
  if (catsRes.error) throw catsRes.error;

  const fecha = new Date(fechaHora);
  let existentes = [];
  if (!Number.isNaN(fecha.getTime())) {
    const inicio = new Date(fecha);
    inicio.setHours(0, 0, 0, 0);
    const fin = new Date(fecha);
    fin.setHours(23, 59, 59, 999);
    const partidosRes = await sb
      .from("partidos")
      .select("id, fecha_hora, cancha, equipo_a_id, equipo_b_id, categoria_id")
      .gte("fecha_hora", inicio.toISOString())
      .lte("fecha_hora", fin.toISOString());
    if (partidosRes.error) throw partidosRes.error;
    existentes = partidosRes.data || [];
  }

  return {
    equipos: equiposRes.data || [],
    categorias: catsRes.data || [],
    existentes,
    equiposPorId: indexarPorId(equiposRes.data || []),
  };
}

/** GET: lista todos los partidos enriquecidos — solo admin. */
export async function GET(req) {
  const denied = guard(req);
  if (denied) return denied;

  const sb = getServiceClient();
  const [partidosRes, equiposRes, catsRes] = await Promise.all([
    sb.from("partidos").select("*").order("fecha_hora", { ascending: true }),
    sb.from("equipos").select("*"),
    sb.from("categorias").select("*"),
  ]);
  if (partidosRes.error) {
    return NextResponse.json({ ok: false, error: partidosRes.error.message }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    partidos: joinPartidos(partidosRes.data || [], equiposRes.data || [], catsRes.data || []),
  });
}

/** POST: crea un partido con validación de cruces (sin solapes). */
export async function POST(req) {
  const denied = guard(req);
  if (denied) return denied;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const sb = getServiceClient();

  let ctx;
  try {
    ctx = await cargarContexto(sb, body?.fecha_hora);
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }

  const nuevo = {
    categoria_id: body?.categoria_id || null,
    equipo_a_id: body?.equipo_a_id || null,
    equipo_b_id: body?.equipo_b_id || null,
    numero_fecha: Number(body?.numero_fecha),
    fase: body?.fase || "Fase Regular",
    fecha_hora: body?.fecha_hora || null,
    cancha: body?.cancha || null,
    ubicacion: String(body?.ubicacion || "").trim() || null,
    imagen_programacion_url: String(body?.imagen_programacion_url || "").trim() || null,
    estado: ESTADOS.PROGRAMADO,
  };

  const { ok, errores } = validarPartido(nuevo, ctx.existentes, { equiposPorId: ctx.equiposPorId });
  if (!ok) {
    return NextResponse.json(
      { ok: false, error: "No se puede programar el partido.", detalles: errores },
      { status: 409 }
    );
  }

  const { data, error } = await sb
    .from("partidos")
    .insert({
      ...nuevo,
      goles_a: 0,
      goles_b: 0,
      resultado_publicado: false,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23514") {
      return NextResponse.json(
        { ok: false, error: "Integridad de categoría violada: los equipos no pertenecen a la categoría del partido." },
        { status: 409 }
      );
    }
    if (error.code === "23503") {
      return NextResponse.json({ ok: false, error: "Equipo o categoría inexistente." }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, partido: data }, { status: 201 });
}
