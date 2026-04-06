import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import MasterDashboard from "../components/dashboard/MasterDashboard";
import ResellerDashboard from "../components/dashboard/ResellerDashboard";
import SalespersonDashboard from "../components/dashboard/SalespersonDashboard";

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [data, setData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [policies, quotes, clients, resellers, goals] = await Promise.all([
        base44.entities.Policy.list("-created_date", 200),
        base44.entities.Quote.list("-created_date", 200),
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 50),
        base44.entities.Goal.list("-created_date", 50),
      ]);
      setData({ policies, quotes, clients, resellers, goals });
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  if (userRole === "master") return <MasterDashboard data={data} user={user} />;
  if (userRole === "admin_revenda") return <ResellerDashboard data={data} user={user} />;
  return <SalespersonDashboard data={data} user={user} />;
}