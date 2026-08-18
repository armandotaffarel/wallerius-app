import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem
} from "@/components/ui/select";
import { Loader2, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { QAR_TYPES, QAR_STATUS } from "@/lib/renovationConstants";

// Formulário de item do checklist de QAR & documentos.
// O versionamento, data de atualização e histórico são gerados automaticamente
// pela função backend renovationAction (update_qar).
export default function QarItemFormDialog({ open, onClose, onSave, initial, users, currentUser }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [item, setItem] = useState(
    initial || {
      type: "qar",
      label: "",
      status: "pendente",
      validity: "",
      responsible_email: currentUser?.email || "",
      responsible_name: currentUser?.nickname || currentUser?.display_name || currentUser?.full_name || currentUser?.email || "",
      file_url: "",
      file_name: "",
      notes: "",
    }
  );

  const setF = (k, v) => setItem((s) => ({ ...s, [k]: v }));

  const onUser = (email) => {
    const u = users.find((x) => x.email === email);
    setF("responsible_email", email);
    setF("responsible_name", u?.nickname || u?.display_name || u?.full_name || email);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setF("file_url", file_url);
      setF("file_name", file.name);
    } catch {
      toast({ title: "Falha no upload", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!item.type) {
      toast({ title: "Selecione o tipo do item", variant: "destructive" });
      return;
    }
    setSaving(true);
    await onSave(item);
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Editar item" : "Adicionar item ao checklist"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1.5">
            <Label>Tipo *</Label>
            <Select value={item.type} onValueChange={(v) => setF("type", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{QAR_TYPES.map((q) => <SelectItem key={q.key} value={q.key}>{q.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Rótulo (opcional)</Label>
            <Input value={item.label} onChange={(e) => setF("label", e.target.value)} placeholder="Descrição curta do item" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={item.status} onValueChange={(v) => setF("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{QAR_STATUS.map((q) => <SelectItem key={q.key} value={q.key}>{q.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Validade</Label>
              <Input type="date" value={item.validity} onChange={(e) => setF("validity", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Responsável</Label>
            <Select value={item.responsible_email} onValueChange={onUser}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {users.map((u) => <SelectItem key={u.email} value={u.email}>{u.nickname || u.display_name || u.full_name || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Arquivo</Label>
            <div className="flex items-center gap-2">
              {item.file_name ? (
                <span className="inline-flex items-center gap-1 text-xs bg-muted rounded px-2 py-1">
                  {item.file_name}
                  <button type="button" onClick={() => { setF("file_url", ""); setF("file_name", ""); }} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ) : (
                <label className="text-xs text-primary hover:underline cursor-pointer">
                  {uploading ? <Loader2 className="h-3 w-3 inline animate-spin" /> : "+ anexar"}
                  <input type="file" className="hidden" onChange={onFile} />
                </label>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Textarea rows={2} value={item.notes} onChange={(e) => setF("notes", e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}