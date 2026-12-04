"use client";

import { useEffect, useState } from "react";
import { iniciales } from "@/lib/torneo/datos";

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    if (typeof window !== "undefined") window.location.reload();
    throw new Error("Sesión expirada.");
  }
  if (!res.ok) {
    const err = new Error(data.error || "Error en la solicitud.");
    err.detalles = data.detalles;
    throw err;
  }
  return data;
}

/** Escudo con fallback limpio a iniciales si no hay URL o falla al cargar. */
function Escudo({ logoUrl, nombre, size = "w-12 h-12" }) {
  const [failed, setFailed] = useState(false);
  if (!logoUrl || failed) {
    return (
      <div
        className={`${size} flex items-center justify-center bg-gradient-to-br from-red/30 to-gold/30 border-2 border-gold/50 flex-shrink-0`}
        aria-hidden="true"
      >
        <span className="font-black text-white">{iniciales(nombre)}</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={logoUrl}
      alt={`Escudo de ${nombre}`}
      className={`${size} object-contain flex-shrink-0`}
      onError={() => setFailed(true)}
    />
  );
}

export default function EquiposTab() {
  const [equipos, setEquipos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [form, setForm] = useState({ nombre: "", categoria_id: "", logo_url: "" });
  const [editingId, setEditingId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [eq, cats] = await Promise.all([
        api("/api/admin/equipos"),
        api("/api/admin/categorias"),
      ]);
      setEquipos(eq.equipos || []);
      setCategorias(cats.categorias || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(msg) {
    setOkMsg(msg);
    setTimeout(() => setOkMsg(""), 3000);
  }

  const catNombre = (id) => categorias.find((c) => c.id === id)?.nombre || "—";

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.categoria_id) {
      setError("Debes asignar obligatoriamente una categoría.");
      return;
    }
    try {
      if (editingId) {
        await api(`/api/admin/equipos/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        flash("Equipo actualizado ✅");
      } else {
        await api("/api/admin/equipos", {
          method: "POST",
          body: JSON.stringify(form),
        });
        flash("Equipo registrado ✅");
      }
      setForm({ nombre: "", categoria_id: "", logo_url: "" });
      setEditingId(null);
      await load();
    } catch (err) {
      setError([err.message, ...(err.detalles || [])].join(" · "));
    }
  }

  async function toggleActivo(equipo) {
    setError("");
    try {
      await api(`/api/admin/equipos/${equipo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ activo: !equipo.activo }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(equipo) {
    setEditingId(equipo.id);
    setForm({
      nombre: equipo.nombre,
      categoria_id: equipo.categoria_id,
      logo_url: equipo.logo_url || "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ nombre: "", categoria_id: "", logo_url: "" });
  }

  return (
    <div>
      <h2 className="font-display text-2xl text-gradient-gold mb-6">Equipos / Academias</h2>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3 mb-8">
        <div>
          <label htmlFor="eq-nombre" className="form-label">Nombre *</label>
          <input
            id="eq-nombre"
            className="form-input w-full"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            placeholder="Lucmar"
            required
          />
        </div>
        <div>
          <label htmlFor="eq-cat" className="form-label">Categoría *</label>
          <select
            id="eq-cat"
            className="form-input w-full"
            value={form.categoria_id}
            onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
            required
          >
            <option value="">Seleccionar…</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eq-logo" className="form-label">URL del escudo (opcional)</label>
          <input
            id="eq-logo"
            className="form-input w-full"
            value={form.logo_url}
            onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
            placeholder="https://…/escudo.png"
            type="url"
          />
        </div>
        <div className="flex gap-3 sm:col-span-3">
          <button type="submit" className="btn-primary">
            {editingId ? "Guardar cambios" : "Registrar equipo"}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={cancelEdit}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {okMsg && <p className="text-sm text-green-400 mb-4">{okMsg}</p>}
      {error && <p className="text-sm text-red mb-4" role="alert">{error}</p>}

      {loading ? (
        <p className="text-white/60">Cargando equipos…</p>
      ) : equipos.length === 0 ? (
        <p className="text-white/60">Aún no hay equipos registrados.</p>
      ) : (
        <ul className="space-y-3">
          {equipos.map((eq) => (
            <li
              key={eq.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-gold/20 bg-black/40 p-4"
            >
              <div className="flex items-center gap-3">
                <Escudo logoUrl={eq.logo_url} nombre={eq.nombre} />
                <div>
                  <p className="font-bold text-white">{eq.nombre}</p>
                  <p className="text-sm text-white/60">{catNombre(eq.categoria_id)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`badge-sharp text-xs ${eq.activo ? "" : "opacity-50"}`}>
                  {eq.activo ? "Activo" : "Inactivo"}
                </span>
                <button className="btn-secondary text-xs px-3 py-1" onClick={() => startEdit(eq)}>
                  Editar
                </button>
                <button
                  className="btn-secondary text-xs px-3 py-1"
                  onClick={() => toggleActivo(eq)}
                >
                  {eq.activo ? "Desactivar" : "Activar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
