// Nome de cada tela na aba do navegador, sempre em português.
// Tela nova entra nesta lista; sem cadastro, a aba mostra só o nome do app.
const APP_NAME = "Wallerius App";

const PAGE_NAMES = {
  "/": "Visão Geral",
  "/dashboard": "Dashboard Geral",
  "/crm": "CRM",
  "/crm/dashboard": "Dashboard do CRM",
  "/cotacoes": "Cotações",
  "/processo-cotacao": "Processo de Cotação",
  "/renovacoes-empresariais": "Renovações Empresariais",
  "/apolices": "Apólices",
  "/renovacoes": "Renovações",
  "/documentos": "Documentos",
  "/central-vendedores": "Central de Vendedores",
  "/central-vendedores/vendedor": "Perfil do Vendedor",
  "/metas": "Metas",
  "/performance-vendedores": "Performance dos Vendedores",
  "/vinculacoes": "Gestão de Acessos",
  "/clientes": "Clientes",
  "/processos-clientes": "Processos do Cliente",
  "/ramos": "Ramos de Seguro",
  "/seguradoras": "Seguradoras",
  "/validador": "Validador do Sistema",
  "/fechamentos": "Fechamentos",
  "/comissoes": "Comissões",
  "/relatorios": "Relatórios",
  "/gestao-apolices": "Gestão de Apólices",
  "/cancelamentos": "Cancelamentos",
  "/treinamentos": "Treinamentos",
  "/ferramentas": "Ferramentas",
  "/revendas": "Revendas",
  "/vendedores": "Vendedores",
  "/usuarios": "Usuários",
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