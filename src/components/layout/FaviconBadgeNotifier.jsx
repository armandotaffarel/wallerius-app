import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";

// Atualiza o favicon da aba do navegador e o título com um selo (badge)
// quando o usuário tem notificações não lidas.
//
// Visual do selo (inspirado no print enviado pelo usuário):
//   - círculo laranja arredondado no canto inferior direito
//   - número branco, centralizado
//
// Implementação puramente SVG (sem Canvas): evita o erro de "tainted canvas"
// que aconteceria ao tentar `toDataURL` de uma imagem cross-origin, funciona em
// Chrome/Edge/Firefox modernos e mantém o código enxuto.
const BADGE_COLOR = "#e57e37";
const BADGE_TEXT = "#ffffff";
const BASE_BG = "#0b3320";

const FAVICON_HREF =
  "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/3492cec74_logo_wallerius_fundo_preto-removebg-preview.png";

function buildSvgBadge(number) {
  const n = Math.min(99, number || 0);
  if (n <= 0) return null;

  const numStr = String(n);
  // Ajuste de tamanho de fonte conforme dígitos para caber no selo.
  const fontSize = numStr.length >= 2 ? 9 : 11;

  // SVG quadrado 32x32. Fundo verde/brand do Wallerius + "sino"/iniciais
  // omitidos (favicon original reaproveitado quando não há badge); aqui
  // desenhamos só o fundo + selo, garantindo contraste mesmo se o favicon
  // originalNão carregar.
  const cx = 22, cy = 22, r = 10;
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="6" fill="${BASE_BG}"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${BADGE_COLOR}"/>
  <text x="${cx}" y="${cy + 0.5}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="bold" fill="${BADGE_TEXT}" text-anchor="middle" dominant-baseline="middle">${numStr}</text>
</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

export default function FaviconBadgeNotifier({ user }) {
  const [unread, setUnread] = useState(0);
  const originalTitleRef = useRef(null);

  // Snapshot inicial + recarga a cada 1 minuto + subscrição realtime.
  // Evita depender só do evento realtime: garante contagem correta se o
  // usuário abrir a aba depois da criação da notificação.
  useEffect(() => {
    if (!user?.email) return;
    let mounted = true;

    const refreshCount = async () => {
      try {
        const all = await base44.entities.Notification.filter(
          { user_email: user.email, read: false },
          "-created_date",
          100
        );
        if (mounted) setUnread(all.length);
      } catch {
        // sem badge — erro de permissão/transiente não bloqueia a UI
      }
    };

    refreshCount();
    const interval = setInterval(refreshCount, 60 * 1000);
    const unsubscribe = base44.entities.Notification.subscribe(() => refreshCount());

    return () => {
      mounted = false;
      clearInterval(interval);
      unsubscribe?.();
    };
  }, [user?.email]);

  // Aplica o badge (favicon + título) sempre que o contador muda.
  useEffect(() => {
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title || "Wallerius App";
    }
    const n = Math.min(99, unread || 0);
    const baseTitle = originalTitleRef.current || "Wallerius App";
    document.title = n > 0 ? `(${n}) ${baseTitle}` : baseTitle;

    let link = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    const dataUrl = buildSvgBadge(n);
    link.href = dataUrl || FAVICON_HREF;
  }, [unread]);

  // Ao desmontar, restaura o favicon + título originais.
  useEffect(() => {
    return () => {
      if (originalTitleRef.current !== null) document.title = originalTitleRef.current;
      const link = document.querySelector("link[rel='icon']");
      if (link) link.href = FAVICON_HREF;
    };
  }, []);

  return null;
}