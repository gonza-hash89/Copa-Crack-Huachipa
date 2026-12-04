"use client";

import { useEffect, useState } from "react";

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

export default function CategoriasTab() {
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [form, setForm] = useState({ nombre: "", descripcion: "" });
  const [editingId, setEditingId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const data = await api("/api/admin/categorias");
      setCategorias(data.categorias || []);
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

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await api(`/api/admin/categorias/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        flash("Categoría actualizada ✅");
      } else {
        await api("/api/admin/categorias", {
          method: "POST",
          body: JSON.stringify(form),
        });
        flash("Categoría creada ✅");
      }
      setForm({ nombre: "", descripcion: "" });
      setEditingId(null);
      await load();
    } catch (err) {
      setError([err.message, ...(err.detalles || [])].join(" · "));
    }
  }

  async function toggleActiva(cat) {
    setError("");
    try {
      await api(`/api/admin/categorias/${cat.id}`, {
        method: "PATCH",
        body: JSON.stringify({ activa: !cat.activa }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(cat) {
    setEditingId(cat.id);
    setForm({ nombre: cat.nombre, descripcion: cat.descripcion || "" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ nombre: "", descripcion: "" });
  }

  return (
    <div>
      <h2 className="font-display text-2xl text-gradient-gold mb-6">Categorías</h2>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 mb-8">
        <div>
          <label htmlFor="cat-nombre" className="form-label">Nombre *</label>
          <input
            id="cat-nombre"
            className="form-input w-full"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            placeholder="Sub-08"
            required
          />
        </div>
        <div>
          <label htmlFor="cat-desc" className="form-label">Descripción</label>
          <input
            id="cat-desc"
            className="form-input w-full"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            placeholder="Nacidos hasta 2018"
          />
        </div>
        <div className="flex gap-3 sm:col-span-2">
          <button type="submit" className="btn-primary">
            {editingId ? "Guardar cambios" : "Crear categoría"}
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
        <p className="text-white/60">Cargando categorías…</p>
      ) : categorias.length === 0 ? (
        <p className="text-white/60">Aún no hay categorías. Crea la primera.</p>
      ) : (
        <ul className="space-y-3">
          {categorias.map((cat) => (
            <li
              key={cat.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-gold/20 bg-black/40 p-4"
            >
              <div>
                <p className="font-bold text-white">{cat.nombre}</p>
                <p className="text-sm text-white/60">{cat.descripcion || "Sin descripción"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`badge-sharp text-xs ${cat.activa ? "" : "opacity-50"}`}
                >
                  {cat.activa ? "Activa" : "Inactiva"}
                </span>
                <button className="btn-secondary text-xs px-3 py-1" onClick={() => startEdit(cat)}>
                  Editar
                </button>
                <button
                  className="btn-secondary text-xs px-3 py-1"
                  onClick={() => toggleActiva(cat)}
                >
                  {cat.activa ? "Desactivar" : "Activar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
