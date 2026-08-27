import { useState } from "react";
import { CalendarPlus, Loader2, ExternalLink } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

const CONNECTOR_ID = "6a552a4f8f909b8790743aa2";

// Botão compacto que agenda um lembrete de data + horário no Google Calendar
// do usuário. Reaproveita o conector "Google Calendar - Renovações".
export default function CalendarReminderButton({ defaultTitle = "", defaultDate = "", defaultTime = "", defaultDescription = "", compact = true }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [needConnect, setNeedConnect] = useState(false);
  const [title, setTitle] = useState(defaultTitle);
  const [date, setDate] = useState(defaultDate ? defaultDate.slice(0, 10) : "");
  const [time, setTime] = useState(defaultTime || "");
  const [description, setDescription] = useState(defaultDescription);
  const [resultLink, setResultLink] = useState(null);

  const openDialog = async () => {
    // reseta para os defaults atuais
    setTitle(defaultTitle);
    setDate(defaultDate ? defaultDate.slice(0, 10) : "");
    setTime(defaultTime || "");
    setDescription(defaultDescription);
    setResultLink(null);
    setNeedConnect(false);

    // checa conexão prévia de forma silenciosa
    try {
      await base44.functions.invoke("renovationCalendarReminder", { title: "__check__", date: "2000-01-01", description: "" });
    } catch (e) {
      const msg = (e?.response?.data?.error || e?.message || "").toString();
      if (msg.includes("not_connected")) setNeedConnect(true);
    }
    setOpen(true);
  };

  const handleConnect = async () => {
    const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
    const popup = window.open(url, "_blank");
    if (!popup) return;
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setNeedConnect(false);
      }
    }, 500);
  };

  const handleConfirm = async () => {
    if (!date) {
      toast({ title: "Informe a data do lembrete", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await base44.functions.invoke("renovationCalendarReminder", {
        title: title || "Lembrete Wallerius",
        date,
        time,
        description,
      });
      const data = res?.data || {};
      if (data.error === "not_connected") {
        setLoading(false);
        setNeedConnect(true);
        return;
      }
      if (data.event_id) {
        setResultLink(data.html_link || null);
        toast({ title: "Lembrete agendado no Google Agenda", description: time ? `${date} às ${time}` : date });
      } else {
        throw new Error(data.error || "Falha");
      }
    } catch (e) {
      const msg = (e?.response?.data?.error || e?.message || "").toString();
      if (msg.includes("not_connected")) {
        setNeedConnect(true);
        toast({ title: "Conecte o Google Calendar", description: "Clique em Conectar e tente novamente.", variant: "destructive" });
      } else {
        toast({ title: "Não foi possível agendar", description: msg, variant: "destructive" });
      }
    }
    setLoading(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); openDialog(); }}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 hover:bg-primary/10 px-2 py-1 rounded-md transition-colors"
        title="Agendar lembrete no Google Agenda"
      >
        <CalendarPlus className="h-3.5 w-3.5" /> {compact ? "Agendar" : "Agendar no Google Agenda"}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Agendar lembrete no Google Agenda</DialogTitle>
          </DialogHeader>

          {needConnect ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Você ainda não conectou sua agenda. Conecte uma vez para que todos os lembretes do sistema sejam criados no seu Google Calendar.
              </p>
              <Button onClick={handleConnect} size="sm" className="gap-2">
                <CalendarPlus className="h-4 w-4" /> Conectar Google Calendar
              </Button>
            </div>
          ) : resultLink ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Lembrete criado com sucesso.</p>
              <a href={resultLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                Abrir no Google Agenda <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="rt-title">Título</Label>
                <Input id="rt-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do lembrete" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rt-date">Data *</Label>
                  <Input id="rt-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rt-time">Horário (opcional)</Label>
                  <Input id="rt-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rt-desc">O que precisa ser feito</Label>
                <textarea
                  id="rt-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  placeholder="Descreva a próxima ação / observação"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {!needConnect && !resultLink && (
              <Button onClick={handleConfirm} disabled={loading} size="sm" className="gap-2">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
                Agendar
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}