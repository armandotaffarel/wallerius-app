import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

// Fila administrativa "Registros pendentes de vinculação": permite que Master/Admin
// vincule manualmente uma tarefa antiga (sem cliente/oportunidade) à oportunidade
// e ao cliente corretos — sem associar automaticamente por nomes semelhantes.
export default function VincularTarefaDialog({ open, onOpenChange, task, opps, onLink }) {
  const [oppId, setOppId] = useState("");
  const [clientId, setClientId] = useState("");

  useEffect(() => {
    setOppId(task?.opportunity_id || "");
    setClientId(task?.client_id || "");
  }, [task, open]);

  const selectedOpp = opps.find((o) => o.id === oppId);

  const submit = async (e) => {
    e.preventDefault();
    await onLink({
      opportunity_id: oppId || "",
      client_id: clientId || selectedOpp?.client_id || "",
      client_name: selectedOpp?.client_name || task?.client_name || "",
      quotation_id: task?.quotation_id || "",
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Vincular tarefa</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>Oportunidade do CRM</Label>
            <Select
              value={oppId || "none"}
              onValueChange={(v) => {
                setOppId(v === "none" ? "" : v);
                const o = opps.find((x) => x.id === v);
                if (o) setClientId(o.client_id || "");
              }}
            >
              <SelectTrigger><SelectValue placeholder="Selecionar oportunidade..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Nenhuma —</SelectItem>
                {opps.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.client_name}{o.ramo ? ` · ${o.ramo}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedOpp && (
            <p className="text-[11px] text-muted-foreground">
              Cliente: {selectedOpp.client_name}
              {selectedOpp.salesperson_name ? ` · Vendedor: ${selectedOpp.salesperson_name}` : ""}
            </p>
          )}
          <div>
            <Label>Cliente vinculado (ID)</Label>
            <Input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="ID do cliente (opcional)" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit">Vincular</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}