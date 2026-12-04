/**
 * Autenticación del panel /admin.
 * - Contraseña validada SOLO en el servidor (ADMIN_PASSWORD).
 * - Sesión mediante cookie firmada HMAC-SHA256, HttpOnly + SameSite=Lax.
 * - Nunca se expone la contraseña ni claves secretas al cliente.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const ADMIN_COOKIE = "cc_admin_session";
const TTL_MS = 8 * 60 * 60 * 1000; // 8 horas

function getSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

/** true cuando ADMIN_PASSWORD está definida (local .env.local o Vercel). */
export function isAuthConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

/** Comparación en tiempo constante de la contraseña enviada. */
export function verifyPassword(input) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof input !== "string" || input.length === 0) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    timingSafeEqual(b, b); // consume tiempo similar
    return false;
  }
  return timingSafeEqual(a, b);
}

function sign(payload) {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

/** Token de sesión: `<expiraMs>.<firmaHMAC>`. */
export function createSessionToken() {
  const exp = Date.now() + TTL_MS;
  return `${exp}.${sign(`cc-admin:${exp}`)}`;
}

export function isValidSessionToken(token) {
  if (!token || !getSecret()) return false;
  const [expStr, sig] = String(token).split(".");
  const exp = Number(expStr);
  if (!exp || !sig || Date.now() >= exp) return false;
  const expected = sign(`cc-admin:${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Lee la cookie de sesión desde las cabeceras de la request. */
export function readSessionFromRequest(req) {
  const raw = req.headers.get("cookie") || "";
  const match = raw.match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** true si la request trae una sesión de admin válida. */
export function isAdminRequest(req) {
  return isValidSessionToken(readSessionFromRequest(req));
}

/** Cabecera Set-Cookie para iniciar sesión (HttpOnly, SameSite=Lax). */
export function sessionSetCookie(token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL_MS / 1000}${secure}`;
}

/** Cabecera Set-Cookie para cerrar sesión. */
export function sessionClearCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

/** 401 estándar para rutas admin protegidas. */
export function unauthorized() {
  return NextResponse.json(
    { ok: false, error: "No autorizado. Inicia sesión en /admin." },
    { status: 401 }
  );
}

/**
 * Guard de ruta admin: devuelve null si hay sesión válida,
 * o una respuesta 401 lista para retornar.
 * También aplica rate limiting al intento.
 */
export function requireAdmin(req) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_PASSWORD no está configurada en el servidor." },
      { status: 503 }
    );
  }
  const rl = checkRateLimit(`admin:${getClientIp(req)}`, 60, 60 * 1000);
  if (!rl.allowed) return unauthorized();
  if (!isAdminRequest(req)) return unauthorized();
  return null;
}
