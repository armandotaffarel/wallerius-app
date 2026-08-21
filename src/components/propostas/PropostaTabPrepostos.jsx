import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { SelectField } from "./PropostaField";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PropostaTabPrepostos({ form, set }) {
  const [prepostos, setPrepostos] = useState([]);
  const [addingId, setAddingId] = useState("");

  useEffect(() => {
    base44.entities.Preposto.list(200).then((l) => setPrepostos(l || [])).catch(() => {});
  }, []);

  const list = form.prepostos || [];

  const addPreposto = () => {
    if (!addingId) return;
    const p = prepostos.find((x) => x.id === addingId);
    if (!p) return;
    if (list.some((x) => x.preposto_id === addingId)) { setAddingId(""); return; }
    const novo = {
      preposto_id: p.id, preposto_codigo: p.codigo, preposto_nome: p.nome,
      is_principal: list.length === 0, status: p.status || "ativo",
    };
    set("prepostos", [...list, novo]);
    setAddingId("");
  };

  const remover = (id) => set("prepostos", list.filter((x) => x.preposto_id !== id));

  const togglePrincipal = (id) => {
    set("prepostos", list.map((x) => ({ ...x, is_principal: x.preposto_id === id })));
    set("preposto_principal_id", id);
  };

  const available = prepostos.filter((p) => !list.some((x) => x.preposto_id === p.id));

  return (
    <div className="space-y-5 max-w-5xl">
      <SelectField
        label="Adicionar Preposto"
        value={addingId}
        onChange={setAddingId}
        options={available.map((p) => ({ value: p.id, label: `${p.codigo} — ${p.nome}` }))}
        placeholder="Selecione um preposto para adicionar..."
      />
      <Button type="button" size="sm" onClick={addPreposto} disabled={!addingId} className="bg-[#2563eb] text-white">
        Adicionar
      </Button>

      <div className="border border-[#e2e8f0] rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2.5 font-semibold">Principal</th>
              <th className="text-left px-4 py-2.5 font-semibold">Código</th>
              <th className="text-left px-4 py-2.5 font-semibold">Nome</th>
              <th className="text-left px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={5} className="text-center py-6 text-slate-400">Nenhum preposto vinculado</td></tr>
            )}
            {list.map((p) => (
              <tr key={p.preposto_id} className="border-t border-[#e2e8f0] odd:bg-white even:bg-slate-50/50">
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => togglePrincipal(p.preposto_id)}
                    className={cn("h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors",
                      p.is_principal ? "bg-[#2563eb] border-[#2563eb]" : "border-slate-300")}
                    title="Definir como principal"
                  >
                    {p.is_principal && <span className="h-2 w-2 rounded-full bg-white" />}
                  </button>
                </td>
                <td className="px-4 py-2.5 text-slate-700">{p.preposto_codigo}</td>
                <td className="px-4 py-2.5 text-slate-800">{p.preposto_nome}</td>
                <td className="px-4 py-2.5">
                  <span className={cn("text-xs px-2 py-0.5 rounded-full",
                    p.status === "ativo" ? "bg-[#dcfce7] text-[#166534]" : "bg-slate-100 text-slate-600")}>
                    {p.status === "ativo" ? "Ativo" : "Inativo"}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => remover(p.preposto_id)} className="text-slate-400 hover:text-[#b91c1c]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}