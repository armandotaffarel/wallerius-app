import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectSeparator } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, Loader2, X } from "lucide-react";
import { getUserDisplayName } from "@/lib/userDisplay";
import { validateCoverageStart, validatePremiumConsistency, validateCommissionRate } from "@/lib/dateValidation";
import { useToast } from "@/components/ui/use-toast";

export default function ClosingRegistrationDialog({ quote, open, onOpenChange, onSubmit, hideCommission }) {
  // No modo de edição (negócio já efetivado), avisamos a conferência da vigência — reprocessos
  // que mudam a seguradora/prêmio sem ajustar a data de início fazem o dashboard mensurar o
  // negócio em um mês defasado da real vigência do novo seguro.
  const isEdit = quote?.status === "negocio_efetivado";
  // Espelha dados já preenchidos no formulário de transmissão (quote.closing) e
  // nos campos principais da cotação — evita redigitação pelo operador.
  const [clientName, setClientName] = useState(quote?.closing?.insured_name || quote?.client_name || "");
  const [insuredEmail, setInsuredEmail] = useState(quote?.closing?.insured_email || quote?.insured_email || "");
  const [insuredPhone, setInsuredPhone] = useState(quote?.closing?.insured_phone || quote?.insured_phone || "");
  const [paymentMethod, setPaymentMethod] = useState(quote?.closing?.payment_method || quote?.payment_method || "");
  const [installmentsCount, setInstallmentsCount] = useState(quote?.closing?.installments_count || quote?.installments_count || "");
  const [coverageStart, setCoverageStart] = useState(quote?.closing?.coverage_start || quote?.closing_coverage_start || "");
  const [type, setType] = useState(quote?.type || "");
  const [origem, setOrigem] = useState(quote?.origem || "");
  const [insurer, setInsurer] = useState(quote?.closed_insurer || quote?.insurer || "");
  const [netPremium, setNetPremium] = useState(quote?.net_premium || 0);
  const [totalPremium, setTotalPremium] = useState(quote?.total_premium || 0);
  const [commissionRate, setCommissionRate] = useState(quote?.commission_rate_worked || "");
  const [docs, setDocs] = useState(quote?.closed_documents || []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [insuranceLines, setInsuranceLines] = useState([]);
  const [insurers, setInsurers] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [prepostos, setPrepostos] = useState([]);
  const [revendas, setRevendas] = useState([]);
  // Barreira de fechamento: vendedor de fato + revenda são obrigatórios. Sem isso,
  // processos (ex.: 112/113/117) ficavam atribuídos ao operador, deturpando comissões/relatórios.
  const [vendedorEmail, setVendedorEmail] = useState(quote?.salesperson_email || "");
  const [vendedorName, setVendedorName] = useState(quote?.salesperson_name || "");
  // Quando o vendedor responsável é um preposto sem cadastro na plataforma, a
  // vinculação é feita por ID (preposto_id) em vez de e-mail — permite registrar
  // fechamentos em nome de vendedores que ainda não têm conta (ex.: Elizete/EG SEGUROS).
  const [vendedorPrepostoId, setVendedorPrepostoId] = useState(quote?.preposto_id || "");
  const [revendaId, setRevendaId] = useState(quote?.reseller_id || "");
  const [validationError, setValidationError] = useState("");
  const { toast } = useToast();

  // Sincroniza os campos com os dados mais recentes do processo sempre que o
  // diálogo abre — espelha o que já foi digitado no Cadastro / Solicitação /
  // Formulário de Transmissão, permitindo edição sem redigitação.
  useEffect(() => {
    if (!open) return;
    setClientName(quote?.closing?.insured_name || quote?.client_name || "");
    setInsuredEmail(quote?.closing?.insured_email || quote?.insured_email || "");
    setInsuredPhone(quote?.closing?.insured_phone || quote?.insured_phone || "");
    setPaymentMethod(quote?.closing?.payment_method || quote?.payment_method || "");
    setInstallmentsCount(quote?.closing?.installments_count || quote?.installments_count || "");
    setCoverageStart(quote?.closing?.coverage_start || quote?.closing_coverage_start || "");
    setType(quote?.type || "");
    setOrigem(quote?.origem || "");
    setInsurer(quote?.closed_insurer || quote?.insurer || "");
    setNetPremium(quote?.net_premium || 0);
    setTotalPremium(quote?.total_premium || 0);
    setCommissionRate(quote?.commission_rate_worked || "");
    setDocs(quote?.closed_documents || []);
    setVendedorEmail(quote?.salesperson_email || "");
    setVendedorName(quote?.salesperson_name || "");
    setVendedorPrepostoId(quote?.preposto_id || "");
    setRevendaId(quote?.reseller_id || "");
  }, [open, quote]);

  useEffect(() => {
    base44.entities.InsuranceLine.filter({ active: true }, "name").then(setInsuranceLines);
    base44.entities.Insurer.filter({ active: true }, "name").then(setInsurers);
    // Revenda que produz sozinha (sem vendedor vinculado) também é responsável válida:
    // a produção fica no usuário dela e na revenda dela.
    Promise.all(
      ["vendedor", "admin_revenda", "revenda"].map((role) =>
        base44.functions
          .invoke("listUsersByRole", { role })
          .then((res) => res.data?.users || [])
          .catch(() => [])
      )
    ).then((lists) => setVendedores(lists.flat()));
    base44.entities.Preposto.filter({ status: "ativo" }, "nome", 500).then(setPrepostos).catch(() => {});
    // Carrega apenas revendas ativas — garante que o operador só selecione revendas
    // válidas para concluir a efetivação. Caso a revenda já gravada no processo tenha
    // sido desativada, ela é adicionada à lista para continuidade visual do seletor.
    base44.entities.Reseller.filter({ status: "active" }, "name", 200).then((active) => {
      const currentId = quote?.reseller_id;
      const hasCurrent = active.some((r) => r.id === currentId);
      if (currentId && !hasCurrent) {
        return base44.entities.Reseller.list("name", 200).then((all) => {
          const current = all.find((r) => r.id === currentId);
          setRevendas(current ? [current, ...active] : active);
        });
      }
      setRevendas(active);
    });
  }, [quote?.reseller_id]);

  // Ao escolher o vendedor, auto-preenche a revenda dele (o operador pode ajustar depois).
  // Prepostos sem cadastro são selecionados por ID (valor "preposto:<id>"), e a revenda
  // do preposto é auto-preenchida quando disponível.
  const handleVendedorChange = (val) => {
    if (val.startsWith("revenda:")) {
      // Revenda como responsável única: usa o e-mail e o nome da própria revenda.
      const r = revendas.find((x) => x.id === val.replace("revenda:", ""));
      setVendedorPrepostoId("");
      setVendedorEmail(r?.email || "");
      setVendedorName(r?.name || "");
      setRevendaId(r?.id || "");
      if (!r?.email) toast({ title: "Revenda sem e-mail", description: "Cadastre o e-mail da revenda para usá-la como responsável.", variant: "destructive" });
      return;
    }
    if (val.startsWith("preposto:")) {
      const pid = val.replace("preposto:", "");
      const p = prepostos.find((x) => x.id === pid);
      setVendedorPrepostoId(pid);
      setVendedorEmail(p?.email || "");
      setVendedorName(p?.nome || "");
      if (p?.reseller_id) setRevendaId(p.reseller_id);
      return;
    }
    setVendedorPrepostoId("");
    setVendedorEmail(val);
    const v = vendedores.find((x) => x.email === val);
    setVendedorName(v ? getUserDisplayName(v) : val);
    if (v?.reseller_id) setRevendaId(v.reseller_id);
  };

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const uploaded = [];
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      uploaded.push({ name: file.name, url: file_url });
    }
    setDocs((d) => [...d, ...uploaded]);
    setUploading(false);
    e.target.value = "";
  };

  const removeDoc = (url) => setDocs((d) => d.filter((x) => x.url !== url));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const rate = parseFloat(commissionRate);
    if ((!vendedorEmail && !vendedorPrepostoId) || !revendaId) {
      const msg = "Informe o vendedor responsável (ou preposto) e a revenda à qual ele pertence antes de registrar o fechamento.";
      setValidationError(msg);
      toast({ title: "Vendedor e revenda obrigatórios", description: msg, variant: "destructive" });
      return;
    }
    if (!clientName || !netPremium || !totalPremium) {
      const msg = "Preencha nome do segurado, prêmio líquido e prêmio total.";
      setValidationError(msg);
      toast({ title: "Campos obrigatórios", description: msg, variant: "destructive" });
      return;
    }
    if (!insurer) {
      const msg = "Informe a seguradora do fechamento.";
      setValidationError(msg);
      toast({ title: "Seguradora obrigatória", description: msg, variant: "destructive" });
      return;
    }
    if (!origem) {
      const msg = "Informe se este seguro é Novo ou Renovação.";
      setValidationError(msg);
      toast({ title: "Tipo de seguro obrigatório", description: msg, variant: "destructive" });
      return;
    }
    if (!hideCommission && !rate) {
      const msg = "Informe a taxa de comissão (%).";
      setValidationError(msg);
      toast({ title: "Comissão obrigatória", description: msg, variant: "destructive" });
      return;
    }
    // Validações de coerência de datas e valores — bloqueiam erros de digitação que
    // criam registros defasados no dashboard (vigência no passado/futuro distante,
    // prêmio total < líquido, taxa de comissão fora de 0-100%).
    const covErr = validateCoverageStart(coverageStart);
    if (covErr) {
      setValidationError(covErr);
      toast({ title: "Vigência inválida", description: covErr, variant: "destructive" });
      return;
    }
    const premErr = validatePremiumConsistency(netPremium, totalPremium);
    if (premErr) {
      setValidationError(premErr);
      toast({ title: "Prêmio inválido", description: premErr, variant: "destructive" });
      return;
    }
    if (!hideCommission) {
      const rateErr = validateCommissionRate(commissionRate);
      if (rateErr) {
        setValidationError(rateErr);
        toast({ title: "Comissão inválida", description: rateErr, variant: "destructive" });
        return;
      }
    }
    setValidationError("");
    setSaving(true);
    await onSubmit({
      client_name: clientName,
      insured_email: insuredEmail,
      insured_phone: insuredPhone,
      payment_method: paymentMethod,
      installments_count: installmentsCount ? parseInt(installmentsCount, 10) : null,
      closing_coverage_start: coverageStart,
      closed_documents: docs,
      type,
      origem,
      insurer,
      net_premium: netPremium,
      total_premium: totalPremium,
      commission_rate: rate || undefined,
      salesperson_email: vendedorEmail,
      salesperson_name: vendedorName,
      reseller_id: revendaId,
      // Quando o vendedor responsável é um preposto sem cadastro, envia o ID para
      // o backend vincular a produção por preposto_id (RLS/métricas por ID).
      preposto_id: vendedorPrepostoId || undefined,
      preposto_email: vendedorPrepostoId ? vendedorEmail : undefined,
      preposto_name: vendedorPrepostoId ? vendedorName : undefined,
    });
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{isEdit ? `Editar Fechamento` : `Registrar Fechamento`} — Processo nº {quote?.process_number}</DialogTitle>
          {isEdit && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mt-2">
              Atenção: ao refazer o seguro, ajuste a <strong>Data de Início de Vigência</strong> abaixo — o dashboard mensura pelo início da vigência, não pela data da edição.
            </p>
          )}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" />
              Vendedor e Revenda <span className="text-destructive">*</span>
            </p>
            <p className="text-[11px] text-muted-foreground mb-2">
              É o vendedor de fato responsável pelo negócio e a revenda à qual ele pertence. Sem esses dois, o fechamento não é registrado.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Vendedor Responsável *</Label>
                <Select value={vendedorPrepostoId ? `preposto:${vendedorPrepostoId}` : (!vendedores.some((v) => v.email === vendedorEmail) && revendas.find((r) => r.email && r.email === vendedorEmail && r.id === revendaId) ? `revenda:${revendaId}` : vendedorEmail)} onValueChange={handleVendedorChange}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar vendedor" /></SelectTrigger>
                  <SelectContent>
                    {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
                    {revendas.length > 0 && (
                      <>
                        <SelectSeparator />
                        <p className="px-2 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Revendas</p>
                        {revendas.map((r) => <SelectItem key={r.id} value={`revenda:${r.id}`}>{r.name} (revenda)</SelectItem>)}
                      </>
                    )}
                    {prepostos.length > 0 && (
                      <>
                        <SelectSeparator />
                        <p className="px-2 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Prepostos (sem cadastro)</p>
                        {prepostos.map((p) => <SelectItem key={p.id} value={`preposto:${p.id}`}>{p.nome} (preposto)</SelectItem>)}
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Revenda *</Label>
                <Select value={revendaId} onValueChange={setRevendaId}>
                  <SelectTrigger className="bg-muted/50">
                    <SelectValue placeholder="Selecionar revenda" />
                    {revendaId && (
                      <span
                        role="button"
                        tabIndex={-1}
                        onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); }}
                        onClick={(e) => { e.stopPropagation(); e.preventDefault(); setRevendaId(""); }}
                        className="ml-auto mr-1 inline-flex items-center justify-center text-muted-foreground hover:text-destructive"
                        title="Limpar revenda"
                      >
                        <X className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {revendas.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Dados do Segurado</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Label className="text-xs">Nome Completo do Segurado *</Label>
                <Input value={clientName} onChange={(e) => setClientName(e.target.value)} className="bg-muted/50" required />
              </div>
              <div><Label className="text-xs">E-mail do Segurado</Label><Input type="email" value={insuredEmail} onChange={(e) => setInsuredEmail(e.target.value)} className="bg-muted/50" /></div>
              <div><Label className="text-xs">Telefone</Label><Input value={insuredPhone} onChange={(e) => setInsuredPhone(e.target.value)} className="bg-muted/50" /></div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Dados do Seguro</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Tipo (Novo / Renovação) *</Label>
                <Select value={origem} onValueChange={setOrigem}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar tipo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="novo_negocio">Seguro Novo</SelectItem>
                    <SelectItem value="renovacao_carteira">Renovação</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Ramo do Seguro</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar ramo" /></SelectTrigger>
                  <SelectContent>{insuranceLines.map((l) => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Seguradora *</Label>
                <Select value={insurer} onValueChange={setInsurer}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar seguradora" /></SelectTrigger>
                  <SelectContent>{insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Data de Início de Vigência</Label>
                <Input type="date" value={coverageStart} onChange={(e) => setCoverageStart(e.target.value)} className="bg-muted/50" />
                {isEdit && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5 mt-1.5 leading-snug">
                    Confira esta data ao refazer o seguro — se você está editando um fechamento antigo, ajuste para o início da nova vigência para o dashboard mensurar o negócio no mês correto.
                  </p>
                )}
              </div>
              <div>
                <Label className="text-xs">Forma de Pagamento</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cartao">Cartão</SelectItem>
                    <SelectItem value="boleto">Boleto</SelectItem>
                    <SelectItem value="debito">Débito em Conta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs">Parcelamento (nº de vezes)</Label><Input type="number" min="1" value={installmentsCount} onChange={(e) => setInstallmentsCount(e.target.value)} className="bg-muted/50" /></div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Financeiro</p>
            <div className="grid sm:grid-cols-3 gap-3">
              <div><Label className="text-xs">Prêmio Líquido (R$) *</Label><CurrencyInput value={netPremium} onChange={setNetPremium} /></div>
              <div><Label className="text-xs">Prêmio Total (R$) *</Label><CurrencyInput value={totalPremium} onChange={setTotalPremium} /></div>
              {!hideCommission && (
                <div><Label className="text-xs">Comissão (%) *</Label><Input type="number" step="0.01" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} placeholder="Ex: 10" className="bg-muted/50" /></div>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Documentos da Cotação Fechada</p>
            <div className="space-y-1.5">
              {docs.map((doc, i) => (
                <div key={i} className="flex items-center justify-between gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50 text-xs">
                  <a href={doc.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline truncate">
                    <FileText className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{doc.name || `Documento ${i + 1}`}</span>
                  </a>
                  <button type="button" onClick={() => removeDoc(doc.url)} className="text-muted-foreground hover:text-destructive shrink-0">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar PDF(s)"}</span>
                <input type="file" accept=".pdf" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>
          </div>

          {validationError && (
            <div className="text-xs text-destructive bg-destructive/10 border border-destructive/30 rounded-md px-3 py-2">
              {validationError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Registrar Fechamento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}