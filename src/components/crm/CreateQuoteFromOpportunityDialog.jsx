import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import { missingFieldsForReadyToQuote, fieldLabel } from "@/lib/crmStageMap";

// Cria uma cotação a partir de uma oportunidade do CRM, reaproveitando os dados
// já cadastrados (cliente, ramo, vendedor, etc.) e criando o vínculo bidirecional
// (opportunity_id na Quote, quotation_id na CRMOpportunity). Usa o fluxo de
// criação existente (quoteProcessAction "create") — não duplica o formulário.
export default function CreateQuoteFromOpportunityDialog({ open, onOpenChange, opp, user }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [ramos, setRamos] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [type, setType] = useState("");
  const [salespersonEmail, setSalespersonEmail] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  const isOperator = user?.role === "backoffice" || user?.role === "master";

  useEffect(() => {
    if (!open || !opp) return;
    setType(opp.ramo || "");
    setSalespersonEmail(opp.salesperson_email || user?.email || "");
    setDuplicateWarning(null);
    setLoading(true);
    Promise.allSettled([
      base44.entities.InsuranceLine.filter({ active: true }).then((r) => setRamos(r || [])),
      isOperator
        ? base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || []))
        : Promise.resolve(),
    ]).finally(() => setLoading(false));
  }, [open, opp, isOperator, user?.email]);

  const missing = opp ? missingFieldsForReadyToQuote(opp) : [];
  const canCreate = type && opp?.client_name && missing.length === 0 && !creating;

  const handleSubmit = async () => {
    if (!canCreate) return;
    setCreating(true);
    setDuplicateWarning(null);
    try {
      const selectedSeller = vendedores.find((v) => v.email === salespersonEmail);
      const payload = {
        action: "create",
        type,
        client_name: opp.client_name,
        client_cpf_cnpj: opp.client_cpf_cnpj || "",
        client_id: opp.client_id || "",
        opportunity_id: opp.id,
        ...(isOperator && selectedSeller
          ? { salesperson_email: selectedSeller.email, salesperson_name: getUserDisplayName(selectedSeller) }
          : { salesperson_email: salespersonEmail || user?.email, salesperson_name: opp.salesperson_name || getUserDisplayName(user) }),
      };
      const res = await base44.functions.invoke("quoteProcessAction", payload);
      if (res.data?.error === "duplicate_opportunity_quote") {
        setDuplicateWarning(res.data.existing);
        setCreating(false);
        return;
      }
      if (!res.data?.quote) throw new Error(res.data?.error || "Falha ao criar cotação");
      toast({ title: "Cotação criada", description: `Processo nº ${res.data.quote.process_number} vinculado à oportunidade.` });
      onOpenChange(false);
      navigate(`/processo-cotacao?id=${res.data.quote.id}`);
    } catch (err) {
      toast({ title: "Erro ao criar cotação", description: err?.message || "Tente novamente.", variant: "destructive" });
      setCreating(false);
    }
  };

  const openExisting = () => {
    if (duplicateWarning?.id) {
      onOpenChange(false);
      navigate(`/processo-cotacao?id=${duplicateWarning.id}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" /> Criar cotação da oportunidade
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
              <p className="text-sm font-medium text-foreground">{opp?.client_name}</p>
              <p className="text-xs text-muted-foreground">
                {opp?.client_cpf_cnpj || "Sem CPF/CNPJ"} {opp?.city || opp?.state ? `· ${[opp?.city, opp?.state].filter(Boolean).join("/")}` : ""}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Ramo *</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecione o ramo..." /></SelectTrigger>
                <SelectContent>
                  {ramos.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                  <SelectItem value="A definir">A definir</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isOperator && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Vendedor responsável</Label>
                <Select value={salespersonEmail} onValueChange={setSalespersonEmail}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar vendedor..." /></SelectTrigger>
                  <SelectContent>
                    {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {missing.length > 0 && (
              <div className="rounded-lg border border-chart-3/40 bg-chart-3/10 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-chart-3">
                  <AlertCircle className="h-3.5 w-3.5" /> Dados mínimos pendentes
                </div>
                <ul className="text-xs text-muted-foreground space-y-0.5 pl-5 list-disc">
                  {missing.map((f) => <li key={f}>{fieldLabel(f)}</li>)}
                </ul>
                <p className="text-[11px] text-muted-foreground">Preencha os dados na oportunidade antes de criar a cotação.</p>
              </div>
            )}

            {duplicateWarning && (
              <div className="rounded-lg border border-primary/40 bg-primary/10 p-3 space-y-2">
                <p className="text-xs font-medium text-primary">Já existe cotação vinculada a esta oportunidade.</p>
                <p className="text-xs text-muted-foreground">Processo nº {duplicateWarning.process_number} · {duplicateWarning.status}</p>
                <Button size="sm" variant="outline" onClick={openExisting} className="w-full">Abrir cotação existente</Button>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!canCreate} onClick={handleSubmit} className="bg-primary text-primary-foreground gap-1.5">
            {creating ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Criando…</> : <><CheckCircle2 className="h-3.5 w-3.5" /> Criar e abrir cotação</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}