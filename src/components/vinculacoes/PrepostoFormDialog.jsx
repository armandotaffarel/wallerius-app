import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ESTADOS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export default function PrepostoFormDialog({ open, onOpenChange, preposto, onSave }) {
  const [form, setForm] = useState({
    nome: "",
    email: "",
    estado: "",
    status: "ativo",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (preposto) {
        setForm({
          nome: preposto.nome || "",
          email: preposto.email || "",
          estado: preposto.estado || "",
          status: preposto.status || "ativo",
        });
      } else {
        setForm({ nome: "", email: "", estado: "", status: "ativo" });
      }
    }
  }, [open, preposto]);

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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{preposto ? "Editar Vendedor" : "Novo Vendedor (Preposto)"}</DialogTitle>
          <DialogDescription>
            Cadastre um vendedor preposto. Não é necessário cadastro na plataforma — o vínculo pode ser feito depois.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label className="text-xs">Nome Completo *</Label>
            <Input
              value={form.nome}
              onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
              className="bg-muted/50 h-9 text-sm mt-1"
              placeholder="Nome completo do vendedor"
              disabled={saving}
              autoFocus
            />
          </div>

          <div>
            <Label className="text-xs">E-mail</Label>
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
            <Label className="text-xs">Estado</Label>
            <Select value={form.estado || "__none"} onValueChange={(v) => setForm((f) => ({ ...f, estado: v === "__none" ? "" : v }))} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-9 text-sm mt-1">
                <SelectValue placeholder="Selecionar estado..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">— Sem estado —</SelectItem>
                {ESTADOS.map((uf) => (
                  <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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