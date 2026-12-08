import { useState, useCallback, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { buildPresentationPdf, presentationFileName, DEFAULT_TECHNICAL_NOTICE } from "@/lib/exportPresentationPdf";
import PresentationBasicFields from "./PresentationBasicFields";
import PresentationRepeatableEditor from "./PresentationRepeatableEditor";
import PaymentFormsEditor from "./PaymentFormsEditor";
import { Eye, FileDown, Loader2, Save, Shield, User, Package, Layers, LifeBuoy, ScrollText, Info, Hash, FileText, Bookmark, FileUp, Sparkles } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { importInsurerPdfFile, applyParsedToForm } from "./importInsurerPdf";
import { assemblePresentationWithAi, splitAssemblyResult } from "./assembleWithAi";
import AssemblyVerificationBanner from "./AssemblyVerificationBanner";

// ── Definição de campos por aba ─────────────────────────────────────────────

// Objeto do Seguro: campos dinâmicos genéricos com nome/valor editável
const OBJETO_FIELDS = [
  { key: "name", label: "Nome do Objeto", placeholder: "Ex: Pivô de Irrigação Krebs 2025", col2: true },
  { key: "description", label: "Detalhes / Atributos", type: "textarea" },
];

const OPTION_FIELDS = [
  { key: "name", label: "Nome da Opção", placeholder: "Ex: Opção 1 — Bradesco" },
  { key: "insurer", label: "Seguradora" },
  { key: "product", label: "Produto" },
  { key: "proposal_number", label: "Nº da Proposta" },
  { key: "total_premium", label: "Prêmio Total", type: "currency", placeholder: "R$ 0,00" },
  { key: "net_premium", label: "Prêmio Líquido", type: "currency", placeholder: "R$ 0,00" },
  { key: "deductible", label: "Franquia Principal", type: "currency", placeholder: "R$ 0,00" },
  { key: "deductible_type", label: "Tipo de Franquia", placeholder: "Ex: Normal, Reduzida" },
  { key: "highlights", label: "Destaques (separe por vírgula)", placeholder: "100% FIPE, R$ 400 mil RCF, 400 km Guincho", col2: true },
  { key: "commercial_note", label: "Observação Comercial", type: "textarea" },
  { key: "recommended", label: "⭐ Marcar como Recomendada", type: "checkbox" },
];

const COVERAGE_FIELDS = [
  { key: "objeto", label: "Objeto do Seguro", type: "objeto_select", col2: true, placeholder: "Selecione o objeto criado" },
  { key: "category", label: "Categoria", placeholder: "Ex: Coberturas do Veículo, RCF…" },
  { key: "name", label: "Nome da Cobertura" },
  { key: "limit", label: "Limite / Condição", placeholder: "Ex: R$ 400.000,00 ou 100% FIPE" },
  { key: "deductible", label: "Franquia", placeholder: "Ex: R$ 2.000,00" },
  { key: "notes", label: "Observação", type: "textarea" },
];

const ASSISTANCE_FIELDS = [
  { key: "name", label: "Nome da Assistência" },
  { key: "limit", label: "Limite / Distância", placeholder: "Ex: 400 km" },
  { key: "uses", label: "Utilizações", placeholder: "Ex: Ilimitado" },
  { key: "description", label: "Descrição", type: "textarea" },
];

const CLAUSE_FIELDS = [
  { key: "title", label: "Título da Cláusula" },
  { key: "objeto", label: "Item referente", type: "objeto_select", col2: true, placeholder: "Selecione o item (vazio = Geral)" },
  { key: "text", label: "Texto Completo", type: "textarea" },
];

const INFO_FIELDS = [
  { key: "title", label: "Título do Bloco" },
  { key: "description", label: "Conteúdo", type: "textarea" },
];

// ── Inicialização do formulário ──────────────────────────────────────────────

function buildInitialForm(quote, base, settings) {
  if (base) {
    // Reaproveita os dados da versão anterior sem os metadados de ID
    const { id, created_date, updated_date, created_by_id, pdf_url, status, is_current, ...rest } = base;
    return { ...rest };
  }
  // Carrega automaticamente da cotação — sem alterar a cotação original
  const closing = quote.closing || {};
  return {
    // Dados Básicos — Cliente
    insured_name: quote.client_name || "",
    insured_document: quote.client_cpf_cnpj || "",
    insured_phone: quote.insured_phone || "",
    insured_email: quote.insured_email || "",
    insured_address: closing.address || "",
    insured_city: closing.city || "",
    insured_cep: closing.cep || "",
    // Identificação da apresentação
    title: "",
    subtitle: "",
    branch: quote.type || "",
    proposal_type: "",
    process_number: quote.process_number || "",
    presentation_date: new Date().toISOString().slice(0, 10),
    validity_date: "",
    coverage_start: closing.coverage_start || quote.closing_coverage_start || "",
    coverage_end: closing.coverage_end || "",
    // Responsáveis
    salesperson_name: quote.salesperson_name || "",
    operator_name: quote.operator_name || "",
    preposto_name: quote.preposto_name || "",
    reseller_name: quote.preposto_revenda_name || "",
    // Listas dinâmicas
    items: [],
    options: [],
    coverages: [],
    assistances: [],
    clauses: [],
    additional_infos: [],
    // Texto de encerramento
    general_notes: "",
    technical_notice: settings?.technical_notice || DEFAULT_TECHNICAL_NOTICE,
  };
}

// Extrai do form atual somente os campos estruturais que viram "modelo" (sem dados do cliente)
function extractTemplate(form, name) {
  return {
    name,
    ramo: form.branch || "",
    description: "",
    items: Array.isArray(form.items) ? form.items : [],
    options: Array.isArray(form.options) ? form.options : [],
    coverages: Array.isArray(form.coverages) ? form.coverages : [],
    assistances: Array.isArray(form.assistances) ? form.assistances : [],
    clauses: Array.isArray(form.clauses) ? form.clauses : [],
    additional_infos: Array.isArray(form.additional_infos) ? form.additional_infos : [],
    general_notes: form.general_notes || "",
    technical_notice: form.technical_notice || "",
  };
}

// ── Componente principal ─────────────────────────────────────────────────────

export default function PresentationFormDialog({ open, onOpenChange, quote, baseVersion, nextVersion, settings, user, onSaved }) {
  const [form, setForm] = useState(() => buildInitialForm(quote, baseVersion, settings));
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(false);
  const [activeTab, setActiveTab] = useState("basico");
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplSaving, setTplSaving] = useState(false);
  const [templates, setTemplates] = useState([]);
  const tplLoadedRef = useRef(false);
  const [importing, setImporting] = useState(false);
  const [assembling, setAssembling] = useState(false);
  const [verificacao, setVerificacao] = useState(null);
  const pdfInputRef = useRef(null);
  const { toast } = useToast();

  const handleAssembleWithAi = async () => {
    // Pré-requisito: a IA só consegue montar a apresentação se houver dados
    // técnicos (coberturas, itens, prêmios, seguradora). Esses dados vêm do
    // PDF da seguradora importado no Passo 1 e/ou do modelo do ramo. Sem
    // nenhum dos dois, a IA devolve uma apresentação vazia com o aviso
    // "não identifica os dados técnicos" — então orientamos o usuário em
    // vez de disparar a montagem fadada ao erro.
    const hasImportedData =
      (Array.isArray(form.options) && form.options.some((o) => o.insurer || o.total_premium || (o.coverages || []).length)) ||
      (Array.isArray(form.items) && form.items.length > 0) ||
      (Array.isArray(form.coverages) && form.coverages.length > 0);
    const hasTemplate = templates.length > 0;
    if (!hasImportedData && !hasTemplate) {
      toast({
        title: "Importe o PDF da seguradora primeiro (Passo 1).",
        description: "A IA precisa dos dados técnicos do PDF (seguradora, coberturas, prêmios) para montar a apresentação. Clique em \"Importar PDF da Seguradora\" e depois em \"Montar com IA\".",
        variant: "destructive",
      });
      return;
    }
    setAssembling(true);
    try {
      const parsed = await assemblePresentationWithAi(quote, form);
      const { form: formData, verificacao } = splitAssemblyResult(parsed);
      const { count } = applyParsedToForm(formData, form, setForm, { overwrite: true });
      setVerificacao(verificacao);

      // Monta a descrição do toast com resumo da verificação da IA
      const divs = (verificacao?.divergencias || []).length;
      const faltantes = (verificacao?.campos_faltantes || []).length;
      const resumo = (verificacao?.resumo || "").toString().trim();
      let desc;
      if (count > 0) {
        desc = `${count} campo(s) preenchido(s).`;
        if (divs) desc += ` ⚠️ ${divs} divergência(s) do PDF.`;
        if (faltantes) desc += ` ${faltantes} campo(s) faltante(s).`;
        if (resumo) desc += ` ${resumo}`;
      } else {
        desc = resumo || "Tente novamente ou preencha manualmente.";
      }

      if (count > 0) {
        toast({
          title: "Apresentação montada com IA!",
          description: desc,
          variant: divs > 0 ? "destructive" : "default",
        });
      } else {
        toast({
          title: "A IA não conseguiu montar a apresentação.",
          description: desc,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Erro ao montar com IA.",
        description: "Tente novamente em instantes.",
        variant: "destructive",
      });
    } finally {
      setAssembling(false);
    }
  };

  // Limpa verificação anterior ao (re)abrir o diálogo
  useEffect(() => { if (open) setVerificacao(null); }, [open]);

  const handleImportInsurerPdf = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      const parsed = await importInsurerPdfFile(file);
      console.log("[importInsurerPdf] resultado da IA:", parsed);
      // overwrite=true: o PDF é a fonte autoritativa da cotação real e deve
      // substituir os dados genéricos do modelo de proposta auto-aplicado.
      const { count } = applyParsedToForm(parsed, form, setForm, { overwrite: true });
      if (count > 0) {
        toast({ title: "PDF importado!", description: `${count} campo(s) preenchido(s) automaticamente.` });
      } else {
        // Diagnóstico: mostra o que a IA devolveu para identificar se veio vazio
        // ou se os campos não casaram com o schema do form.
        const keys = parsed && typeof parsed === "object" ? Object.keys(parsed).filter((k) => {
          const v = parsed[k];
          return !(v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0));
        }) : [];
        const desc = keys.length
          ? `IA retornou apenas: ${keys.join(", ")}. O PDF pode não ser uma cotação de seguro (verifique se é uma proposta assinada/apólice).`
          : "A IA não retornou nenhum campo. Verifique se o PDF não está protegido ou escaneado e tente novamente.";
        toast({
          title: "PDF lido, mas sem dados reconhecidos.",
          description: desc,
          variant: "destructive",
        });
      }
    } catch (err) {
      console.error("[importInsurerPdf] erro:", err);
      const reason = (err?.message || err?.error || String(err || "")).slice(0, 180);
      toast({
        title: "Não foi possível ler os dados deste PDF.",
        description: reason ? `Erro: ${reason}` : "Verifique se é uma cotação de seguro válida e tente novamente.",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  const set = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);

  // Atualiza objetos mantendo o vínculo com coberturas: renomear ou remover um
  // objeto propaga para as coberturas vinculadas (coverage.objeto = nome do item) em todas as opções.
  const setObjetoItems = useCallback((newItems) => {
    setForm((f) => {
      const oldItems = Array.isArray(f.items) ? f.items : [];
      const ni = Array.isArray(newItems) ? newItems : [];
      let options = Array.isArray(f.options) ? f.options : [];

      // Renomeação de um único item -> atualiza coberturas vinculadas ao nome antigo
      if (ni.length === oldItems.length && oldItems.length > 0) {
        const changed = [];
        for (let i = 0; i < oldItems.length; i++) {
          if ((oldItems[i]?.name || "") !== (ni[i]?.name || "")) changed.push(i);
        }
        if (changed.length === 1) {
          const oldName = oldItems[changed[0]]?.name || "";
          const newName = ni[changed[0]]?.name || "";
          if (oldName && newName && oldName !== newName) {
            options = options.map((opt) => ({
              ...opt,
              coverages: (opt.coverages || []).map((c) =>
                c && c.objeto === oldName ? { ...c, objeto: newName } : c
              ),
            }));
          }
        }
      }

      // Remoção de item -> coberturas vinculadas voltam a "Geral" (objeto vazio)
      if (ni.length < oldItems.length) {
        const newNames = new Set(ni.map((it) => it.name).filter(Boolean));
        const removed = new Set(
          oldItems.map((it) => it.name).filter((n) => n && !newNames.has(n))
        );
        if (removed.size) {
          options = options.map((opt) => ({
            ...opt,
            coverages: (opt.coverages || []).map((c) =>
              c && removed.has(c.objeto) ? { ...c, objeto: "" } : c
            ),
          }));
        }
      }

      return { ...f, items: ni, options };
    });
  }, []);

  const applyTemplate = useCallback((tpl) => {
    if (!tpl) return;
    setForm((f) => ({
      ...f,
      branch: tpl.ramo || f.branch,
      items: Array.isArray(tpl.items) && tpl.items.length ? tpl.items : f.items,
      options: Array.isArray(tpl.options) && tpl.options.length ? tpl.options : f.options,
      coverages: Array.isArray(tpl.coverages) && tpl.coverages.length ? tpl.coverages : f.coverages,
      assistances: Array.isArray(tpl.assistances) && tpl.assistances.length ? tpl.assistances : f.assistances,
      clauses: Array.isArray(tpl.clauses) && tpl.clauses.length ? tpl.clauses : f.clauses,
      additional_infos: Array.isArray(tpl.additional_infos) && tpl.additional_infos.length ? tpl.additional_infos : f.additional_infos,
      general_notes: tpl.general_notes || f.general_notes,
      technical_notice: tpl.technical_notice || f.technical_notice,
    }));
  }, []);

  // Carrega a lista de modelos do ramo e aplica o primeiro automaticamente (apenas em nova apresentação)
  useEffect(() => {
    if (baseVersion || tplLoadedRef.current) return;
    tplLoadedRef.current = true;
    let cancel = false;
    (async () => {
      try {
        const ramo = quote.type;
        if (!ramo) return;
        const list = await base44.entities.PropostaTemplate.filter({ ramo }, "-updated_date", 20);
        if (cancel) return;
        setTemplates(list || []);
        if (list && list.length) applyTemplate(list[0]);
      } catch (e) { /* ignora erro de carregamento de modelo */ }
    })();
    return () => { cancel = true; };
  }, [applyTemplate]);  // eslint-disable-line react-hooks/exhaustive-deps

  const currentPresentation = () => ({
    ...form,
    quote_id: quote.id,
    process_number: quote.process_number,
    version: nextVersion,
    salesperson_email: quote.salesperson_email || "",
  });

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const doc = await buildPresentationPdf(currentPresentation(), quote, settings || {});
      window.open(doc.output("bloburl"), "_blank");
    } finally {
      setPreviewing(false);
    }
  };

  const persist = async (status) => {
    const presentationData = currentPresentation();
    let pdfUrl = null;

    if (status === "generated") {
      const doc = await buildPresentationPdf(presentationData, quote, settings || {});
      const blob = doc.output("blob");
      const filename = presentationFileName(presentationData, quote);
      const file = new File([blob], filename, { type: "application/pdf" });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      pdfUrl = file_url;

      await base44.entities.QuotePresentation.updateMany(
        { quote_id: quote.id, is_current: true },
        { $set: { is_current: false } }
      );
    }

    const record = await base44.entities.QuotePresentation.create({
      ...presentationData,
      status,
      is_current: status === "generated",
      ...(pdfUrl ? { pdf_url: pdfUrl } : {}),
      created_by_email: user?.email || "",
      created_by_name: user?.full_name || user?.email || "",
    });

    await base44.entities.QuoteTimeline.create({
      quote_id: quote.id,
      process_number: quote.process_number,
      user_email: user?.email || "",
      user_role: user?.role || "",
      event_type: status === "generated" ? "apresentacao_gerada" : "apresentacao_rascunho",
      description: `Apresentação ${status === "generated" ? "gerada" : "salva como rascunho"} (versão ${nextVersion}) por ${user?.full_name || user?.email}`,
    });

    return record;
  };

  const handleSaveDraft = async () => {
    setDraft(true);
    try {
      const record = await persist("draft");
      onSaved && onSaved(record);
      onOpenChange(false);
    } finally {
      setDraft(false);
    }
  };

  const handleGenerate = async () => {
    setSaving(true);
    try {
      const record = await persist("generated");
      onSaved && onSaved(record);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async () => {
    const name = (tplName || "").trim();
    if (!name) return;
    setTplSaving(true);
    try {
      await base44.entities.PropostaTemplate.create({
        ...extractTemplate(form, name),
        created_by_email: user?.email || "",
        created_by_name: user?.full_name || user?.email || "",
      });
      setTplModalOpen(false);
      setTplName("");
    } finally {
      setTplSaving(false);
    }
  };

  const busy = saving || previewing || draft || assembling;

  const TABS = [
    { value: "basico", label: "Dados Básicos", icon: User },
    { value: "objeto", label: "Objeto do Seguro", icon: Package },
    { value: "opcoes", label: "Opções", icon: Layers },
    { value: "adicionais", label: "Info. Adicionais", icon: Info },
  ];

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border inset-0 left-0 top-0 translate-x-0 translate-y-0 max-w-none w-full h-full sm:rounded-none flex flex-col p-0 gap-0">
        {/* Header — identidade Sistema de Propostas */}
        <DialogHeader className="relative px-6 pt-4 pb-3 border-b border-border shrink-0 bg-card overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-secondary" />
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden">
                <img
                  src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png"
                  alt="Wallerius Corretora de Seguros"
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div className="hidden sm:flex flex-col leading-tight pl-3 border-l border-border">
                <span className="text-[10px] uppercase tracking-[0.16em] text-primary font-semibold">Sistema de Propostas</span>
                <span className="text-[12px] text-foreground/80 font-medium">Apresentação Comercial</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={handleImportInsurerPdf}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || importing}
                onClick={() => pdfInputRef.current?.click()}
                className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                title="Passo 1 — Importar a cotação técnica da seguradora (PDF). Os dados extraídos alimentam o passo 2."
              >
                {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                <span className="grid h-4 w-4 place-items-center rounded-full bg-primary/15 text-[9px] font-bold text-primary">1</span>
                {importing ? "Importando…" : "Importar PDF da Seguradora"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || assembling}
                onClick={handleAssembleWithAi}
                className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                title="Passo 2 — Monta a apresentação completa com IA, cruzando o PDF importado (passo 1), os dados da cotação e o modelo do ramo."
              >
                {assembling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span className="grid h-4 w-4 place-items-center rounded-full bg-primary/15 text-[9px] font-bold text-primary">2</span>
                {assembling ? "Montando…" : "Montar com IA"}
              </Button>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-primary bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1">
                <Hash className="h-3 w-3" /> Versão {nextVersion}
              </span>
              {templates.length > 0 && (
                <Select
                  onValueChange={(id) => {
                    const tpl = templates.find((t) => t.id === id);
                    if (!tpl) return;
                    if (confirm("Carregar o modelo selecionado? As opções/coberturas atuais serão substituídas (dados do cliente e da cotação são mantidos).")) applyTemplate(tpl);
                  }}
                >
                  <SelectTrigger className="h-7 w-44 text-[11px] bg-muted/60 border-border">
                    <SelectValue placeholder="Trocar Modelo" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <DialogTitle className="font-heading text-base text-right">
                {baseVersion ? "Editar Apresentação" : "Criar Apresentação da Cotação"}
              </DialogTitle>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><FileText className="h-3 w-3 text-muted-foreground" />Processo nº {quote.process_number}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><User className="h-3 w-3 text-muted-foreground" />Segurado: {quote.client_name || "-"}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><Package className="h-3 w-3 text-muted-foreground" />Ramo: {quote.type || "-"}</span>
          </div>
        </DialogHeader>

        {verificacao && (
          <AssemblyVerificationBanner
            verificacao={verificacao}
            onClose={() => setVerificacao(null)}
          />
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col flex-1 overflow-hidden">
        <div className="shrink-0 border-b border-border bg-muted/40 px-3 py-2">
          <TabsList className="flex flex-wrap h-auto gap-1 rounded-lg bg-transparent p-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="rounded-md border border-transparent data-[state=active]:border-primary/20 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft bg-transparent text-xs px-2.5 py-1.5 gap-1.5"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 bg-gradient-to-b from-background to-muted/30">
           <div className="max-w-5xl mx-auto">
            <TabsContent value="basico" className="mt-0">
              <PresentationBasicFields form={form} set={set} />
            </TabsContent>

            <TabsContent value="objeto" className="mt-0">
              <div className="mb-3">
                <p className="text-xs text-muted-foreground">
                  Adicione os dados do bem/risco segurado. Cada linha é um campo que aparecerá no PDF. Use os botões para reordenar, duplicar ou ocultar.
                </p>
              </div>
              <PresentationRepeatableEditor
                label="Campos do Objeto do Seguro"
                addLabel="Adicionar Campo"
                fields={OBJETO_FIELDS}
                items={form.items}
                setItems={setObjetoItems}
              />
            </TabsContent>

            <TabsContent value="opcoes" className="mt-0">
              <div className="mb-3">
                <p className="text-xs text-muted-foreground">
                  Configure cada opção comercial: dados, coberturas, assistências, cláusulas e até 3 formas de pagamento. Tudo dentro de cada opção. Marque “Recomendada” para destacar. Oculte opções sem removê-las.
                </p>
              </div>
              <PresentationRepeatableEditor
                label="Opções Apresentadas"
                addLabel="Adicionar Opção"
                fields={OPTION_FIELDS}
                items={form.options}
                setItems={(v) => set("options", v)}
                defaultItem={{ coverages: [], assistances: [], clauses: [], payment_forms: [] }}
                nestedEditor={(item, updateItem) => (
                  <div className="space-y-3 pt-3 border-t border-border/60">
                    <PaymentFormsEditor
                      total_premium={item.total_premium}
                      forms={item.payment_forms || []}
                      setForms={(v) => updateItem({ ...item, payment_forms: v })}
                    />
                    <div className="rounded-lg bg-muted/30 p-3 border border-border/50">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <Shield className="h-3.5 w-3.5 text-primary" />
                        <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Coberturas desta Opção</span>
                      </div>
                      <PresentationRepeatableEditor
                        label="Coberturas da Opção"
                        addLabel="Adicionar Cobertura"
                        fields={COVERAGE_FIELDS}
                        items={item.coverages || []}
                        setItems={(v) => updateItem({ ...item, coverages: v })}
                        ctx={{ objetos: form.items }}
                      />
                    </div>
                    <div className="rounded-lg bg-muted/30 p-3 border border-border/50">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <LifeBuoy className="h-3.5 w-3.5 text-primary" />
                        <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Assistências desta Opção</span>
                      </div>
                      <PresentationRepeatableEditor
                        label="Assistências da Opção"
                        addLabel="Adicionar Assistência"
                        fields={ASSISTANCE_FIELDS}
                        items={item.assistances || []}
                        setItems={(v) => updateItem({ ...item, assistances: v })}
                      />
                    </div>
                    <div className="rounded-lg bg-muted/30 p-3 border border-border/50">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <ScrollText className="h-3.5 w-3.5 text-primary" />
                        <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Cláusulas desta Opção</span>
                      </div>
                      <PresentationRepeatableEditor
                        label="Cláusulas da Opção"
                        addLabel="Adicionar Cláusula"
                        fields={CLAUSE_FIELDS}
                        items={item.clauses || []}
                        setItems={(v) => updateItem({ ...item, clauses: v })}
                        ctx={{ objetos: form.items }}
                      />
                    </div>
                  </div>
                )}
              />
            </TabsContent>

            <TabsContent value="adicionais" className="mt-0">
              <div className="space-y-3">
                <PresentationRepeatableEditor
                  label="Informações Adicionais"
                  addLabel="Adicionar Bloco"
                  fields={INFO_FIELDS}
                  items={form.additional_infos}
                  setItems={(v) => set("additional_infos", v)}
                />
                <div className="pt-2 border-t border-border">
                  <label className="text-xs text-muted-foreground block mb-1">Aviso Legal / Nota Técnica (editável)</label>
                  <textarea
                    rows={4}
                    value={form.technical_notice || ""}
                    onChange={(e) => set("technical_notice", e.target.value)}
                    className="w-full rounded-md border border-input bg-muted/40 px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
            </TabsContent>
           </div>
          </div>
        </Tabs>

        {/* Footer fixo */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border bg-card shrink-0">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => { setTplName(`Modelo ${form.branch || ""}`.trim()); setTplModalOpen(true); }}
              className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
            >
              <Bookmark className="h-3.5 w-3.5" /> Salvar como Modelo
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handleSaveDraft} className="gap-1.5">
              {draft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Salvar Rascunho
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handlePreview} className="gap-1.5">
              {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
              Pré-visualizar
            </Button>
            <Button type="button" size="sm" disabled={busy} onClick={handleGenerate} className="bg-primary text-primary-foreground gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
              {saving ? "Gerando PDF…" : "Gerar PDF"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Diálogo: Salvar como Modelo de Proposta */}
    <Dialog open={tplModalOpen} onOpenChange={setTplModalOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Bookmark className="h-4 w-4 text-primary" /> Salvar como Modelo de Proposta</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div>
            <Label className="text-xs">Nome do modelo</Label>
            <Input
              autoFocus
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Ex: Padrão Auto — HDI"
              className="bg-muted/50"
              onKeyDown={(e) => { if (e.key === "Enter" && (tplName || "").trim()) handleSaveTemplate(); }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Ramo vinculado: <span className="font-medium text-foreground">{form.branch || "—"}</span>.<br />
            Os dados do cliente <span className="font-medium">não</span> são salvos no modelo — apenas estrutura, opções, coberturas, assistências, cláusulas e observações.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setTplModalOpen(false)} disabled={tplSaving}>Cancelar</Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSaveTemplate}
            disabled={tplSaving || !(tplName || "").trim()}
            className="bg-primary text-primary-foreground gap-1.5"
          >
            {tplSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bookmark className="h-3.5 w-3.5" />} Salvar Modelo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}