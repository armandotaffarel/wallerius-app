import { useState, useEffect, useMemo } from "react";
import { Search, FileText, Folder, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";

const ALL = "__all__";

export default function Documents() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [insurerFilter, setInsurerFilter] = useState(ALL);
  const [clientFilter, setClientFilter] = useState(ALL);
  const [typeFilter, setTypeFilter] = useState(ALL);

  useEffect(() => {
    // Re-tentativa simples para erros 429 (limite de taxa): espera e tenta de novo.
    const withRetry = async (fn, attempts = 3) => {
      for (let i = 0; i < attempts; i++) {
        try { return await fn(); }
        catch (e) {
          if (i === attempts - 1) throw e;
          const wait = 800 * (i + 1);
          await new Promise((r) => setTimeout(r, wait));
        }
      }
    };
    const load = async () => {
      setLoading(true);
      // Sequencial (em vez de Promise.all) para reduzir requisições concorrentes
      // e evitar 429 (limite de taxa da plataforma).
      const policies = await withRetry(() => base44.entities.Policy.list("-created_date", 300));
      const quotes = await withRetry(() => base44.entities.Quote.list("-created_date", 300));

      const list = [];
      policies.forEach((p) => {
        (p.documents || []).forEach((url, i) => {
          list.push({
            id: `policy-${p.id}-${i}`,
            docType: "Apólice",
            title: `Apólice ${p.policy_number || ""}`,
            url,
            client_name: p.client_name,
            insurer: p.insurer,
            insurance_line: p.insurance_line,
            date: p.created_date,
            sourceEntity: "Policy",
            sourceId: p.id,
            sourceField: "documents",
          });
        });
      });
      quotes.forEach((q) => {
        (q.documents || []).forEach((url, i) => {
          list.push({
            id: `quote-${q.id}-${i}`,
            docType: "Proposta de Cotação",
            title: `Proposta — ${q.client_name || q.type}`,
            url,
            client_name: q.client_name,
            insurer: q.insurer,
            insurance_line: q.type,
            date: q.created_date,
            sourceEntity: "Quote",
            sourceId: q.id,
            sourceField: "documents",
          });
        });
        (q.closed_documents || []).forEach((doc, i) => {
          list.push({
            id: `quote-closed-${q.id}-${i}`,
            docType: "Proposta Fechada",
            title: doc?.name || `Proposta Fechada — ${q.client_name || q.type}`,
            url: doc?.url || doc,
            client_name: q.client_name,
            insurer: q.closed_insurer || q.insurer,
            insurance_line: q.closed_type || q.type,
            date: q.updated_date || q.created_date,
            sourceEntity: "Quote",
            sourceId: q.id,
            sourceField: "closed_documents",
          });
        });
      });

      list.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setDocs(list);
      setLoading(false);
    };
    load();
  }, []);

  const insurers = useMemo(() => [...new Set(docs.map((d) => d.insurer).filter(Boolean))].sort(), [docs]);
  const clients = useMemo(() => [...new Set(docs.map((d) => d.client_name).filter(Boolean))].sort(), [docs]);
  const docTypes = ["Apólice", "Proposta de Cotação", "Proposta Fechada"];

  const filtered = docs.filter((d) =>
    (insurerFilter === ALL || d.insurer === insurerFilter) &&
    (clientFilter === ALL || d.client_name === clientFilter) &&
    (typeFilter === ALL || d.docType === typeFilter) &&
    (!search || d.title?.toLowerCase().includes(search.toLowerCase()) || d.client_name?.toLowerCase().includes(search.toLowerCase()))
  );

  const handleDelete = (e, doc) => {
    e.preventDefault();
    e.stopPropagation();
    requestDeleteConfirmation(async () => {
      const record = await base44.entities[doc.sourceEntity].get(doc.sourceId);
      const updated = (record[doc.sourceField] || []).filter((u) => u !== doc.url);
      await base44.entities[doc.sourceEntity].update(doc.sourceId, { [doc.sourceField]: updated });
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    }, `Excluir "${doc.title}"? Esta ação não pode ser desfeita.`);
  };

  const docTypeColor = (t) => ({
    "Apólice": "text-primary bg-primary/10",
    "Proposta de Cotação": "text-chart-3 bg-chart-3/10",
    "Proposta Fechada": "text-secondary bg-secondary/10",
  }[t] || "text-muted-foreground bg-muted");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Documentos</h1>
        <p className="text-sm text-muted-foreground mt-1">{filtered.length} arquivos organizados por seguradora, cliente e tipo</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar documento..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        <Select value={insurerFilter} onValueChange={setInsurerFilter}>
          <SelectTrigger className="bg-muted/50 sm:w-48"><SelectValue placeholder="Seguradora" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas as Seguradoras</SelectItem>
            {insurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={clientFilter} onValueChange={setClientFilter}>
          <SelectTrigger className="bg-muted/50 sm:w-48"><SelectValue placeholder="Cliente" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os Clientes</SelectItem>
            {clients.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="bg-muted/50 sm:w-48"><SelectValue placeholder="Tipo de Documento" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os Tipos</SelectItem>
            {docTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Folder className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum documento encontrado</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <a
              key={d.id}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-all flex items-start gap-3"
            >
              <div className="h-10 w-10 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground truncate">{d.title}</p>
                <p className="text-[11px] text-muted-foreground truncate">{d.client_name || "-"} · {d.insurer || "-"}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${docTypeColor(d.docType)}`}>{d.docType}</span>
                  <span className="text-[10px] text-muted-foreground">{d.date ? new Date(d.date).toLocaleDateString("pt-BR") : "-"}</span>
                </div>
              </div>
              <button
                onClick={(e) => handleDelete(e, d)}
                className="shrink-0 h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}