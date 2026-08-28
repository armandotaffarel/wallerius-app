import { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2, Save, FileText, CheckCircle2 } from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";

const fmtBRL = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");
const fmtDate = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "-");

// Diálogo adaptativo para finalizar a transmissão de uma renovação de carteira
// direto da aba Renovações. Vendedor (dono) ou operador podem executar as etapas:
// assumir transmissão → iniciar → marcar transmitida → emitir apólice.
// Também permite editar a Classe de Bônus (renovação auto) e mostra a apólice anterior.
export default function FinalizeTransmissionDialog({ quote, open, onOpenChange, onSaved }) {
  const [currentQuote, setCurrentQuote] = useState(quote);
  const [form, setForm] = useState({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bonusClass, setBonusClass] = useState("");
  const [savingBonus, setSavingBonus] = useState(false);

  useEffect(() => {
    if (!quote) return;
    setCurrentQuote(quote);
    setForm({
      transmitted_proposal_number: quote.transmission_data?.transmitted_proposal_number || "",
      transmission_proof: quote.transmission_data?.transmission_proof || "",
      policy_number: quote.transmission_data?.policy_number || "",
      coverage_start: quote.closing?.coverage_start || quote.prior_coverage_end || "",
      coverage_end: quote.closing?.coverage_end || "",
      policy_pdf: quote.transmission_data?.policy_pdf || "",
    });
    setBonusClass(quote.bonus_class || "");
  }, [quote?.id, open]);

  // Guard duplo: o componente sempre é renderizado (mesmo com open=false), então
  // useState inicializa com `quote` (null) no primeiro mount. Após a prop atualizar,
  // useEffect sincroniza currentQuote. Sem este guard, ler currentQuote.status em
  // null causaria TypeError.
  if (!quote || !currentQuote) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const refreshQuote = async () => {
    try {
      const fresh = await base44.entities.Quote.get(quote.id);
      setCurrentQuote(fresh);
      setBonusClass(fresh.bonus_class || "");
      setForm((f) => ({
        ...f,
        transmitted_proposal_number: fresh.transmission_data?.transmitted_proposal_number || f.transmitted_proposal_number,
        transmission_proof: fresh.transmission_data?.transmission_proof || f.transmission_proof,
        policy_number: fresh.transmission_data?.policy_number || f.policy_number,
        coverage_start: fresh.closing?.coverage_start || fresh.prior_coverage_end || f.coverage_start,
        coverage_end: fresh.closing?.coverage_end || f.coverage_end,
        policy_pdf: fresh.transmission_data?.policy_pdf || f.policy_pdf,
      }));
    } catch { /* não interrompe o fluxo */ }
  };

  const invoke = async (action, extra = {}) => {
    setSaving(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action, quote_id: quote.id, ...extra });
      if (res.data?.error) { alert(res.data.error); return false; }
      return true;
    } catch (e) {
      alert(e.message || "Erro na operação");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveBonus = async () => {
    setSavingBonus(true);
    try {
      await base44.entities.Quote.update(quote.id, { bonus_class: bonusClass.trim() });
      await refreshQuote();
      if (onSaved) onSaved();
    } catch (e) {
      alert("Erro ao salvar bônus: " + (e.message || e));
    } finally {
      setSavingBonus(false);
    }
  };

  const handleUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      set(field, file_url);
    } catch (e) {
      alert("Falha no upload: " + (e.message || e));
    } finally {
      setUploading(false);
    }
  };

  const handleAction = async (action, data) => {
    const ok = await invoke(action, data);
    if (ok) {
      await refreshQuote();
      if (onSaved) onSaved();
    }
  };

  const status = currentQuote.status;
  const showPriorBox = currentQuote.origem === "renovacao_carteira";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-heading">
            <span>Finalizar Transmissão — Nº {currentQuote.process_number}</span>
            <StatusBadge status={status} />
          </DialogTitle>
          <DialogDescription>
            {showPriorBox
              ? "Renovação de carteira — vendedor ou operador podem finalizar a transmissão aqui."
              : "Vendedor ou operador podem finalizar a transmissão aqui."}
          </DialogDescription>
        </DialogHeader>

        {showPriorBox && (
          <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Apólice Anterior (Renovação)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-muted-foreground">Nº Apólice Ant.</p>
                <p className="font-mono text-foreground truncate" title={currentQuote.prior_policy_number || ""}>
                  {currentQuote.prior_policy_number || "-"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Seguradora Ant.</p>
                <p className="text-foreground truncate">{currentQuote.prior_insurer || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Vencimento</p>
                <p className="text-foreground">{fmtDate(currentQuote.prior_coverage_end)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Prêmio Ant.</p>
                <p className="text-foreground">{fmtBRL(currentQuote.prior_premium)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end pt-1">
              <div>
                <Label className="text-xs">Classe de Bônus</Label>
                <Input
                  className="bg-background"
                  value={bonusClass}
                  onChange={(e) => setBonusClass(e.target.value)}
                  placeholder="Ex.: 1, 2, 3..."
                />
              </div>
              <Button size="sm" variant="outline" disabled={savingBonus || bonusClass === (currentQuote.bonus_class || "")} onClick={saveBonus}>
                {savingBonus ? (
                  <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Salvando...</>
                ) : (
                  <><Save className="h-3 w-3 mr-1" /> Salvar Bônus</>
                )}
              </Button>
            </div>

            {currentQuote.prior_apolice_url && (
              <a
                href={currentQuote.prior_apolice_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <FileText className="h-3.5 w-3.5" /> {currentQuote.prior_apolice_name || "Abrir apólice anterior"}
              </a>
            )}
          </div>
        )}

        {status === "aguardando_transmissao" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Aguardando atribuição de transmissão. Clique abaixo para assumir a transmissão deste processo.
            </p>
            <Button
              disabled={saving}
              onClick={() => handleAction("assign_transmission_to_me")}
              className="bg-primary text-primary-foreground"
            >
              {saving ? "Atribuindo..." : "Atribuir transmissão a mim"}
            </Button>
          </div>
        )}

        {status === "atribuida_transmissao" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Responsável atual: <span className="font-medium text-foreground">{currentQuote.transmission_operator_name || currentQuote.transmission_operator_email || "-"}</span>
            </p>
            <Button
              disabled={saving}
              onClick={() => handleAction("start_transmission")}
              className="bg-primary text-primary-foreground"
            >
              {saving ? "Iniciando..." : "Iniciar transmissão"}
            </Button>
          </div>
        )}

        {["em_transmissao", "pendencia_transmissao"].includes(status) && (
          <div className="space-y-3">
            <h3 className="text-sm font-heading font-semibold">Marcar como Transmitida</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Nº da Proposta Transmitida</Label>
                <Input
                  value={form.transmitted_proposal_number}
                  onChange={(e) => set("transmitted_proposal_number", e.target.value)}
                  className="bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">Comprovante</Label>
                <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2 hover:bg-muted/20">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                  <span className="text-xs text-muted-foreground">{form.transmission_proof ? "Anexado" : "Anexar"}</span>
                  <input type="file" className="hidden" onChange={(e) => handleUpload(e, "transmission_proof")} disabled={uploading} />
                </label>
              </div>
            </div>
            <Button
              disabled={saving}
              onClick={() => handleAction("mark_transmitted", { transmission_data: form })}
              className="bg-primary text-primary-foreground"
            >
              {saving ? "Salvando..." : "Marcar como Transmitida"}
            </Button>
          </div>
        )}

        {status === "transmitida" && (
          <div className="space-y-3">
            <h3 className="text-sm font-heading font-semibold">Registrar Apólice Emitida</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Número da Apólice *</Label>
                <Input
                  value={form.policy_number}
                  onChange={(e) => set("policy_number", e.target.value)}
                  className="bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">Início da Vigência</Label>
                <Input
                  type="date"
                  value={form.coverage_start}
                  onChange={(e) => set("coverage_start", e.target.value)}
                  className="bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">Fim da Vigência</Label>
                <Input
                  type="date"
                  value={form.coverage_end}
                  onChange={(e) => set("coverage_end", e.target.value)}
                  className="bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">PDF da Apólice</Label>
                <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2 hover:bg-muted/20">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                  <span className="text-xs text-muted-foreground">{form.policy_pdf ? "Anexado" : "Anexar (PDF)"}</span>
                  <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleUpload(e, "policy_pdf")} disabled={uploading} />
                </label>
              </div>
            </div>
            {form.policy_pdf && (
              <a
                href={form.policy_pdf}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <FileText className="h-3.5 w-3.5" /> Abrir PDF anexado
              </a>
            )}
            <Button
              disabled={saving || !form.policy_number}
              onClick={() => handleAction("mark_policy_issued", { transmission_data: form })}
              className="bg-primary text-primary-foreground"
            >
              {saving ? "Salvando..." : "Registrar Apólice Emitida"}
            </Button>
          </div>
        )}

        {(status === "apolice_emitida" || status === "negocio_efetivado") && (
          <div className="bg-secondary/5 border border-secondary/20 rounded-xl p-4 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground">Transmissão já finalizada.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Apólice nº {currentQuote.transmission_data?.policy_number || "-"} emitida.
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}