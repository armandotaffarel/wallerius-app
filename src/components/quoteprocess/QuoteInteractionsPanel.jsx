import { useState, useEffect } from "react";
import { MessageSquarePlus, Phone } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatDateTimeBR } from "@/lib/dateFormat";
import { getUserDisplayName } from "@/lib/userDisplay";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function QuoteInteractionsPanel({ quoteId, processNumber, resellerId, user }) {
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [contactType, setContactType] = useState("cliente");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.QuoteInteraction.filter({ quote_id: quoteId }, "-created_date");
    setInteractions(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [quoteId]);

  const handleAdd = async () => {
    if (!note.trim()) return;
    setSaving(true);
    await base44.entities.QuoteInteraction.create({
      quote_id: quoteId,
      process_number: processNumber,
      contact_type: contactType,
      note: note.trim(),
      user_email: user?.email,
      user_name: getUserDisplayName(user),
      reseller_id: resellerId,
    });
    setNote("");
    setSaving(false);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-primary" />
          <p className="text-sm font-heading font-semibold">Registrar Contato</p>
        </div>
        <Select value={contactType} onValueChange={setContactType}>
          <SelectTrigger className="bg-muted/50 h-9 text-xs w-full sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="cliente">Contato com Cliente</SelectItem>
            <SelectItem value="seguradora">Contato com Seguradora</SelectItem>
          </SelectContent>
        </Select>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Descreva o contato realizado..."
          className="bg-muted/50 min-h-[80px] text-sm"
        />
        <Button size="sm" disabled={saving || !note.trim()} onClick={handleAdd} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Adicionar Registro"}
        </Button>
      </div>

      <div className="space-y-2">
        {loading ? (
          <p className="text-xs text-muted-foreground">Carregando...</p>
        ) : interactions.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum contato registrado ainda.</p>
        ) : (
          interactions.map((i) => (
            <div key={i.id} className="bg-card border border-border rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-medium text-foreground">
                    {i.contact_type === "seguradora" ? "Contato com Seguradora" : "Contato com Cliente"}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {formatDateTimeBR(i.created_date)}
                </span>
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap">{i.note}</p>
              <p className="text-[11px] text-muted-foreground">por {i.user_name || i.user_email}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}