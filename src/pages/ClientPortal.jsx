import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { FileText, Download, RefreshCw, CheckCircle, Clock, AlertCircle, ChevronRight, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const statusConfig = {
  active: { label: "Ativa", icon: CheckCircle, color: "text-emerald-500", bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  expired: { label: "Expirada", icon: AlertCircle, color: "text-red-500", bg: "bg-red-500/10 text-red-400 border-red-500/20" },
  pending: { label: "Pendente", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  cancelled: { label: "Cancelada", icon: AlertCircle, color: "text-slate-400", bg: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

export default function ClientPortal() {
  const [user, setUser] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [renewModal, setRenewModal] = useState(null);
  const [renewNote, setRenewNote] = useState("");
  const [renewSent, setRenewSent] = useState(false);
  const [sendingRenew, setSendingRenew] = useState(false);

  useEffect(() => {
    const init = async () => {
      const me = await base44.auth.me();
      setUser(me);
      const data = await base44.entities.Policy.filter({ client_id: me.id });
      setPolicies(data);
      setLoading(false);
    };
    init().catch(() => setLoading(false));
  }, []);

  const handleRenewRequest = async () => {
    setSendingRenew(true);
    await base44.integrations.Core.SendEmail({
      to: renewModal.salesperson_email || "corretor@wallerius.com.br",
      subject: `Solicitação de Renovação — Apólice ${renewModal.policy_number}`,
      body: `O cliente ${escapeHtml(user?.full_name)} (${escapeHtml(user?.email)}) solicitou a renovação da apólice ${escapeHtml(renewModal.policy_number)} (${escapeHtml(renewModal.insurer)} — ${escapeHtml(renewModal.insurance_line)}).\n\nObservação: ${escapeHtml(renewNote) || "Nenhuma."}`,
    });
    setSendingRenew(false);
    setRenewSent(true);
  };

  const activePolicies = policies.filter(p => p.status === "active");
  const pendingPolicies = policies.filter(p => p.status === "pending");
  const expiringPolicies = policies.filter(p => {
    if (!p.end_date || p.status !== "active") return false;
    const daysLeft = Math.ceil((new Date(p.end_date) - new Date()) / (1000 * 60 * 60 * 24));
    return daysLeft <= 60 && daysLeft >= 0;
  });

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-8 py-2">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-heading font-semibold text-foreground">
          Olá, {user?.full_name?.split(" ")[0] || "Cliente"} 👋
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Aqui estão suas apólices e informações do seguro.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Apólices Ativas", value: activePolicies.length, icon: Shield, color: "text-primary" },
          { label: "Pagamentos Pendentes", value: pendingPolicies.length, icon: Clock, color: "text-amber-400" },
          { label: "Renovações Próximas", value: expiringPolicies.length, icon: RefreshCw, color: "text-emerald-400" },
        ].map(c => (
          <div key={c.label} className="bg-card border border-border rounded-xl p-4">
            <c.icon className={`h-5 w-5 ${c.color} mb-2`} />
            <p className="text-2xl font-heading font-bold text-foreground">{c.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Expiring soon alert */}
      {expiringPolicies.length > 0 && (
        <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-300">
            Você tem {expiringPolicies.length} apólice(s) vencendo nos próximos 60 dias. Renove com antecedência para não ficar desprotegido.
          </p>
        </div>
      )}

      {/* Policies list */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Suas Apólices</h2>
        {policies.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-10 text-center">
            <Shield className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Nenhuma apólice encontrada.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {policies.map(policy => {
              const cfg = statusConfig[policy.status] || statusConfig.pending;
              const Icon = cfg.icon;
              const daysLeft = policy.end_date
                ? Math.ceil((new Date(policy.end_date) - new Date()) / (1000 * 60 * 60 * 24))
                : null;

              return (
                <div key={policy.id} className="bg-card border border-border rounded-xl p-4 hover:border-border/80 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{policy.policy_number}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${cfg.bg}`}>{cfg.label}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{policy.insurer} — {policy.insurance_line}</p>
                      <div className="flex items-center gap-4 mt-2">
                        {policy.premium && (
                          <span className="text-xs text-foreground font-medium">R$ {policy.premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        )}
                        {policy.end_date && (
                          <span className={`text-xs ${daysLeft !== null && daysLeft <= 60 && policy.status === "active" ? "text-amber-400" : "text-muted-foreground"}`}>
                            Vence em {new Date(policy.end_date).toLocaleDateString("pt-BR")}
                            {daysLeft !== null && daysLeft >= 0 && ` (${daysLeft} dias)`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {policy.status === "pending" && (
                        <Button size="sm" variant="outline" className="text-xs h-8 gap-1.5">
                          <Download className="h-3.5 w-3.5" /> Boleto
                        </Button>
                      )}
                      {(policy.status === "active" || (daysLeft !== null && daysLeft <= 60)) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8 gap-1.5"
                          onClick={() => { setRenewModal(policy); setRenewNote(""); setRenewSent(false); }}
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Renovar
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Documents */}
                  {policy.documents?.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border/50 flex items-center gap-2 flex-wrap">
                      {policy.documents.map((doc, i) => (
                        <a key={i} href={doc} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-[11px] text-primary hover:underline">
                          <FileText className="h-3 w-3" /> Documento {i + 1}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Renew modal */}
      <Dialog open={!!renewModal} onOpenChange={v => !v && setRenewModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Solicitar Renovação</DialogTitle>
          </DialogHeader>
          {renewSent ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto" />
              <p className="text-sm text-foreground font-medium">Solicitação enviada com sucesso!</p>
              <p className="text-xs text-muted-foreground">Seu corretor entrará em contato em breve.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1 py-2">
                <p className="text-sm text-foreground">Apólice: <span className="font-medium">{renewModal?.policy_number}</span></p>
                <p className="text-xs text-muted-foreground">{renewModal?.insurer} — {renewModal?.insurance_line}</p>
              </div>
              <div className="space-y-2">
                <Label>Observação (opcional)</Label>
                <Textarea
                  value={renewNote}
                  onChange={e => setRenewNote(e.target.value)}
                  placeholder="Ex: quero manter a mesma cobertura, adicionar equipamento..."
                  rows={3}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRenewModal(null)}>Cancelar</Button>
                <Button onClick={handleRenewRequest} disabled={sendingRenew}>
                  {sendingRenew ? "Enviando..." : "Enviar Solicitação"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}