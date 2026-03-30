import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import ClientTable from "../components/clients/ClientTable";
import ClientFormDialog from "../components/clients/ClientFormDialog";

export default function Clients() {
  const { user, userRole } = useOutletContext();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);

  const loadClients = async () => {
    setLoading(true);
    const data = await base44.entities.Client.list("-created_date", 100);
    setClients(data);
    setLoading(false);
  };

  useEffect(() => { loadClients(); }, []);

  const handleSave = async (form) => {
    if (editingClient) {
      await base44.entities.Client.update(editingClient.id, form);
    } else {
      await base44.entities.Client.create({
        ...form,
        salesperson_email: user?.email,
        reseller_id: user?.reseller_id || "",
      });
    }
    loadClients();
    setEditingClient(null);
  };

  const handleEdit = (c) => {
    setEditingClient(c);
    setDialogOpen(true);
  };

  const handleDelete = async (c) => {
    await base44.entities.Client.delete(c.id);
    loadClients();
  };

  const filtered = clients.filter((c) =>
    !search || c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.cpf_cnpj?.includes(search)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Clientes" subtitle={`${filtered.length} clientes cadastrados`}>
        <Button
          onClick={() => { setEditingClient(null); setDialogOpen(true); }}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4 mr-2" />
          Novo Cliente
        </Button>
      </PageHeader>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou CPF/CNPJ..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 bg-muted/50"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <ClientTable clients={filtered} onEdit={handleEdit} onDelete={handleDelete} />
      )}

      <ClientFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        client={editingClient}
        onSave={handleSave}
      />
    </div>
  );
}