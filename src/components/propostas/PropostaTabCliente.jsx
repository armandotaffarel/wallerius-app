import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Field } from "./PropostaField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Search, UserPlus, FileText, Paperclip } from "lucide-react";

export default function PropostaTabCliente({ form, set }) {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    let active = true;
    base44.entities.Client.list(200).then((list) => {
      if (active) setClients(list || []);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const filtered = search
    ? clients.filter((c) => {
        const s = search.toLowerCase();
        return (c.name || "").toLowerCase().includes(s) || (c.cpf_cnpj || "").toLowerCase().includes(s);
      }).slice(0, 8)
    : [];

  const selectClient = (c) => {
    set("cliente_id", c.id);
    set("cliente_nome", c.name);
    set("cliente_cpf_cnpj", c.cpf_cnpj);
    setSearch(c.name);
    setShowResults(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Buscar cliente */}
      <div>
        <Label className="text-xs text-slate-600 mb-1 block">Buscar Cliente *</Label>
        <div className="relative flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShowResults(true); }}
              onFocus={() => setShowResults(true)}
              placeholder="Buscar por nome ou CPF/CNPJ..."
              className="w-full pl-9 pr-3 h-9 bg-white border border-[#e2e8f0] rounded-md text-sm"
            />
            {showResults && filtered.length > 0 && (
              <div className="absolute z-20 mt-1 w-full bg-white border border-[#e2e8f0] rounded-md shadow-lg max-h-64 overflow-auto">
                {filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectClient(c)}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 text-sm border-b border-slate-50 last:border-0"
                  >
                    <span className="font-medium text-slate-800">{c.name}</span>
                    <span className="text-slate-500 ml-2">{c.cpf_cnpj}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button type="button" variant="outline" className="gap-1.5 border-[#e2e8f0]">
            <UserPlus className="h-4 w-4" /> Novo
          </Button>
        </div>
      </div>

      {/* Grid dados do cliente */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="CPF / CNPJ" value={form.cliente_cpf_cnpj} onChange={(v) => set("cliente_cpf_cnpj", v)} />
        <Field label="Nome / Razão Social *" value={form.cliente_nome} onChange={(v) => set("cliente_nome", v)} />
        <Field label="Telefone" value={form.telefone} onChange={(v) => set("telefone", v)} placeholder="(00) 00000-0000" />
        <Field label="E-mail" value={form.email} onChange={(v) => set("email", v)} placeholder="email@exemplo.com" />
        <Field label="CEP de Pernoite" value={form.cep_pernoite} onChange={(v) => set("cep_pernoite", v)} placeholder="00000-000" />
        <Field label="Endereço" value={form.endereco} onChange={(v) => set("endereco", v)} />
      </div>

      {/* Vigência */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#e2e8f0]">
        <Field label="Data Início *" type="date" value={form.data_inicio} onChange={(v) => set("data_inicio", v)} />
        <Field label="Data Fim *" type="date" value={form.data_fim} onChange={(v) => set("data_fim", v)} />
      </div>

      {/* Documento de origem (somente REN) */}
      {form.tipo === "REN" && (
        <div className="pt-4 border-t border-[#e2e8f0]">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-[#2563eb]" />
            <h4 className="text-sm font-semibold text-slate-800">Documento de Origem (Renovação)</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Número" value={form.documento_origem_numero} onChange={(v) => set("documento_origem_numero", v)} />
            <Field label="Vigência Anterior" value={form.vigencia_anterior} onChange={(v) => set("vigencia_anterior", v)} placeholder="dd/mm/yyyy a dd/mm/yyyy" />
            <Field label="Seguradora" value={form.seguradora_anterior} onChange={(v) => set("seguradora_anterior", v)} />
            <div>
              <Label className="text-xs text-slate-600 mb-1 block">Prêmio Anterior</Label>
              <input
                readOnly
                value={form.premio_anterior ? `R$ ${Number(form.premio_anterior).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""}
                placeholder="R$ 0,00"
                className="w-full h-9 px-3 bg-slate-50 border border-[#e2e8f0] rounded-md text-sm text-slate-600"
              />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#e2e8f0]">
              <FileText className="h-3.5 w-3.5" /> Ver documento completo
            </Button>
            <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#e2e8f0]">
              <Paperclip className="h-3.5 w-3.5" /> Ver Anexos
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}