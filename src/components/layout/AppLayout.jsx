import { Outlet } from "react-router-dom";
import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { base44 } from "@/api/base44Client";

export default function AppLayout() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const userRole = user?.role || "salesperson";

  return (
    <div className="min-h-screen bg-background">
      <Sidebar userRole={userRole} />
      <div className="pl-[72px] md:pl-[260px] transition-all duration-300">
        <Header user={user} />
        <main className="p-4 md:p-6 max-w-[1600px] mx-auto">
          <Outlet context={{ user, userRole }} />
        </main>
      </div>
    </div>
  );
}