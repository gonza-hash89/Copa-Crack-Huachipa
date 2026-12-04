"use client";

import { useEffect, useState } from "react";
import { iniciales } from "@/lib/torneo/datos";

function TeamCell({ team }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-10 flex-shrink-0">
        {team.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logo_url}
            alt={`Escudo de ${team.nombre}`}
            className="w-full h-full object-contain"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-red/30 to-gold/30 border-2 border-gold/50 flex items-center justify-center">
            <span className="font-black text-lg text-white">{iniciales(team.nombre)}</span>
          </div>
        )}
      </div>
      <span className="font-medium text-white">{team.nombre}</span>
    </div>
  );
}

/**
 * Tabla de posiciones controlada: solo entran los resultados
 * PUBLICADOS tras la revisión oficial. Sin datos publicados se
 * muestra el aviso "Próximamente" (misma estética del sitio).
 */
export default function TablaPosiciones() {
  const [data, setData] = useState(null);
  const [estado, setEstado] = useState("loading");
  const [activa, setActiva] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/torneo", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (!d.ok) {
          setEstado("error");
          return;
        }
        setData(d);
        const cats = d.categorias || [];
        setActiva((prev) => prev || cats[0]?.id || null);
        setEstado("ok");
      })
      .catch(() => alive && setEstado("error"));
    return () => {
      alive = false;
    };
  }, []);

  const categorias = data?.categorias || [];
  const filas = (activa && data?.tabla?.[activa]) || [];
  const conResultados = filas.some((f) => f.pj > 0);

  return (
    <section id="posiciones" className="px-4 py-16">
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <span className="badge-sharp">Clasificación</span>
          <h2 className="font-display mt-6 text-4xl sm:text-5xl text-gradient-gold" data-text="POSICIONES">
            TABLA DE POSICIONES
          </h2>
          <p className="mt-2 text-white/60">Clasificación oficial por categoría</p>
        </div>

        {categorias.length > 0 && (
          <div className="tabs-list justify-center mb-8" role="tablist" aria-label="Categorías">
            {categorias.map((cat) => (
              <button
                key={cat.id}
                role="tab"
                aria-selected={activa === cat.id}
                onClick={() => setActiva(cat.id)}
                className={`tab-btn ${activa === cat.id ? "active" : ""}`}
              >
                {cat.nombre}
              </button>
            ))}
          </div>
        )}

        {estado === "loading" && (
          <p className="text-center text-white/60">Cargando posiciones…</p>
        )}

        {(estado === "error" || !conResultados) && estado !== "loading" && (
          <div className="table-container gold-border">
            <div className="glass-card p-8 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red/20 to-gold/20 border-2 border-gold/30 flex items-center justify-center mx-auto">
                  <svg className="w-10 h-10 text-gold-bright" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="text-center">
                  <h3 className="font-display text-2xl sm:text-3xl text-gradient-gold mb-2">Próximamente</h3>
                  <p className="text-white/60 max-w-md mx-auto">
                    La tabla se actualizará con los resultados oficiales una vez publicados tras la revisión de cada jornada.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {estado === "ok" && conResultados && (
          <div className="table-container gold-border overflow-x-auto">
            <table className="table w-full">
              <thead>
                <tr>
                  <th className="text-left">Pos</th>
                  <th className="text-left">Equipo</th>
                  <th>PJ</th>
                  <th>PG</th>
                  <th>PE</th>
                  <th>PP</th>
                  <th>GF</th>
                  <th>GC</th>
                  <th>DG</th>
                  <th>PTS</th>
                </tr>
              </thead>
              <tbody>
                {filas
                  .filter((f) => f.pj > 0)
                  .map((f) => (
                    <tr key={f.id}>
                      <td className="font-display text-gold">{f.pos}</td>
                      <td>
                        <TeamCell team={f} />
                      </td>
                      <td>{f.pj}</td>
                      <td>{f.pg}</td>
                      <td>{f.pe}</td>
                      <td>{f.pp}</td>
                      <td>{f.gf}</td>
                      <td>{f.gc}</td>
                      <td className={f.dg > 0 ? "text-green-400" : f.dg < 0 ? "text-red" : "text-white/60"}>
                        {f.dg > 0 ? "+" : ""}
                        {f.dg}
                      </td>
                      <td className="font-display text-gradient-gold">{f.pts}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {estado === "ok" && conResultados && (
          <p className="mt-4 text-xs text-white/40 text-center">
            Solo se muestran resultados oficiales publicados tras la revisión.
          </p>
        )}
      </div>
    </section>
  );
}
