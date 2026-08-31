import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Wallet, RotateCcw } from "lucide-react";
import WalletRenewalsTab from "@/components/renewals/WalletRenewalsTab";
import LostRenewalsTab from "@/components/renewals/LostRenewalsTab";

// Página "Renovações": duas visões principais alternadas por um toggle no topo.
//  - "Renovações da Carteira": fluxo direto de todos os processos Quote com
//    origem=renovacao_carteira (ativos, transmitidos, efetivados, perdidos).
//  - "Recuperação de Perdidas": apólices vencidas sem renovação sucessora,
//    com rastreamento dos processos de recontato abertos e KPIs de recuperação.
export default function Renewals() {
  const { user, userRole } = useOutletContext();
  const [view, setView] = useState("carteira");

  return (
    <div className="space-y-6 -m-6 lg:-m-8 p-6 lg:p-8 bg-background min-h-full">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Renovações</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Gestão de renovações da carteira ativa e recuperação de renovações perdidas.
        </p>
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-muted/50 rounded-xl border border-border">
        <button
          onClick={() => setView("carteira")}
          className={`inline-flex items-center gap-2 px-4 h-9 rounded-lg text-sm font-medium transition-colors ${
            view === "carteira"
              ? "bg-card text-foreground shadow-soft border border-border"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Wallet className="h-4 w-4" /> Renovações da Carteira
        </button>
        <button
          onClick={() => setView("perdidas")}
          className={`inline-flex items-center gap-2 px-4 h-9 rounded-lg text-sm font-medium transition-colors ${
            view === "perdidas"
              ? "bg-card text-foreground shadow-soft border border-border text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <RotateCcw className="h-4 w-4" /> Recuperação de Perdidas
        </button>
      </div>

      {view === "carteira" ? (
        <WalletRenewalsTab user={user} userRole={userRole} />
      ) : (
        <LostRenewalsTab user={user} userRole={userRole} />
      )}
    </div>
  );
}