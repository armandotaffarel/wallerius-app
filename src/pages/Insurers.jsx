import { useState, useEffect } from "react";
import { Plus, Trash2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { useToast } from "@/components/ui/use-toast";

export default function Insurers() {
  const { toast } = useToast();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [insurers, setInsurers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Insurer.list("name");
    setInsurers(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await base44.entities.Insurer.create({ name: newName.trim(), active: true });
      setNewName("");
      await load();
      toast({ title: "Seguradora adicionada", description: `${newName.trim()} cadastrada com sucesso.` });
    } catch (err) {
      const msg = err?.message || err?.error || "Erro ao cadastrar seguradora.";
      toast({ variant: "destructive", title: "Erro ao adicionar seguradora", description: msg });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (insurer) => {
    await base44.entities.Insurer.update(insurer.id, { active: !insurer.active });
    setInsurers((prev) => prev.map((i) => (i.id === insurer.id ? { ...i, active: !i.active } : i)));
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Insurer.delete(id);
      setInsurers((prev) => prev.filter((i) => i.id !== id));
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Seguradoras</h1>
        <p className="text-sm text-muted-foreground mt-1">Gerencie as seguradoras disponíveis para seleção nas cotações</p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2 max-w-md">
        <Input placeholder="Nome da nova seguradora" value={newName} onChange={(e) => setNewName(e.target.value)} className="bg-muted/50" />
        <Button type="submit" disabled={saving || !newName.trim()} className="bg-primary text-primary-foreground shrink-0">
          <Plus className="h-4 w-4 mr-2" /> Adicionar
        </Button>
      </form>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : insurers.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Shield className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhuma seguradora cadastrada ainda</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden max-w-2xl">
          <div className="divide-y divide-border/50">
            {insurers.map((insurer) => (
              <div key={insurer.id} className="flex items-center justify-between px-4 py-3">
                <span className={`text-sm font-medium ${insurer.active ? "text-foreground" : "text-muted-foreground line-through"}`}>{insurer.name}</span>
                <div className="flex items-center gap-3">
                  <Switch checked={insurer.active} onCheckedChange={() => toggleActive(insurer)} />
                  <button onClick={() => handleDelete(insurer.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}