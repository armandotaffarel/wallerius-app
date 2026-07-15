import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { DeleteGuardProvider } from "@/lib/DeleteGuardContext";
import NewQuoteAlertListener from "./NewQuoteAlertListener";

export default function AppLayout() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {
      setUser({ role: "vendedor", full_name: "Usuário" });
    });
  }, []);

  const userRole = user?.role || "vendedor";

  return (
    <DeleteGuardProvider>
      <NewQuoteAlertListener user={user} />
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar userRole={userRole} />
        <div className="flex flex-col flex-1 overflow-hidden">
          <Header user={user} />
          <main className="flex-1 overflow-y-auto p-6 kanban-scrollbar">
            <Outlet context={{ user, userRole }} />
          </main>
        </div>
      </div>
    </DeleteGuardProvider>
  );
}