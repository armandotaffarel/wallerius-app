import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { SelectField, Field } from "./PropostaField";
import { Button } from "@/components/ui/button";
import { Paperclip, Plus } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";

const CATEGORIAS = [
  { value: "Anotação", label: "Anotação" },
  { value: "Observação", label: "Observação" },
  { value: "Pendência", label: "Pendência" },
  { value: "Retorno", label: "Retorno" },
];

export default function PropostaTabAnotacoes({ propostaId, propostaNumero, user }) {
  const [anotacoes, setAnotacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoria, setCategoria] = useState("Anotação");
  const [texto, setTexto] = useState("");
  const [anexoNome, setAnexoNome] = useState("");
  const [anexoUrl, setAnexoUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!propostaId) { setLoading(false); return; }
    setLoading(true);
    base44.entities.PropostaAnotacao.filter({ proposta_id: propostaId }, "-created_date")
      .then((l) => setAnotacoes(l || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [propostaId]);

  const handleAnexo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnexoNome(file.name);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setAnexoUrl(file_url);
  };

  const adicionar = async () => {
    if (!texto.trim() || !propostaId) return;
    setSaving(true);
    try {
      await base44.entities.PropostaAnotacao.create({
        proposta_id: propostaId,
        proposta_numero: propostaNumero,
        categoria,
        texto: texto.trim(),
        anexo_url: anexoUrl || null,
        anexo_nome: anexoNome || null,
        created_by_email: user?.email || "",
        created_by_name: user?.full_name || user?.email || "",
      });
      setTexto(""); setAnexoNome(""); setAnexoUrl(""); setCategoria("Anotação");
      load();
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SelectField label="Categoria" value={categoria} onChange={setCategoria} options={CATEGORIAS} />
        </div>
        <Field label="Anotação" value={texto} onChange={setTexto} rows={3} placeholder="Digite uma anotação..." />
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 h-9 border border-[#e2e8f0] rounded-md text-sm text-slate-600 cursor-pointer hover:bg-slate-50">
            <Paperclip className="h-4 w-4" />
            Anexar Arquivo
            <input type="file" className="hidden" onChange={handleAnexo} />
          </label>
          {anexoNome && <span className="text-xs text-slate-500 truncate max-w-[240px]">{anexoNome}</span>}
          <Button type="button" onClick={adicionar} disabled={saving || !texto.trim()} className="bg-[#2563eb] text-white ml-auto gap-1.5">
            <Plus className="h-4 w-4" /> Adicionar
          </Button>
        </div>
      </div>

      <div className="pt-4 border-t border-[#e2e8f0]">
        <p className="text-sm font-semibold text-slate-800 mb-3">Anotações ({anotacoes.length})</p>
        {loading ? (
          <p className="text-slate-400 text-sm">Carregando...</p>
        ) : anotacoes.length === 0 ? (
          <p className="text-slate-400 text-sm">Nenhuma anotação registrada.</p>
        ) : (
          <div className="space-y-3">
            {anotacoes.map((a) => (
              <div key={a.id} className="bg-white border border-[#e2e8f0] rounded-lg p-4">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#2563eb]/10 text-[#2563eb] font-medium">{a.categoria}</span>
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-wrap">{a.texto}</p>
                {a.anexo_url && (
                  <a href={a.anexo_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-2 text-xs text-[#2563eb] hover:underline">
                    <Paperclip className="h-3.5 w-3.5" /> {a.anexo_nome || "Anexo"}
                  </a>
                )}
                <p className="text-xs text-slate-400 mt-2">{a.created_by_name || a.created_by_email} • {formatDateTimeBR(a.created_date)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}