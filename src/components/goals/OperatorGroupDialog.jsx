import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import Avatar from "@/components/central/Avatar";

const vendedorDisplay = (v) => v.nickname || v.display_name || v.full_name || v.email;

export default function OperatorGroupDialog({ open, onOpenChange, operator, vendedores, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open || !operator) return;
    setSelected(new Set((operator.members || []).map((m) => m.email)));
    setSearch("");
  }, [open, operator]);

  const toggle = (email) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const filtered = vendedores.filter((v) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return vendedorDisplay(v).toLowerCase().includes(s) || (v.email || "").toLowerCase().includes(s);
  });

  const handleSave = async () => {
    if (!operator) return;
    setSaving(true);
    try {
      const members = Array.from(selected).map((email) => {
        const v = vendedores.find((x) => x.email === email);
        return { email, name: v ? vendedorDisplay(v) : email };
      });
      const existing = await base44.entities.OperatorGroup.filter(
        { operator_email: operator.email },
        { limit: 5 }
      );
      const list = Array.isArray(existing) ? existing : existing?.items || [];
      if (list.length > 0) {
        await base44.entities.OperatorGroup.update(list[0].id, { members, operator_name: operator.name });
      } else {
        await base44.entities.OperatorGroup.create({
          operator_email: operator.email,
          operator_name: operator.name,
          members,
        });
      }
      onOpenChange(false);
      onSaved && onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Selecionar vendedores — {operator?.name || ""}</DialogTitle>
          <DialogDescription>
            Marque os vendedores cuja produção será mensurada para este operador. A produção de cada selecionado é somada para o operador.
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Buscar vendedor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-muted/50"
        />

        <div className="max-h-80 overflow-y-auto space-y-1 pr-1 kanban-scrollbar">
          {filtered.map((v) => {
            const checked = selected.has(v.email);
            return (
              <button
                type="button"
                key={v.email}
                onClick={() => toggle(v.email)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border text-left transition-colors ${
                  checked ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/40"
                }`}
              >
                <Avatar name={vendedorDisplay(v)} email={v.email} size={30} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{vendedorDisplay(v)}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{v.email}</p>
                </div>
                <span
                  className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                    checked ? "bg-primary border-primary text-primary-foreground" : "border-input"
                  }`}
                >
                  {checked && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-6">Nenhum vendedor encontrado.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : `Salvar (${selected.size} selecionado${selected.size === 1 ? "" : "s"})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}