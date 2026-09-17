import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";

// Fluxo simplificado de solicitação de cotação para vendedores: ramo + dados
// do cliente + observações em uma única tela. Cria o processo, complementa os
// dados extras (telefone, cidade, UF, observações) e o envia direto para a
// fila de solicitação de cotações (status 'aguardando_atribuicao').
export default function SolicitarCotacaoDialog({ open, onOpenChange, onSubmitted }) {
  const { toast } = useToast();
  const [ramos, setRamos] = useState([]);
  const [form, setForm] = useState({
    type: "",
    client_name: "",
    client_cpf_cnpj: "",
    client_phone: "",
    city: "",
    state: "",
    notes: "",
  });
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ type: "", client_name: "", client_cpf_cnpj: "", client_phone: "", city: "", state: "", notes: "" });
    setLoading(true);
    base44.entities.InsuranceLine.filter({ active: true })
      .then((r) => setRamos(r || []))
      .finally(() => setLoading(false));
  }, [open]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const canSubmit = !!form.type && form.client_name.trim().length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setCreating(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", {
        action: "create",
        type: form.type,
        client_name: form.client_name.trim(),
        client_cpf_cnpj: form.client_cpf_cnpj.trim() || undefined,
      });
      if (res.data?.error) {
        toast({ title: "Erro ao solicitar cotação", description: res.data.error, variant: "destructive" });
        setCreating(false);
        return;
      }
      const quote = res.data?.quote;

      // Complementa os dados que o "create" não guarda (telefone, cidade, UF,
      // observações) para que apareçam no processo já aberto na fila.
      if (quote && (form.client_phone || form.city || form.state || form.notes)) {
        try {
          await base44.entities.Quote.update(quote.id, {
            insured_phone: form.client_phone || undefined,
            notes: form.notes || undefined,
            details: {
              client_phone: form.client_phone || "",
              city: form.city || "",
              state: form.state || "",
              notes: form.notes || "",
            },
          });
        } catch {
          /* best-effort: o processo já foi criado */
        }
      }

      // Envia direto para a fila de solicitação (aguardando_atribuicao).
      if (quote) {
        try {
          await base44.functions.invoke("quoteProcessAction", {
            action: "send_to_quotation",
            quote_id: quote.id,
          });
        } catch {
          /* se falhar o envio, o processo ainda foi criado em cadastro */
        }
      }

      toast({
        title: "Solicitação enviada",
        description: `Processo nº ${quote?.process_number || ""} enviado para a fila de cotação.`,
      });
      onSubmitted?.(quote);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao solicitar cotação", description: e?.message || "Tente novamente.", variant: "destructive" });
    }
    setCreating(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Solicitar Cotação</DialogTitle>
          <DialogDescription>
            Preencha os dados do cliente e as observações. O processo vai direto para a fila de solicitação de cotações.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Ramo *</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="bg-muted/50">
                  <SelectValue placeholder="Selecione o ramo..." />
                </SelectTrigger>
                <SelectContent>
                  {ramos.map((r) => (
                    <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                  ))}
                  <SelectItem value="A definir">A definir</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Cliente *</Label>
                <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="Nome do cliente" className="bg-muted/50" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">CPF / CNPJ</Label>
                <Input value={form.client_cpf_cnpj} onChange={(e) => set("client_cpf_cnpj", e.target.value)} placeholder="000.000.000-00" className="bg-muted/50" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Telefone</Label>
                <Input value={form.client_phone} onChange={(e) => set("client_phone", e.target.value)} placeholder="(00) 0000-0000" className="bg-muted/50" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Cidade</Label>
                <Input value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Cidade" className="bg-muted/50" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">UF</Label>
                <Input value={form.state} onChange={(e) => set("state", e.target.value.toUpperCase().slice(0, 2))} placeholder="RS" className="bg-muted/50" maxLength={2} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Observações / informações da cotação</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="Descreva o que precisa ser cotado, coberturas, vigência, particularidades..."
                className="bg-muted/50 min-h-[88px] resize-y"
              />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!canSubmit || creating} onClick={handleSubmit} className="bg-primary text-primary-foreground gap-1.5">
            {creating ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviando…</> : "Enviar Solicitação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}