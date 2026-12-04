import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getServiceClient, isServiceConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** GET: lista todas las categorías (incluye inactivas) — solo admin. */
export async function GET(req) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!isServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase service_role no configurado en el servidor." },
      { status: 503 }
    );
  }

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("categorias")
    .select("*")
    .order("nombre", { ascending: true });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, categorias: data || [] });
}

/** POST: crea una categoría. */
export async function POST(req) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!isServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase service_role no configurado en el servidor." },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const nombre = String(body?.nombre || "").trim();
  const descripcion = String(body?.descripcion || "").trim() || null;
  if (nombre.length < 2 || nombre.length > 60) {
    return NextResponse.json(
      { ok: false, error: "El nombre debe tener entre 2 y 60 caracteres." },
      { status: 400 }
    );
  }

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("categorias")
    .insert({ nombre, descripcion, activa: body?.activa !== false })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "Ya existe una categoría con ese nombre." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, categoria: data }, { status: 201 });
}
