import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { getUserDisplayName } from "@/lib/userDisplay";
import { cn } from "@/lib/utils";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { Loader2, UploadCloud, X, AlertTriangle } from "lucide-react";

// Máscara dinâmica de CPF (###.###.###-##, 11 dígitos) e CNPJ (##.###.###/####-##, 14 dígitos).
// O formato é decidido pela quantidade de dígitos: ≤ 11 = CPF, > 11 = CNPJ.
const formatCpfCnpj = (raw) => {
  const d = (raw || "").replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) {
    let out = d.slice(0, 3);
    if (d.length > 3) out += "." + d.slice(3, 6);
    if (d.length > 6) out += "." + d.slice(6, 9);
    if (d.length > 9) out += "-" + d.slice(9, 11);
    return out;
  }
  let out = d.slice(0, 2);
  if (d.length > 2) out += "." + d.slice(2, 5);
  if (d.length > 5) out += "." + d.slice(5, 8);
  if (d.length > 8) out += "/" + d.slice(8, 12);
  if (d.length > 12) out += "-" + d.slice(12, 14);
  return out;
};

// Criação de Renovação de Carteira — processo Quote com origem=renovacao_carteira
// que registra a apólice anterior (nº, seguradora, vigência, prêmio e anexo),
// mantendo o histórico separado das cotações que entram normalmente. Após criado,
// segue o mesmo fluxo padrão de cotação (cadastro → cotação → negociação → fechamento → transmissão → apólice).
export default function NewWalletRenewalDialog({ open, onOpenChange, onCreated, isOperator, prefill, mode = "carteira" }) {
  const isRecuperacao = mode === "recuperacao";
  const title = isRecuperacao
    ? (prefill ? "Recontato de Renovação Perdida" : "Nova Recuperação")
    : "Nova Renovação de Carteira";
  const description = isRecuperacao
    ? "Abre um processo de recontato para uma apólice vencida sem renovação sucessora. Após criado, segue o mesmo fluxo normal de cotação."
    : "Registra uma renovação de cliente da carteira (sem apólice vinculada no sistema). Após criada, segue o mesmo fluxo normal de cotação, mantendo o histórico separado das cotações automáticas.";
  const [ramos, setRamos] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [insurers, setInsurers] = useState([]);
  const [clients, setClients] = useState([]);
  const [form, setForm] = useState({
    type: "", client_id: "", client_name: "", client_cpf_cnpj: "", salesperson_email: "",
    prior_policy_number: "", prior_insurer: "", prior_coverage_start: "", prior_coverage_end: "", prior_premium: "",
  });
  const [apoliceFile, setApoliceFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);
  const [confirmCandidates, setConfirmCandidates] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) { setConfirmCandidates(null); setPendingPayload(null); return; }
    const p = prefill || {};
    setForm({
      type: p.type || "", client_id: p.client_id || "", client_name: p.client_name || "", client_cpf_cnpj: p.client_cpf_cnpj || "", salesperson_email: p.salesperson_email || "",
      prior_policy_number: p.prior_policy_number || "", prior_insurer: p.prior_insurer || "", prior_coverage_start: p.prior_coverage_start || "", prior_coverage_end: p.prior_coverage_end || "", prior_premium: p.prior_premium || "",
    });
    setApoliceFile(null);
    // Não bloqueia o formulário: os dropdowns populam assim que os dados chegam,
    // evitando a lentidão percebida ao abrir o diálogo.
    base44.entities.Client.list("-name", 200).then((r) => setClients(r || [])).catch(() => {});
    base44.entities.InsuranceLine.filter({ active: true }).then((r) => setRamos(r || [])).catch(() => {});
    base44.entities.Insurer.filter({ active: true }).then((r) => setInsurers(r || [])).catch(() => {});
    if (isOperator) base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || [])).catch(() => {});
  }, [open, isOperator, prefill]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Vincular a um cliente já cadastrado preenche nome/CPF/CNPJ e carimba client_id
  // para o Cadastro do Processo herdar os demais dados (telefone, UF, município).
  const handleSelectClient = (id) => {
    if (id === "none") { setForm((f) => ({ ...f, client_id: "" })); return; }
    const c = clients.find((x) => x.id === id);
    if (!c) return;
    setForm((f) => ({
      ...f,
      client_id: c.id,
      client_name: c.name || f.client_name,
      client_cpf_cnpj: c.cpf_cnpj || f.client_cpf_cnpj,
    }));
  };

  // Autocomplete via CPF/CNPJ: ao digitar, cruza o valor (sem pontuação) com os
  // CPF/CNPJ dos clientes cadastrados. Se houver correspondência exata, vincula
  // automaticamente e preenche o nome — sem obrigar o operador a usar o dropdown.
  useEffect(() => {
    const raw = (form.client_cpf_cnpj || "").replace(/[.\-/\s]/g, "");
    if (raw.length < 11) return;
    const found = clients.find((c) => (c.cpf_cnpj || "").replace(/[.\-/\s]/g, "") === raw);
    if (!found || found.id === form.client_id) return;
    setForm((f) => ({
      ...f,
      client_id: found.id,
      client_name: f.client_name || found.name || "",
    }));
  }, [form.client_cpf_cnpj, clients, form.client_id]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert("Arquivo maior que 15MB. Reduza e tente novamente.");
      return;
    }
    setApoliceFile(file);
  };

  const buildPayload = async () => {
    let prior_apolice_url = "";
    let prior_apolice_name = "";
    if (apoliceFile) {
      setUploading(true);
      const res = await base44.integrations.Core.UploadFile({ file: apoliceFile });
      prior_apolice_url = res?.file_url || "";
      prior_apolice_name = apoliceFile.name;
      setUploading(false);
    }
    const selected = vendedores.find((v) => v.email === form.salesperson_email);
    return {
      origem: "renovacao_carteira",
      type: form.type,
      client_id: form.client_id || undefined,
      client_name: form.client_name.trim(),
      client_cpf_cnpj: form.client_cpf_cnpj.trim() || undefined,
      ...(isOperator && selected ? { salesperson_email: selected.email, salesperson_name: getUserDisplayName(selected) } : {}),
      prior_policy_number: form.prior_policy_number.trim(),
      prior_insurer: form.prior_insurer.trim(),
      prior_coverage_start: form.prior_coverage_start,
      prior_coverage_end: form.prior_coverage_end,
      prior_premium: Number(form.prior_premium) || 0,
      prior_apolice_url,
      prior_apolice_name,
    };
  };

  const handleSubmit = async () => {
    if (!form.type || !form.client_name || !form.client_cpf_cnpj) return;
    setCreating(true);
    try {
      const payload = await buildPayload();
      const result = await onCreated(payload);
      if (result?.pendingCandidates) {
        setPendingPayload(payload);
        setConfirmCandidates(result.pendingCandidates);
        return;
      }
      if (!result?.ok && result?.error) {
        alert(typeof result.error === "string" ? result.error : "Não foi possível criar o processo.");
      }
    } finally {
      setCreating(false);
      setUploading(false);
    }
  };

  // Confirma a criação vinculado o novo processo como sucessor das renovações em
  // aberto detectadas, suprimindo a geração automática duplicada pelo agendador.
  const handleConfirmLink = async () => {
    if (!pendingPayload) return;
    setConfirming(true);
    try {
      const result = await onCreated({ ...pendingPayload, confirm_link_successors: true });
      if (result?.ok) {
        setConfirmCandidates(null);
        setPendingPayload(null);
      } else if (result?.error) {
        alert(typeof result.error === "string" ? result.error : "Não foi possível criar o processo.");
      }
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs font-medium">CPF / CNPJ *</Label>
                <Input inputMode="numeric" value={form.client_cpf_cnpj} onChange={(e) => set("client_cpf_cnpj", formatCpfCnpj(e.target.value))} placeholder="000.000.000-00 ou 00.000.000/0000-00" className="bg-muted/50" />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs font-medium">Vincular cliente cadastrado (opcional)</Label>
                <Select value={form.client_id || "none"} onValueChange={handleSelectClient}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar cliente já cadastrado..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não vincular</SelectItem>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}{c.cpf_cnpj ? ` · ${c.cpf_cnpj}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs font-medium">Cliente *</Label>
                <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="Nome do cliente" className="bg-muted/50" />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs font-medium">Ramo *</Label>
                <Select value={form.type} onValueChange={(v) => set("type", v)}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecione o ramo..." /></SelectTrigger>
                  <SelectContent>
                    {ramos.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                    <SelectItem value="A definir">A definir</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {isOperator && (
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-medium">Vendedor responsável</Label>
                  <Select value={form.salesperson_email} onValueChange={(v) => set("salesperson_email", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Vendedor (opcional)" /></SelectTrigger>
                    <SelectContent>
                      {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border/70 p-3 bg-muted/20 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Apólice anterior</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nº Apólice anterior</Label>
                  <Input value={form.prior_policy_number} onChange={(e) => set("prior_policy_number", e.target.value)} placeholder="Nº da apólice" className="bg-muted/50" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Seguradora anterior</Label>
                  <Select value={form.prior_insurer} onValueChange={(v) => set("prior_insurer", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Seguradora..." /></SelectTrigger>
                    <SelectContent>
                      {insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Início vigência anterior</Label>
                  <Input type="date" value={form.prior_coverage_start} onChange={(e) => set("prior_coverage_start", e.target.value)} className="bg-muted/50" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Fim vigência anterior</Label>
                  <Input type="date" value={form.prior_coverage_end} onChange={(e) => set("prior_coverage_end", e.target.value)} className="bg-muted/50" />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-medium">Prêmio anterior (R$, opcional)</Label>
                  <CurrencyInput value={form.prior_premium} onChange={(v) => set("prior_premium", v)} placeholder="R$ 0,00" className="bg-muted/50" />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-medium">Anexar apólice anterior (PDF)</Label>
                  {!apoliceFile ? (
                    <label className="flex items-center gap-2 cursor-pointer rounded-md border border-dashed border-border bg-background hover:bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground transition-colors">
                      <UploadCloud className="h-4 w-4" />
                      <span>Clique para selecionar o arquivo</span>
                      <input type="file" accept="application/pdf,image/*" className="hidden" onChange={handleFile} />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                      <span className="truncate text-foreground">{apoliceFile.name}</span>
                      <button type="button" onClick={() => setApoliceFile(null)} className="text-muted-foreground hover:text-destructive">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!form.type || !form.client_name || !form.client_cpf_cnpj || creating || uploading} onClick={handleSubmit} className="bg-primary text-primary-foreground gap-1.5">
            {creating || uploading ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {uploading ? "Enviando anexo…" : "Criando…"}</> : "Criar e Abrir"}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Validação de renovação em aberto: identifica pelo cliente + ramo e pede
          confirmação antes de criar, vinculando como sucessor para suprimir a
          geração automática duplicada do agendador. */}
      <Dialog open={!!confirmCandidates} onOpenChange={(v) => { if (!v) setConfirmCandidates(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Renovação em aberto detectada</DialogTitle>
            <DialogDescription>
              Já existe(m) processo(s) de renovação em aberto para este cliente e ramo, vencendo, que o sistema geraria automaticamente. Para evitar duplicação, o novo processo será vinculado como sucessor e a geração automática será suprimida.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {(confirmCandidates || []).map((c) => (
              <div key={c.id} className="border border-border rounded-lg p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-foreground">Nº {c.process_number}</span>
                  <span className="text-muted-foreground">{c.type || "-"}</span>
                </div>
                <p className="text-muted-foreground mt-0.5">{c.client_name || "-"}</p>
                <p className="text-muted-foreground mt-0.5">
                  {c.prior_insurer ? `${c.prior_insurer} · ` : ""}Venc.: {c.prior_coverage_end ? new Date(c.prior_coverage_end + "T00:00:00").toLocaleDateString("pt-BR") : "-"}
                </p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCandidates(null)} disabled={confirming}>Cancelar</Button>
            <Button onClick={handleConfirmLink} disabled={confirming} className="bg-primary text-primary-foreground gap-1.5">
              {confirming ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Vinculando…</> : "Vincular e Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}