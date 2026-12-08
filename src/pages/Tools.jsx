import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { BookOpen, MessageSquare, Copy, Check, ShieldCheck, History, Layers, Trash2, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import MasterPasswordSettings from "@/components/tools/MasterPasswordSettings";
import AuditLogPanel from "@/components/tools/AuditLogPanel";
import ExclusionLogPanel from "@/components/tools/ExclusionLogPanel";
import PresentationTemplateSettings from "@/components/tools/PresentationTemplateSettings";
import PropostaTemplateManager from "@/components/tools/PropostaTemplateManager";
import ReportDispatcher from "@/components/tools/ReportDispatcher";
import BackupsPanel from "@/components/tools/BackupsPanel";
import { Mail } from "lucide-react";

const TABS = [
  { id: "scripts", label: "Biblioteca de Scripts", icon: BookOpen },
  { id: "quickshare", label: "Quick Share WhatsApp", icon: MessageSquare },
];

const RAMOS = [
  { id: "rural", label: "Rural" },
  { id: "auto", label: "Auto" },
  { id: "frota", label: "Frota" },
  { id: "residencial", label: "Residencial" },
  { id: "vida", label: "Vida" },
  { id: "equipamentos", label: "Equipamentos em Geral" },
  { id: "patrimonial", label: "Patrimonial" },
];

const SCRIPTS = [
  // RURAL
  { ramo: "rural", category: "Objeções", title: "Tenho PROAGRO, não preciso de seguro", text: 'O PROAGRO cobre apenas custeio e tem burocracia. O seguro privado garante indenização mais rápida, cobre equipamentos, e você pode escolher o nível de cobertura. São produtos complementares.' },
  { ramo: "rural", category: "Objeções", title: "É caro demais para minha safra", text: 'Entendo sua preocupação. Mas vamos calcular: com [X] hectares de soja a R$ [Y]/sc, uma frustração de 30% seria prejuízo de R$ [Z]. O seguro custa 3-5% disso. O custo de NÃO ter é muito maior.' },
  { ramo: "rural", category: "Abordagens", title: "Abordagem para dono de pivô novo", text: 'Você acabou de investir R$ [valor] no pivô. Esse equipamento trabalha 24h por dia na lavoura. O seguro de equipamentos agrícolas protege esse ativo com franquia mínima. Posso te mostrar em 5 minutos?' },
  { ramo: "rural", category: "Abordagens", title: "Primeiro contato via WhatsApp", text: 'Olá [nome], aqui é [vendedor] da [revenda]. Trabalho com seguros rurais e equipamentos agrícolas. Notei que você tem pivô em [cidade] — já pensou em proteger a lavoura dessa safra? Posso te apresentar uma cotação sem compromisso?' },
  { ramo: "rural", category: "Fechamento", title: "Urgência de prazo de plantio", text: 'A cotação rural tem um prazo: após o início do plantio, muitas seguradoras não aceitam novas apólices. Para garantir cobertura nesta safra, preciso das informações ainda esta semana.' },
  { ramo: "rural", category: "Conceitos", title: "Explicando o PSR (Subvenção)", text: 'O governo federal paga 40% do seu prêmio de seguro rural através do PSR. Isso significa que em uma apólice de R$ 5.000, você paga apenas R$ 3.000 — os outros R$ 2.000 o governo subsidia.' },
  // AUTO
  { ramo: "auto", category: "Abordagens", title: "Abordagem (Pesquisa - A PONTE)", text: 'Olá [nome]! Vi que você tem um [modelo do carro]. Como está a cobertura dele hoje — seguro, roubo/furto, terceiros? Posso fazer uma cotação sem compromisso e te mostrar as opções.' },
  { ramo: "auto", category: "Objeções", title: "Meu carro é velho, não vale a pena", text: 'Mesmo carros mais antigos geram grandes prejuízos em caso de colisão ou dano a terceiros. A cobertura de RCF (Responsabilidade Civil Facultativa) protege seu patrimônio, não só o carro. Vamos ver um plano só com essa proteção essencial?' },
  { ramo: "auto", category: "Conceitos", title: "Situação e Implicação (SPIN)", text: 'Situação: quantos km você roda por mês e onde costuma estacionar? Problema: já sofreu algum sinistro ou teve carro arrombado? Implicação: sem seguro, um roubo ou uma colisão grave pode significar meses de prejuízo financeiro. Necessidade: um seguro auto com assistência 24h resolveria isso, certo?' },
  { ramo: "auto", category: "Fechamento", title: "Fechamento com franquia reduzida", text: 'Consegui uma condição com franquia reduzida e parcelamento em até [X]x sem juros nessa seguradora. Essa condição é válida até [data]. Posso emitir sua apólice ainda hoje?' },
  // FROTA
  { ramo: "frota", category: "Abordagens", title: "Abordagem para empresas com frota", text: 'Olá [nome], sua empresa opera com quantos veículos hoje? Trabalho com seguro de frota, que reduz o custo por veículo e simplifica a gestão de sinistros e renovações em uma apólice só.' },
  { ramo: "frota", category: "Objeções", title: "Já tenho seguro individual por veículo", text: 'Entendo. Mas apólices individuais custam mais caro por unidade e a gestão de renovações fica dispersa. Numa apólice de frota, você tem desconto por volume, gestão centralizada e histórico de sinistralidade único.' },
  { ramo: "frota", category: "Conceitos", title: "Implicação do risco em frota (SPIN)", text: 'Situação: quantos veículos e qual o uso (entrega, passeio, carga)? Problema: já teve veículo parado por sinistro? Implicação: cada dia parado é operação e faturamento perdidos. Necessidade: um plano de frota com carro reserva evita esse prejuízo.' },
  { ramo: "frota", category: "Fechamento", title: "Fechamento com bônus de frota", text: 'Com o desconto por volume de frota e seu histórico, consigo uma taxa vantajosa nessa proposta. Posso preparar o fechamento com todos os veículos ainda esta semana?' },
  // RESIDENCIAL
  { ramo: "residencial", category: "Abordagens", title: "Abordagem residencial (Pesquisa)", text: 'Olá [nome]! Sua residência hoje conta com algum seguro contra incêndio, roubo ou danos elétricos? Posso te mostrar uma cotação rápida e sem compromisso.' },
  { ramo: "residencial", category: "Objeções", title: "Minha casa nunca teve problema", text: 'Que bom! Mas imprevistos como incêndio, vendaval ou roubo não avisam. O seguro residencial é justamente para o dia em que você não espera — e o investimento é baixo perto do valor do seu patrimônio.' },
  { ramo: "residencial", category: "Conceitos", title: "Necessidade de proteção do lar (SPIN)", text: 'Situação: sua casa é própria ou alugada, tem itens de valor (eletrônicos, joias)? Problema: já sofreu furto ou dano elétrico? Implicação: reposição desses bens do próprio bolso pesa muito no orçamento. Necessidade: com o seguro residencial, você recupera esse prejuízo rapidamente.' },
  { ramo: "residencial", category: "Fechamento", title: "Fechamento com cobertura ampliada", text: 'Consigo incluir Responsabilidade Civil Familiar e assistência 24h sem grande aumento no prêmio. Essa condição é válida até [data]. Vamos fechar?' },
  // VIDA
  { ramo: "vida", category: "Abordagens", title: "Abordagem seguro de vida", text: 'Olá [nome], hoje sua família tem alguma proteção financeira caso algo aconteça com você? O seguro de vida garante uma indenização para quem depende da sua renda. Posso te apresentar as opções?' },
  { ramo: "vida", category: "Objeções", title: "Sou novo e saudável, não preciso agora", text: 'Ótimo — é exatamente o melhor momento! Quanto mais jovem e saudável, menor o prêmio contratado, e essa condição fica travada por anos. Esperar só encarece o seguro no futuro.' },
  { ramo: "vida", category: "Conceitos", title: "Implicação financeira para a família (SPIN)", text: 'Situação: quem depende financeiramente de você hoje? Problema: existe algum plano se sua renda parar de repente? Implicação: sem proteção, a família pode enfrentar dívidas e queda brusca de padrão de vida. Necessidade: um seguro de vida garante essa segurança financeira imediata.' },
  { ramo: "vida", category: "Fechamento", title: "Fechamento com cobertura por invalidez", text: 'Posso incluir cobertura por invalidez e doenças graves com um acréscimo pequeno no prêmio. Essa proposta é válida até [data] — vamos garantir essa proteção para sua família?' },
  // EQUIPAMENTOS EM GERAL
  { ramo: "equipamentos", category: "Abordagens", title: "Abordagem para maquinário/equipamentos", text: 'Olá [nome], os equipamentos do seu negócio (máquinas, geradores, ferramentas) estão protegidos contra quebra, incêndio ou roubo? Posso montar uma cotação personalizada.' },
  { ramo: "equipamentos", category: "Objeções", title: "Meus equipamentos ficam guardados, é seguro", text: 'Mesmo parados, equipamentos sofrem com incêndio, enchente ou furto. O seguro cobre a reposição total do bem, algo que dificilmente sai do caixa da empresa sem impacto.' },
  { ramo: "equipamentos", category: "Conceitos", title: "Problema e necessidade (SPIN)", text: 'Situação: quais equipamentos são essenciais para sua operação? Problema: já teve uma quebra ou perda que parou a produção? Implicação: cada equipamento parado gera atraso e custo de reposição emergencial. Necessidade: o seguro de equipamentos garante substituição rápida sem comprometer o caixa.' },
  { ramo: "equipamentos", category: "Fechamento", title: "Fechamento com cobertura de quebra de máquina", text: 'Incluí cobertura de quebra de máquina e riscos operacionais nessa proposta, com franquia baixa. Posso emitir a apólice ainda esta semana?' },
  // PATRIMONIAL
  { ramo: "patrimonial", category: "Abordagens", title: "Abordagem seguro patrimonial (empresas)", text: 'Olá [nome], o imóvel e os bens da sua empresa (estoque, móveis, estrutura) contam com alguma proteção contra incêndio, roubo ou desastres naturais? Posso te mostrar um plano patrimonial.' },
  { ramo: "patrimonial", category: "Objeções", title: "Já tenho seguro do prédio pela locação", text: 'Esse seguro geralmente cobre só a estrutura do imóvel, não o seu estoque, equipamentos e mobiliário. O seguro patrimonial empresarial cobre o conteúdo, que muitas vezes vale mais que o próprio imóvel.' },
  { ramo: "patrimonial", category: "Conceitos", title: "Implicação de risco patrimonial (SPIN)", text: 'Situação: qual o valor aproximado do seu estoque e estrutura hoje? Problema: já teve prejuízo com incêndio, alagamento ou roubo? Implicação: sem cobertura, esse prejuízo sai direto do capital de giro da empresa. Necessidade: o seguro patrimonial protege o negócio para continuar operando após um sinistro.' },
  { ramo: "patrimonial", category: "Fechamento", title: "Fechamento com cobertura ampla", text: 'Montei uma proposta com cobertura de incêndio, roubo, danos elétricos e responsabilidade civil para sua empresa. Condição válida até [data] — posso emitir a apólice?' },
];

function ScriptsLibrary() {
  const [ramoFilter, setRamoFilter] = useState("all");
  const [filter, setFilter] = useState("all");
  const [copied, setCopied] = useState(null);
  const byRamo = ramoFilter === "all" ? SCRIPTS : SCRIPTS.filter(s => s.ramo === ramoFilter);
  const categories = ["all", ...new Set(byRamo.map(s => s.category))];
  const filtered = filter === "all" ? byRamo : byRamo.filter(s => s.category === filter);

  const copy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-muted-foreground">Ramo de Seguro</Label>
        <Select value={ramoFilter} onValueChange={v => { setRamoFilter(v); setFilter("all"); }}>
          <SelectTrigger className="bg-muted/50 max-w-xs mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os ramos</SelectItem>
            {RAMOS.map(r => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2 flex-wrap">
        {categories.map(c => (
          <button key={c} onClick={() => setFilter(c)} className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${filter === c ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}>
            {c === "all" ? "Todos" : c}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {filtered.map((s, i) => (
          <div key={i} className="bg-muted/20 border border-border rounded-xl p-4">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">{s.category}</span>
                <p className="text-sm font-semibold text-foreground">{s.title}</p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => copy(i, s.text)}>
                {copied === i ? <><Check className="h-3 w-3 mr-1" />Copiado!</> : <><Copy className="h-3 w-3 mr-1" />Copiar</>}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{s.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuickShare() {
  const [form, setForm] = useState({ client: "", product: "rural", premium: "", insurer: "" });
  const [copied, setCopied] = useState(false);

  const templates = {
    rural: `🌾 *Proposta de Seguro Rural*\n\nOlá *{client}*!\n\nSegue proposta personalizada para você:\n\n📋 *Produto:* Seguro Rural Multirrisco\n🏢 *Seguradora:* {insurer}\n💰 *Prêmio:* R$ {premium}\n✅ *Cobertura:* Granizo, Seca, Geada e outros\n\nValidade: 15 dias. Posso emitir hoje! 🚀`,
    equipment: `🚜 *Proposta de Seguro de Equipamentos*\n\nOlá *{client}*!\n\n📋 *Produto:* Seguro de Equipamentos Agrícolas\n🏢 *Seguradora:* {insurer}\n💰 *Prêmio:* R$ {premium}\n✅ *Cobertura:* Pivô, Tratores, Colhedoras\n\nProteja seu investimento! Entre em contato. 🤝`,
    auto: `🚗 *Proposta de Seguro Auto*\n\nOlá *{client}*!\n\n📋 *Produto:* Seguro Automóvel\n🏢 *Seguradora:* {insurer}\n💰 *Prêmio:* R$ {premium}\n✅ *Cobertura:* Colisão, Roubo/Furto, Terceiros (Danos Materiais e Corporais), Assistência 24h\n\nValidade: 15 dias. Posso emitir hoje! 🚀`,
    residencial: `🏠 *Proposta de Seguro Residencial*\n\nOlá *{client}*!\n\n📋 *Produto:* Seguro Residencial\n🏢 *Seguradora:* {insurer}\n💰 *Prêmio:* R$ {premium}\n✅ *Cobertura:* Incêndio/Explosão, Roubo e Furto Qualificado, Danos Elétricos, Vendaval, Responsabilidade Civil Familiar\n\nProteja seu lar! Entre em contato. 🤝`,
  };

  const generate = () => {
    const t = templates[form.product] || templates.rural;
    return t.replace(/{client}/g, form.client).replace(/{insurer}/g, form.insurer).replace(/{premium}/g, form.premium);
  };

  const copy = () => { navigator.clipboard.writeText(generate()); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Dados da Proposta</h3>
        <div>
          <Label className="text-xs">Nome do Cliente</Label>
          <Input value={form.client} onChange={e => setForm(f => ({ ...f, client: e.target.value }))} className="bg-muted/50" placeholder="João da Silva" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Produto</Label>
            <Select value={form.product} onValueChange={v => setForm(f => ({ ...f, product: v }))}>
              <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="rural">Seguro Rural</SelectItem>
                <SelectItem value="equipment">Equipamentos</SelectItem>
                <SelectItem value="auto">Auto</SelectItem>
                <SelectItem value="residencial">Residencial</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Seguradora</Label>
            <Input value={form.insurer} onChange={e => setForm(f => ({ ...f, insurer: e.target.value }))} className="bg-muted/50" placeholder="Allianz" />
          </div>
        </div>
        <div>
          <Label className="text-xs">Prêmio (R$)</Label>
          <Input value={form.premium} onChange={e => setForm(f => ({ ...f, premium: e.target.value }))} className="bg-muted/50" placeholder="1.200,00" />
        </div>
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Mensagem Gerada</h3>
        <Textarea value={generate()} readOnly rows={10} className="bg-muted/30 text-xs font-mono" />
        <Button onClick={copy} className={`w-full ${copied ? "bg-secondary" : "bg-primary"} text-white`}>
          {copied ? <><Check className="h-4 w-4 mr-2" />Copiado!</> : <><Copy className="h-4 w-4 mr-2" />Copiar Mensagem</>}
        </Button>
      </div>
    </div>
  );
}

export default function Tools() {
  const { userRole } = useOutletContext();
  const [activeTab, setActiveTab] = useState("scripts");
  const tabs = userRole === "master"
    ? [...TABS, { id: "presentation", label: "Modelo de Apresentação", icon: BookOpen }, { id: "propostatemplates", label: "Modelos por Ramo", icon: Layers }, { id: "reports", label: "Relatórios", icon: Mail }, { id: "security", label: "Segurança", icon: ShieldCheck }, { id: "audit", label: "Histórico", icon: History }, { id: "exclusions", label: "Exclusões", icon: Trash2 }, { id: "backups", label: "Backups do Banco", icon: Database }]
    : TABS;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Ferramentas Comerciais</h1>
        <p className="text-sm text-muted-foreground mt-1">Recursos para acelerar suas vendas</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-all ${activeTab === t.id ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
              <Icon className="h-4 w-4" />{t.label}
            </button>
          );
        })}
      </div>

      <div className={["security", "audit", "exclusions", "presentation", "propostatemplates", "reports", "backups"].includes(activeTab) ? "" : "bg-card border border-border rounded-xl p-6"}>
        {activeTab === "scripts" && <ScriptsLibrary />}
        {activeTab === "quickshare" && <QuickShare />}
        {activeTab === "presentation" && <PresentationTemplateSettings />}
        {activeTab === "propostatemplates" && <PropostaTemplateManager />}
        {activeTab === "reports" && <ReportDispatcher />}
        {activeTab === "security" && <MasterPasswordSettings />}
        {activeTab === "audit" && <AuditLogPanel />}
        {activeTab === "exclusions" && <ExclusionLogPanel />}
        {activeTab === "backups" && <BackupsPanel />}
      </div>
    </div>
  );
}