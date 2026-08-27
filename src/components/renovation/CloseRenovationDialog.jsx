import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarClock, CheckCircle2 } from "lucide-react";

// Dialog "Fechar renovação": marca a renovação atual como "renovado" e dispara a
// criação automática do próximo processo, com prazo de resolução = fim da nova
// vigência − 120 dias (reserva de mercado empresarial a partir de D-90).
export default function CloseRenovationDialog({ open, onClose, onConfirm, renovation, insurers: _insurers }) {
  const [insurer, setInsurer] = useState("");
  const [policyNumber, setPolicyNumber] = useState("");
  const [covStart, setCovStart] = useState("");
  const [covEnd, setCovEnd] = useState("");
  const [premium, setPremium] = useState("");
  const [commission, setCommission] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && renovation) {
      setInsurer(renovation.insurer || "");
      setPolicyNumber("");
      // sugere início da nova vigência = dia seguinte ao fim da vigência atual
      const baseEnd = renovation.coverage_end || renovation.due_date || "";
      if (baseEnd) {
        const d = new Date(baseEnd + "T00:00:00");
        if (!isNaN(d.getTime())) {
          d.setDate(d.getDate() + 1);
          setCovStart(d.toISOString().slice(0, 10));
          d.setFullYear(d.getFullYear() + 1);
          d.setDate(d.getDate() - 1);
          setCovEnd(d.toISOString().slice(0, 10));
        }
      }
      setPremium(renovation.premium_current ? String(renovation.premium_current) : "");
      setCommission(renovation.commission_current ? String(renovation.commission_current) : "");
    }
  }, [open, renovation]);

  const prazo = useMemo(() => {
    if (!covEnd) return null;
    const end = new Date(covEnd + "T00:00:00");
    if (isNaN(end.getTime())) return null;
    const p = new Date(end.getTime() - 120 * 24 * 3600 * 1000);
    return p.toISOString().slice(0, 10);
  }, [covEnd]);

  const fmt = (s) => {
    if (!s) return "—";
    const [y, m, d] = s.split("-");
    return `${d}/${m}/${y}`;
  };

  const submit = async () => {
    if (!covEnd) return;
    setSaving(true);
    try {
      await onConfirm({
        new_insurer: insurer.trim(),
        new_policy_number: policyNumber.trim(),
        new_coverage_start: covStart,
        new_coverage_end: covEnd,
        new_premium: premium ? Number(premium) || 0 : 0,
        new_commission: commission ? Number(commission) || 0 : 0,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-secondary" /> Fechar renovação</DialogTitle>
          <DialogDescription className="text-sm font-medium">
            {renovation?.client_name || "—"}
          </DialogDescription>
          <p className="text-[11px] text-muted-foreground">
            Ao fechar, a renovação atual é marcada como <strong>renovada</strong> e o sistema cria
            automaticamente o próximo processo de renovação, com prazo de resolução em
            <strong> D-120</strong> do fim da nova vigência (a reserva de mercado empresarial é
            passível a partir de D-90 — antecipamos para não perder seguradoras).
          </p>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-insurer">Nova seguradora</Label>
              <Input id="cr-insurer" value={insurer} onChange={(e) => setInsurer(e.target.value)} placeholder="Seguradora da nova apólice" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-pol">Nº da nova apólice</Label>
              <Input id="cr-pol" value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} placeholder="Opcional" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-start">Início da nova vigência</Label>
              <Input id="cr-start" type="date" value={covStart} onChange={(e) => setCovStart(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-end">Fim da nova vigência *</Label>
              <Input id="cr-end" type="date" value={covEnd} onChange={(e) => setCovEnd(e.target.value)} />
            </div>
          </div>

          {prazo && (
            <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <CalendarClock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <span>
                O próximo processo será criado com <strong>vencimento em {fmt(covEnd)}</strong> e
                <strong> prazo de resolução em {fmt(prazo)} (D-120)</strong>.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-prem">Prêmio da nova apólice (R$)</Label>
              <Input id="cr-prem" type="number" value={premium} onChange={(e) => setPremium(e.target.value)} placeholder="Opcional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-com">Comissão (R$)</Label>
              <Input id="cr-com" type="number" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="Opcional" />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving || !covEnd}>
            {saving ? "Fechando..." : "Fechar e criar próximo processo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}