import { Button } from "@/components/ui/button";

const INSURERS = [
  { name: "Porto Seguro", days: 5 },
  { name: "Allianz", days: 7 },
  { name: "Bradesco Seguros", days: 3 },
  { name: "Swiss Re", days: 10 },
];

export default function ResultStep({ category, form, baseValue, computePremium, psrDiscount, fmt, saving, onSave }) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Comparativo de Seguradoras</h3>
      <div className="bg-muted/20 border border-border rounded-lg p-3 text-xs flex gap-4 flex-wrap">
        <div><span className="text-muted-foreground">Valor base: </span><span className="font-semibold">{fmt(baseValue)}</span></div>
        {category === "rural" && form.psr && <div className="text-secondary font-semibold">✓ PSR 40%</div>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {INSURERS.map((ins, i) => {
          const gp = computePremium(i);
          const psr = category === "rural" ? psrDiscount(gp) : 0;
          const np = gp - psr;
          const best = i === 0;
          return (
            <div key={ins.name} className={`border rounded-xl p-4 ${best ? "border-secondary/40 bg-secondary/5" : "border-border"}`}>
              {best && <span className="text-[10px] font-bold text-secondary uppercase tracking-wider block mb-1">⭐ Melhor proposta</span>}
              <p className="text-sm font-semibold text-foreground mb-2">{ins.name}</p>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">Prêmio bruto</span><span>{fmt(gp)}</span></div>
                {psr > 0 && <div className="flex justify-between"><span className="text-secondary">Desconto PSR (40%)</span><span className="text-secondary">- {fmt(psr)}</span></div>}
                <div className="flex justify-between font-bold border-t border-border pt-1"><span>Prêmio final</span><span className="text-foreground">{fmt(np)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Prazo emissão</span><span>{ins.days} dias</span></div>
              </div>
              <Button size="sm" disabled={saving} onClick={() => onSave(ins.name, np)} className={`w-full mt-3 ${best ? "bg-secondary text-secondary-foreground hover:bg-secondary/90" : "bg-primary text-primary-foreground"}`}>
                {saving ? "Salvando..." : "Salvar esta cotação"}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}