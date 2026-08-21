import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import { buildPropostaPdf, propostaFileName } from "@/lib/exportPropostaPdf";

const fmtCurrency = (v) => v == null ? "—" : `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const fmtDate = (d) => {
  if (!d) return "—";
  const s = String(d);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) { const [y, m, dd] = s.split("T")[0].split("-"); return `${dd}/${m}/${y}`; }
  return s;
};

export default function PropostaView() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    base44.entities.Proposta.get(id).then(setP).finally(() => setLoading(false));
  }, [id]);

  const baixarPdf = async () => {
    setGerando(true);
    try {
      const doc = await buildPropostaPdf(p);
      doc.save(propostaFileName(p));
    } finally { setGerando(false); }
  };

  if (loading) return <div className="p-8 text-slate-400">Carregando...</div>;
  if (!p) return <div className="p-8 text-slate-400">Proposta não encontrada.</div>;

  const opcoes = (p.opcoes || []).filter((o) => o.exibir_na_proposta !== false);

  return (
    <div className="bg-[#f8fafc] min-h-full">
      <div className="bg-white border-b border-[#e2e8f0] px-6 py-4 flex items-center gap-4">
        <button onClick={() => navigate("/propostas/lista")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#2563eb]">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-[#111827]">Proposta {p.numero}</h1>
          <p className="text-xs text-slate-500">{p.ramo_codigo} — {p.ramo_nome}</p>
        </div>
        <Button variant="outline" onClick={() => navigate(`/propostas/editar?id=${p.id}`)} className="border-[#e2e8f0]">Editar</Button>
        <Button onClick={baixarPdf} disabled={gerando} className="bg-[#2563eb] text-white gap-1.5">
          {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar PDF
        </Button>
      </div>

      <div className="p-6 max-w-3xl space-y-5">
        <Section title="Cliente">
          <Grid>
            <KV k="Nome" v={p.cliente_nome} />
            <KV k="CPF/CNPJ" v={p.cliente_cpf_cnpj} />
            <KV k="Telefone" v={p.telefone} />
            <KV k="E-mail" v={p.email} />
            <KV k="CEP Pernoite" v={p.cep_pernoite} />
            <KV k="Endereço" v={p.endereco} />
            <KV k="Vigência" v={`${fmtDate(p.data_inicio)} a ${fmtDate(p.data_fim)}`} />
          </Grid>
        </Section>

        {p.tipo === "REN" && (
          <Section title="Documento de Origem (Renovação)">
            <Grid>
              <KV k="Número" v={p.documento_origem_numero} />
              <KV k="Vigência Anterior" v={p.vigencia_anterior} />
              <KV k="Seguradora" v={p.seguradora_anterior} />
              <KV k="Prêmio Anterior" v={fmtCurrency(p.premio_anterior)} />
            </Grid>
          </Section>
        )}

        {Object.keys(p.dados_ramo || {}).length > 0 && (
          <Section title="Dados do Risco">
            <Grid>
              {Object.entries(p.dados_ramo).filter(([, v]) => v != null && v !== "").map(([k, v]) => (
                <KV key={k} k={k} v={String(v)} />
              ))}
            </Grid>
          </Section>
        )}

        {opcoes.map((o) => (
          <Section key={o.numero} title={`Opção ${o.numero} — ${o.seguradora || ""}`}>
            <Grid>
              <KV k="Prêmio Total" v={fmtCurrency(o.premio_total)} />
              <KV k="Prêmio Líquido" v={fmtCurrency(o.premio_liquido)} />
              <KV k="IOF" v={fmtCurrency(o.iof)} />
              <KV k="Formas de Pagamento" v={[
                o.cartao_credito && "Cartão de Crédito", o.boleto && "Boleto", o.debito_automatico && "Débito Automático"
              ].filter(Boolean).join(", ") || "—"} />
            </Grid>
          </Section>
        ))}

        {(p.prepostos || []).length > 0 && (
          <Section title="Prepostos">
            <table className="w-full text-sm">
              <thead className="text-slate-600 text-xs uppercase"><tr><th className="text-left py-2">Código</th><th className="text-left">Nome</th><th className="text-left">Principal</th><th className="text-left">Status</th></tr></thead>
              <tbody>
                {p.prepostos.map((pp) => (
                  <tr key={pp.preposto_id} className="border-t border-[#e2e8f0]">
                    <td className="py-2">{pp.preposto_codigo}</td>
                    <td>{pp.preposto_nome}</td>
                    <td>{pp.is_principal ? "Sim" : "—"}</td>
                    <td>{pp.status === "ativo" ? "Ativo" : "Inativo"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-xl shadow-sm">
      <div className="px-5 py-3 border-b border-[#e2e8f0]"><h3 className="text-sm font-semibold text-slate-800">{title}</h3></div>
      <div className="p-5">{children}</div>
    </div>
  );
}
function Grid({ children }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{children}</div>;
}
function KV({ k, v }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{k}</p>
      <p className="text-sm text-slate-800 font-medium">{v || "—"}</p>
    </div>
  );
}