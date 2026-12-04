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

/** PATCH: edita un equipo (nombre, categoría, escudo, activo). */
export async function PATCH(req, { params }) {
  const denied = guard(req);
  if (denied) return denied;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const patch = {};
  if (body?.nombre !== undefined) {
    const nombre = String(body.nombre).trim();
    if (nombre.length < 2 || nombre.length > 80) {
      return NextResponse.json(
        { ok: false, error: "El nombre debe tener entre 2 y 80 caracteres." },
        { status: 400 }
      );
    }
    patch.nombre = nombre;
  }
  if (body?.categoria_id !== undefined) {
    if (!body.categoria_id) {
      return NextResponse.json(
        { ok: false, error: "La categoría es obligatoria." },
        { status: 400 }
      );
    }
    patch.categoria_id = body.categoria_id;
  }
  if (body?.logo_url !== undefined) {
    const logoUrl = String(body.logo_url).trim() || null;
    if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
      return NextResponse.json(
        { ok: false, error: "La URL del escudo debe empezar por http:// o https://." },
        { status: 400 }
      );
    }
    patch.logo_url = logoUrl;
  }
  if (body?.activo !== undefined) patch.activo = Boolean(body.activo);

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, error: "Nada que actualizar." }, { status: 400 });
  }

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("equipos")
    .update(patch)
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "Ese equipo ya existe en la categoría destino." },
        { status: 409 }
      );
    }
    if (error.code === "PGRST116") {
      return NextResponse.json({ ok: false, error: "Equipo no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, equipo: data });
}

/** DELETE: elimina equipo (bloqueado por FK si tiene partidos). */
export async function DELETE(req, { params }) {
  const denied = guard(req);
  if (denied) return denied;

  const sb = getServiceClient();
  const { error } = await sb.from("equipos").delete().eq("id", params.id);
  if (error) {
    if (error.code === "23503") {
      return NextResponse.json(
        { ok: false, error: "No se puede eliminar: tiene partidos programados. Desactívalo en su lugar." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
