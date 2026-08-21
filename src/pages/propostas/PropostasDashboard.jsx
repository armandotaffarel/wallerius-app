import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { useSelectedPreposto } from "@/hooks/useSelectedPreposto";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Calendar, Wallet, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

const fmtCurrency = (v) => `R$ ${(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

function startOfMonth(y, m) { return new Date(y, m, 1); }
function endOfMonth(y, m) { return new Date(y, m + 1, 0, 23, 59, 59); }

export default function PropostasDashboard({ user: userProp }) {
  const { user } = useAuth();
  const [propostas, setPropostas] = useState([]);
  const [loading, setLoading] = useState(true);
  const selectedPreposto = useSelectedPreposto();

  useEffect(() => {
    base44.entities.Proposta.list(1000).then((l) => setPropostas(l || [])).finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!selectedPreposto) return propostas;
    return propostas.filter((p) => (p.prepostos || []).some((x) => x.preposto_id === selectedPreposto));
  }, [propostas, selectedPreposto]);

  const now = new Date();
  const cards = useMemo(() => {
    const abertas = filtered.filter((p) => p.status === "aberta");
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const atrasadas = abertas.filter((p) => p.data_inicio && new Date(p.data_inicio) < hoje).length;
    const hojeCount = abertas.filter((p) => {
      if (!p.data_inicio) return false;
      const d = new Date(p.data_inicio); return d.toDateString() === hoje.toDateString();
    }).length;
    const em30 = abertas.filter((p) => {
      if (!p.data_inicio) return false;
      const d = new Date(p.data_inicio);
      return d >= hoje && d <= new Date(hoje.getTime() + 30 * 86400000);
    }).length;

    const apolices = filtered.filter((p) => p.status === "fechada").length;
    const outros = filtered.filter((p) => p.status === "perdida" || p.status === "cancelada").length;
    const clientes = new Set(filtered.map((p) => p.cliente_id).filter(Boolean)).size;

    const premioOf = (p) => {
      const opts = (p.opcoes || []).filter((o) => o.exibir_na_proposta !== false);
      return (opts[0]?.premio_total) || (p.opcoes?.[0]?.premio_total) || 0;
    };
    const prodNoMes = (y, m) => filtered
      .filter((p) => p.status === "fechada" && p.data_inicio)
      .filter((p) => { const d = new Date(p.data_inicio); return d.getFullYear() === y && d.getMonth() === m; })
      .reduce((s, p) => s + (premioOf(p) || 0), 0);

    let mesAtual = now.getMonth(), anoAtual = now.getFullYear();
    let mesAnt = mesAtual === 0 ? 11 : mesAtual - 1;
    let anoAnt = mesAtual === 0 ? anoAtual - 1 : anoAtual;
    const prodAtual = prodNoMes(anoAtual, mesAtual);
    const prodAnt = prodNoMes(anoAnt, mesAnt);
    const prodAnoAnteriorMesAtual = prodNoMes(anoAtual - 1, mesAtual);
    const prodAnoAnteriorMesAnt = prodNoMes(anoAnt - 1, mesAnt);
    const compAtual = prodAnoAnteriorMesAtual ? ((prodAtual - prodAnoAnteriorMesAtual) / prodAnoAnteriorMesAtual) * 100 : 0;
    const compAnt = prodAnoAnteriorMesAnt ? ((prodAnt - prodAnoAnteriorMesAnt) / prodAnoAnteriorMesAnt) * 100 : 0;

    return { atrasadas, hoje: hojeCount, em30, apolices, outros, clientes, prodAtual, prodAnt, compAtual, compAnt, mesAtual, anoAtual, mesAnt, anoAnt };
  }, [filtered, now]);

  if (loading) return <div className="p-8 text-slate-400">Carregando...</div>;

  return (
    <div className="p-6 bg-[#f8fafc] min-h-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#111827]">Início</h1>
          <p className="text-sm text-slate-500">{selectedPreposto ? "Filtrando por preposto" : "Visão geral de propostas"}</p>
        </div>
        <Link to="/propostas/lista">
          <Button className="bg-[#2563eb] text-white gap-1.5"><Plus className="h-4 w-4" /> Nova Proposta</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1 — Propostas */}
        <StatCard title="Propostas" icon={FileText}>
          <RowMini label="Atrasadas" value={cards.atrasadas} bg="#fee2e2" />
          <RowMini label="Hoje" value={cards.hoje} bg="#fef9c3" />
          <RowMini label="30 dias" value={cards.em30} bg="#dcfce7" />
        </StatCard>

        {/* Card 2 — Minha Carteira */}
        <StatCard title="Minha Carteira" icon={Wallet}>
          <RowMini label="Apólices" value={cards.apolices} bg="#dbeafe" />
          <RowMini label="Outros" value={cards.outros} bg="#f3f4f6" />
          <RowMini label="Clientes" value={cards.clientes} bg="#dcfce7" />
        </StatCard>

        {/* Card 3 — Produção mês anterior */}
        <ProdCard
          title="Produção Mês Anterior"
          icon={Calendar}
          monthLabel={`${MONTHS[cards.mesAnt]}/${String(cards.anoAnt).slice(2)}`}
          value={fmtCurrency(cards.prodAnt)}
          comparison={cards.compAnt}
        />

        {/* Card 4 — Produção mês atual */}
        <ProdCard
          title="Produção Mês Atual"
          icon={TrendingUp}
          monthLabel={`${MONTHS[cards.mesAtual]}/${String(cards.anoAtual).slice(2)}`}
          value={fmtCurrency(cards.prodAtual)}
          comparison={cards.compAtual}
          partial
        />
      </div>
    </div>
  );
}

function StatCard({ title, icon: Icon, children }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-xl shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-[#111827]">{title}</h3>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function RowMini({ label, value, bg }) {
  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-md" style={{ background: bg }}>
      <span className="text-sm text-slate-700">{label}</span>
      <span className="text-sm font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function ProdCard({ title, icon: Icon, monthLabel, value, comparison, partial }) {
  const neg = comparison < 0;
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-xl shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-[#111827]">{title}</h3>
      </div>
      <p className="text-2xl font-bold text-[#111827]">{value}</p>
      <div className="flex items-center gap-2 mt-2">
        {partial && <span className="text-xs text-slate-400">parcial •</span>}
        <span className="text-xs text-slate-500">{monthLabel}</span>
      </div>
      <div className={cn("flex items-center gap-1 mt-2 text-sm font-medium", neg ? "text-[#dc2626]" : "text-[#16a34a]")}>
        {neg ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
        {comparison >= 0 ? "+" : ""}{comparison.toFixed(1)}% vs ano anterior
      </div>
    </div>
  );
}