import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { BookOpen, MessageSquare, Copy, Check, ShieldCheck, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import MasterPasswordSettings from "@/components/tools/MasterPasswordSettings";
import AuditLogPanel from "@/components/tools/AuditLogPanel";

const TABS = [
  { id: "scripts", label: "Biblioteca de Scripts", icon: BookOpen },
  { id: "quickshare", label: "Quick Share WhatsApp", icon: MessageSquare },
];

const SCRIPTS = [
  { category: "Objeções", title: "Tenho PROAGRO, não preciso de seguro", text: 'O PROAGRO cobre apenas custeio e tem burocracia. O seguro privado garante indenização mais rápida, cobre equipamentos, e você pode escolher o nível de cobertura. São produtos complementares.' },
  { category: "Objeções", title: "É caro demais para minha safra", text: 'Entendo sua preocupação. Mas vamos calcular: com [X] hectares de soja a R$ [Y]/sc, uma frustração de 30% seria prejuízo de R$ [Z]. O seguro custa 3-5% disso. O custo de NÃO ter é muito maior.' },
  { category: "Abordagens", title: "Abordagem para dono de pivô novo", text: 'Você acabou de investir R$ [valor] no pivô. Esse equipamento trabalha 24h por dia na lavoura. O seguro de equipamentos agrícolas protege esse ativo com franquia mínima. Posso te mostrar em 5 minutos?' },
  { category: "Abordagens", title: "Primeiro contato via WhatsApp", text: 'Olá [nome], aqui é [vendedor] da [revenda]. Trabalho com seguros rurais e equipamentos agrícolas. Notei que você tem pivô em [cidade] — já pensou em proteger a lavoura dessa safra? Posso te apresentar uma cotação sem compromisso?' },
  { category: "Fechamento", title: "Urgência de prazo de plantio", text: 'A cotação rural tem um prazo: após o início do plantio, muitas seguradoras não aceitam novas apólices. Para garantir cobertura essa safra, preciso das informações ainda esta semana.' },
  { category: "Conceitos", title: "Explicando o PSR (Subvenção)", text: 'O governo federal paga 40% do seu prêmio de seguro rural através do PSR. Isso significa que em uma apólice de R$ 5.000, você paga apenas R$ 3.000 — os outros R$ 2.000 o governo subsidia.' },
];

function ScriptsLibrary() {
  const [filter, setFilter] = useState("all");
  const [copied, setCopied] = useState(null);
  const categories = ["all", ...new Set(SCRIPTS.map(s => s.category))];
  const filtered = filter === "all" ? SCRIPTS : SCRIPTS.filter(s => s.category === filter);

  const copy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-4">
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
    ? [...TABS, { id: "security", label: "Segurança", icon: ShieldCheck }, { id: "audit", label: "Histórico", icon: History }]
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

      <div className={activeTab === "security" || activeTab === "audit" ? "" : "bg-card border border-border rounded-xl p-6"}>
        {activeTab === "scripts" && <ScriptsLibrary />}
        {activeTab === "quickshare" && <QuickShare />}
        {activeTab === "security" && <MasterPasswordSettings />}
        {activeTab === "audit" && <AuditLogPanel />}
      </div>
    </div>
  );
}