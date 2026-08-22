import { useState, useEffect } from "react";
import { Bell, CheckCircle2, Clock, AlertCircle, RefreshCw, Target, X, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const typeIcon = {
  renewal: <RefreshCw className="h-4 w-4 text-chart-3" />,
  goal_achieved: <Target className="h-4 w-4 text-secondary" />,
  quote_approved: <CheckCircle2 className="h-4 w-4 text-secondary" />,
  quote_assigned: <AlertCircle className="h-4 w-4 text-primary" />,
  quote_requested: <AlertCircle className="h-4 w-4 text-chart-3" />,
  followup: <Clock className="h-4 w-4 text-primary" />,
  system: <AlertCircle className="h-4 w-4 text-muted-foreground" />,
};

export default function NotificationsPanel() {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [readIds, setReadIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem("wa_notif_read") || "[]"); } catch { return []; }
  });

  useEffect(() => {
    if (!open) return;
    base44.entities.Notification.list("-created_date", 30).then(setNotifs).catch(() => {});
  }, [open]);

  const unread = notifs.filter(n => !readIds.includes(n.id)).length;

  const markAll = () => {
    const ids = notifs.map(n => n.id);
    setReadIds(ids);
    localStorage.setItem("wa_notif_read", JSON.stringify(ids));
  };

  const markOne = (id) => {
    const next = [...new Set([...readIds, id])];
    setReadIds(next);
    localStorage.setItem("wa_notif_read", JSON.stringify(next));
  };

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" className="relative h-9 w-9 text-muted-foreground hover:text-foreground" onClick={() => setOpen(v => !v)}>
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 h-4 w-4 bg-secondary rounded-full text-[10px] font-bold text-secondary-foreground flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-80 bg-popover border border-border rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="text-sm font-heading font-semibold">Notificações</h3>
              <div className="flex items-center gap-2">
                {unread > 0 && <button onClick={markAll} className="text-[11px] text-primary hover:underline">Marcar lidas</button>}
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setOpen(false)}><X className="h-3 w-3" /></Button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifs.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">Sem notificações</div>
              ) : notifs.map(n => {
                const isUnread = !readIds.includes(n.id);
                return (
                  <div key={n.id} onClick={() => markOne(n.id)} className={`flex items-start gap-3 px-4 py-3 border-b border-border/50 cursor-pointer hover:bg-muted/30 transition-colors ${isUnread ? "bg-primary/5" : ""}`}>
                    <div className="mt-0.5 shrink-0">{typeIcon[n.type] || <Bell className="h-4 w-4 text-muted-foreground" />}</div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${isUnread ? "font-semibold" : "font-medium text-foreground/80"}`}>{n.title}</p>
                      <p className="text-xs text-muted-foreground">{n.message}</p>
                      {typeof n.link === "string" && n.link.startsWith("https://wa.me/") && (
                        <a
                          href={n.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => { e.stopPropagation(); markOne(n.id); }}
                          className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-secondary/10 text-secondary px-2 py-1 text-[11px] font-medium hover:bg-secondary/20"
                        >
                          <MessageCircle className="h-3 w-3" /> WhatsApp
                        </a>
                      )}
                    </div>
                    {isUnread && <span className="h-2 w-2 rounded-full bg-secondary shrink-0 mt-1.5" />}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}