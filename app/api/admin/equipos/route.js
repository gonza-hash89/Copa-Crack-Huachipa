import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getServiceClient, isServiceConfigured } from "@/lib/supabase/server";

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

/** GET: lista todos los equipos (incluye inactivos) — solo admin. */
export async function GET(req) {
  const denied = guard(req);
  if (denied) return denied;

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("equipos")
    .select("*")
    .order("nombre", { ascending: true });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, equipos: data || [] });
}

/** POST: registra una academia/equipo (categoría obligatoria). */
export async function POST(req) {
  const denied = guard(req);
  if (denied) return denied;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const nombre = String(body?.nombre || "").trim();
  const categoriaId = body?.categoria_id;
  const logoUrl = String(body?.logo_url || "").trim() || null;

  if (nombre.length < 2 || nombre.length > 80) {
    return NextResponse.json(
      { ok: false, error: "El nombre debe tener entre 2 y 80 caracteres." },
      { status: 400 }
    );
  }
  if (!categoriaId) {
    return NextResponse.json(
      { ok: false, error: "Debes asignar obligatoriamente una categoría." },
      { status: 400 }
    );
  }
  if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
    return NextResponse.json(
      { ok: false, error: "La URL del escudo debe empezar por http:// o https://." },
      { status: 400 }
    );
  }

  const sb = getServiceClient();

  // Verificar que la categoría exista
  const { data: cat } = await sb.from("categorias").select("id").eq("id", categoriaId).maybeSingle();
  if (!cat) {
    return NextResponse.json({ ok: false, error: "La categoría seleccionada no existe." }, { status: 400 });
  }

  const { data, error } = await sb
    .from("equipos")
    .insert({ nombre, categoria_id: categoriaId, logo_url: logoUrl, activo: body?.activo !== false })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "Ese equipo ya está registrado en la categoría seleccionada." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, equipo: data }, { status: 201 });
}
