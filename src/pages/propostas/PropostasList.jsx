import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { useSelectedPreposto, setSelectedPrepostoId } from "@/hooks/useSelectedPreposto";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Eye, Copy, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

const TIPO_COLOR = { REN: "#00c853", NOV: "#2563eb" };
const STATUS_STYLE = {
  aberta: { bg: "#fff9c4", fg: "#854d0e", label: "Pendente", icon: Clock },
  fechada: { bg: "#dcfce7", fg: "#166534", label: "Fechada" },
  perdida: { bg: "#fee2e2", fg: "#991b1b", label: "Perdida" },
  cancelada: { bg: "#f3f4f6", fg: "#475569", label: "Cancelada" },
};

export default function PropostasList({ user: userProp }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [propostas, setPropostas] = useState([]);
  const [ramos, setRamos] = useState([]);
  const [prepostos, setPrepostos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("abertos");
  const [ramoFilter, setRamoFilter] = useState("todos");
  const [tipoFilter, setTipoFilter] = useState("todos");
  const selectedPreposto = useSelectedPreposto();
  // Mês navegável: JAN/26 .. NOV/26 (índice 0..10 representando meses de 2026)
  const [monthIdx, setMonthIdx] = useState(0);
  const [duplicating, setDuplicating] = useState(null);

  const months = useMemo(() => MONTHS.map((m, i) => ({ label: `${m}/26`, value: i })), []);
  const year = 2026;

  useEffect(() => {
    Promise.all([
      base44.entities.Proposta.list(1000),
      base44.entities.Ramo.list(100),
      base44.entities.Preposto.list(200),
    ]).then(([p, r, pr]) => { setPropostas(p || []); setRamos(r || []); setPrepostos(pr || []); })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return propostas.filter((p) => {
      if (statusFilter === "abertos" && p.status !== "aberta") return false;
      if (statusFilter === "fechados" && p.status !== "fechada") return false;
      if (ramoFilter !== "todos" && p.ramo_codigo !== ramoFilter) return false;
      if (tipoFilter !== "todos" && p.tipo !== tipoFilter) return false;
      if (selectedPreposto && !(p.prepostos || []).some((x) => x.preposto_id === selectedPreposto)) return false;
      // filtro por mês da vigência (data_inicio)
      if (p.data_inicio) {
        const d = new Date(p.data_inicio);
        if (d.getFullYear() === year && d.getMonth() === monthIdx) return true;
        // se não cair no mês, ainda pode pertencer se não tem data_inicio
      } else {
        return false;
      }
      return false;
    });
  }, [propostas, statusFilter, ramoFilter, tipoFilter, selectedPreposto, monthIdx]);

  const duplicar = async (p) => {
    setDuplicating(p.id);
    try {
      const { id, created_date, updated_date, created_by_id, numero, ...rest } = p;
      // gerar novo número
      const sameRamo = propostas.filter((x) => x.ramo_codigo === p.ramo_codigo);
      const yearSeqs = sameRamo
        .map((x) => { const m = String(x.numero || "").match(new RegExp(`\\s${year}\\s(\\d+)`)); return m ? parseInt(m[1], 10) : 0; });
      const seq = (Math.max(0, ...yearSeqs) + 1);
      const novoNumero = `${p.ramo_codigo} ${year} ${String(seq).padStart(5, "0")}`;
      await base44.entities.Proposta.create({
        ...rest, numero: novoNumero, status: "aberta",
        created_by_email: user?.email || "", created_by_name: user?.full_name || "",
      });
      const list = await base44.entities.Proposta.list(1000);
      setPropostas(list || []);
    } finally { setDuplicating(null); }
  };

  const vigenciaUrgente = (p) => {
    if (!p.data_inicio) return false;
    const d = new Date(p.data_inicio); const hoje = new Date(); hoje.setHours(0,0,0,0);
    const diff = (d - hoje) / 86400000;
    return diff <= 7;
  };

  const fmtDate = (d) => {
    if (!d) return "—";
    const s = String(d);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) { const [y, m, dd] = s.split("T")[0].split("-"); return `${dd}/${m}/${y}`; }
    return s;
  };

  return (
    <div className="p-6 bg-[#f8fafc] min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-[#111827]">Propostas</h1>
        <Link to="/propostas/nova">
          <Button className="bg-[#2563eb] text-white gap-1.5"><Plus className="h-4 w-4" /> Nova Proposta</Button>
        </Link>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl shadow-sm p-4 mb-4 flex flex-wrap items-end gap-4">
        <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter}
          options={[{ value: "abertos", label: "Abertos" }, { value: "fechados", label: "Fechados" }, { value: "todos", label: "Todos" }]} />
        <FilterSelect label="Ramo" value={ramoFilter} onChange={setRamoFilter}
          options={[{ value: "todos", label: "Todos" }, ...ramos.map((r) => ({ value: r.codigo, label: `${r.codigo} — ${r.nome}` }))]} />
        <FilterSelect label="Tipo" value={tipoFilter} onChange={setTipoFilter}
          options={[{ value: "todos", label: "Todos" }, { value: "REN", label: "Renovação" }, { value: "NOV", label: "Novo" }]} />
        <FilterSelect label="Preposto" value={selectedPreposto}
          options={[{ value: "", label: "TODOS" }, ...prepostos.map((p) => ({ value: p.id, label: p.nome }))]}
          onChangeExternal={setSelectedPrepostoId} />
        {/* Mês navegável */}
        <div>
          <label className="text-xs text-slate-600 block mb-1">Mês</label>
          <div className="flex items-center gap-1 h-9 px-2 bg-white border border-[#e2e8f0] rounded-md">
            <button onClick={() => setMonthIdx((i) => Math.max(0, i - 1))} className="text-slate-400 hover:text-slate-700"><ChevronLeft className="h-4 w-4" /></button>
            <span className="text-sm font-medium text-slate-700 px-2 min-w-[64px] text-center">{months[monthIdx].label}</span>
            <button onClick={() => setMonthIdx((i) => Math.min(10, i + 1))} className="text-slate-400 hover:text-slate-700"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-slate-400">Carregando propostas...</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-slate-400">Nenhuma proposta encontrada para os filtros selecionados.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Tipo</th>
                <th className="text-left px-4 py-3 font-semibold">Número</th>
                <th className="text-left px-4 py-3 font-semibold">Cliente</th>
                <th className="text-left px-4 py-3 font-semibold">Ramo</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold">Vigência</th>
                <th className="text-left px-4 py-3 font-semibold">Prepostos</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const st = STATUS_STYLE[p.status] || STATUS_STYLE.aberta;
                const urgent = vigenciaUrgente(p);
                const Icon = st.icon;
                return (
                  <tr key={p.id} className="border-t border-[#e2e8f0] odd:bg-white even:bg-slate-50/40 hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <span className="inline-flex text-xs font-semibold text-white px-2 py-1 rounded" style={{ background: TIPO_COLOR[p.tipo] || "#64748b" }}>
                        {p.tipo || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.numero}</td>
                    <td className="px-4 py-3 text-slate-700">{p.cliente_nome || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{p.ramo_codigo || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded" style={{ background: st.bg, color: st.fg }}>
                        {Icon && <Icon className="h-3 w-3" />}{st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex text-xs px-2 py-1 rounded text-white" style={{ background: urgent ? "#e53935" : "#37474f" }}>
                        {fmtDate(p.data_inicio)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.prepostos_nomes || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 justify-end">
                        <IconButton title="Editar" onClick={() => navigate(`/propostas/editar?id=${p.id}`)}><Pencil className="h-4 w-4" /></IconButton>
                        <IconButton title="Visualizar" onClick={() => navigate(`/propostas/ver?id=${p.id}`)}><Eye className="h-4 w-4" /></IconButton>
                        <IconButton title="Duplicar" disabled={duplicating === p.id} onClick={() => duplicar(p)}><Copy className="h-4 w-4" /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, onChangeExternal, options }) {
  return (
    <div>
      <label className="text-xs text-slate-600 block mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => (onChangeExternal ? onChangeExternal(e.target.value) : onChange(e.target.value))}
        className="h-9 px-3 bg-white border border-[#e2e8f0] rounded-md text-sm text-slate-700 min-w-[140px]"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function IconButton({ children, title, onClick, disabled }) {
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled}
      className="p-1.5 rounded-md text-slate-500 hover:text-[#2563eb] hover:bg-slate-100 disabled:opacity-50">
      {children}
    </button>
  );
}