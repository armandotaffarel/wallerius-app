import HomeOverview from "./HomeOverview";

// Tela inicial única ("Visão Geral") para todos os perfis; o alcance dos dados
// segue o perfil de quem está logado.
export default function HomeRoute() {
  return <HomeOverview />;
}