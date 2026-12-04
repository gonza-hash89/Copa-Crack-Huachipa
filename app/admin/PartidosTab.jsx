"use client";

import { useEffect, useMemo, useState } from "react";
import { ESTADOS, ESTADOS_LABEL } from "@/lib/torneo/estadosPartido";
import { CANCHAS, FASES } from "@/lib/torneo/validaciones";
import { formatFechaHora, toLocalInput } from "@/lib/torneo/datos";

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

const EMPTY_FORM = {
  categoria_id: "",
  equipo_a_id: "",
  equipo_b_id: "",
  numero_fecha: "1",
  fase: "Fase Regular",
  fecha_hora: "",
  cancha: "Cancha 1",
  ubicacion: "",
  imagen_programacion_url: "",
};

const ESTADO_BADGE = {
  [ESTADOS.PROGRAMADO]: "badge-sharp text-xs",
  [ESTADOS.EN_JUEGO]: "badge-sharp text-xs bg-red text-white",
  [ESTADOS.FINALIZADO]: "badge-sharp text-xs bg-white/20 text-white",
};

export default function PartidosTab() {
  const [categorias, setCategorias] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [partidos, setPartidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [golesDraft, setGolesDraft] = useState({}); // id -> {a, b}

  async function load() {
    setLoading(true);
    try {
      const [cats, eqs, pts] = await Promise.all([
        api("/api/admin/categorias"),
        api("/api/admin/equipos"),
        api("/api/admin/partidos"),
      ]);
      setCategorias(cats.categorias || []);
      setEquipos(eqs.equipos || []);
      setPartidos(pts.partidos || []);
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

  function showError(err) {
    setError([err.message, ...(err.detalles || [])].join("\n"));
  }

  // Equipos filtrados por la categoría elegida (regla principal)
  const equiposDeCategoria = useMemo(() => {
    return equipos.filter(
      (e) => e.categoria_id === form.categoria_id && e.activo !== false
    );
  }, [equipos, form.categoria_id]);

  function handleCategoriaChange(catId) {
    // Cambiar categoría resetea los equipos seleccionados (evita cruces inválidos)
    setForm({ ...form, categoria_id: catId, equipo_a_id: "", equipo_b_id: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.categoria_id) {
      setError("Primero debes elegir la categoría; los equipos se filtran por ella.");
      return;
    }
    if (!form.equipo_a_id || !form.equipo_b_id) {
      setError("Selecciona el equipo local y el visitante.");
      return;
    }
    if (form.equipo_a_id === form.equipo_b_id) {
      setError("Un equipo no puede jugar contra sí mismo.");
      return;
    }

    const payload = {
      ...form,
      numero_fecha: Number(form.numero_fecha),
      fecha_hora: form.fecha_hora ? new Date(form.fecha_hora).toISOString() : null,
    };

    try {
      if (editingId) {
        await api(`/api/admin/partidos/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        flash("Partido actualizado ✅");
      } else {
        await api("/api/admin/partidos", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flash("Partido programado ✅");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await load();
    } catch (err) {
      showError(err);
    }
  }

  async function transition(id, estado) {
    setError("");
    try {
      await api(`/api/admin/partidos/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ estado }),
      });
      flash(`Estado → ${ESTADOS_LABEL[estado]} ✅`);
      await load();
    } catch (err) {
      showError(err);
    }
  }

  async function saveGoles(id) {
    setError("");
    const g = golesDraft[id] || {};
    try {
      await api(`/api/admin/partidos/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          estado: ESTADOS.FINALIZADO,
          goles_a: Number(g.a ?? 0),
          goles_b: Number(g.b ?? 0),
        }),
      });
      flash("Resultado cargado (pendiente de publicación) ✅");
      await load();
    } catch (err) {
      showError(err);
    }
  }

  async function togglePublicado(p) {
    setError("");
    try {
      await api(`/api/admin/partidos/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ resultado_publicado: !p.resultado_publicado }),
      });
      flash(p.resultado_publicado ? "Resultado ocultado del público" : "Resultado PUBLICADO en la web ✅");
      await load();
    } catch (err) {
      showError(err);
    }
  }

  async function remove(id) {
    if (!confirm("¿Eliminar este partido? Esta acción no se puede deshacer.")) return;
    setError("");
    try {
      await api(`/api/admin/partidos/${id}`, { method: "DELETE" });
      flash("Partido eliminado ✅");
      await load();
    } catch (err) {
      showError(err);
    }
  }

  function startEdit(p) {
    setEditingId(p.id);
    setForm({
      categoria_id: p.categoria_id || "",
      equipo_a_id: p.equipo_a_id || "",
      equipo_b_id: p.equipo_b_id || "",
      numero_fecha: String(p.numero_fecha || 1),
      fase: p.fase || "Fase Regular",
      fecha_hora: toLocalInput(p.fecha_hora),
      cancha: p.cancha || "Cancha 1",
      ubicacion: p.ubicacion || "",
      imagen_programacion_url: p.imagen_programacion_url || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  const nombreEquipo = (id) => equipos.find((e) => e.id === id)?.nombre || "—";
  const catNombre = (id) => categorias.find((c) => c.id === id)?.nombre || "—";

  return (
    <div>
      <h2 className="font-display text-2xl text-gradient-gold mb-2">Programación de Partidos</h2>
      <p className="text-sm text-white/60 mb-6">
        Elige primero la categoría: los selectores de equipo solo mostrarán equipos de esa
        categoría. Máximo 2 partidos simultáneos por hora en canchas distintas.
      </p>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3 mb-8">
        <div>
          <label htmlFor="pt-cat" className="form-label">1. Categoría *</label>
          <select
            id="pt-cat"
            className="form-input w-full"
            value={form.categoria_id}
            onChange={(e) => handleCategoriaChange(e.target.value)}
            required
          >
            <option value="">Seleccionar…</option>
            {categorias.filter((c) => c.activa !== false).map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pt-eq-a" className="form-label">2. Equipo local *</label>
          <select
            id="pt-eq-a"
            className="form-input w-full"
            value={form.equipo_a_id}
            onChange={(e) => setForm({ ...form, equipo_a_id: e.target.value })}
            disabled={!form.categoria_id}
            required
          >
            <option value="">
              {form.categoria_id ? "Seleccionar…" : "Elige categoría primero"}
            </option>
            {equiposDeCategoria
              .filter((e) => e.id !== form.equipo_b_id)
              .map((e) => (
                <option key={e.id} value={e.id}>{e.nombre}</option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="pt-eq-b" className="form-label">3. Equipo visitante *</label>
          <select
            id="pt-eq-b"
            className="form-input w-full"
            value={form.equipo_b_id}
            onChange={(e) => setForm({ ...form, equipo_b_id: e.target.value })}
            disabled={!form.categoria_id}
            required
          >
            <option value="">
              {form.categoria_id ? "Seleccionar…" : "Elige categoría primero"}
            </option>
            {equiposDeCategoria
              .filter((e) => e.id !== form.equipo_a_id)
              .map((e) => (
                <option key={e.id} value={e.id}>{e.nombre}</option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="pt-fecha" className="form-label">Fecha (jornada) *</label>
          <input
            id="pt-fecha"
            type="number"
            min="1"
            className="form-input w-full"
            value={form.numero_fecha}
            onChange={(e) => setForm({ ...form, numero_fecha: e.target.value })}
            required
          />
        </div>

        <div>
          <label htmlFor="pt-fase" className="form-label">Fase</label>
          <select
            id="pt-fase"
            className="form-input w-full"
            value={form.fase}
            onChange={(e) => setForm({ ...form, fase: e.target.value })}
          >
            {FASES.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pt-hora" className="form-label">Fecha y hora *</label>
          <input
            id="pt-hora"
            type="datetime-local"
            className="form-input w-full"
            value={form.fecha_hora}
            onChange={(e) => setForm({ ...form, fecha_hora: e.target.value })}
            required
          />
        </div>

        <div>
          <label htmlFor="pt-cancha" className="form-label">Cancha *</label>
          <select
            id="pt-cancha"
            className="form-input w-full"
            value={form.cancha}
            onChange={(e) => setForm({ ...form, cancha: e.target.value })}
            required
          >
            {CANCHAS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pt-ubic" className="form-label">Ubicación</label>
          <input
            id="pt-ubic"
            className="form-input w-full"
            value={form.ubicacion}
            onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
            placeholder="Cerro Camote, Huachipa"
          />
        </div>

        <div>
          <label htmlFor="pt-img" className="form-label">URL afiche (opcional)</label>
          <input
            id="pt-img"
            type="url"
            className="form-input w-full"
            value={form.imagen_programacion_url}
            onChange={(e) => setForm({ ...form, imagen_programacion_url: e.target.value })}
            placeholder="https://…/afiche.png"
          />
        </div>

        <div className="flex gap-3 sm:col-span-3">
          <button type="submit" className="btn-primary">
            {editingId ? "Guardar cambios" : "Programar partido"}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={cancelEdit}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {okMsg && <p className="text-sm text-green-400 mb-4">{okMsg}</p>}
      {error && (
        <p className="text-sm text-red mb-4 whitespace-pre-line" role="alert">{error}</p>
      )}

      <h3 className="font-display text-xl text-gradient-gold mb-4">Partidos programados</h3>

      {loading ? (
        <p className="text-white/60">Cargando partidos…</p>
      ) : partidos.length === 0 ? (
        <p className="text-white/60">Aún no hay partidos programados.</p>
      ) : (
        <ul className="space-y-3">
          {partidos.map((p) => {
            const g = golesDraft[p.id] || { a: p.goles_a ?? 0, b: p.goles_b ?? 0 };
            return (
              <li
                key={p.id}
                className="border border-gold/20 bg-black/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-white/70">
                    <span className="badge-sharp text-xs">Fecha {p.numero_fecha}</span>
                    <span className="text-white/40">·</span>
                    <span>{p.categoria_nombre}</span>
                    <span className="text-white/40">·</span>
                    <span>{formatFechaHora(p.fecha_hora)}</span>
                    <span className="text-white/40">·</span>
                    <span className="text-gold">{p.cancha}</span>
                  </div>
                  <span className={ESTADO_BADGE[p.estado] || "badge-sharp text-xs"}>
                    {ESTADOS_LABEL[p.estado] || p.estado}
                    {p.estado === ESTADOS.FINALIZADO &&
                      (p.resultado_publicado ? " · PUBLICADO" : " · sin publicar")}
                  </span>
                </div>

                <p className="font-bold text-white">
                  {p.equipo_a_nombre}{" "}
                  <span className="text-gold mx-1">vs</span>{" "}
                  {p.equipo_b_nombre}
                  {p.estado === ESTADOS.FINALIZADO && (
                    <span className="ml-3 text-gradient-gold font-display">
                      {p.goles_a} - {p.goles_b}
                    </span>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {p.estado === ESTADOS.PROGRAMADO && (
                    <button
                      className="btn-primary text-xs px-3 py-1"
                      onClick={() => transition(p.id, ESTADOS.EN_JUEGO)}
                    >
                      ▶ Iniciar partido
                    </button>
                  )}

                  {p.estado === ESTADOS.EN_JUEGO && (
                    <>
                      <label className="text-xs text-white/60" htmlFor={`g-a-${p.id}`}>
                        Local
                      </label>
                      <input
                        id={`g-a-${p.id}`}
                        type="number"
                        min="0"
                        className="form-input w-16 px-2 py-1 text-sm"
                        value={g.a}
                        onChange={(e) =>
                          setGolesDraft({ ...golesDraft, [p.id]: { ...g, a: e.target.value } })
                        }
                      />
                      <label className="text-xs text-white/60" htmlFor={`g-b-${p.id}`}>
                        Visitante
                      </label>
                      <input
                        id={`g-b-${p.id}`}
                        type="number"
                        min="0"
                        className="form-input w-16 px-2 py-1 text-sm"
                        value={g.b}
                        onChange={(e) =>
                          setGolesDraft({ ...golesDraft, [p.id]: { ...g, b: e.target.value } })
                        }
                      />
                      <button
                        className="btn-primary text-xs px-3 py-1"
                        onClick={() => saveGoles(p.id)}
                      >
                        ⏹ Finalizar con resultado
                      </button>
                    </>
                  )}

                  {p.estado === ESTADOS.FINALIZADO && (
                    <button
                      className={`text-xs px-3 py-1 border ${
                        p.resultado_publicado
                          ? "border-green-400 text-green-400"
                          : "border-gold text-gold"
                      } hover:bg-white/5`}
                      onClick={() => togglePublicado(p)}
                    >
                      {p.resultado_publicado
                        ? "✓ Publicado — ocultar"
                        : "Publicar resultado en la web"}
                    </button>
                  )}

                  <button
                    className="btn-secondary text-xs px-3 py-1"
                    onClick={() => startEdit(p)}
                  >
                    Editar
                  </button>
                  <button
                    className="text-xs px-3 py-1 border border-red/50 text-red hover:bg-red/10"
                    onClick={() => remove(p.id)}
                  >
                    Eliminar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
