// Sistema de permissões granular por entidade + ação.
//
// - Master (e admin) sempre passam em tudo (curto-circuito em canUser).
// - Cada usuário pode ter `permissions` (objeto: { clients: ["read","create","update","delete"], policies: ["read"], ... }).
//   Quando preenchido, SOBREPÕE os padrões do perfil. Quando vazio, usam-se os
//   padrões do perfil (role defaults).
// - O Sidebar filtra pelo `permKey` de cada item; os componentes de página podem
//   validar com a mesma função para esconder botões de criar/editar/excluir.

export const ENTITY_PERMS = [
  { key: "dashboard",        label: "Dashboard Geral",       ops: ["read"] },
  { key: "overview",         label: "Visão Geral",           ops: ["read"] },
  { key: "crm",               label: "CRM / Pipeline",        ops: ["read","create","update","delete"] },
  { key: "tasks",             label: "Tarefas",                ops: ["read","create","update","delete"] },
  { key: "quotes",            label: "Cotações",               ops: ["read","create","update","delete"] },
  { key: "policies",          label: "Apólices",               ops: ["read","create","update","delete"] },
  { key: "renewals",          label: "Renovações",             ops: ["read","update"] },
  { key: "documents",         label: "Documentos",            ops: ["read"] },
  { key: "goals",             label: "Metas",                 ops: ["read","create","update"] },
  { key: "closings",          label: "Fechamentos",            ops: ["read","create","update"] },
  { key: "commissions",       label: "Comissões",              ops: ["read","update"] },
  { key: "reports",           label: "Relatórios",             ops: ["read"] },
  { key: "gestao_apolices",   label: "Gestão de Apólices",     ops: ["read","create","update","delete"] },
  { key: "clients",           label: "Clientes",               ops: ["read","create","update","delete"] },
  { key: "insurance_lines",   label: "Ramos de Seguro",        ops: ["read","create","update"] },
  { key: "insurers",          label: "Seguradoras",            ops: ["read","create","update"] },
  { key: "vinculacoes",       label: "Gestão de Vinculações", ops: ["read","update"] },
  { key: "rural",             label: "Seguro Rural",            ops: ["read"] },
  { key: "sales_central",        label: "Central de Vendedores",   ops: ["read","update"] },
  { key: "performance_junior",label: "Performance Vendedores", ops: ["read"] },
  { key: "trainings",         label: "Treinamentos",           ops: ["read"] },
  { key: "tools",             label: "Ferramentas",            ops: ["read"] },
  { key: "portal_gestor",     label: "Portal do Gestor",       ops: ["read"] },
  { key: "renovations_empresariais", label: "Renovações Empresariais", ops: ["read","create","update","delete"] },
  { key: "propostas", label: "Propostas", ops: ["read","create","update","delete"] },
  { key: "cancellations", label: "Cancelamentos", ops: ["read","create","update"] }
];

export const OP_LABEL = {
  read: "Visualizar",
  create: "Criar",
  update: "Editar",
  delete: "Excluir"
};

// O perfil Revenda tem exatamente as mesmas permissões de um vendedor (mais a
// tela inicial própria do módulo, que é o Dashboard dele).
const VENDEDOR_DEFAULTS = {
  overview: ["read"],
  crm: ["read","create","update","delete"], tasks: ["read","create","update","delete"],
  quotes: ["read","create","update","delete"], policies: ["read"], renewals: ["read","update"],
  closings: ["read"],
  documents: ["read"], clients: ["read","create","update","delete"], tools: ["read"],
  rural: ["read"],
  sales_central: ["read"],
  propostas: ["read","create","update","delete"]
};

// Padrões por perfil (role) — só usados quando o usuário não tem `permissions` personalizadas.
const ROLE_DEFAULTS = {
  master: Object.fromEntries(ENTITY_PERMS.map((e) => [e.key, e.ops])),
  admin:  Object.fromEntries(ENTITY_PERMS.map((e) => [e.key, e.ops])),
  backoffice: {
    tasks: ["read","create","update","delete"], quotes: ["read","create","update","delete"],
    policies: ["read","create","update","delete"], renewals: ["read","update"], documents: ["read"],
    gestao_apolices: ["read","create","update","delete"], clients: ["read","create","update","delete"], tools: ["read"],
    insurance_lines: ["read","create","update"], insurers: ["read","create","update"],
    sales_coach: ["read"], propostas: ["read","create","update","delete"],
    cancellations: ["read","create","update"],
    crm: ["read"]
  },
  admin_revenda: {
    overview: ["read"],
    crm: ["read","create","update","delete"], tasks: ["read","create","update","delete"],
    quotes: ["read","create","update","delete"], policies: ["read","create","update","delete"],
    renewals: ["read","update"], documents: ["read"], goals: ["read","create","update"],
    clients: ["read","create","update","delete"], insurance_lines: ["read"], insurers: ["read"],
    trainings: ["read"], tools: ["read"],
    propostas: ["read","create","update","delete"],
    cancellations: ["read"]
  },
  gestor_grupo: {
    crm: ["read","update"], tasks: ["read"], policies: ["read"], renewals: ["read"],
    gestao_apolices: ["read"],
    goals: ["read"], vinculacoes: ["read","update"], portal_gestor: ["read"],
    propostas: ["read"]
  },
  vendedor: VENDEDOR_DEFAULTS,
  revenda: { ...VENDEDOR_DEFAULTS, dashboard: ["read"] },
  preposto: {
    overview: ["read"],
    quotes: ["read","create","update"], tasks: ["read","create","update"],
    // Somente leitura das apólices em que o preposto participa (RLS filtra os registros).
    policies: ["read"], gestao_apolices: ["read"],
    sales_central: ["read"],
    propostas: ["read","create","update", "delete"]
  },
  cliente: { client_portal: ["read"] },
  user: {}
};

export const roleDefaults = (role) => ROLE_DEFAULTS[role] || {};

const permsFromUser = (user) => {
  if (!user) return null;
  if (user.permissions && typeof user.permissions === "object") return user.permissions;
  if (user.data?.permissions && typeof user.data.permissions === "object") return user.data.permissions;
  return null;
};

export const canUser = (user, permKey, op = "read") => {
  if (!user) return false;
  const role = user.role;
  if (role === "master" || role === "admin") return true;
  const perms = permsFromUser(user);
  if (perms && Object.keys(perms).length > 0) {
    // Módulo novo: permissões salvas antes dele existir seguem o padrão do perfil.
    if (permKey === "overview" && !("overview" in perms)) {
      return (roleDefaults(role).overview || []).includes(op);
    }
    return (perms[permKey] || []).includes(op);
  }
  return (roleDefaults(role)[permKey] || []).includes(op);
};

// Retorna os defaults que devem aparecer no diálogo de permissões quando o
// usuário ainda não tem `permissions` preenchidas.
export const defaultPermissionsForUser = (user) => roleDefaults(user?.role || "vendedor");