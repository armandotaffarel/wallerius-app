import { useState } from "react";
import { Wheat, Calculator, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";

const cultures = ["Soja", "Milho", "Algodão", "Café", "Trigo", "Cana-de-açúcar", "Arroz", "Feijão", "Sorgo", "Milho Safrinha"];
const modalities = ["Multirrisco", "Produtividade", "Custeio", "Faturamento", "Paramétrico"];
const seasons = ["Safra 2025/2026", "Safra 2026/2027", "Safrinha 2026"];
const coverages = ["Granizo", "Geada", "Seca", "Chuva Excessiva", "Vendaval", "Incêndio", "Tromba d'água", "Inundação"];

export default function RuralInsurance() {
  const [form, setForm] = useState({
    client_name: "", culture: "", area_hectares: "", productivity: "",
    price_per_bag: "", modality: "", season: "", planting_date: "",
    harvest_date: "", coverages: [], psr_subsidy: true, notes: "",
  });
  const [estimating, setEstimating] = useState(false);
  const [estimate, setEstimate] = useState(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleCoverage = (c) => {
    setForm((f) => ({
      ...f,
      coverages: f.coverages.includes(c)
        ? f.coverages.filter((x) => x !== c)
        : [...f.coverages, c],
    }));
  };

  const calculateEstimate = async () => {
    setEstimating(true);
    const area = parseFloat(form.area_hectares) || 0;
    const prod = parseFloat(form.productivity) || 0;
    const price = parseFloat(form.price_per_bag) || 0;
    const lmi = area * prod * price;
    const premiumRate = form.modality === "Multirrisco" ? 0.065 : form.modality === "Produtividade" ? 0.045 : 0.055;
    const premium = lmi * premiumRate;
    const subsidy = form.psr_subsidy ? premium * 0.4 : 0;

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Gere uma análise rápida para cotação de seguro rural:
Cultura: ${form.culture}, Área: ${area} hectares, Produtividade: ${prod} sc/ha, Preço: R$ ${price}/sc
Modalidade: ${form.modality}, Safra: ${form.season}
Coberturas: ${form.coverages.join(", ")}
LMI estimado: R$ ${lmi.toLocaleString("pt-BR")}
Prêmio estimado: R$ ${premium.toLocaleString("pt-BR")}
Subvenção PSR: R$ ${subsidy.toLocaleString("pt-BR")}
Prêmio líquido: R$ ${(premium - subsidy).toLocaleString("pt-BR")}
Faça uma análise de risco e recomendações em 3-4 frases.`,
      response_json_schema: {
        type: "object",
        properties: {
          risk_analysis: { type: "string" },
          recommendations: { type: "string" },
        },
      },
    });

    setEstimate({
      lmi,
      premium,
      subsidy,
      net_premium: premium - subsidy,
      risk_analysis: res.risk_analysis,
      recommendations: res.recommendations,
    });
    setEstimating(false);
  };

  const formatCurrency = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Seguro Rural / Agro" subtitle="Cotação guiada para seguro agrícola" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Wheat className="h-5 w-5 text-primary" />
              <h3 className="text-sm font-heading font-semibold text-foreground">Dados da Cotação Rural</h3>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="text-xs">Nome do Cliente</Label>
                <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} className="bg-muted/50" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Cultura</Label>
                  <Select value={form.culture} onValueChange={(v) => set("culture", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {cultures.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Modalidade</Label>
                  <Select value={form.modality} onValueChange={(v) => set("modality", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {modalities.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Área (hectares)</Label>
                  <Input type="number" value={form.area_hectares} onChange={(e) => set("area_hectares", e.target.value)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Produtividade (sc/ha)</Label>
                  <Input type="number" value={form.productivity} onChange={(e) => set("productivity", e.target.value)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Preço/Saca (R$)</Label>
                  <Input type="number" step="0.01" value={form.price_per_bag} onChange={(e) => set("price_per_bag", e.target.value)} className="bg-muted/50" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Safra</Label>
                  <Select value={form.season} onValueChange={(v) => set("season", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {seasons.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Plantio</Label>
                  <Input type="date" value={form.planting_date} onChange={(e) => set("planting_date", e.target.value)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Colheita</Label>
                  <Input type="date" value={form.harvest_date} onChange={(e) => set("harvest_date", e.target.value)} className="bg-muted/50" />
                </div>
              </div>

              {/* Coverages */}
              <div>
                <Label className="text-xs mb-2 block">Coberturas</Label>
                <div className="flex flex-wrap gap-2">
                  {coverages.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCoverage(c)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        form.coverages.includes(c)
                          ? "bg-primary/10 text-primary border-primary/30"
                          : "bg-muted/50 text-muted-foreground border-border hover:border-primary/20"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs">Observações</Label>
                <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="bg-muted/50" />
              </div>

              <Button
                onClick={calculateEstimate}
                disabled={estimating || !form.culture || !form.area_hectares}
                className="w-full bg-primary text-primary-foreground"
              >
                {estimating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Calculator className="h-4 w-4 mr-2" />}
                Calcular Estimativa
              </Button>
            </div>
          </div>
        </div>

        {/* Estimate result */}
        <div className="space-y-4">
          {estimate ? (
            <>
              <div className="bg-card border border-primary/20 rounded-xl p-5">
                <h3 className="text-sm font-heading font-semibold text-foreground mb-4">Resultado da Cotação</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center py-2 border-b border-border/50">
                    <span className="text-xs text-muted-foreground">LMI Estimado</span>
                    <span className="text-sm font-semibold text-foreground">{formatCurrency(estimate.lmi)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-border/50">
                    <span className="text-xs text-muted-foreground">Prêmio Bruto</span>
                    <span className="text-sm font-semibold text-foreground">{formatCurrency(estimate.premium)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-border/50">
                    <span className="text-xs text-muted-foreground">Subvenção PSR (40%)</span>
                    <span className="text-sm font-semibold text-primary">-{formatCurrency(estimate.subsidy)}</span>
                  </div>
                  <div className="flex justify-between items-center py-3 bg-primary/5 rounded-lg px-3 -mx-1">
                    <span className="text-sm font-medium text-foreground">Prêmio Líquido</span>
                    <span className="text-lg font-heading font-bold text-primary">{formatCurrency(estimate.net_premium)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-5">
                <h3 className="text-sm font-heading font-semibold text-foreground mb-2">Análise de Risco</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{estimate.risk_analysis}</p>
              </div>

              <div className="bg-card border border-border rounded-xl p-5">
                <h3 className="text-sm font-heading font-semibold text-foreground mb-2">Recomendações</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{estimate.recommendations}</p>
              </div>
            </>
          ) : (
            <div className="bg-card border border-border rounded-xl p-8 text-center">
              <Wheat className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Preencha os dados e calcule a estimativa</p>
              <p className="text-xs text-muted-foreground/60 mt-1">O resultado com análise de risco aparecerá aqui</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}