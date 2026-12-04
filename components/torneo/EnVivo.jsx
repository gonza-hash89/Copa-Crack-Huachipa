"use client";

import { useEffect, useState } from "react";
import { ESTADOS } from "@/lib/torneo/estadosPartido";
import { formatFechaHora } from "@/lib/torneo/datos";

/**
 * Jornada en curso: partidos EN JUEGO ahora (con cancha), finalizados
 * del día (sin marcador si aún no fue publicado) y próximos programados.
 */
export default function EnVivo() {
  const [data, setData] = useState(null);
  const [estado, setEstado] = useState("loading"); // loading | ok | empty | error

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
        setEstado((d.partidos || []).length ? "ok" : "empty");
      })
      .catch(() => alive && setEstado("error"));
    return () => {
      alive = false;
    };
  }, []);

  const enJuego = (data?.partidos || []).filter((p) => p.estado === ESTADOS.EN_JUEGO);
  const finalizados = (data?.partidos || [])
    .filter((p) => p.estado === ESTADOS.FINALIZADO)
    .slice(-6)
    .reverse();
  const programados = (data?.partidos || [])
    .filter((p) => p.estado === ESTADOS.PROGRAMADO)
    .slice(0, 6);

  return (
    <section id="en-vivo" className="px-4 py-16">
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <span className="badge-sharp">Jornada en curso</span>
          <h2 className="font-display mt-6 text-4xl sm:text-5xl text-gradient-gold" data-text="EN VIVO">
            EN VIVO
          </h2>
          <p className="mt-2 text-white/60">Partidos en las canchas y resultados de la fecha</p>
        </div>

        {estado === "loading" && (
          <p className="text-center text-white/60">Cargando partidos…</p>
        )}

        {estado === "error" && (
          <p className="text-center text-white/60">
            No se pudieron cargar los partidos. Inténtalo más tarde.
          </p>
        )}

        {(estado === "empty" || (estado === "ok" && !enJuego.length && !finalizados.length && !programados.length)) && (
          <div className="table-container gold-border">
            <div className="glass-card p-8 text-center">
              <h3 className="font-display text-2xl text-gradient-gold mb-2">Próximamente</h3>
              <p className="text-white/60 max-w-md mx-auto">
                La jornada comenzará pronto. Los partidos en juego y resultados se mostrarán aquí.
              </p>
            </div>
          </div>
        )}

        {estado === "ok" && enJuego.length > 0 && (
          <div className="mb-10">
            <h3 className="font-display text-xl sm:text-2xl text-white mb-4 flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-red animate-pulse" aria-hidden="true" />
              Ahora en la cancha
            </h3>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {enJuego.map((p) => (
                <li
                  key={p.id}
                  className="glass-card border-red/50 p-5 relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red to-gold" />
                  <div className="flex items-center justify-between mb-3">
                    <span className="badge-sharp text-xs bg-red text-white">EN JUEGO</span>
                    <span className="text-xs text-gold font-bold uppercase">{p.cancha || "Cancha"}</span>
                  </div>
                  <p className="font-bold text-white text-lg leading-tight">{p.equipo_a_nombre}</p>
                  <p className="text-center text-gold font-display text-sm my-1">VS</p>
                  <p className="font-bold text-white text-lg leading-tight">{p.equipo_b_nombre}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-white/60">
                    <span>{p.categoria_nombre}</span>
                    <span>Fecha {p.numero_fecha}</span>
                  </div>
                  <p className="mt-2 text-xs text-white/40">{formatFechaHora(p.fecha_hora)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {estado === "ok" && finalizados.length > 0 && (
          <div className="mb-10">
            <h3 className="font-display text-xl sm:text-2xl text-white mb-4">Finalizados</h3>
            <ul className="space-y-3">
              {finalizados.map((p) => (
                <li
                  key={p.id}
                  className="glass-card px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="badge-sharp text-xs bg-white/20 text-white">FINALIZADO</span>
                    <span className="text-white/70">
                      {p.equipo_a_nombre}{" "}
                      {p.marcador_visible ? (
                        <span className="font-display text-gradient-gold mx-1">
                          {p.goles_a} - {p.goles_b}
                        </span>
                      ) : (
                        <span className="mx-1 text-white/40 italic">
                          marcador en revisión
                        </span>
                      )}{" "}
                      {p.equipo_b_nombre}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-white/50">
                    <span>{p.cancha}</span>
                    <span>{p.categoria_nombre}</span>
                    <span>Fecha {p.numero_fecha}</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-white/40 text-center">
              Los marcadores se publican tras la revisión oficial para la tabla de posiciones.
            </p>
          </div>
        )}

        {estado === "ok" && programados.length > 0 && (
          <div>
            <h3 className="font-display text-xl sm:text-2xl text-white mb-4">Próximos partidos</h3>
            <ul className="space-y-3">
              {programados.map((p) => (
                <li
                  key={p.id}
                  className="glass-card px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="badge-sharp text-xs">PROGRAMADO</span>
                    <span className="text-white/70">
                      {p.equipo_a_nombre}{" "}
                      <span className="text-gold mx-1">vs</span>{" "}
                      {p.equipo_b_nombre}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-white/50">
                    <span className="text-gold">{formatFechaHora(p.fecha_hora)}</span>
                    <span>{p.cancha}</span>
                    <span>{p.categoria_nombre}</span>
                    <span>Fecha {p.numero_fecha}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
