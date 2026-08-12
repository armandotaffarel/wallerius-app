import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { RefreshCw } from "lucide-react";

// Monitora SystemUpdate.forced_at para todos os usuários conectados.
// Quando um Master dispara uma nova "atualização forçada" (cria/atualiza o
// registro SystemUpdate com um forced_at mais recente), este listener
// recarrega a página de todos — garantindo que todos vejam a versão mais
// nova do app sem depender do cache do navegador.
//
// Usa localStorage como comparador persistente para evitar recarga infinita
// (no primeiro carregamento, apenas registra o timestamp atual sem recarregar).
const STORAGE_KEY = "wallerius_forced_at";

export default function ForceReloadListener() {
  const reloadingRef = useRef(false);

  useEffect(() => {
    let unsub = null;

    const applyIfNeeded = (forcedAt) => {
      if (!forcedAt || reloadingRef.current) return;
      const last = localStorage.getItem(STORAGE_KEY) || "";
      if (!last) {
        // Primeira execução: apenas registra o timestamp atual sem recarregar.
        localStorage.setItem(STORAGE_KEY, forcedAt);
        return;
      }
      if (forcedAt > last) {
        localStorage.setItem(STORAGE_KEY, forcedAt);
        reloadingRef.current = true;
        try {
          window.location.reload();
        } catch (e) {
          reloadingRef.current = false;
        }
      }
    };

    const init = async () => {
      try {
        const records = await base44.entities.SystemUpdate.list("-forced_at", 1);
        if (records && records.length > 0) {
          applyIfNeeded(records[0].forced_at);
        }
      } catch (e) {
        // Silencioso: falha ao consultar não deve quebrar a UI.
      }

      try {
        unsub = base44.entities.SystemUpdate.subscribe((event) => {
          if (!event || !event.type) return;
          const data = event.data || null;
          if (!data) return;
          if (event.type === "create" || event.type === "update") {
            applyIfNeeded(data.forced_at);
          }
        });
      } catch (e) {
        // Silencioso.
      }
    };

    init();

    return () => {
      if (unsub && typeof unsub === "function") {
        try { unsub(); } catch (e) {}
      }
    };
  }, []);

  return null;
}