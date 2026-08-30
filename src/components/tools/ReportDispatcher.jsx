import { useState } from "react";
import { Mail, Send, Loader2, CheckCircle2, AlertCircle, CalendarDays, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const WEEKLY_SECRET = "qa_weekly_summary_9f2c4a7e1b3d5f8a0c6e2d4b7a9f1c3e";
const MONTHLY_SECRET = "qa_monthly_summary_7b3e9d2f1a5c8e4b6f0d2a8c5e1b9d3f";

export default function ReportDispatcher() {
  const [loading, setLoading] = useState(null); // 'weekly' | 'monthly' | null
  const [result, setResult] = useState(null); // { type, ok, data }

  const dispatch = async (type) => {
    setLoading(type);
    setResult(null);
    try {
      const fnName = type === "weekly" ? "weeklyClosingSummaryMailer" : "monthlyClosingSummaryMailer";
      const secret = type === "weekly" ? WEEKLY_SECRET : MONTHLY_SECRET;
      // A função mailer lê payload.args.secret (mesma estrutura que a automação passa),
      // então envolvemos os args em { args: {...} } para o body chegar correto.
      const args = type === "weekly"
        ? { args: { secret, mode: "last_week" } }
        : { args: { secret } }; // mensal: por padrão envia o mês anterior completo
      const res = await base44.functions.invoke(fnName, args);
      // O SDK retorna o body da função em res.data
      setResult({ type, ok: true, data: res?.data ?? res });
    } catch (err) {
      setResult({ type, ok: false, data: err?.message || String(err) });
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-muted/20 border border-border rounded-xl p-5">
        <div className="flex items-start gap-3 mb-1">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Mail className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Disparo sob demanda</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Dispara agora o e-mail de resumo para todos os Masters. O envio é real (não é teste) — os relatórios chegam na caixa de entrada dos Masters em segundos.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Semanal */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold text-foreground">Resumo Semanal</h4>
          </div>
          <p className="text-xs text-muted-foreground">
            Dispara o resumo da <b>semana passada</b> (seg→dom). A automação envia sozinha toda <b>sexta às 19h</b>.
          </p>
          <Button
            onClick={() => dispatch("weekly")}
            disabled={loading !== null}
            className="w-full"
          >
            {loading === "weekly" ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Enviando…</>
            ) : (
              <><Send className="h-4 w-4 mr-2" />Disparar resumo semanal</>
            )}
          </Button>
        </div>

        {/* Mensal */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-secondary" />
            <h4 className="text-sm font-semibold text-foreground">Resumo Mensal</h4>
          </div>
          <p className="text-xs text-muted-foreground">
            Dispara o resumo do <b>mês anterior</b>. A automação envia sozinha todo <b>dia 1º às 09h</b>.
          </p>
          <Button
            onClick={() => dispatch("monthly")}
            disabled={loading !== null}
            variant="secondary"
            className="w-full"
          >
            {loading === "monthly" ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Enviando…</>
            ) : (
              <><Send className="h-4 w-4 mr-2" />Disparar resumo mensal</>
            )}
          </Button>
        </div>
      </div>

      {result && (
        <div className={`border rounded-xl p-4 ${result.ok ? "bg-secondary/5 border-secondary/20" : "bg-destructive/5 border-destructive/20"}`}>
          <div className="flex items-start gap-2">
            {result.ok ? (
              <CheckCircle2 className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1">
              <p className="font-semibold text-foreground">
                {result.ok ? "Resumo enviado com sucesso" : "Falha no envio"}
              </p>
              {result.ok ? (
                <div className="text-muted-foreground space-y-0.5">
                  <p>Período: <b>{result.data?.period || "—"}</b></p>
                  <p>Cotações registradas: <b>{result.data?.registered_count ?? "—"}</b></p>
                  <p>Negócios fechados: <b>{result.data?.closed_count ?? "—"}</b></p>
                  {typeof result.data?.closed_premium === "number" && (
                    <p>Prêmio total: <b>R$ {result.data.closed_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</b></p>
                  )}
                  {typeof result.data?.closed_commission === "number" && (
                    <p>Comissão: <b>R$ {result.data.closed_commission.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</b></p>
                  )}
                  <p>Masters notificados: <b>{result.data?.emailed_masters ?? "—"}</b></p>
                </div>
              ) : (
                <p className="text-destructive font-mono break-all">{result.data}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}