import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, X, Loader2 } from "lucide-react";



const emptyPolicy = {
  policy_number: "", insurer: "", insurance_line: "", premium: "", net_premium: "",
  start_date: "", end_date: "", client_name: "", status: "active",
  commission_rate: "", commission_value: "", documents: [],
  salesperson_email: "", salesperson_name: "", reseller_id: "", grupo_id: "",
};

export default function PolicyFormDialog({ open, onOpenChange, policy, onSave, userRole }) {
  const [form, setForm] = useState(emptyPolicy);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [insurersList, setInsurersList] = useState([]);
  const [linesList, setLinesList] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [resellersList, setResellersList] = useState([]);
  const canSeeValues = userRole === "master";

  useEffect(() => {
    base44.entities.Insurer.filter({ active: true }, "name").then(setInsurersList).catch(() => {});
    base44.entities.InsuranceLine.filter({ active: true }, "name").then(setLinesList).catch(() => {});
    // Responsáveis possíveis: vendedores, revendas que produzem sozinhas e donos de revenda.
    Promise.all([
      ...["vendedor", "revenda", "admin_revenda"].map((role) =>
        base44.functions.invoke("listUsersByRole", { role }).then((r) => r?.data?.users || []).catch(() => [])
      ),
      base44.entities.Reseller.list("name", 200).catch(() => []),
    ]).then((results) => {
      const resellers = results.pop();
      setSellers(results.flat());
      setResellersList(resellers);
    });
  }, []);

  const sellerLabel = (u) => u.nickname || u.display_name || u.full_name || u.email;
  const sellerOptions = form.salesperson_email && !sellers.some((s) => s.email === form.salesperson_email)
    ? [{ email: form.salesperson_email, full_name: form.salesperson_name || form.salesperson_email }, ...sellers]
    : sellers;
  const resellerOptions = form.reseller_id && !resellersList.some((r) => r.id === form.reseller_id)
    ? [{ id: form.reseller_id, name: "Revenda atual" }, ...resellersList]
    : resellersList;

  // Lista dinâmica de seguradoras/ramos cadastrados; inclui o valor atual mesmo
  // se ele não estiver mais ativo, para não sumir do seletor durante a edição.
  const insurerOptions = [...new Set([...insurersList.map((i) => i.name), ...(form.insurer ? [form.insurer] : [])])].sort();
  const lineOptions = [...new Set([...linesList.map((l) => l.name), ...(form.insurance_line ? [form.insurance_line] : [])])].sort();

  useEffect(() => {
    setForm(policy
      ? { ...emptyPolicy, ...policy, start_date: policy.start_date?.slice(0, 10) || "", end_date: policy.end_date?.slice(0, 10) || "", premium: policy.premium?.toString() || "", net_premium: policy.net_premium?.toString() || "", commission_rate: policy.commission_rate?.toString() || "", commission_value: policy.commission_value?.toString() || "", documents: policy.documents || [] }
      : emptyPolicy
    );
  }, [policy, open]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // Ao abrir a edição, o seletor dispara um valor vazio quando a opção gravada ainda não
  // está na lista. Ignorá-lo evita salvar a apólice sem seguradora e sem ramo.
  const setIfChosen = (k) => (v) => { if (v) set(k, v); };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set("documents", [...(form.documents || []), file_url]);
    setUploading(false);
  };

  const removeDoc = (idx) => {
    set("documents", form.documents.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
    const netPremium = parseFloat(form.net_premium) || 0;
    const commissionRate = parseFloat(form.commission_rate) || 0;
    await onSave({
      ...form,
      premium: parseFloat(form.premium) || 0,
      net_premium: netPremium,
      commission_rate: commissionRate,
      commission_value: Number((netPremium * commissionRate / 100).toFixed(2)),
    });
    onOpenChange(false);
    } catch (err) {
      setError(err?.message || "Não foi possível salvar a apólice.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{policy ? "Editar Apólice" : "Nova Apólice"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Nº Apólice *</Label>
              <Input value={form.policy_number} onChange={(e) => set("policy_number", e.target.value)} required className="bg-muted/50 font-mono" />
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativa</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="expired">Expirada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Nome do Cliente</Label>
            <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Vendedor</Label>
              <Select
                value={form.salesperson_email || ""}
                onValueChange={(email) => {
                  const u = sellerOptions.find((s) => s.email === email);
                  set("salesperson_email", email);
                  set("salesperson_name", u ? sellerLabel(u) : "");
                }}
              >
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {sellerOptions.map((s) => (
                    <SelectItem key={s.email} value={s.email}>{sellerLabel(s)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Revenda</Label>
              <Select
                value={form.reseller_id || ""}
                onValueChange={(id) => {
                  const r = resellerOptions.find((x) => x.id === id);
                  set("reseller_id", id);
                  set("grupo_id", r?.grupo_id || "");
                }}
              >
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {resellerOptions.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Seguradora *</Label>
              <Select value={form.insurer} onValueChange={setIfChosen("insurer")}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {insurerOptions.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Ramo *</Label>
              <Select value={form.insurance_line} onValueChange={setIfChosen("insurance_line")}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {lineOptions.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Prêmio (R$) *</Label>
            <CurrencyInput required value={form.premium} onChange={(v) => set("premium", v)} className="bg-muted/50" />
          </div>
          {canSeeValues && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Prêmio Líquido (R$)</Label>
                <CurrencyInput value={form.net_premium} onChange={(v) => set("net_premium", v)} className="bg-muted/50" />
              </div>
              <div>
                <Label className="text-xs">Comissão (%)</Label>
                <Input type="number" step="0.1" value={form.commission_rate} onChange={(e) => set("commission_rate", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Início Vigência</Label>
              <Input type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Fim Vigência</Label>
              <Input type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} className="bg-muted/50" />
            </div>
          </div>

          {/* PDF Upload */}
          <div>
            <Label className="text-xs">PDF da Apólice</Label>
            <div className="mt-1 space-y-2">
              {form.documents?.map((doc, i) => (
                <div key={i} className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50">
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  <a href={doc} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline truncate flex-1">
                    Documento {i + 1}
                  </a>
                  <button type="button" onClick={() => removeDoc(i)} className="text-muted-foreground hover:text-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 transition-colors">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar PDF da apólice"}</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}