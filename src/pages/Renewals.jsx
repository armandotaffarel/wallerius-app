import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import WalletRenewalsTab from "@/components/renewals/WalletRenewalsTab";
import RenewalHistoryTab from "@/components/renewals/RenewalHistoryTab";

// Página "Renovações": fluxo principal agora é a aba "Renovações de Carteira"
// (processos Quote com origem=renovacao_carteira — criados manualmente e
// automaticamente 30 dias antes do vencimento informado). A fila antiga
// (entidade Renewal, auto-gerada de apólices) foi preservada como aba
// "Histórico".
export default function Renewals() {
  const { user, userRole } = useOutletContext();
  const [tab, setTab] = useState("carteira");

  return (
    <div className="space-y-6 -m-6 lg:-m-8 p-6 lg:p-8 bg-background min-h-full">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Renovações</h1>
        <p className="text-sm text-muted-foreground mt-1">Gestão de renovações de carteira e histórico de apólices</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-muted/40">
          <TabsTrigger value="carteira">Renovações de Carteira</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="carteira" className="mt-6">
          <WalletRenewalsTab user={user} userRole={userRole} />
        </TabsContent>
        <TabsContent value="historico" className="mt-6">
          <RenewalHistoryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}