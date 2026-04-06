import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Calculator, ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import StatusBadge from "../components/shared/StatusBadge";

const CULTURES = ["Soja", "Milho", "Algodão", "Café", "Arroz", "Trigo", "Cana", "Feijão"];
const INSURERS = [
  { name: "Porto Seguro", discount: 0.38, days: 5 },
  { name: "Allianz", discount: 0.42, days: 7 },
  { name: "Bradesco Seguros", discount: 0.35, days: 3 },
  { name: "Swiss Re", discount: 0.40, days: 10 },
];
const COVERAGES = ["Granizo", "Seca", "Geada", "Chuva excessiva", "Ventos fortes", "Incêndio", "RC Rural"];
const MODALITIES = [
  { v: "multirrisco", l: "Multirrisco" }, { v: "riscos_nomeados", l: "Riscos Nomeados" },
  { v: "granizo", l: "Granizo" }, { v: "custeio", l: "Custeio Agrícola" }, { v: "produtividade", l: "Produtividade Agrícola" },
];

const emptyWizard = {
  client_name: "", client_cpf_cnpj: "", client_phone: "", client_email: "", state: "", city: "", property_name: "",
  culture: "Soja", area_ha: "", productivity: "", price_per_bag: "", modality: "multirrisco",
  harvest: "2025/26", coverages: [], psr: true, coverage_level: "70", franchise: "15",
  notes: "", insurer: "",
};

const STEPS = ["1. Produtor", "2. Lavoura", "3. Coberturas", "4. Resultado"];

export default function Quotes() {
  const { user } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyWizard);
  const [saving, setSaving] = useState(false);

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
  const netPremium = (rate = 0.04) => { const gp = grossPremium(rate); return gp - psrDiscount(gp); };

  const handleSave = async (insurerName) => {
    setSaving(true);
    const np = netPremium();
    await base44.entities.Quote.create({
      type: "rural", client_name: form.client_name, insurer: insurerName,
      premium_estimate: np, status: "pending",
      salesperson_email: user?.email,
      details: { ...form, lmi: lmi(), gross_premium: grossPremium(), net_premium: np },
    });
    await load();
    setSaving(false);
    setOpen(false);
    setStep(0);
    setForm(emptyWizard);
  };

  const filtered = quotes.filter(q => !search || q.client_name?.toLowerCase().includes(search.toLowerCase()) || q.type?.toLowerCase().includes(search.toLowerCase()));
  const fmt = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Cotações Rurais</h1>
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
                  {["Tipo", "Cliente", "Seguradora", "Prêmio Est.", "Status", "Data"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(q => (
                  <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><Calculator className="h-4 w-4 text-primary/60" /><span className="text-sm font-medium capitalize">{q.type}</span></div></td>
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

      {/* Wizard Dialog */}
      <Dialog open={open} onOpenChange={v => { setOpen(v); if (!v) setStep(0); }}>
        <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">Nova Cotação Rural</DialogTitle>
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
            {step === 0 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Dados do Produtor</h3>
                <div>
                  <Label className="text-xs">Nome / Razão Social *</Label>
                  <Input required value={form.client_name} onChange={e => set("client_name", e.target.value)} className="bg-muted/50" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">CPF / CNPJ</Label><Input value={form.client_cpf_cnpj} onChange={e => set("client_cpf_cnpj", e.target.value)} className="bg-muted/50" /></div>
                  <div><Label className="text-xs">Telefone / WhatsApp</Label><Input value={form.client_phone} onChange={e => set("client_phone", e.target.value)} className="bg-muted/50" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">Estado (UF)</Label><Input value={form.state} onChange={e => set("state", e.target.value)} className="bg-muted/50" placeholder="GO" /></div>
                  <div><Label className="text-xs">Município</Label><Input value={form.city} onChange={e => set("city", e.target.value)} className="bg-muted/50" /></div>
                </div>
                <div><Label className="text-xs">Nome da Propriedade</Label><Input value={form.property_name} onChange={e => set("property_name", e.target.value)} className="bg-muted/50" /></div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Dados da Lavoura</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Cultura *</Label>
                    <Select value={form.culture} onValueChange={v => set("culture", v)}>
                      <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                      <SelectContent>{CULTURES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Modalidade</Label>
                    <Select value={form.modality} onValueChange={v => set("modality", v)}>
                      <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                      <SelectContent>{MODALITIES.map(m => <SelectItem key={m.v} value={m.v}>{m.l}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label className="text-xs">Área Segurada (ha) *</Label><Input required type="number" value={form.area_ha} onChange={e => set("area_ha", e.target.value)} className="bg-muted/50" placeholder="500" /></div>
                  <div><Label className="text-xs">Produtividade Histórica (sc/ha)</Label><Input type="number" value={form.productivity} onChange={e => set("productivity", e.target.value)} className="bg-muted/50" placeholder="60" /></div>
                  <div><Label className="text-xs">Preço da Saca (R$)</Label><Input type="number" value={form.price_per_bag} onChange={e => set("price_per_bag", e.target.value)} className="bg-muted/50" placeholder="140" /></div>
                  <div><Label className="text-xs">Safra</Label><Input value={form.harvest} onChange={e => set("harvest", e.target.value)} className="bg-muted/50" /></div>
                </div>
                {form.area_ha && form.productivity && form.price_per_bag && (
                  <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 text-sm">
                    <span className="text-muted-foreground">LMI Estimado: </span>
                    <span className="font-bold text-primary">{fmt(lmi())}</span>
                    <span className="text-muted-foreground ml-3">Prêmio Bruto: </span>
                    <span className="font-bold text-chart-3">{fmt(grossPremium())}</span>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Coberturas e Configurações</h3>
                <div>
                  <Label className="text-xs mb-2 block">Coberturas desejadas</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {COVERAGES.map(c => (
                      <label key={c} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${form.coverages.includes(c) ? "border-primary/40 bg-primary/10" : "border-border hover:border-primary/20"}`}>
                        <input type="checkbox" checked={form.coverages.includes(c)} onChange={() => toggleCoverage(c)} className="w-3.5 h-3.5 accent-primary" />
                        <span className="text-xs text-foreground">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${form.psr ? "border-secondary/40 bg-secondary/10" : "border-border"}`}>
                  <input type="checkbox" checked={form.psr} onChange={e => set("psr", e.target.checked)} className="w-4 h-4 accent-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Solicitar Subvenção PSR</p>
                    <p className="text-xs text-muted-foreground">Governo federal cobre 40% do prêmio — desconto automático</p>
                  </div>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Nível de Cobertura (%)</Label>
                    <Select value={form.coverage_level} onValueChange={v => set("coverage_level", v)}>
                      <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["60", "70", "80", "100"].map(v => <SelectItem key={v} value={v}>{v}%</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Franquia (%)</Label>
                    <Select value={form.franchise} onValueChange={v => set("franchise", v)}>
                      <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["10", "15", "20", "25"].map(v => <SelectItem key={v} value={v}>{v}%</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label className="text-xs">Observações</Label><Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground">Comparativo de Seguradoras</h3>
                <div className="bg-muted/20 border border-border rounded-lg p-3 text-xs flex gap-4">
                  <div><span className="text-muted-foreground">LMI: </span><span className="font-semibold">{fmt(lmi())}</span></div>
                  <div><span className="text-muted-foreground">Cobertura: </span><span className="font-semibold">{form.coverage_level}%</span></div>
                  <div><span className="text-muted-foreground">Franquia: </span><span className="font-semibold">{form.franchise}%</span></div>
                  {form.psr && <div className="text-secondary font-semibold">✓ PSR 40%</div>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INSURERS.map((ins, i) => {
                    const rate = 0.035 + i * 0.005;
                    const gp = grossPremium(rate);
                    const psr = psrDiscount(gp);
                    const np = gp - psr;
                    const best = i === 0;
                    return (
                      <div key={ins.name} className={`border rounded-xl p-4 ${best ? "border-secondary/40 bg-secondary/5" : "border-border"}`}>
                        {best && <span className="text-[10px] font-bold text-secondary uppercase tracking-wider block mb-1">⭐ Melhor proposta</span>}
                        <p className="text-sm font-semibold text-foreground mb-2">{ins.name}</p>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between"><span className="text-muted-foreground">Prêmio bruto</span><span>{fmt(gp)}</span></div>
                          {form.psr && <div className="flex justify-between"><span className="text-secondary">Desconto PSR (40%)</span><span className="text-secondary">- {fmt(psr)}</span></div>}
                          <div className="flex justify-between font-bold border-t border-border pt-1"><span>Prêmio final</span><span className="text-foreground">{fmt(np)}</span></div>
                          <div className="flex justify-between"><span className="text-muted-foreground">Prazo emissão</span><span>{ins.days} dias</span></div>
                        </div>
                        <Button size="sm" disabled={saving} onClick={() => handleSave(ins.name)} className={`w-full mt-3 ${best ? "bg-secondary text-secondary-foreground hover:bg-secondary/90" : "bg-primary text-primary-foreground"}`}>
                          {saving ? "Salvando..." : "Salvar esta cotação"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between pt-2 border-t border-border">
            <Button variant="ghost" onClick={() => step > 0 ? setStep(s => s - 1) : setOpen(false)}>
              <ArrowLeft className="h-4 w-4 mr-2" />{step === 0 ? "Cancelar" : "Voltar"}
            </Button>
            {step < 3 && (
              <Button onClick={() => setStep(s => s + 1)} disabled={step === 0 && !form.client_name} className="bg-primary text-primary-foreground">
                Próximo <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}