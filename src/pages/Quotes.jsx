import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Calculator, ArrowRight, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import StatusBadge from "../components/shared/StatusBadge";
import RamoSelectStep from "../components/quotes/RamoSelectStep";
import ClientDataStep from "../components/quotes/ClientDataStep";
import RuralDetailsStep from "../components/quotes/RuralDetailsStep";
import GenericDetailsStep from "../components/quotes/GenericDetailsStep";
import ResultStep from "../components/quotes/ResultStep";
import { getCategory } from "@/lib/quoteBranchConfig";

const emptyWizard = {
  ramo: "", client_name: "", client_cpf_cnpj: "", client_phone: "", client_email: "", state: "", city: "", property_name: "",
  culture: "Soja", area_ha: "", productivity: "", price_per_bag: "", modality: "multirrisco",
  harvest: "2025/26", coverages: [], psr: true, coverage_level: "70", franchise: "15",
  notes: "", documents: [],
};

const RURAL_STEPS = ["1. Ramo", "2. Cliente", "3. Detalhes", "4. Resultado"];
const GENERIC_STEPS = ["1. Ramo", "2. Cliente", "3. Detalhes"];

export default function Quotes() {
  const { user } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyWizard);
  const [saving, setSaving] = useState(false);

  const category = getCategory(form.ramo);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Quote.list("-created_date", 100);
    setQuotes(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const toggleCoverage = (c) => setForm(f => ({ ...f, coverages: f.coverages.includes(c) ? f.coverages.filter(x => x !== c) : [...f.coverages, c] }));

  const lmi = () => {
    const area = parseFloat(form.area_ha) || 0;
    const prod = parseFloat(form.productivity) || 0;
    const price = parseFloat(form.price_per_bag) || 0;
    const level = parseFloat(form.coverage_level) / 100;
    return area * prod * price * level;
  };
  const grossPremium = (rate = 0.04) => lmi() * rate;
  const psrDiscount = (gp) => form.psr ? gp * 0.40 : 0;

  const baseValue = lmi();
  const computePremium = (i) => grossPremium(0.035 + i * 0.005);

  const handleSave = async (insurerName, premium) => {
    setSaving(true);
    await base44.entities.Quote.create({
      type: form.ramo, client_name: form.client_name, insurer: insurerName,
      premium_estimate: premium, status: "pending",
      salesperson_email: user?.email,
      details: { ...form },
    });
    await load();
    setSaving(false);
    setOpen(false);
    setStep(0);
    setForm(emptyWizard);
  };

  const handleSaveGeneric = async () => {
    setSaving(true);
    await base44.entities.Quote.create({
      type: form.ramo, client_name: form.client_name, status: "pending",
      salesperson_email: user?.email,
      notes: form.notes,
      documents: form.documents || [],
      details: { ...form },
    });
    await load();
    setSaving(false);
    setOpen(false);
    setStep(0);
    setForm(emptyWizard);
  };

  const filtered = quotes.filter(q => !search || q.client_name?.toLowerCase().includes(search.toLowerCase()) || q.type?.toLowerCase().includes(search.toLowerCase()));
  const fmt = v => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const STEPS = category === "rural" ? RURAL_STEPS : GENERIC_STEPS;
  const lastStep = STEPS.length - 1;

  const canAdvance = () => {
    if (step === 0) return !!form.ramo;
    if (step === 1) return !!form.client_name;
    if (step === 2 && category === "rural") return !!form.area_ha && !!form.productivity && !!form.price_per_bag;
    return true;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Cotações</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} cotações</p>
        </div>
        <Button onClick={() => { setStep(0); setForm(emptyWizard); setOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" /> Nova Cotação
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar cotação..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Ramo", "Cliente", "Seguradora", "Prêmio Est.", "Status", "Data"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(q => (
                  <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><Calculator className="h-4 w-4 text-primary/60" /><span className="text-sm font-medium">{q.type}</span></div></td>
                    <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.insurer || "-"}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground">{q.premium_estimate ? fmt(q.premium_estimate) : "-"}</td>
                    <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.created_date ? new Date(q.created_date).toLocaleDateString("pt-BR") : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhuma cotação encontrada</div>}
        </div>
      )}

      <Dialog open={open} onOpenChange={v => { setOpen(v); if (!v) setStep(0); }}>
        <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">Nova Cotação</DialogTitle>
            <div className="flex items-center gap-1 mt-2">
              {STEPS.map((s, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className={`h-6 px-3 rounded-full text-[11px] font-semibold flex items-center transition-all ${i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>{s}</div>
                  {i < STEPS.length - 1 && <div className={`h-px w-4 ${i < step ? "bg-secondary" : "bg-muted"}`} />}
                </div>
              ))}
            </div>
          </DialogHeader>

          <div className="py-2">
            {step === 0 && <RamoSelectStep value={form.ramo} onChange={v => set("ramo", v)} />}
            {step === 1 && <ClientDataStep form={form} set={set} showProperty={category === "rural"} />}
            {step === 2 && (category === "rural"
              ? <RuralDetailsStep form={form} set={set} toggleCoverage={toggleCoverage} lmi={lmi} grossPremium={grossPremium} fmt={fmt} />
              : <GenericDetailsStep form={form} set={set} />)}
            {step === 3 && category === "rural" && (
              <ResultStep
                category={category}
                form={form}
                baseValue={baseValue}
                computePremium={computePremium}
                psrDiscount={psrDiscount}
                fmt={fmt}
                saving={saving}
                onSave={handleSave}
              />
            )}
          </div>

          <div className="flex justify-between pt-2 border-t border-border">
            <Button variant="ghost" onClick={() => step > 0 ? setStep(s => s - 1) : setOpen(false)}>
              <ArrowLeft className="h-4 w-4 mr-2" />{step === 0 ? "Cancelar" : "Voltar"}
            </Button>
            {step < lastStep && (
              <Button onClick={() => setStep(s => s + 1)} disabled={!canAdvance()} className="bg-primary text-primary-foreground">
                Próximo <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
            {step === lastStep && category !== "rural" && (
              <Button onClick={handleSaveGeneric} disabled={saving} className="bg-primary text-primary-foreground">
                {saving ? "Enviando..." : "Enviar Solicitação"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}