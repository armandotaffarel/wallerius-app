import { useState } from "react";
import { FileText, Download, ShieldCheck, Pencil, Loader2, UploadCloud, X, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const fmtDate = (d) => (d ? new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString("pt-BR") : "-");
const fmtMoney = (v) => (typeof v === "number" && v > 0 ? `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

// Exibe os dados da apólice anterior registrados na criação de uma renovação de
// carteira (incluindo o PDF anexado em "Anexar apólice anterior"), e permite ao
// operador editar esses dados depois (nº apólice, seguradora, vigência, prêmio e
// trocar o PDF) — para que a listagem de renovações reflita as correções.
export default function PriorPolicyCard({ quote, canEdit = false, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [insurers, setInsurers] = useState([]);
  const [apoliceFile, setApoliceFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setForm({
      prior_policy_number: quote.prior_policy_number || "",
      prior_insurer: quote.prior_insurer || "",
      prior_coverage_start: quote.prior_coverage_start || "",
      prior_coverage_end: quote.prior_coverage_end || "",
      prior_premium: quote.prior_premium || "",
      prior_apolice_url: quote.prior_apolice_url || "",
      prior_apolice_name: quote.prior_apolice_name || "",
    });
    setApoliceFile(null);
    setEditing(true);
    if (!insurers.length) {
      base44.entities.Insurer.filter({ active: true }).then((r) => setInsurers(r || [])).catch(() => setInsurers([]));
    }
  };

  if (!quote || quote.origem !== "renovacao_carteira") return null;
  if (!quote.prior_policy_number && !quote.prior_insurer && !quote.prior_coverage_end && !quote.prior_apolice_url && !editing) {
    // Mesmo vazio, exibe o card se for renovacao_carteira para o operador poder editar
    if (!canEdit) return null;
  }

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { alert("Arquivo maior que 15MB. Reduza e tente novamente."); return; }
    setApoliceFile(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let prior_apolice_url = form.prior_apolice_url;
      let prior_apolice_name = form.prior_apolice_name;
      if (apoliceFile) {
        setUploading(true);
        const res = await base44.integrations.Core.UploadFile({ file: apoliceFile });
        prior_apolice_url = res?.file_url || "";
        prior_apolice_name = apoliceFile.name;
        setUploading(false);
      }
      const premiumNum = form.prior_premium ? Number(String(form.prior_premium).replace(/\./g, "").replace(",", ".")) : 0;
      const patch = {
        prior_policy_number: form.prior_policy_number.trim(),
        prior_insurer: form.prior_insurer.trim(),
        prior_coverage_start: form.prior_coverage_start || undefined,
        prior_coverage_end: form.prior_coverage_end || undefined,
        prior_premium: premiumNum,
        prior_apolice_url,
        prior_apolice_name,
      };
      await base44.entities.Quote.update(quote.id, patch);
      setEditing(false);
      setApoliceFile(null);
      if (onSaved) onSaved();
    } catch (e) {
      alert("Erro ao salvar apólice anterior: " + (e?.message || e));
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Apólice anterior</h3>
        </div>
        {canEdit && !editing && (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1.5" onClick={startEditing}>
            <Pencil className="h-3.5 w-3.5" /> Editar
          </Button>
        )}
      </div>

      {editing && form ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nº apólice anterior</Label>
              <Input value={form.prior_policy_number} onChange={(e) => set("prior_policy_number", e.target.value)} placeholder="Nº da apólice" className="bg-muted/50 h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Seguradora anterior</Label>
              <Select value={form.prior_insurer || "_none"} onValueChange={(v) => set("prior_insurer", v === "_none" ? "" : v)}>
                <SelectTrigger className="bg-muted/50 h-9"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">— Limpar —</SelectItem>
                  {insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Prêmio anterior (R$)</Label>
              <Input inputMode="decimal" value={form.prior_premium} onChange={(e) => set("prior_premium", e.target.value)} placeholder="Ex.: 12500.00" className="bg-muted/50 h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Início vigência anterior</Label>
              <Input type="date" value={form.prior_coverage_start} onChange={(e) => set("prior_coverage_start", e.target.value)} className="bg-muted/50 h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Fim vigência anterior (vencimento)</Label>
              <Input type="date" value={form.prior_coverage_end} onChange={(e) => set("prior_coverage_end", e.target.value)} className="bg-muted/50 h-9" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Anexar apólice anterior (PDF)</Label>
            {!apoliceFile ? (
              <label className="flex items-center gap-2 cursor-pointer rounded-md border border-dashed border-border bg-background hover:bg-muted/40 px-3 py-2 text-xs text-muted-foreground transition-colors">
                <UploadCloud className="h-4 w-4" />
                <span>{form.prior_apolice_name ? `Trocar: ${form.prior_apolice_name}` : "Clique para selecionar o arquivo"}</span>
                <input type="file" accept="application/pdf,image/*" className="hidden" onChange={handleFile} />
              </label>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                <span className="truncate text-foreground">{apoliceFile.name}</span>
                <button type="button" onClick={() => setApoliceFile(null)} className="text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" disabled={saving || uploading} onClick={handleSave} className="bg-primary text-primary-foreground gap-1.5">
              {saving || uploading ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />{uploading ? "Enviando anexo…" : "Salvando…"}</> : <><Save className="h-3.5 w-3.5" /> Salvar</>}
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setEditing(false); setApoliceFile(null); }}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            <div><p className="text-muted-foreground">Nº apólice anterior</p><p className="font-mono font-medium text-foreground">{quote.prior_policy_number || "-"}</p></div>
            <div><p className="text-muted-foreground">Seguradora anterior</p><p className="font-medium text-foreground truncate">{quote.prior_insurer || "-"}</p></div>
            <div><p className="text-muted-foreground">Início vigência anterior</p><p className="font-medium text-foreground">{fmtDate(quote.prior_coverage_start)}</p></div>
            <div><p className="text-muted-foreground">Fim vigência anterior</p><p className="font-medium text-foreground">{fmtDate(quote.prior_coverage_end)}</p></div>
            <div><p className="text-muted-foreground">Prêmio anterior</p><p className="font-medium text-foreground">{fmtMoney(quote.prior_premium)}</p></div>
          </div>
          {quote.prior_apolice_url ? (
            <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <span className="text-xs text-foreground truncate">{quote.prior_apolice_name || "apolice-anterior.pdf"}</span>
              <a href={quote.prior_apolice_url} target="_blank" rel="noopener noreferrer" download={quote.prior_apolice_name || undefined} className="ml-auto">
                <Button size="sm" variant="outline" className="h-7 px-2 gap-1.5">
                  <Download className="h-3.5 w-3.5" /> Baixar
                </Button>
              </a>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nenhum PDF da apólice anterior anexado.</p>
          )}
        </>
      )}
    </div>
  );
}