import { useState, useEffect } from "react";
import { Bell, CheckCircle2, Clock, AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const statusIcons = {
  approved: <CheckCircle2 className="h-4 w-4 text-primary" />,
  quoted: <Clock className="h-4 w-4 text-chart-3" />,
  rejected: <AlertCircle className="h-4 w-4 text-destructive" />,
  pending: <Clock className="h-4 w-4 text-secondary" />,
};

const statusMessages = {
  approved: "Cotação aprovada",
  quoted: "Cotação enviada",
  rejected: "Cotação rejeitada",
  pending: "Cotação pendente",
};

export default function NotificationsPanel() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [read, setRead] = useState(() => {
    try { return JSON.parse(localStorage.getItem("notif_read") || "[]"); } catch { return []; }
  });

  useEffect(() => {
    const load = async () => {
      const quotes = await base44.entities.Quote.list("-updated_date", 20);
      const notifs = quotes
        .filter((q) => ["approved", "quoted", "rejected", "pending"].includes(q.status))
        .map((q) => ({
          id: q.id,
          title: statusMessages[q.status] || "Atualização de cotação",
          body: q.client_name ? `Cliente: ${q.client_name}` : "Sem cliente definido",
          status: q.status,
          date: q.updated_date || q.created_date,
        }));
      setNotifications(notifs);
    };
    load();
  }, [open]);

  const unread = notifications.filter((n) => !read.includes(n.id)).length;

  const markAllRead = () => {
    const ids = notifications.map((n) => n.id);
    setRead(ids);
    localStorage.setItem("notif_read", JSON.stringify(ids));
  };

  const markOne = (id) => {
    const next = [...new Set([...read, id])];
    setRead(next);
    localStorage.setItem("notif_read", JSON.stringify(next));
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
        onClick={() => setOpen((v) => !v)}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 h-4 w-4 bg-primary rounded-full text-[10px] font-bold text-primary-foreground flex items-center justify-center leading-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-80 bg-popover border border-border rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="text-sm font-heading font-semibold text-foreground">Notificações</h3>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button onClick={markAllRead} className="text-[11px] text-primary hover:underline mr-2">
                    Marcar todas como lidas
                  </button>
                )}
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setOpen(false)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma notificação
                </div>
              ) : (
                notifications.map((n) => {
                  const isUnread = !read.includes(n.id);
                  return (
                    <div
                      key={n.id}
                      onClick={() => markOne(n.id)}
                      className={`flex items-start gap-3 px-4 py-3 border-b border-border/50 cursor-pointer hover:bg-muted/30 transition-colors ${isUnread ? "bg-primary/5" : ""}`}
                    >
                      <div className="mt-0.5 shrink-0">{statusIcons[n.status] || <Bell className="h-4 w-4 text-muted-foreground" />}</div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${isUnread ? "font-semibold text-foreground" : "font-medium text-foreground/80"}`}>{n.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{n.body}</p>
                        {n.date && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {new Date(n.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </p>
                        )}
                      </div>
                      {isUnread && <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}