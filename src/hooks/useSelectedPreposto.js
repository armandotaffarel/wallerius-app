import { useState, useEffect } from "react";

const KEY = "propostas_selected_preposto_id";
const EVENT = "propostas-preposto-change";

export function getSelectedPrepostoId() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}

export function setSelectedPrepostoId(id) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: id || "" }));
  } catch { /* ignore */ }
}

// Hook: retorna o id do preposto selecionado ("" = TODOS)
export function useSelectedPreposto() {
  const [id, setId] = useState(getSelectedPrepostoId);
  useEffect(() => {
    const handler = (e) => setId((e.detail || "") + "");
    window.addEventListener(EVENT, handler);
    const onStorage = () => setId(getSelectedPrepostoId());
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return id;
}