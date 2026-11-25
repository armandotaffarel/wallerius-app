import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { coalesce } from "@/lib/coalesce";
import { getPageTitle } from "@/lib/pageTitles";

// Atualiza o favicon da aba do navegador e o título com um selo (badge)
// quando o usuário tem notificações não lidas.
//
// O selo só aparece para os dois eventos críticos do fluxo de cotação:
//   - "quote_requested": nova cotação solicitada chegando para os operadores
//   - "quote_assigned": cotação devolvida ao vendedor (ou atribuída a um operador)
// Demais alertas (renovações, metas, follow-ups etc.) não acionam o badge.
//
// Visual do selo (igual ao print enviado):
//   - círculo laranja #FF6633 no canto inferior direito
//   - borda branca fina para destacar sobre qualquer fundo
//   - número branco, centralizado
//   - preserva o logo original do Wallerius (não substitui por quadrado verde)
//
// Implementação via Canvas: carrega o PNG do logo como blob → dataURL (evita
// canvas tainted por cross-origin), desenha em 32x32, sobrepõe o selo e gera
// PNG final via toDataURL. Funciona em Chrome/Edge/Firefox modernos.
const BADGE_COLOR = "#ff6633";
const BADGE_TEXT = "#ffffff";
const BADGE_BORDER = "#ffffff";

const FAVICON_HREF =
  "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/3492cec74_logo_wallerius_fundo_preto-removebg-preview.png";

// Cacheia a imagem base já carregada (evita re-fetch a cada atualização do contador).
let baseImagePromise = null;

function loadBaseImage() {
  if (baseImagePromise) return baseImagePromise;
  baseImagePromise = (async () => {
    try {
      const res = await fetch(FAVICON_HREF);
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.onerror = reject;
        fr.readAsDataURL(blob);
      });
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = dataUrl;
      });
      return img;
    } catch {
      return null;
    }
  })();
  return baseImagePromise;
}

function drawWithBadge(baseImg, number) {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, size, size);
  }

  const n = Math.min(99, number || 0);
  if (n > 0) {
    const cx = 23.5, cy = 23.5, r = 7.5;
    // Borda branca (contorno) para destacar o selo sobre o logo
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.8, 0, Math.PI * 2);
    ctx.fillStyle = BADGE_BORDER;
    ctx.fill();
    // Selo laranja
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = BADGE_COLOR;
    ctx.fill();

    const numStr = String(n);
    const fontSize = numStr.length >= 2 ? 8 : 10;
    ctx.fillStyle = BADGE_TEXT;
    ctx.font = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(numStr, cx, cy + 0.3);
  }

  return canvas.toDataURL("image/png");
}

export default function FaviconBadgeNotifier({ user }) {
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!user?.email) return;
    let mounted = true;

    const refreshCount = async () => {
      try {
        const all = await base44.entities.Notification.filter(
          { user_email: user.email, read: false, type: { $in: ["quote_requested", "quote_assigned"] } },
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
    // Notificações chegam em rajada (uma cotação gera vários registros); agrupa
    // para não refazer a contagem a cada evento.
    const coalescedRefresh = coalesce(refreshCount, 1200);
    const unsubscribe = base44.entities.Notification.subscribe(() => coalescedRefresh());

    return () => {
      mounted = false;
      clearInterval(interval);
      coalescedRefresh.cancel();
      unsubscribe?.();
    };
  }, [user?.email]);

  // Título da aba: nome da tela atual em português, com o contador de não lidas na frente.
  useEffect(() => {
    const n = Math.min(99, unread || 0);
    const title = getPageTitle(pathname);
    document.title = n > 0 ? `(${n}) ${title}` : title;
  }, [unread, pathname]);

  useEffect(() => {
    const n = Math.min(99, unread || 0);

    let link = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }

    let cancelled = false;
    (async () => {
      const baseImg = await loadBaseImage();
      if (cancelled) return;
      link.href = drawWithBadge(baseImg, n);
    })();

    return () => { cancelled = true; };
  }, [unread]);

  useEffect(() => {
    return () => {
      document.title = getPageTitle(window.location.pathname);
      const link = document.querySelector("link[rel='icon']");
      if (link) link.href = FAVICON_HREF;
    };
  }, []);

  return null;
}