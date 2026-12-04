import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  verifyPassword,
  isAuthConfigured,
  createSessionToken,
  sessionSetCookie,
  sessionClearCookie,
  isAdminRequest,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/** GET: estado de sesión (para pintar login o panel). */
export async function GET(req) {
  return NextResponse.json({
    ok: true,
    auth: isAdminRequest(req),
    configured: isAuthConfigured(),
  });
}

/** POST: login con contraseña validada SOLO en el servidor. */
export async function POST(req) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_PASSWORD no está configurada en el servidor." },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`admin-login:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Demasiados intentos. Inténtalo en unos minutos." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  }

  const password = typeof body?.password === "string" ? body.password : "";
  if (!verifyPassword(password)) {
    return NextResponse.json({ ok: false, error: "Contraseña incorrecta." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", sessionSetCookie(createSessionToken()));
  return res;
}

/** DELETE: cerrar sesión (borra la cookie HttpOnly). */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", sessionClearCookie());
  return res;
}
