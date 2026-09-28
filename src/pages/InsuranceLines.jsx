import { useState, useEffect } from "react";
import { Plus, Trash2, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";

export default function InsuranceLines() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.InsuranceLine.list("name");
    setLines(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    await base44.entities.InsuranceLine.create({ name: newName.trim(), active: true });
    setNewName("");
    await load();
    setSaving(false);
  };

  const toggleActive = async (line) => {
    await base44.entities.InsuranceLine.update(line.id, { active: !line.active });
    setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, active: !l.active } : l)));
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.InsuranceLine.delete(id);
      setLines((prev) => prev.filter((l) => l.id !== id));
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Ramos de Seguro</h1>
        <p className="text-sm text-muted-foreground mt-1">Gerencie os ramos disponíveis para solicitação de cotações</p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2 max-w-md">
        <Input placeholder="Nome do novo ramo (ex: CARGA)" value={newName} onChange={(e) => setNewName(e.target.value)} className="bg-muted/50" />
        <Button type="submit" disabled={saving || !newName.trim()} className="bg-primary text-primary-foreground shrink-0">
          <Plus className="h-4 w-4 mr-2" /> Adicionar
        </Button>
      </form>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : lines.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Layers className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum ramo cadastrado ainda</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden max-w-2xl">
          <div className="divide-y divide-border/50">
            {lines.map((line) => (
              <div key={line.id} className="flex items-center justify-between px-4 py-3">
                <span className={`text-sm font-medium ${line.active ? "text-foreground" : "text-muted-foreground line-through"}`}>{line.name}</span>
                <div className="flex items-center gap-3">
                  <Switch checked={line.active} onCheckedChange={() => toggleActive(line)} />
                  <button onClick={() => handleDelete(line.id)} className="text-muted-foreground hover:text-destructive">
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