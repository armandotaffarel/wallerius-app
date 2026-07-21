import { useState, useEffect } from "react";
import { FileText, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { DEFAULT_TECHNICAL_NOTICE } from "@/lib/exportPresentationPdf";

export default function PresentationTemplateSettings() {
  const [form, setForm] = useState({ broker_name: "Wallerius Corretora de Seguros", contact_text: "", technical_notice: DEFAULT_TECHNICAL_NOTICE });
  const [recordId, setRecordId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    (async () => {
      const list = await base44.entities.PresentationSettings.list();
      if (list[0]) {
        setRecordId(list[0].id);
        setForm({
          broker_name: list[0].broker_name || "Wallerius Corretora de Seguros",
          contact_text: list[0].contact_text || "",
          technical_notice: list[0].technical_notice || DEFAULT_TECHNICAL_NOTICE,
        });
      }
      setLoading(false);
    })();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    if (recordId) {
      await base44.entities.PresentationSettings.update(recordId, form);
    } else {
      const created = await base44.entities.PresentationSettings.create(form);
      setRecordId(created.id);
    }
    setSaving(false);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  if (loading) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-6 max-w-xl">
      <div className="flex items-center gap-2 mb-1">
        <FileText className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Modelo de Apresentação de Cotação</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Configurações padrão usadas na geração do PDF de apresentação da cotação ao cliente.
      </p>
      <form onSubmit={handleSave} className="space-y-3">
        <div><Label className="text-xs">Nome da Corretora</Label><Input value={form.broker_name} onChange={(e) => set("broker_name", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Texto de Contato (rodapé)</Label><Input value={form.contact_text} onChange={(e) => set("contact_text", e.target.value)} className="bg-muted/50" placeholder="Wallerius Seguros • (00) 0000-0000" /></div>
        <div><Label className="text-xs">Aviso Técnico Padrão</Label><Textarea rows={5} value={form.technical_notice} onChange={(e) => set("technical_notice", e.target.value)} className="bg-muted/50" /></div>
        {success && <p className="text-xs text-secondary flex items-center gap-1"><Check className="h-3.5 w-3.5" />Configurações salvas com sucesso.</p>}
        <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Salvar Configurações"}</Button>
      </form>
    </div>
  );
}