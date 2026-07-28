import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2 } from "lucide-react";

export default function TransmissionPanel({ quote, isAssigned, isMaster, onAssignToMe, onStart, onMarkTransmitted, onMarkPolicyIssued }) {
  const [form, setForm] = useState({
    transmitted_proposal_number: "", transmission_proof: "", policy_number: "",
    coverage_start: quote.closing?.coverage_start || "", coverage_end: quote.closing?.coverage_end || "",
    final_net_premium: "", final_total_premium: "", final_commission: "", policy_pdf: "",
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set(field, file_url);
    setUploading(false);
  };

  const act = async (fn, data) => {
    setSaving(true);
    await fn(data);
    setSaving(false);
  };

  if (quote.status === "aguardando_transmissao") {
    return (
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-heading font-semibold">Fila de Transmissão</h3>
        <p className="text-xs text-muted-foreground">Aguardando um operador assumir a transmissão deste processo.</p>
        <Button disabled={saving} onClick={() => act(onAssignToMe)} className="bg-primary text-primary-foreground">
          {saving ? "Atribuindo..." : "Atribuir Transmissão para Mim"}
        </Button>
      </div>
    );
  }

  if (quote.status === "atribuida_transmissao") {
    return (
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-heading font-semibold">Transmissão Atribuída</h3>
        <p className="text-xs text-muted-foreground">Responsável: {quote.transmission_operator_name || quote.transmission_operator_email}</p>
        {(isAssigned || isMaster) && (
          <Button disabled={saving} onClick={() => act(onStart)} className="bg-primary text-primary-foreground">
            {saving ? "Iniciando..." : "Iniciar Transmissão"}
          </Button>
        )}
      </div>
    );
  }

  if (["em_transmissao", "pendencia_transmissao"].includes(quote.status) && (isAssigned || isMaster)) {
    return (
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-heading font-semibold">Registrar Transmissão</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Nº da Proposta Transmitida</Label><Input value={form.transmitted_proposal_number} onChange={(e) => set("transmitted_proposal_number", e.target.value)} className="bg-muted/50" /></div>
          <div>
            <Label className="text-xs">Comprovante</Label>
            <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2 hover:bg-muted/20">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{form.transmission_proof ? "Anexado" : "Anexar"}</span>
              <input type="file" className="hidden" onChange={(e) => handleUpload(e, "transmission_proof")} disabled={uploading} />
            </label>
          </div>
        </div>
        <Button disabled={saving} onClick={() => act(onMarkTransmitted, { transmission_data: form })} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Marcar como Transmitida"}
        </Button>
      </div>
    );
  }

  if (quote.status === "transmitida" && (isAssigned || isMaster)) {
    return (
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-heading font-semibold">Registrar Apólice Emitida</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Número da Apólice *</Label><Input value={form.policy_number} onChange={(e) => set("policy_number", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Início da Vigência</Label><Input type="date" value={form.coverage_start} onChange={(e) => set("coverage_start", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Fim da Vigência</Label><Input type="date" value={form.coverage_end} onChange={(e) => set("coverage_end", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Prêmio Líquido Emitido (R$)</Label><Input type="number" step="0.01" value={form.final_net_premium} onChange={(e) => set("final_net_premium", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Prêmio Total Emitido (R$)</Label><Input type="number" step="0.01" value={form.final_total_premium} onChange={(e) => set("final_total_premium", e.target.value)} className="bg-muted/50" /></div>
          {isMaster && (
            <div><Label className="text-xs">Comissão Definitiva (R$)</Label><Input type="number" step="0.01" value={form.final_commission} onChange={(e) => set("final_commission", e.target.value)} className="bg-muted/50" /></div>
          )}
          <div>
            <Label className="text-xs">PDF da Apólice</Label>
            <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2 hover:bg-muted/20">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{form.policy_pdf ? "Anexado" : "Anexar"}</span>
              <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleUpload(e, "policy_pdf")} disabled={uploading} />
            </label>
          </div>
        </div>
        <Button disabled={saving || !form.policy_number} onClick={() => act(onMarkPolicyIssued, { transmission_data: form })} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Registrar Apólice Emitida"}
        </Button>
      </div>
    );
  }

  return null;
}