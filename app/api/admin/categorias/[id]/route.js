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

/** PATCH: edita nombre/descripción/activa de una categoría. */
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
    if (nombre.length < 2 || nombre.length > 60) {
      return NextResponse.json(
        { ok: false, error: "El nombre debe tener entre 2 y 60 caracteres." },
        { status: 400 }
      );
    }
    patch.nombre = nombre;
  }
  if (body?.descripcion !== undefined) {
    patch.descripcion = String(body.descripcion).trim() || null;
  }
  if (body?.activa !== undefined) {
    patch.activa = Boolean(body.activa);
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, error: "Nada que actualizar." }, { status: 400 });
  }

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("categorias")
    .update(patch)
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "Ya existe una categoría con ese nombre." },
        { status: 409 }
      );
    }
    if (error.code === "PGRST116") {
      return NextResponse.json({ ok: false, error: "Categoría no encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, categoria: data });
}

/** DELETE: elimina categoría (bloqueado por FK si tiene equipos). */
export async function DELETE(req, { params }) {
  const denied = guard(req);
  if (denied) return denied;

  const sb = getServiceClient();
  const { error } = await sb.from("categorias").delete().eq("id", params.id);
  if (error) {
    if (error.code === "23503") {
      return NextResponse.json(
        { ok: false, error: "No se puede eliminar: tiene equipos o partidos asociados. Desactívala en su lugar." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
