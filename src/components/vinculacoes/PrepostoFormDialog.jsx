import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function PrepostoFormDialog({ open, onOpenChange, preposto, vendedores, resellers, onSave }) {
  const [form, setForm] = useState({
    nome: "",
    cpf_cnpj: "",
    email: "",
    telefone: "",
    codigo: "",
    vendedor_email: "",
    vendedor_name: "",
    reseller_id: "",
    reseller_name: "",
    grupo_id: "",
    observacoes: "",
    status: "ativo",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (preposto) {
        setForm({
          nome: preposto.nome || "",
          cpf_cnpj: preposto.cpf_cnpj || "",
          email: preposto.email || "",
          telefone: preposto.telefone || "",
          codigo: preposto.codigo || "",
          vendedor_email: preposto.vendedor_email || "",
          vendedor_name: preposto.vendedor_name || "",
          reseller_id: preposto.reseller_id || "",
          reseller_name: preposto.reseller_name || "",
          grupo_id: preposto.grupo_id || "",
          observacoes: preposto.observacoes || "",
          status: preposto.status || "ativo",
        });
      } else {
        setForm({
          nome: "", cpf_cnpj: "", email: "", telefone: "", codigo: "",
          vendedor_email: "", vendedor_name: "", reseller_id: "", reseller_name: "", grupo_id: "",
          observacoes: "", status: "ativo",
        });
      }
    }
  }, [open, preposto]);

  const handleVendedorChange = (email) => {
    if (email === "none") {
      setForm((f) => ({ ...f, vendedor_email: "", vendedor_name: "", reseller_id: "", reseller_name: "", grupo_id: "" }));
    } else {
      const v = vendedores.find((u) => u.email === email);
      const revenda = v?.reseller_id ? resellers.find((r) => r.id === v.reseller_id) : null;
      setForm((f) => ({
        ...f,
        vendedor_email: email,
        vendedor_name: v ? getUserDisplayName(v) : "",
        reseller_id: v?.reseller_id || "",
        reseller_name: revenda?.name || "",
        grupo_id: revenda?.grupo_id || "",
      }));
    }
  };

  const submit = async () => {
    if (!form.nome.trim()) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{preposto ? "Editar Preposto" : "Novo Preposto"}</DialogTitle>
          <DialogDescription>
            Crie um preposto vinculado a um vendedor. Não é necessário cadastro na plataforma — o vínculo pode ser feito depois.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <Label className="text-xs">Vendedor Responsável *</Label>
            <Select value={form.vendedor_email || "none"} onValueChange={handleVendedorChange} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-9 text-sm mt-1">
                <SelectValue placeholder="Selecionar vendedor..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Sem vendedor —</SelectItem>
                {vendedores.map((v) => (
                  <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.reseller_name && (
              <p className="text-[11px] text-muted-foreground mt-1">Revenda vinculada: {form.reseller_name}</p>
            )}
          </div>

          <div>
            <Label className="text-xs">Nome do Preposto *</Label>
            <Input
              value={form.nome}
              onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
              className="bg-muted/50 h-9 text-sm mt-1"
              placeholder="Nome completo do preposto"
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">CPF / CNPJ</Label>
              <Input
                value={form.cpf_cnpj}
                onChange={(e) => setForm((f) => ({ ...f, cpf_cnpj: e.target.value }))}
                className="bg-muted/50 h-9 text-sm mt-1"
                placeholder="000.000.000-00"
                disabled={saving}
              />
            </div>
            <div>
              <Label className="text-xs">Código</Label>
              <Input
                value={form.codigo}
                onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                className="bg-muted/50 h-9 text-sm mt-1"
                placeholder="0123"
                disabled={saving}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">E-mail (contato)</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="bg-muted/50 h-9 text-sm mt-1"
                placeholder="email@exemplo.com"
                disabled={saving}
              />
            </div>
            <div>
              <Label className="text-xs">Telefone</Label>
              <Input
                value={form.telefone}
                onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
                className="bg-muted/50 h-9 text-sm mt-1"
                placeholder="(00) 00000-0000"
                disabled={saving}
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-9 text-sm mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="inativo">Inativo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea
              value={form.observacoes}
              onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
              className="bg-muted/50 text-sm mt-1 min-h-[60px]"
              placeholder="Notas sobre o preposto..."
              disabled={saving}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving || !form.nome.trim()}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}