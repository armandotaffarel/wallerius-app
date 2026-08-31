import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import WalletRenewalsTab from "@/components/renewals/WalletRenewalsTab";
import LostRenewalsTab from "@/components/renewals/LostRenewalsTab";
import RenewalsMetrics from "@/components/renewals/RenewalsMetrics";

// Página "Renovações": organiza os processos Quote com origem=renovacao_carteira
// em duas abas: "Carteira" (processos vigentes — ainda não transmitidos) e
// "Arquivado" (processos transmitidos, efetivados, perdidos ou cancelados). Acima
// das abas, um dashboard com a taxa de conversão é mantido atualizado em tempo
// real via subscription em Quote.
export default function Renewals() {
  const { user, userRole } = useOutletContext();
  const [tab, setTab] = useState("carteira");

  return (
    <div className="space-y-6 -m-6 lg:-m-8 p-6 lg:p-8 bg-background min-h-full">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Renovações</h1>
        <p className="text-sm text-muted-foreground mt-1">Gestão de renovações de carteira — visão do que foi transmitido, efetivado e perdido</p>
      </div>

      <RenewalsMetrics user={user} userRole={userRole} />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-muted/40">
          <TabsTrigger value="carteira">Carteira</TabsTrigger>
          <TabsTrigger value="arquivado">Arquivado</TabsTrigger>
          <TabsTrigger value="perdidas">Renovações Perdidas</TabsTrigger>
        </TabsList>
        <TabsContent value="carteira" className="mt-6">
          <WalletRenewalsTab user={user} userRole={userRole} mode="active" />
        </TabsContent>
        <TabsContent value="arquivado" className="mt-6">
          <WalletRenewalsTab user={user} userRole={userRole} mode="archived" />
        </TabsContent>
        <TabsContent value="perdidas" className="mt-6">
          <LostRenewalsTab user={user} userRole={userRole} />
        </TabsContent>
      </Tabs>
    </div>
  );
}