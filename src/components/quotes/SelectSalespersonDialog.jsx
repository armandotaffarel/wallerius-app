import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function SelectSalespersonDialog({ open, onOpenChange, onConfirm, creating }) {
  const [vendedores, setVendedores] = useState([]);
  const [selected, setSelected] = useState("");
  const [assignSelf, setAssignSelf] = useState(true);

  useEffect(() => {
    if (!open) return;
    setSelected("");
    setAssignSelf(true);
    base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || []));
  }, [open]);

  const handleConfirm = () => {
    const v = vendedores.find((u) => u.email === selected);
    if (!v) return;
    onConfirm(v.email, getUserDisplayName(v), assignSelf);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Selecionar Vendedor</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">Escolha o vendedor que será o responsável por esta cotação.</p>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecione o vendedor..." /></SelectTrigger>
            <SelectContent>
              {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input type="checkbox" checked={assignSelf} onChange={(e) => setAssignSelf(e.target.checked)} />
            Assumir este processo como operador responsável
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!selected || creating} onClick={handleConfirm} className="bg-primary text-primary-foreground">
            {creating ? "Criando..." : "Criar Processo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}