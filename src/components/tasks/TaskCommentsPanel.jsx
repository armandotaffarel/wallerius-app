import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";
import { formatDateTimeBR as fmtDate } from "@/lib/dateFormat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare } from "lucide-react";

export default function TaskCommentsPanel({ taskId, user }) {
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.TaskComment.filter({ task_id: taskId }, "-created_date");
    setComments(data);
    setLoading(false);
  };

  useEffect(() => { if (taskId) load(); }, [taskId]);

  const handleSubmit = async () => {
    if (!text.trim()) return;
    setSaving(true);
    await base44.entities.TaskComment.create({
      task_id: taskId,
      text: text.trim(),
      user_email: user?.email || "",
      user_name: getUserDisplayName(user),
      reseller_id: user?.reseller_id || "",
    });
    setText("");
    await load();
    setSaving(false);
  };

  if (!taskId) return null;

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium leading-none flex items-center gap-1.5">
        <MessageSquare className="h-3.5 w-3.5" /> Comentários
      </label>
      <div className="flex gap-2">
        <Textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Registrar uma observação rápida..."
          rows={2}
          className="flex-1"
        />
        <Button type="button" size="sm" disabled={saving || !text.trim()} onClick={handleSubmit} className="self-end">
          {saving ? "..." : "Enviar"}
        </Button>
      </div>
      <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <p className="text-xs text-muted-foreground">Carregando...</p>
        ) : comments.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum comentário ainda.</p>
        ) : (
          comments.map(c => (
            <div key={c.id} className="bg-muted/50 rounded-lg p-2.5 text-xs">
              <p className="text-foreground whitespace-pre-wrap">{c.text}</p>
              <p className="text-muted-foreground mt-1">{c.user_name || c.user_email || "Usuário"} • {fmtDate(c.created_date)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}