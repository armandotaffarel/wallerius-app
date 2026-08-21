import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Field, SelectField } from "./PropostaField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import Toggle from "./Toggle";
import { Copy, Trash2 } from "lucide-react";

// numeroOpcao = 1 ou 2. form.opcoes = [{numero:1,...},{numero:2,...}]
export default function PropostaTabOpcao({ numeroOpcao, form, set }) {
  const [insurers, setInsurers] = useState([]);

  useEffect(() => {
    base44.entities.Insurer.list(100).then((l) => setInsurers(l || [])).catch(() => {});
  }, []);

  const opcoes = form.opcoes || [];
  const opt = opcoes.find((o) => o.numero === numeroOpcao) || {
    numero: numeroOpcao, seguradora: "", exibir_na_proposta: true,
    premio_total: null, premio_liquido: null, iof: null,
    cartao_credito: false, boleto: false, debito_automatico: false,
  };

  const updateOpt = (patch) => {
    const others = opcoes.filter((o) => o.numero !== numeroOpcao);
    set("opcoes", [...others, { ...opt, ...patch }].sort((a, b) => a.numero - b.numero));
  };

  const insurerOptions = insurers.map((i) => ({ value: i.name, label: i.name }));

  const copiarDaOpcao1 = () => {
    const opt1 = opcoes.find((o) => o.numero === 1);
    if (!opt1) return;
    updateOpt({
      seguradora: opt1.seguradora,
      exibir_na_proposta: opt1.exibir_na_proposta,
      premio_total: opt1.premio_total,
      premio_liquido: opt1.premio_liquido,
      iof: opt1.iof,
      cartao_credito: opt1.cartao_credito,
      boleto: opt1.boleto,
      debito_automatico: opt1.debito_automatico,
    });
  };

  const zerar = () => {
    updateOpt({
      seguradora: "", exibir_na_proposta: true,
      premio_total: null, premio_liquido: null, iof: null,
      cartao_credito: false, boleto: false, debito_automatico: false,
    });
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center gap-2">
        <SelectField
          label="Seguradora"
          value={opt.seguradora}
          onChange={(v) => updateOpt({ seguradora: v })}
          options={insurerOptions}
          placeholder="Selecione a seguradora..."
          className="flex-1"
        />
        <div className="flex flex-col justify-end pb-1">
          <Label className="text-xs text-slate-600 mb-1 block">Exibir na proposta</Label>
          <Toggle checked={opt.exibir_na_proposta !== false} onChange={(v) => updateOpt({ exibir_na_proposta: v })} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field label="Prêmio Total" value={opt.premio_total} onChange={(v) => updateOpt({ premio_total: v ? Number(v) : null })} placeholder="R$ 0,00" type="number" />
        <Field label="Prêmio Líquido" value={opt.premio_liquido} onChange={(v) => updateOpt({ premio_liquido: v ? Number(v) : null })} placeholder="R$ 0,00" type="number" />
        <Field label="IOF" value={opt.iof} onChange={(v) => updateOpt({ iof: v ? Number(v) : null })} placeholder="R$ 0,00" type="number" />
      </div>

      {/* Formas de pagamento */}
      <div className="pt-4 border-t border-[#e2e8f0]">
        <p className="text-xs font-semibold text-slate-700 uppercase mb-3">Formas de Pagamento</p>
        <div className="space-y-3">
          <PaymentRow label="Cartão de Crédito" checked={opt.cartao_credito} onChange={(v) => updateOpt({ cartao_credito: v })} />
          <PaymentRow label="Boleto" checked={opt.boleto} onChange={(v) => updateOpt({ boleto: v })} />
          <PaymentRow label="Débito Automático" checked={opt.debito_automatico} onChange={(v) => updateOpt({ debito_automatico: v })} />
        </div>
      </div>

      {numeroOpcao === 2 && (
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={copiarDaOpcao1} className="gap-1.5 border-[#e2e8f0]">
            <Copy className="h-3.5 w-3.5" /> Copiar da Opção 1
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={zerar} className="gap-1.5 text-[#b91c1c]/70 hover:text-[#b91c1c]">
            <Trash2 className="h-3.5 w-3.5" /> Zerar Opção 2
          </Button>
        </div>
      )}
    </div>
  );
}

function PaymentRow({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-slate-700">{label}</span>
      <Toggle checked={!!checked} onChange={onChange} />
    </div>
  );
}