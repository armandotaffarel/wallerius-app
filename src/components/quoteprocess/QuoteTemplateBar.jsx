import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { Save, FileStack } from "lucide-react";

// Fields that belong to the client, not to the reusable "how to fill" pattern.
const EXCLUDED_KEYS = ["ramo", "client_name", "client_cpf_cnpj", "client_phone", "state", "city", "property_name", "documents"];

export default function QuoteTemplateBar({ ramo, form, applyTemplate, canEdit, user }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ramo) { setTemplates([]); return; }
    setLoading(true);
    base44.entities.QuoteTemplate.filter({ ramo }, "-created_date").then((data) => {
      setTemplates(data);
      setLoading(false);
    });
  }, [ramo]);

  const handleLoad = (templateId) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) applyTemplate(tpl.details || {});
  };

  const handleSave = async () => {
    if (!ramo) return;
    const name = prompt("Nome do modelo:");
    if (!name) return;
    setSaving(true);
    const details = {};
    Object.keys(form).forEach((k) => {
      if (!EXCLUDED_KEYS.includes(k)) details[k] = form[k];
    });
    const created = await base44.entities.QuoteTemplate.create({
      name, ramo, details,
      created_by_email: user?.email, created_by_name: user?.full_name,
    });
    setTemplates((prev) => [created, ...prev]);
    setSaving(false);
  };

  if (!canEdit || !ramo) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 bg-muted/30 border border-border rounded-lg px-3 py-2">
      <FileStack className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <span className="text-xs text-muted-foreground shrink-0">Modelos:</span>
      <Select onValueChange={handleLoad} disabled={loading || templates.length === 0}>
        <SelectTrigger className="h-8 text-xs bg-background w-48">
          <SelectValue placeholder={templates.length === 0 ? "Nenhum modelo salvo" : "Carregar modelo..."} />
        </SelectTrigger>
        <SelectContent>
          {templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="button" size="sm" variant="outline" className="h-8 text-xs" disabled={saving} onClick={handleSave}>
        <Save className="h-3.5 w-3.5 mr-1.5" /> {saving ? "Salvando..." : "Salvar como modelo"}
      </Button>
    </div>
  );
}