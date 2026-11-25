// Nome de cada tela na aba do navegador, sempre em português.
// Tela nova entra nesta lista; sem cadastro, a aba mostra só o nome do app.
const APP_NAME = "Wallerius App";

const PAGE_NAMES = {
  "/": "Visão Geral",
  "/dashboard": "Dashboard Geral",
  "/crm": "CRM",
  "/crm/dashboard": "Dashboard do CRM",
  "/quotes": "Cotações",
  "/quote-process": "Processo de Cotação",
  "/renovacoes-empresariais": "Renovações Empresariais",
  "/policies": "Apólices",
  "/renewals": "Renovações",
  "/documents": "Documentos",
  "/central-vendedores": "Central de Vendedores",
  "/central-vendedores/vendedor": "Perfil do Vendedor",
  "/goals": "Metas",
  "/performance-junior": "Performance dos Vendedores",
  "/vinculacoes": "Gestão de Acessos",
  "/clients": "Clientes",
  "/clientes": "Clientes",
  "/insurance-lines": "Ramos de Seguro",
  "/insurers": "Seguradoras",
  "/system-validator": "Validador do Sistema",
  "/closings": "Fechamentos",
  "/commissions": "Comissões",
  "/reports": "Relatórios",
  "/gestao-apolices": "Gestão de Apólices",
  "/cancelamentos": "Cancelamentos",
  "/trainings": "Treinamentos",
  "/tools": "Ferramentas",
  "/resellers": "Revendas",
  "/salespeople": "Vendedores",
  "/users": "Usuários",
  "/rural": "Seguro Rural",
  "/oauth/consent": "Autorização de Acesso",
};

// Telas de detalhe (ex.: /gestao-apolices/123) usam o nome da tela mais próxima.
export function getPageTitle(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return `${PAGE_NAMES["/"]} | ${APP_NAME}`;
  for (let i = parts.length; i > 0; i--) {
    const name = PAGE_NAMES[`/${parts.slice(0, i).join("/")}`];
    if (name) return `${name} | ${APP_NAME}`;
  }
  return APP_NAME;
}