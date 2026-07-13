import { useState, useEffect, useCallback } from "react";
import { CalendarPlus, CalendarCheck, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

const CONNECTOR_ID = "6a552a4f8f909b8790743aa2";

export default function GoogleCalendarSyncButton() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const checkConnection = useCallback(async () => {
    try {
      await base44.functions.invoke("syncRenewalsToCalendar", { checkOnly: true });
      setConnected(true);
    } catch {
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    base44.auth.isAuthenticated().then(async (authed) => {
      if (authed) await checkConnection();
      setLoading(false);
    });
  }, [checkConnection]);

  const handleConnect = async () => {
    const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
    const popup = window.open(url, "_blank");
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        checkConnection();
      }
    }, 500);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await base44.functions.invoke("syncRenewalsToCalendar", { checkOnly: false });
      const { created, updated, total } = res.data;
      toast({ title: "Sincronização concluída", description: `${created} evento(s) criado(s), ${updated} atualizado(s) de ${total} prazo(s).` });
    } catch {
      toast({ title: "Erro ao sincronizar", description: "Não foi possível enviar os prazos para o Google Calendar.", variant: "destructive" });
      setConnected(false);
    }
    setSyncing(false);
  };

  if (loading) return null;

  if (!connected) {
    return (
      <Button variant="outline" size="sm" onClick={handleConnect} className="gap-2">
        <CalendarPlus className="h-4 w-4" /> Conectar Google Calendar
      </Button>
    );
  }

  return (
    <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing} className="gap-2">
      {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4" />}
      Enviar prazos ao Google Calendar
    </Button>
  );
}