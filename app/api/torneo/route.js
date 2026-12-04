import { NextResponse } from "next/server";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { joinPartidos } from "@/lib/torneo/datos";
import { partidoPublico } from "@/lib/torneo/estadosPartido";
import { calcularTabla } from "@/lib/torneo/tablaPosiciones";

export const dynamic = "force-dynamic";

/**
 * API PÚBLICA del torneo (lectura anon con RLS).
 * Devuelve categorías activas, equipos activos, partidos con visibilidad
 * diferida de resultados (solo se exponen goles si resultado_publicado)
 * y la tabla de posiciones calculada solo con resultados publicados.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      fuente: "none",
      categorias: [],
      equipos: [],
      partidos: [],
      tabla: {},
    });
  }

  try {
    const sb = getSupabase();
    const [catsRes, eqRes, ptRes] = await Promise.all([
      sb.from("categorias").select("*").eq("activa", true).order("nombre"),
      sb.from("equipos").select("*").eq("activo", true).order("nombre"),
      sb.from("partidos").select("*").order("fecha_hora", { ascending: true }),
    ]);
    if (catsRes.error) throw catsRes.error;
    if (eqRes.error) throw eqRes.error;
    if (ptRes.error) throw ptRes.error;

    const categorias = catsRes.data || [];
    const equipos = eqRes.data || [];
    const partidos = joinPartidos(ptRes.data || [], equipos, categorias);

    // Visibilidad diferida: oculta goles de finalizados no publicados
    const partidosPublicos = partidos.map(partidoPublico);

    // Tabla por categoría con SOLO resultados publicados
    const tabla = {};
    for (const cat of categorias) {
      tabla[cat.id] = calcularTabla(partidos, equipos, cat.id);
    }

    return NextResponse.json({
      ok: true,
      fuente: "supabase",
      categorias,
      equipos: equipos.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        categoria_id: e.categoria_id,
        logo_url: e.logo_url,
      })),
      partidos: partidosPublicos,
      tabla,
    });
  } catch (e) {
    console.error("GET /api/torneo falló:", e?.message);
    return NextResponse.json(
      { ok: false, error: "No se pudieron cargar los datos del torneo.", fuente: "error" },
      { status: 500 }
    );
  }
}
