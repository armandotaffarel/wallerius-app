// Ambiente Demonstrativo (provatório) — usuário mateus@walleriusseguros.com.br.
// Em modo demo: um selo "Ambiente Demonstrativo" é exibido no topo.
// As operações de criação/edição/exclusão permanecem liberadas para permitir
// testes reais (incluindo no banco de teste).

import { base44 } from "@/api/base44Client";

export const DEMO_EMAIL = "mateus@walleriusseguros.com.br";

// Permite ao construtor pré-visualizar o modo demo durante a sessão dele.
export function urlDemoEnabled() {
  try {
    return new URLSearchParams(window.location.search).get("demo") === "1";
  } catch {
    return false;
  }
}

// Detecta o usuário demo por flag (user.data.is_demo) ou por e-mail.
export function isDemoUser(user) {
  if (!user) return false;
  if (user.data && user.data.is_demo === true) return true;
  return String(user.email || "").toLowerCase() === DEMO_EMAIL;
}

// Resolução completa (inclui ?demo=1) usada na inicialização da sessão.
export function resolveDemo(user) {
  return urlDemoEnabled() || isDemoUser(user);
}

let active = false;
let applied = false;

const WRITE_METHODS = ["create", "bulkCreate", "update", "updateMany", "bulkUpdate", "delete", "deleteMany"];

function demoError() {
  const err = new Error("Modo Demonstração: a criação, edição e exclusão de registros estão desativadas neste ambiente.");
  err.code = "DEMO_READONLY";
  err.status = 403;
  return err;
}

function wrapEntityMethods(ent) {
  // Modo demo agora é apenas informativo (selo). As escritas seguem liberadas
  // para permitir testes reais no ambiente de demonstração/teste.
  WRITE_METHODS.forEach((m) => {
    if (ent[`__demoWrap_${m}`]) return;
    const orig = ent[m];
    if (typeof orig !== "function") return;
    try {
      ent[`__demoWrap_${m}`] = true;
      ent[m] = function demoPassThrough(...args) {
        return orig.apply(this, args);
      };
    } catch (e) {
      /* entidade congelada: ignora */
    }
  });
}

function applyReadOnly() {
  if (applied) return;
  applied = true;
  try {
    const entities = base44.entities;
    if (!entities || typeof entities !== "object") return;
    const cache = new WeakMap();
    const wrapOnce = (ent) => {
      if (!ent || typeof ent !== "object") return ent;
      if (cache.has(ent)) return cache.get(ent);
      wrapEntityMethods(ent);
      cache.set(ent, ent);
      return ent;
    };
    // base44.entities expõe entidades via lazy-access; aqui substituímos por um
    // Proxy que envolve os métodos de escrita de toda entidade acessada.
    base44.entities = new Proxy(entities, {
      get(target, prop, receiver) {
        const v = Reflect.get(target, prop, receiver);
        if (v && typeof v === "object") return wrapOnce(v);
        return v;
      },
    });
  } catch (e) {
    /* ignore */
  }
}

// Chamado pela AuthContext assim que o usuário é resolvido no login.
export function setDemoActive(v) {
  active = !!v;
  if (active) applyReadOnly();
}

// Leitura live usada pelos wrappers e pela UI. Considera também ?demo=1.
export function isDemoActive() {
  return active || urlDemoEnabled();
}

// Aplica o bloqueio de escrita imediatamente ao carregar o módulo, para que
// o modo demo via ?demo=1 também funcione sem depender do login do usuário
// demo. O gate isDemoAtiva() é avaliado em cada chamada.
applyReadOnly();