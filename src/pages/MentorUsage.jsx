import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  BarChart3, MessageSquare, Users, Image as ImageIcon, Mic,
  CheckCircle2, XCircle, History, Lock
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import PeriodFilter from "@/components/shared/PeriodFilter";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from "@/components/ui/select";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";
import { toUtcDate } from "@/lib/dateFormat";

const fmtDateTime = (dtStr) => {
  if (!dtStr) return "—";
  try {
    return toUtcDate(dtStr).toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return dtStr;
  }
};

const ROLE_LABEL = {
  master: "Master",
  admin: "Admin",
  backoffice: "Backoffice",
  admin_revenda: "Gestor Revenda",
  gestor_grupo: "Gestor Grupo",
  vendedor: "Vendedor",
  preposto: "Preposto"
};

const firstName = (str) => (str || "").split(" ")[0] || "—";

// Histórico de uso do Mentor Comercial — visível SOMENTE para o gestor Master.
// Cada interação com a IA (texto, imagem/print ou áudio) é registrada na entidade
// MentorUsageLog; aqui o Master visualiza o volume por usuário, mídia e o detalhe
// de cada conversa (recorte da mensagem e da resposta).
export default function MentorUsage() {
  const { user } = useOutletContext() || {};
  const role = user?.role;
  const isMaster = role === "master" || role === "admin";

  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState([]);
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [userFilter, setUserFilter] = useState("all");
  const [showFull, setShowFull] = useState({});

  useEffect(() => {
    const load = async () => {
      if (user && !isMaster) {
        setLoading(false);
        return;
      }
      try {
        const data = await base44.entities.MentorUsageLog.list("-created_date", 2000);
        setLogs(data || []);
      } catch (e) {
        console.error("erro mentor usage logs:", e);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    };
    if (user) load();
  }, [user, isMaster]);

  const range = useMemo(
    () => getPeriodRange(periodKey, customRange),
    [periodKey, customRange]
  );

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (!isDateInRange(l.created_date, range)) return false;
      if (userFilter !== "all" && l.user_email !== userFilter) return false;
      return true;
    });
  }, [logs, range, userFilter]);

  const usersSet = useMemo(() => {
    const set = new Set();
    logs.forEach((l) => l.user_email && set.add(l.user_email));
    return Array.from(set);
  }, [logs]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const successCount = filtered.filter((l) => l.success).length;
    const byUser = new Map();
    filtered.forEach((l) => {
      const key = l.user_email || "(sem email)";
      if (!byUser.has(key)) {
        byUser.set(key, {
          email: key,
          name: l.user_name || key,
          count: 0,
          withImage: 0,
          withAudio: 0
        });
      }
      const entry = byUser.get(key);
      entry.count++;
      if (l.has_image) entry.withImage++;
      if (l.has_audio) entry.withAudio++;
    });
    return {
      total,
      successCount,
      failed: total - successCount,
      users: total > 0 ? byUser.size : 0,
      withImage: filtered.filter((l) => l.has_image).length,
      withAudio: filtered.filter((l) => l.has_audio).length,
      byUser: Array.from(byUser.values()).sort((a, b) => b.count - a.count)
    };
  }, [filtered]);

  const chartData = useMemo(
    () =>
      stats.byUser.slice(0, 10).map((u) => ({
        name: firstName(u.name).slice(0, 14),
        interacoes: u.count
      })),
    [stats]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!isMaster) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Histórico do Mentor IA"
          subtitle="Registro de uso do Mentor Comercial por usuário"
        />
        <div className="flex flex-col items-center justify-center h-64 space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold">Acesso restrito</p>
          <p className="text-xs text-muted-foreground max-w-md text-center">
            Apenas gestores Master podem visualizar o histórico de uso do Mentor
            Comercial.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Histórico do Mentor IA"
        subtitle="Registro de uso do Mentor Comercial por usuário (Master-only)"
      />

      <div className="flex flex-wrap items-center gap-2">
        <PeriodFilter
          value={periodKey}
          onChange={setPeriodKey}
          customRange={customRange}
          onCustomRangeChange={setCustomRange}
        />
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Usuário:</span>
          <Select value={userFilter} onValueChange={setUserFilter}>
            <SelectTrigger className="h-8 w-60 text-xs">
              <SelectValue placeholder="Todos os usuários" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os usuários</SelectItem>
              {usersSet.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={History}
          label="Interações"
          value={stats.total}
          sub={`${stats.successCount} ok · ${stats.failed} falhas`}
          color="primary"
        />
        <StatCard
          icon={Users}
          label="Usuários ativos"
          value={stats.users}
          sub="no período"
          color="secondary"
        />
        <StatCard
          icon={ImageIcon}
          label="Com imagem/print"
          value={stats.withImage}
          sub="análise multimodal"
          color="chart3"
        />
        <StatCard
          icon={Mic}
          label="Com áudio"
          value={stats.withAudio}
          sub="transcrição automática"
          color="secondary"
        />
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" /> Top 10 usuários por interações
        </h3>
        {chartData.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Sem interações no período selecionado.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12
                }}
              />
              <Bar
                dataKey="interacoes"
                name="Interações"
                fill="hsl(var(--primary))"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" /> Detalhe das interações ({filtered.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 font-medium">Quando</th>
                <th className="pb-2 font-medium">Usuário</th>
                <th className="pb-2 font-medium">Perfil</th>
                <th className="pb-2 font-medium">Mensagem</th>
                <th className="pb-2 font-medium">Mídia</th>
                <th className="pb-2 font-medium text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-muted-foreground text-xs"
                  >
                    Nenhuma interação no período/filtro selecionado.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => {
                  const expanded = showFull[l.id];
                  return (
                    <tr key={l.id} className="border-b border-border/50 last:border-0 align-top">
                      <td className="py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDateTime(l.created_date)}
                      </td>
                      <td className="py-2.5 font-medium">{l.user_name || l.user_email}</td>
                      <td className="py-2.5 text-muted-foreground">
                        {ROLE_LABEL[l.user_role] || l.user_role || "—"}
                      </td>
                      <td className="py-2.5 max-w-md">
                        <p className="text-xs text-foreground line-clamp-3">
                          {l.message_snippet || "—"}
                        </p>
                        {l.response_snippet && (
                          <button
                            className="text-[11px] text-primary hover:underline mt-1"
                            onClick={() =>
                              setShowFull((s) => ({ ...s, [l.id]: !s[l.id] }))
                            }
                          >
                            {expanded ? "− ocultar resposta" : "+ ver resposta"}
                          </button>
                        )}
                        {expanded && l.response_snippet && (
                          <p className="text-xs text-muted-foreground mt-1 bg-muted/40 rounded p-2 whitespace-pre-wrap">
                            {l.response_snippet}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-1">
                          {l.has_image && (
                            <ImageIcon className="h-3.5 w-3.5 text-chart-3" />
                          )}
                          {l.has_audio && (
                            <Mic className="h-3.5 w-3.5 text-secondary" />
                          )}
                          {!l.has_image && !l.has_audio && (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 text-center">
                        {l.success ? (
                          <CheckCircle2 className="h-4 w-4 text-secondary inline" />
                        ) : (
                          <XCircle className="h-4 w-4 text-destructive inline" />
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}