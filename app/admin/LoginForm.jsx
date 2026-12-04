"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión.");
        return;
      }
      setPassword("");
      router.refresh();
    } catch {
      setError("Error de red. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card max-w-md mx-auto p-8">
      <h2 className="font-display text-2xl text-gradient-gold mb-6 text-center">Iniciar Sesión</h2>

      <label htmlFor="admin-password" className="form-label">
        Contraseña de administrador
      </label>
      <input
        id="admin-password"
        type="password"
        className="form-input w-full"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
        autoComplete="current-password"
        required
      />

      {error && (
        <p className="mt-3 text-sm text-red" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary w-full mt-6" disabled={loading}>
        {loading ? "Verificando…" : "Entrar al Panel"}
      </button>

      <p className="mt-4 text-xs text-white/40 text-center">
        Acceso restringido. La sesión usa una cookie segura HttpOnly.
      </p>
    </form>
  );
}
