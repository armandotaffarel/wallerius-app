import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Clock, CheckCircle2, XCircle, Percent } from "lucide-react";

const CLOSED_STATUSES = ["transmitida", "apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];
const EFETIVADA_STATUSES = ["negocio_efetivado", "apolice_emitida"];
const PERDIDA_STATUSES = ["negocio_perdido"];

// Dashboard global das renovações de carteira: mantém métricas atualizadas em
// tempo real (subscription em Quote) — carteira ativa, efetivadas, perdidas e
// taxa de conversão de tudo que já foi avaliado até hoje.
export default function RenewalsMetrics({ user, userRole }) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const isSeller = userRole === "vendedor" || userRole === "preposto";
  const isMine = (q) => !!q && !!user?.email && (
    q.salesperson_email === user.email ||
    q.preposto_email === user.email ||
    q.preposto1_vendedor_email === user.email ||
    q.preposto2_vendedor_email === user.email
  );

  const load = useCallback(() => {
    base44.entities.Quote.list("-created_date", 300)
      .then((data) => setQuotes(data.filter((q) => q.origem === "renovacao_carteira")))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const unsub = base44.entities.Quote.subscribe(() => { load(); });
    return unsub;
  }, [load]);

  const visibleQuotes = isSeller ? quotes.filter(isMine) : quotes;
  const ativos = visibleQuotes.filter((q) => !CLOSED_STATUSES.includes(q.status)).length;
  const efetivadas = visibleQuotes.filter((q) => EFETIVADA_STATUSES.includes(q.status)).length;
  const perdidas = visibleQuotes.filter((q) => PERDIDA_STATUSES.includes(q.status)).length;
  const totalAvaliado = efetivadas + perdidas;
  const taxa = totalAvaliado > 0 ? Math.round((efetivadas / totalAvaliado) * 100) : null;

  const cards = [
    { label: "Carteira Ativa", value: loading ? "…" : ativos, color: "text-primary bg-primary/10", icon: Clock },
    { label: "Renovações Efetivadas", value: loading ? "…" : efetivadas, color: "text-secondary bg-secondary/10", icon: CheckCircle2 },
    { label: "Renovações Perdidas", value: loading ? "…" : perdidas, color: "text-destructive bg-destructive/10", icon: XCircle },
    { label: "Taxa de Conversão", value: loading ? "…" : (taxa === null ? "—" : `${taxa}%`), color: "text-chart-4 bg-chart-4/10", icon: Percent },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => (
        <div key={c.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
          <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}>
            <c.icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground leading-tight">{c.label}</p>
            <p className="text-lg font-heading font-bold text-foreground">{c.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}