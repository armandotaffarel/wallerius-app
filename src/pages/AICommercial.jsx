import { useState } from "react";
import { Brain, Search, TrendingUp, ShieldCheck, Loader2, Target, Lightbulb, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";

const CNPJ_REGEX = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/;

export default function AICommercial() {
  const [cnpj, setCnpj] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const analyze = async () => {
    const trimmed = cnpj.trim();
    if (!trimmed) return;
    if (!CNPJ_REGEX.test(trimmed)) {
      setError("CNPJ inválido. Informe no formato 00.000.000/0000-00 (somente números, pontos, barra e traço).");
      setResult(null);
      return;
    }
    setError("");
    const digitsOnly = trimmed.replace(/\D/g, "");
    setLoading(true);
    setResult(null);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Analise o CNPJ "${digitsOnly}" de uma empresa brasileira. Identifique:
1. Ramo de atividade provável
2. Perfil da empresa (porte, segmento)
3. Quais seguros podem ser vendidos para essa empresa (rural, equipamentos, pivô de irrigação, máquinas agrícolas, patrimonial, frota, RC Geral, vida em grupo, riscos corporativos)
4. Oportunidades de cross-sell
5. Sugestão de abordagem comercial
6. 3 perguntas no estilo SPIN Selling
7. Resumo comercial do cliente
8. Score de oportunidade de 0 a 100

Responda como um consultor comercial de seguros especializado no agronegócio brasileiro.`,
      response_json_schema: {
        type: "object",
        properties: {
          company_name: { type: "string" },
          activity: { type: "string" },
          profile: { type: "string" },
          recommended_insurances: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                reason: { type: "string" },
                priority: { type: "string", enum: ["high", "medium", "low"] }
              }
            }
          },
          cross_sell_opportunities: { type: "array", items: { type: "string" } },
          commercial_approach: { type: "string" },
          spin_questions: { type: "array", items: { type: "string" } },
          summary: { type: "string" },
          opportunity_score: { type: "number" }
        }
      },
      add_context_from_internet: true,
    });

    setResult(res);
    setLoading(false);
  };

  const priorityColors = {
    high: "bg-primary/10 text-primary border-primary/20",
    medium: "bg-secondary/10 text-secondary border-secondary/20",
    low: "bg-muted text-muted-foreground border-border",
  };

  return (
    <div className="space-y-6">
      <PageHeader title="IA Comercial" subtitle="Análise inteligente de oportunidades por CNPJ" />

      {/* Search */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Brain className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Análise por CNPJ</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Informe o CNPJ da empresa e a IA vai gerar insights comerciais, sugestões de seguros e abordagem de vendas.
        </p>
        <div className="flex gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="00.000.000/0000-00"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              className="pl-9 bg-muted/50 font-mono"
              onKeyDown={(e) => e.key === "Enter" && analyze()}
            />
          </div>
          <Button onClick={analyze} disabled={loading} className="bg-primary text-primary-foreground">
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Brain className="h-4 w-4 mr-2" />}
            Analisar
          </Button>
        </div>
        {error && <p className="text-xs text-destructive mt-2">{error}</p>}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Brain className="h-6 w-6 text-primary animate-pulse" />
          </div>
          <p className="text-sm text-muted-foreground">Analisando empresa e gerando insights...</p>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-4">
          {/* Header card */}
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-heading font-bold text-foreground">{result.company_name || "Empresa"}</h2>
                <p className="text-sm text-muted-foreground mt-1">{result.activity}</p>
                <p className="text-xs text-muted-foreground mt-2">{result.profile}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-center">
                  <div className="text-3xl font-heading font-bold text-primary">{result.opportunity_score || 0}</div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Score</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Insurance suggestions */}
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-heading font-semibold text-foreground">Seguros Recomendados</h3>
              </div>
              <div className="space-y-2">
                {result.recommended_insurances?.map((ins, i) => (
                  <div key={i} className={`p-3 rounded-lg border ${priorityColors[ins.priority] || priorityColors.medium}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium">{ins.name}</span>
                      <span className="text-[10px] uppercase tracking-wider">{ins.priority === "high" ? "Alta" : ins.priority === "medium" ? "Média" : "Baixa"}</span>
                    </div>
                    <p className="text-xs opacity-80">{ins.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Cross-sell & approach */}
            <div className="space-y-4">
              <div className="bg-card border border-border rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Target className="h-4 w-4 text-secondary" />
                  <h3 className="text-sm font-heading font-semibold text-foreground">Cross-sell</h3>
                </div>
                <ul className="space-y-1.5">
                  {result.cross_sell_opportunities?.map((o, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      {o}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-card border border-border rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb className="h-4 w-4 text-chart-3" />
                  <h3 className="text-sm font-heading font-semibold text-foreground">Abordagem Comercial</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{result.commercial_approach}</p>
              </div>
            </div>
          </div>

          {/* SPIN questions */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="h-4 w-4 text-chart-4" />
              <h3 className="text-sm font-heading font-semibold text-foreground">Perguntas SPIN Selling</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {result.spin_questions?.map((q, i) => (
                <div key={i} className="bg-muted/30 rounded-lg p-3 border border-border/50">
                  <p className="text-xs text-foreground">{q}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-heading font-semibold text-foreground mb-3">Resumo Comercial</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{result.summary}</p>
          </div>
        </div>
      )}
    </div>
  );
}