import { useState, useEffect, useMemo } from "react";
import { StickyNote, Bell, Info, CheckSquare, Plus, Trash2, Check, Calendar, Edit3 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

const TYPES = [
  { value: "informacao", label: "Informação", icon: Info, color: "text-primary bg-primary/10" },
  { value: "anotacao", label: "Anotação", icon: StickyNote, color: "text-chart-4 bg-chart-4/10" },
  { value: "lembrete", label: "Lembrete", icon: Bell, color: "text-chart-3 bg-chart-3/10" },
  { value: "demanda", label: "Demanda", icon: CheckSquare, color: "text-secondary bg-secondary/10" },
];

const PRIORITIES = {
  baixa: "text-muted-foreground bg-muted",
  media: "text-chart-3 bg-chart-3/10",
  alta: "text-destructive bg-destructive/10",
};

export default function VendedorNotasTab({ user, vendedores, isMaster }) {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("todos");
  const [selectedVendedor, setSelectedVendedor] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ type: "anotacao", title: "", description: "", due_date: "", priority: "media" });
  const { toast } = useToast();

  const targetEmail = isMaster ? (selectedVendedor || "") : (user?.email || "");

  const loadNotes = async () => {
    setLoading(true);
    try {
      const list = await base44.entities.VendedorNote.list("-created_date", 500).catch(() => []);
      const filtered = isMaster && !selectedVendedor ? list : list.filter(n => n.vendedor_email === targetEmail);
      setNotes(filtered);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadNotes(); }, [targetEmail]);

  const filteredNotes = useMemo(() => {
    let r = filter === "todos" ? notes : notes.filter(n => n.type === filter);
    return [...r].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (a.due_date && b.due_date) return new Date(a.due_date) - new Date(b.due_date);
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return 0;
    });
  }, [notes, filter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ type: "anotacao", title: "", description: "", due_date: "", priority: "media" });
    setDialogOpen(true);
  };

  const openEdit = (note) => {
    setEditing(note);
    setForm({ type: note.type, title: note.title, description: note.description || "", due_date: note.due_date || "", priority: note.priority || "media" });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.title.trim() || !targetEmail) return;
    try {
      const vendedor = vendedores.find(v => v.email === targetEmail);
      const payload = {
        ...form,
        vendedor_email: targetEmail,
        vendedor_name: vendedor?.nickname || vendedor?.full_name || "",
        created_by_email: user?.email,
        created_by_name: user?.full_name || user?.nickname || "",
      };
      if (editing) {
        await base44.entities.VendedorNote.update(editing.id, payload);
      } else {
        await base44.entities.VendedorNote.create(payload);
      }
      setDialogOpen(false);
      await loadNotes();
      toast({ title: editing ? "Anotação atualizada" : "Anotação criada" });
    } catch (e) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
  };

  const toggleDone = async (note) => {
    try {
      await base44.entities.VendedorNote.update(note.id, { done: !note.done });
      setNotes(prev => prev.map(n => n.id === note.id ? { ...n, done: !n.done } : n));
    } catch (e) {}
  };

  const remove = async (note) => {
    requestDeleteConfirmation(async () => {
      try {
        await base44.entities.VendedorNote.delete(note.id);
        setNotes(prev => prev.filter(n => n.id !== note.id));
      } catch (e) {
        toast({ title: "Erro ao excluir", variant: "destructive" });
      }
    }, "Excluir esta anotação?");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {isMaster && (
            <Select value={selectedVendedor || "todos"} onValueChange={(v) => setSelectedVendedor(v === "todos" ? "" : v)}>
              <SelectTrigger className="w-56 h-8 text-xs"><SelectValue placeholder="Todos os vendedores" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os vendedores</SelectItem>
                {vendedores.map(v => <SelectItem key={v.email} value={v.email}>{v.nickname || v.full_name || v.email}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-1">
            <button onClick={() => setFilter("todos")} className={`px-2.5 py-1 rounded text-xs font-medium ${filter === "todos" ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>Todos</button>
            {TYPES.map(t => (
              <button key={t.value} onClick={() => setFilter(t.value)} className={`px-2.5 py-1 rounded text-xs font-medium ${filter === t.value ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>{t.label}</button>
            ))}
          </div>
        </div>
        <Button size="sm" onClick={openCreate} disabled={(isMaster && !selectedVendedor) || !targetEmail}>
          <Plus className="h-4 w-4 mr-1" /> Nova
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>
      ) : filteredNotes.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">
          Nenhuma anotação registrada. Clique em "Nova" para criar.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredNotes.map(note => {
            const typeInfo = TYPES.find(t => t.value === note.type) || TYPES[1];
            const Icon = typeInfo.icon;
            return (
              <div key={note.id} className={`bg-card border border-border rounded-lg p-3 flex items-start gap-3 ${note.done ? "opacity-60" : ""}`}>
                <button onClick={() => toggleDone(note)} className={`mt-0.5 h-5 w-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${note.done ? "bg-secondary border-secondary" : "border-border hover:border-primary"}`}>
                  {note.done && <Check className="h-3 w-3 text-white" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded inline-flex items-center gap-1 ${typeInfo.color}`}>
                      <Icon className="h-3 w-3" /> {typeInfo.label}
                    </span>
                    {note.priority && note.priority !== "media" && (
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${PRIORITIES[note.priority]}`}>{note.priority}</span>
                    )}
                    {note.due_date && (
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {new Date(note.due_date).toLocaleDateString("pt-BR")}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm font-medium mt-1 ${note.done ? "line-through" : ""}`}>{note.title}</p>
                  {note.description && <p className="text-xs text-muted-foreground mt-0.5">{note.description}</p>}
                  {isMaster && note.vendedor_name && (
                    <p className="text-[10px] text-muted-foreground mt-1">Vendedor: {note.vendedor_name}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(note)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(note)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar" : "Nova Anotação"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Título da anotação..." />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} placeholder="Detalhes..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Prioridade</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixa">Baixa</SelectItem>
                    <SelectItem value="media">Média</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Data limite</Label>
                <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={!form.title.trim()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}