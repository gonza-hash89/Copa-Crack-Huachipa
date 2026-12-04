"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CategoriasTab from "./CategoriasTab";
import EquiposTab from "./EquiposTab";
import PartidosTab from "./PartidosTab";

const TABS = [
  { id: "categorias", label: "Categorías" },
  { id: "equipos", label: "Equipos" },
  { id: "partidos", label: "Partidos" },
];

export default function AdminPanel() {
  const router = useRouter();
  const [tab, setTab] = useState("categorias");
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      setLoggingOut(false);
      router.refresh();
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="tabs-list" role="tablist" aria-label="Secciones del panel">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`tab-btn ${tab === t.id ? "active" : ""}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={logout} className="btn-secondary" disabled={loggingOut}>
          {loggingOut ? "Saliendo…" : "Cerrar sesión"}
        </button>
      </div>

      <div className="glass-card p-6 sm:p-8">
        {tab === "categorias" && <CategoriasTab />}
        {tab === "equipos" && <EquiposTab />}
        {tab === "partidos" && <PartidosTab />}
      </div>
    </div>
  );
}
