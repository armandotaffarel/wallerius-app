import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowLeft, Save, Loader2 } from "lucide-react";
import PropostaTabCliente from "@/components/propostas/PropostaTabCliente";
import PropostaTabDadosRamo from "@/components/propostas/PropostaTabDadosRamo";
import PropostaTabOpcao from "@/components/propostas/PropostaTabOpcao";
import PropostaTabPrepostos from "@/components/propostas/PropostaTabPrepostos";
import PropostaTabAnotacoes from "@/components/propostas/PropostaTabAnotacoes";

const TIPO_OPTIONS = [
  { value: "REN", label: "REN - Renovação" },
  { value: "NOV", label: "NOV - Novo" },
];

function initialForm() {
  return {
    numero: "", tipo: "NOV", ramo_codigo: "", ramo_nome: "", status: "aberta",
    data_inicio: "", data_fim: "",
    cliente_id: "", cliente_nome: "", cliente_cpf_cnpj: "",
    telefone: "", email: "", cep_pernoite: "", endereco: "", cidade: "",
    documento_origem_numero: "", vigencia_anterior: "", seguradora_anterior: "", premio_anterior: null,
    dados_ramo: {}, opcoes: [
      { numero: 1, exibir_na_proposta: true },
      { numero: 2, exibir_na_proposta: false },
    ],
    prepostos: [], preposto_principal_id: "", prepostos_nomes: "", observacoes: "",
  };
}

export default function PropostaEdit({ user: userProp }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const isNew = !id;

  const [form, setForm] = useState(initialForm);
  const [ramos, setRamos] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("cliente");

  const set = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);

  useEffect(() => {
    base44.entities.Ramo.list(50).then((l) => setRamos(l || [])).catch(() => {});
    if (!isNew) {
      base44.entities.Proposta.get(id).then((p) => {
        setForm((prev) => ({ ...prev, ...p }));
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [id, isNew]);

  const buildNumero = async (ramoCodigo) => {
    const all = await base44.entities.Proposta.filter({ ramo_codigo: ramoCodigo });
    const year = new Date().getFullYear();
    const yearSeqs = (all || []).map((x) => {
      const m = String(x.numero || "").match(new RegExp(`\\s${year}\\s(\\d+)`));
      return m ? parseInt(m[1], 10) : 0;
    });
    const seq = Math.max(0, ...yearSeqs) + 1;
    return `${ramoCodigo} ${year} ${String(seq).padStart(5, "0")}`;
  };

  const handleSave = async () => {
    if (!form.tipo || !form.cliente_nome) { alert("Informe tipo e cliente."); return; }
    if (!form.ramo_codigo) { alert("Selecione o ramo."); return; }
    setSaving(true);
    try {
      const prepostosNomes = (form.prepostos || []).map((p) => p.preposto_nome).join(", ");
      const principal = (form.prepostos || []).find((p) => p.is_principal);
      const ramoObj = ramos.find((r) => r.codigo === form.ramo_codigo);
      const baseData = {
        ...form,
        ramo_nome: ramoObj?.nome || form.ramo_nome || "",
        prepostos_nomes: prepostosNomes,
        preposto_principal_id: principal?.preposto_id || "",
      };
      if (isNew) {
        const numero = await buildNumero(form.ramo_codigo);
        const rec = await base44.entities.Proposta.create({
          ...baseData, numero,
          created_by_email: user?.email || "",
          created_by_name: user?.full_name || user?.email || "",
        });
        navigate(`/propostas/editar?id=${rec.id}`, { replace: true });
      } else {
        await base44.entities.Proposta.update(id, baseData);
        navigate("/propostas/lista");
      }
    } catch (e) {
      alert("Erro ao salvar: " + (e?.message || e));
    } finally { setSaving(false); }
  };

  if (loading) return <div className="p-8 text-slate-400">Carregando proposta...</div>;

  const ramoObj = ramos.find((r) => r.codigo === form.ramo_codigo);

  return (
    <div className="bg-[#f8fafc] min-h-full flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-[#e2e8f0] px-6 py-4 flex items-center gap-4">
        <button onClick={() => navigate("/propostas/lista")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#2563eb]">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-[#111827]">
            {isNew ? "Nova Proposta" : `Editar Proposta ${form.numero || ""}`}
          </h1>
          <p className="text-xs text-slate-500">Edite os dados da proposta</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="bg-[#2563eb] text-white gap-1.5">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar Proposta
        </Button>
      </div>

      {/* Campos superiores fixos */}
      <div className="px-6 pt-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="text-xs text-slate-600 block mb-1">Ramo</label>
          {isNew ? (
            <select
              value={form.ramo_codigo}
              onChange={(e) => set("ramo_codigo", e.target.value)}
              className="h-9 px-3 bg-white border border-[#e2e8f0] rounded-md text-sm text-slate-700 min-w-[220px]"
            >
              <option value="">Selecione o ramo...</option>
              {ramos.map((r) => <option key={r.codigo} value={r.codigo}>{r.codigo} - {r.nome}</option>)}
            </select>
          ) : (
            <input readOnly value={`${form.ramo_codigo || ""} - ${ramoObj?.nome || form.ramo_nome || ""}`}
              className="h-9 px-3 bg-slate-50 border border-[#e2e8f0] rounded-md text-sm text-slate-600 min-w-[220px]" />
          )}
        </div>
        <div>
          <label className="text-xs text-slate-600 block mb-1">Tipo de Seguro *</label>
          <select value={form.tipo} onChange={(e) => set("tipo", e.target.value)}
            className="h-9 px-3 bg-white border border-[#e2e8f0] rounded-md text-sm text-slate-700 min-w-[200px]">
            {TIPO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col px-6 pb-6 pt-4">
        <TabsList className="flex flex-wrap h-auto gap-0 rounded-none border-b border-[#e2e8f0] bg-transparent p-0">
          {[
            { value: "cliente", label: "Cliente" },
            { value: "dadosramo", label: "Dados do Ramo" },
            { value: "opcao1", label: "Opção 1" },
            { value: "opcao2", label: "Opção 2" },
            { value: "prepostos", label: "Prepostos" },
            { value: "anotacoes", label: "Anotações" },
          ].map((t) => (
            <TabsTrigger key={t.value} value={t.value}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563eb] data-[state=active]:bg-transparent text-xs px-3 py-2.5">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="flex-1 pt-5">
          <TabsContent value="cliente" className="mt-0"><PropostaTabCliente form={form} set={set} /></TabsContent>
          <TabsContent value="dadosramo" className="mt-0"><PropostaTabDadosRamo form={form} set={set} /></TabsContent>
          <TabsContent value="opcao1" className="mt-0"><PropostaTabOpcao numeroOpcao={1} form={form} set={set} /></TabsContent>
          <TabsContent value="opcao2" className="mt-0"><PropostaTabOpcao numeroOpcao={2} form={form} set={set} /></TabsContent>
          <TabsContent value="prepostos" className="mt-0"><PropostaTabPrepostos form={form} set={set} /></TabsContent>
          <TabsContent value="anotacoes" className="mt-0">
            {isNew ? (
              <p className="text-slate-400 text-sm">Salve a proposta para adicionar anotações.</p>
            ) : (
              <PropostaTabAnotacoes propostaId={id} propostaNumero={form.numero} user={user} />
            )}
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}