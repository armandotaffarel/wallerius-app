import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const CULTURES = ["Soja", "Milho", "Algodão", "Café", "Arroz", "Trigo", "Cana", "Feijão"];
const COVERAGES = ["Granizo", "Seca", "Geada", "Chuva excessiva", "Ventos fortes", "Incêndio", "RC Rural"];
const MODALITIES = [
  { v: "multirrisco", l: "Multirrisco" }, { v: "riscos_nomeados", l: "Riscos Nomeados" },
  { v: "granizo", l: "Granizo" }, { v: "custeio", l: "Custeio Agrícola" }, { v: "produtividade", l: "Produtividade Agrícola" },
];

export default function RuralDetailsStep({ form, set, toggleCoverage, lmi, grossPremium, fmt }) {
  return (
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
      <div>
        <Label className="text-xs mb-2 block">Coberturas desejadas</Label>
        <div className="grid grid-cols-2 gap-2">
          {COVERAGES.map(c => (
            <label key={c} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${(form.coverages || []).includes(c) ? "border-primary/40 bg-primary/10" : "border-border hover:border-primary/20"}`}>
              <input type="checkbox" checked={(form.coverages || []).includes(c)} onChange={() => toggleCoverage(c)} className="w-3.5 h-3.5 accent-primary" />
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
            <SelectContent>{["60", "70", "80", "100"].map(v => <SelectItem key={v} value={v}>{v}%</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Franquia (%)</Label>
          <Select value={form.franchise} onValueChange={v => set("franchise", v)}>
            <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>{["10", "15", "20", "25"].map(v => <SelectItem key={v} value={v}>{v}%</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div><Label className="text-xs">Observações</Label><Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
    </div>
  );
}