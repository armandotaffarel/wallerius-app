import { useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { toast } from "@/components/ui/use-toast";

// Exibe um pop-up (toast) para operadores/master quando uma nova cotação
// é solicitada por um vendedor (notificação tipo "quote_requested").
export default function NewQuoteAlertListener({ user }) {
  useEffect(() => {
    if (!user?.email || !["backoffice", "master"].includes(user?.role)) return;

    const unsubscribe = base44.entities.Notification.subscribe((event) => {
      if (event.type !== "create") return;
      const n = event.data;
      if (n?.type === "quote_requested" && n?.user_email === user.email) {
        toast({ title: n.title, description: n.message });
      }
    });

    return unsubscribe;
  }, [user?.email, user?.role]);

  return null;
}