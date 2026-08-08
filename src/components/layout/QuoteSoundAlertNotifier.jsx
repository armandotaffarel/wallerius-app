import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

// Alerta sonoro para os dois eventos críticos do fluxo de cotação:
//   1. Operadores (backoffice/master) ouvem um beep quando uma NOVA cotação
//      é solicitada por um vendedor (notificação tipo "quote_requested").
//   2. Vendedores ouvem um beep quando o operador devolve a cotação para eles
//      (status do Quote passa a "enviada_vendedor").
//
// Usa Web Audio API (sem arquivo de áudio externo) — gerado em runtime.
// Som só dispara após o primeiro gesto do usuário (login/navegação), o que
// já é garantido pelo fluxo normal do app em navegadores modernos.

// Status do Quote que significam "operador devolveu ao vendedor".
// Mantemos um Set dos IDs já vistos nesse estado para só tocar SOM quando o
// status TRANSICIONA para ele (não dispara para cotações que já estavam nesse
// estado quando a aba foi aberta, evitando alarmes falsos no carregamento).
const VENDOR_RETURN_STATUSES = ["enviada_vendedor"];

let sharedAudioCtx = null;
function getCtx() {
  if (sharedAudioCtx) return sharedAudioCtx;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
  } catch {
    sharedAudioCtx = null;
  }
  return sharedAudioCtx;
}

function tone({ freq = 660, durationMs = 240, type = "sine", volume = 0.16 }) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    // resume() pode lançar se o contexto foi fechado; ignoramos.
    ctx.resume().catch(() => {});
  }
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(ctx.destination);
  // Envelope simples para evitar "clique" no início/fim.
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
  osc.start(now);
  osc.stop(now + durationMs / 1000);
}

// Sequência asc curta: novo item chegando (operador)
function playNewQuoteSound() {
  tone({ freq: 660, durationMs: 180, type: "triangle" });
  setTimeout(() => tone({ freq: 990, durationMs: 220, type: "triangle" }), 180);
}

// Sequência dupla grave: algo voltando para o vendedor
function playQuoteReturnedSound() {
  tone({ freq: 587, durationMs: 200, type: "sine" });
  setTimeout(() => tone({ freq: 440, durationMs: 260, type: "sine" }), 200);
}

export default function QuoteSoundAlertNotifier({ user }) {
  const seenReturnedRef = useRef(new Set());
  const readyRef = useRef(false);
  const lastPlayedAt = useRef(0);

  useEffect(() => {
    if (!user?.email) return;
    const isOperator = ["backoffice", "master"].includes(user?.role);
    const isVendedor = user?.role === "vendedor";

    // Guarda de tempo mínimo entre toques consecutivos (ms) — evita encrencar
    // se vários eventos chegarem juntos na mesma janela.
    const MIN_GAP_MS = 1500;

    const safePlay = (fn) => {
      const now = Date.now();
      if (now - lastPlayedAt.current < MIN_GAP_MS) return;
      lastPlayedAt.current = now;
      try { fn(); } catch {}
    };

    // Operadores: disparam no evento de notificação "quote_requested".
    const unsubNotif = base44.entities.Notification.subscribe((event) => {
      if (!isOperator) return;
      if (event.type !== "create") return;
      const n = event.data;
      if (n?.type === "quote_requested" && n?.user_email === user.email) {
        safePlay(playNewQuoteSound);
      }
    });

    // Vendedores: snapshot inicial marca cotações que já estão com o operador
    // devolvida, para não termos alarme falso no carregamento.
    let unsubQuote = null;
    if (isVendedor) {
      base44.entities.Quote.list("-updated_date", 200)
        .then((list) => {
          list.forEach((q) => {
            if (VENDOR_RETURN_STATUSES.includes(q.status) && q.salesperson_email === user.email) {
              seenReturnedRef.current.add(q.id);
            }
          });
          readyRef.current = true;
        })
        .catch(() => { readyRef.current = true; });

      unsubQuote = base44.entities.Quote.subscribe((event) => {
        if (event.type !== "update") return;
        if (!readyRef.current) return;
        const q = event.data;
        if (!q?.id || q.salesperson_email !== user.email) return;
        const returned = VENDOR_RETURN_STATUSES.includes(q.status);
        if (returned && !seenReturnedRef.current.has(q.id)) {
          seenReturnedRef.current.add(q.id);
          safePlay(playQuoteReturnedSound);
        } else if (!returned && seenReturnedRef.current.has(q.id)) {
          // Saiu do estado "devolvida" (vendedor avançou); permite novo alerta
          // se ela voltar a "enviada_vendedor" depois.
          seenReturnedRef.current.delete(q.id);
        }
      });
    } else {
      readyRef.current = true;
    }

    return () => {
      unsubNotif?.();
      unsubQuote?.();
    };
  }, [user?.email, user?.role]);

  return null;
}