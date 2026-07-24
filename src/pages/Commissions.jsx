import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { DollarSign, TrendingUp, Clock, AlertCircle, Plus, Calculator, Download, ShieldAlert } from "lucide-react";
import { exportToCsv } from "@/lib/exportCsv";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import StatusBadge from "../components/shared/StatusBadge";
import SortableTh from "../components/shared/SortableTh";
import { logChange } from "@/lib/auditLog";

const RESELLER_RATE = 0.30;

function calcCommission(premium, commissionPct) {
  const base = premium * (commissionPct / 100);
  const reseller = base * RESELLER_RATE;
  return { base, net: base, reseller };
}

const empty = { policy_number: "", client_name: "", insurer: "", insurance_line: "", premium: "", commission_rate: "20", status: "expected", payment_date: "", month_reference: "" };

export default function Commissions() {
  const { userRole, user } = useOutletContext();
  const [comms, setComms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [calcPreview, setCalcPreview] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Commission.list("-created_date", 100);
    setComms(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => {
    setForm(f => {
      const next = { ...f, [k]: v };
      if ((k === "premium" || k === "commission_rate") && next.premium && next.commission_rate) {
        setCalcPreview(calcCommission(parseFloat(next.premium) || 0, parseFloat(next.commission_rate) || 0));
      }
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const premium = parseFloat(form.premium) || 0;
    const rate = parseFloat(form.commission_rate) || 0;
    const { base, reseller } = calcCommission(premium, rate);
    const newCommission = await base44.entities.Commission.create({
      ...form,
      premium,
      commission_rate: rate,
      commission_value: base,
      reseller_commission: reseller,
      gross_commission: base,
      tax_value: 0,
      status: form.status,
    });
    await logChange({ user, entityType: "commission", entityId: newCommission.id, recordLabel: form.client_name || form.policy_number, action: "create", newData: form });
    await load();
    setSaving(false);
    setOpen(false);
  };

  const handleExport = () => {
    const rows = comms.map(c => {
      const { net, reseller } = calcCommission(c.premium || 0, c.commission_rate || 20);
      return {
        "Apólice": c.policy_number || "",
        "Cliente": c.client_name || "",
        "Seguradora": c.insurer || "",
        "Ramo": c.insurance_line || "",
        "Prêmio": c.premium || 0,
        "% Comissão": c.commission_rate || 20,
        "Comissão Bruta": c.gross_commission || 0,
        "Impostos": c.tax_value || 0,
        "Comissão Líquida": net,
        "Revenda (30%)": reseller,
        "Status": c.status || "",
        "Mês Referência": c.month_reference || "",
      };
    });
    exportToCsv(`comissoes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const sortedComms = [...comms]
    .map(c => ({ ...c, ...calcCommission(c.premium || 0, c.commission_rate || 20) }))
    .sort((a, b) => {
      if (!sortKey) return 0;
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  const totalExpected = comms.filter(c => c.status === "expected").reduce((s, c) => s + (c.commission_value || 0), 0);
  const totalReceived = comms.filter(c => c.status === "received").reduce((s, c) => s + (c.commission_value || 0), 0);
  const totalPending = comms.filter(c => c.status === "pending").reduce((s, c) => s + (c.commission_value || 0), 0);
  const fmt = v => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (userRole !== "master") {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-heading font-semibold text-foreground">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-1">A aba de Comissões é exclusiva para o gerente master.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Comissões</h1>
          <p className="text-sm text-muted-foreground mt-1">{comms.length} registros de comissão</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={comms.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <Button onClick={() => { setForm(empty); setCalcPreview(null); setOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Comissão
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { icon: TrendingUp, label: "Previstas", value: fmt(totalExpected), color: "text-chart-3 bg-chart-3/10" },
          { icon: DollarSign, label: "Recebidas", value: fmt(totalReceived), color: "text-secondary bg-secondary/10" },
          { icon: Clock, label: "Pendentes", value: fmt(totalPending), color: "text-muted-foreground bg-muted" },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
            <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${k.color}`}>
              <k.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <p className="text-lg font-heading font-bold text-foreground">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Fórmula */}
      <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
        <Calculator className="h-4 w-4 text-primary mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-semibold text-foreground mb-1">Como calculamos a comissão da revenda</p>
          <p className="text-xs text-muted-foreground">
            <span className="text-foreground font-mono">Prêmio Líquido × %Comissão</span> = Comissão Líquida →
            <span className="text-secondary font-mono"> × 30%</span> = Valor que fica com a Revenda
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Apólice</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Seguradora</th>
                  <SortableTh label="Prêmio" sortKey="premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">% Comis.</th>
                  <SortableTh label="Comis. Líquida" sortKey="net" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <SortableTh label="Revenda (30%)" sortKey="reseller" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedComms.map(c => (
                  <tr key={c.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-xs font-mono text-foreground">{c.policy_number || "-"}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{c.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.insurer || "-"}</td>
                    <td className="px-4 py-3 text-sm font-medium">{fmt(c.premium || 0)}</td>
                    <td className="px-4 py-3 text-sm text-center">{c.commission_rate || 20}%</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(c.net)}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-secondary">{fmt(c.reseller)}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comms.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhuma comissão cadastrada</div>}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-heading">Nova Comissão</DialogTitle></DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Nº Apólice</Label>
                <Input value={form.policy_number} onChange={e => set("policy_number", e.target.value)} className="bg-muted/50" />
              </div>
              <div>
                <Label className="text-xs">Cliente</Label>
                <Input value={form.client_name} onChange={e => set("client_name", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Seguradora</Label>
                <Input value={form.insurer} onChange={e => set("insurer", e.target.value)} className="bg-muted/50" />
              </div>
              <div>
                <Label className="text-xs">Ramo</Label>
                <Input value={form.insurance_line} onChange={e => set("insurance_line", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Prêmio Líquido (R$) *</Label>
                <Input required type="number" step="0.01" value={form.premium} onChange={e => set("premium", e.target.value)} className="bg-muted/50" />
              </div>
              <div>
                <Label className="text-xs">% Comissão</Label>
                <Input type="number" step="0.1" value={form.commission_rate} onChange={e => set("commission_rate", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
            {calcPreview && (
              <div className="bg-muted/30 rounded-lg p-3 space-y-1 border border-border text-xs">
                <p className="font-semibold text-foreground mb-2 flex items-center gap-1.5"><Calculator className="h-3.5 w-3.5 text-primary" />Cálculo automático</p>
                <div className="flex justify-between font-semibold"><span>Comissão líquida ({form.commission_rate}%)</span><span>{fmt(calcPreview.net)}</span></div>
                <div className="flex justify-between font-bold text-secondary border-t border-border pt-1"><span>Revenda recebe (30%)</span><span>{fmt(calcPreview.reseller)}</span></div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Status</Label>
                <Select value={form.status} onValueChange={v => set("status", v)}>
                  <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="expected">Prevista</SelectItem>
                    <SelectItem value="received">Recebida</SelectItem>
                    <SelectItem value="pending">Aguardando</SelectItem>
                    <SelectItem value="overdue">Em atraso</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Mês de Referência</Label>
                <Input type="month" value={form.month_reference} onChange={e => set("month_reference", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Salvar"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}