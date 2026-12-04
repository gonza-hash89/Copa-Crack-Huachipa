import { cookies } from "next/headers";
import { isValidSessionToken, ADMIN_COOKIE, isAuthConfigured } from "@/lib/adminAuth";
import LoginForm from "./LoginForm";
import AdminPanel from "./AdminPanel";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Panel de Administración",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  const cookieStore = cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  const authed = isAuthConfigured() && isValidSessionToken(token);

  return (
    <section className="min-h-[70vh] px-4 py-16">
      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="text-center mb-10">
          <span className="badge-sharp">Administración</span>
          <h1 className="font-display mt-6 text-4xl sm:text-5xl text-gradient-gold" data-text="ADMIN">
            PANEL ADMIN
          </h1>
          <p className="mt-2 text-white/60">Gestión del torneo · Copa Crack Perú</p>
        </div>

        {!isAuthConfigured() ? (
          <div className="glass-card max-w-lg mx-auto p-8 text-center">
            <h2 className="font-display text-2xl text-gradient-gold mb-3">Configuración pendiente</h2>
            <p className="text-white/60 text-sm">
              Define la variable <code className="text-gold">ADMIN_PASSWORD</code> en{" "}
              <code className="text-gold">.env.local</code> y en Vercel para habilitar el acceso.
            </p>
          </div>
        ) : authed ? (
          <AdminPanel />
        ) : (
          <LoginForm />
        )}
      </div>
    </section>
  );
}
