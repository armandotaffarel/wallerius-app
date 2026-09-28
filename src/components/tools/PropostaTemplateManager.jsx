import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Layers, Trash2, Loader2, FileText, Shield, LifeBuoy, ScrollText, Package, Info } from "lucide-react";

const COUNT_META = [
  { key: "items", icon: Package, label: "Itens" },
  { key: "options", icon: Layers, label: "Opções" },
  { key: "coverages", icon: Shield, label: "Coberturas" },
  { key: "assistances", icon: LifeBuoy, label: "Assistências" },
  { key: "clauses", icon: ScrollText, label: "Cláusulas" },
  { key: "additional_infos", icon: Info, label: "Info. Adic." },
];

export default function PropostaTemplateManager() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [items, setItems] = useState(null);
  const [ramoFilter, setRamoFilter] = useState("all");
  const [removing, setRemoving] = useState(null);

  const load = async () => {
    const list = await base44.entities.PropostaTemplate.list("-updated_date", 100);
    setItems(list || []);
  };
  useEffect(() => { load(); }, []);

  const ramos = items ? Array.from(new Set(items.map((t) => t.ramo).filter(Boolean))) : [];
  const filtered = items
    ? (ramoFilter === "all" ? items : items.filter((t) => t.ramo === ramoFilter))
    : [];

  const remove = async (id) => {
    requestDeleteConfirmation(async () => {
      setRemoving(id);
      try {
        await base44.entities.PropostaTemplate.delete(id);
        await load();
      } finally {
        setRemoving(null);
      }
    }, "Excluir este modelo de proposta?");
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <div className="flex items-center gap-2 mb-1">
        <Layers className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Modelos de Proposta por Ramo</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Modelos salvos a partir do editor de Apresentações. Ao criar uma nova apresentação, o modelo do ramo selecionado na cotação é carregado automaticamente — você ajusta apenas os dados do cliente.
      </p>

      {items === null ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-10 text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          <FileText className="h-6 w-6 mx-auto mb-2 text-muted-foreground/60" />
          Nenhum modelo salvo. Abra uma cotação → aba <span className="font-medium text-foreground">Apresentações</span> → “Salvar como Modelo”.
        </div>
      ) : (
        <>
          <div className="mb-4 max-w-xs">
            <Select value={ramoFilter} onValueChange={setRamoFilter}>
              <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os ramos</SelectItem>
                {ramos.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            {filtered.map((t) => (
              <div key={t.id} className="rounded-xl border border-border bg-muted/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground truncate">{t.name}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-primary bg-primary/10 border border-primary/20 rounded-full px-2 py-0.5">
                        {t.ramo || "—"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2">
                      {COUNT_META.map(({ key, icon: Icon, label }) => {
                        const n = Array.isArray(t[key]) ? t[key].length : 0;
                        return (
                          <span key={key} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Icon className="h-3 w-3" /> {n} {label}
                          </span>
                        );
                      })}
                    </div>
                    {t.general_notes && (
                      <p className="text-[11px] text-muted-foreground mt-2 line-clamp-2">{t.general_notes}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(t.id)}
                    disabled={removing === t.id}
                    className="shrink-0 text-destructive hover:bg-destructive/10"
                    title="Excluir modelo"
                  >
                    {removing === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-6 text-xs text-muted-foreground">Nenhum modelo para este ramo.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}