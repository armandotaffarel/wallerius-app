import { Outlet } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { DeleteGuardProvider } from "@/lib/DeleteGuardContext";
import NewQuoteAlertListener from "./NewQuoteAlertListener";
import FaviconBadgeNotifier from "./FaviconBadgeNotifier";
import QuoteSoundAlertNotifier from "./QuoteSoundAlertNotifier";
import ForceReloadListener from "./ForceReloadListener";
import { useAuth } from "@/lib/AuthContext";
import { useDemo } from "@/lib/useDemo";
import DemoBanner from "./DemoBanner";

export default function AppLayout() {
  // O usuário autenticado já foi resolvido pelo AuthProvider antes desta rota ser renderizada.
  // Evita uma segunda checagem de auth.me() que, ao falhar de forma transitória, antes
  // "rebaixava" o usuário para um vendedor fictício e derrubava a fila do operador.
  const { user } = useAuth();
  const isDemo = useDemo();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userRole = user?.role || "vendedor";

  return (
    <DeleteGuardProvider>
      <NewQuoteAlertListener user={user} />
      <FaviconBadgeNotifier user={user} />
      <QuoteSoundAlertNotifier user={user} />
      <ForceReloadListener />
      <div className="flex h-screen overflow-hidden bg-background">
        <div className="hidden md:flex"><Sidebar user={user} userRole={userRole} /></div>
        {mobileMenuOpen && <>
          <button aria-label="Fechar menu" className="fixed inset-0 z-40 bg-foreground/50 md:hidden" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 left-0 z-50 md:hidden" onClick={(e) => { if (e.target.closest('a')) setMobileMenuOpen(false); }}><Sidebar user={user} userRole={userRole} /></div>
        </>}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {isDemo && <DemoBanner />}
          <Header user={user} onMenuClick={() => setMobileMenuOpen(true)} />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 kanban-scrollbar">
            <Outlet context={{ user, userRole }} />
          </main>
        </div>
      </div>
    </DeleteGuardProvider>
  );
}