export default function ApoliceHistoryTab({ auditLogs, timeline = [] }) {
  const events = [
    ...timeline.map((t) => ({ id: t.id, date: t.created_date, user: t.user_name || t.user_email, action: t.event_type, label: t.description, tag: "timeline" })),
    ...auditLogs.map((a) => ({ id: a.id, date: a.created_date, user: a.user_name || a.user_email, action: a.action, label: a.record_label || a.changed_fields?.join(", "), tag: "audit" }))
  ].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  if (!events.length) return <p className="text-sm text-muted-foreground text-center py-8">Sem histórico registrado.</p>;
  return (
    <div className="space-y-2">
      {events.map((ev) => (
        <div key={ev.id} className="flex items-start gap-3 text-sm border-b border-border/40 py-2">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full mt-0.5 ${ev.tag === "audit" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{ev.action}</span>
          <div className="flex-1">
            <p className="text-foreground">{ev.label || ev.action}</p>
            <p className="text-[11px] text-muted-foreground">{ev.user || "—"} · {ev.date ? new Date(ev.created_date || ev.date).toLocaleString("pt-BR") : "-"}</p>
          </div>
        </div>
      ))}
    </div>
  );
}