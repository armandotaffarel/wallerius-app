import { useState } from "react";
import { Check, ClipboardCheck, MapPin, ShieldCheck, MessageSquare, FileText, ListChecks, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

// 06 — Guia de campo e plano de início. Roteiros e critérios estáticos para
// desenvolver a operação presencial. Apoio técnico do operacional em estado local.
const WEEKS = [
  { n: "SEMANA 1", title: "Preparar e fazer as primeiras visitas", items: [
    { t: "Testar o CRM e os canais com o operacional", d: "Cadastrar um prospect de teste real autorizado, localizar a ficha, agendar uma atividade e confirmar quem atende às dúvidas técnicas." },
    { t: "Treinar equipamentos e veículos com dois casos", d: "Simular um trator sem seguro e uma caminhonete com renovação próxima. Preencher os dados e explicar o que precisa de validação técnica." },
    { t: "Selecionar as primeiras 20 contas", d: "Organizar relacionamentos, indicações e propriedades com acesso ao decisor. Agrupar por localização e registrar o motivo da visita." },
    { t: "Preparar a primeira rota", d: "Confirmar quem recebe, horário, localização e objetivo. Reservar tempo de deslocamento. A meta inicial é de duas visitas por dia de campo." },
    { t: "Revisar as primeiras visitas com o tutor", d: "Usar apoio presencial quando disponível ou revisar cada caso com o operacional. Registrar uma dúvida e um aprendizado por visita inicial." },
  ]},
  { n: "SEMANA 2", title: "Executar, coletar e calibrar", items: [
    { t: "Executar a rotina de campo", d: "Referência provisória: quatro dias de campo, com duas a três visitas por dia. Ajustar à distância e à duração das conversas." },
    { t: "Conduzir a primeira coleta completa", d: "Reunir os dados de um equipamento ou a apólice de renovação, encaminhar ao operacional e obter confirmação das pendências e do prazo." },
    { t: "Realizar a revisão do dia 15", d: "Comparar visitas planejadas, realizadas e conversas com decisores. Identificar o gargalo e revisar a meta com a gestão." },
  ]},
  { n: "SEMANA 3", title: "Desenvolver e apresentar", items: [
    { t: "Apresentar as propostas com apoio", d: "Conferir com o técnico: seguradora, coberturas, limites, franquias, prêmio, pagamento e vigência. Combinar uma data de retorno." },
    { t: "Trabalhar objeções reais", d: "Registrar a objeção com as palavras do cliente e encaminhar dúvidas técnicas antes de prometer ajustes." },
  ]},
  { n: "SEMANA 4", title: "Consolidar e decidir os ajustes", items: [
    { t: "Revisar o funil e os vencimentos", d: "Atualizar a próxima ação das oportunidades, registrar perdas com motivo e programar a retomada de renovações futuras." },
    { t: "Fazer a revisão do primeiro mês", d: "Avaliar execução, aprendizado, oportunidades e vendas. Definir o foco do mês seguinte e os ajustes na atuação do operacional." },
  ]},
];

const GUIDE_CARDS = [
  { n: 1, icon: MapPin, title: "Escolher o público e montar a rota", intro: "Priorize a chance de conversar com a pessoa certa e identificar uma necessidade concreta.",
    bullets: [
      "Começar por relacionamentos profissionais que possam ser usados legitimamente e por indicações de parceiros.",
      "Priorizar equipamento sem seguro, aquisição recente ou apólice com vencimento nos próximos 60 dias.",
      "Agrupar propriedades próximas, confirmar o acesso e evitar deslocamentos sem responsável ou objetivo definido.",
    ], saida: "Rota com contas, contato, endereço, horário e objetivo de cada visita." },
  { n: 2, icon: Users, title: "Preparar a conversa", intro: "Antes de sair, saiba o que quer descobrir. A primeira visita não exige uma cotação pronta.",
    bullets: [
      "Quem é a pessoa que vai receber? Ela decide ou pode apresentar ao decisor?",
      "O que já sabemos sobre a produção, equipamentos e relacionamento com a corretora?",
      "Qual oportunidade motivou a visita e qual pergunta precisamos esclarecer?",
    ], saida: "Objetivo escrito no agendamento e uma apresentação curta da Wallerius Agro." },
  { n: 3, icon: ShieldCheck, title: "Diagnosticar a operação e os seguros", intro: "Faça perguntas e escute. A coleta deve acompanhar o interesse e a disponibilidade do cliente.",
    bullets: [
      "Quais máquinas e veículos são mais importantes para a operação? Há algum equipamento recém-adquirido?",
      "O que já tem seguro? Qual seguradora e quando vencem as apólices?",
      "Houve alguma dificuldade com cobertura, atendimento ou sinistro?",
      "Existem bens financiados, cedidos a terceiros ou operando próximos de água?",
      "Quem participa da contratação? O que vocês levam em conta na escolha do seguro?",
    ], saida: "Ficha com necessidades, decisor, situação dos seguros e vencimentos conhecidos." },
  { n: 4, icon: MessageSquare, title: "Transformar interesse em um compromisso", intro: "O próximo passo precisa ser aceito pelo cliente e ter data.",
    bullets: [
      "Qual equipamento ou apólice faz mais sentido avaliarmos primeiro?",
      "Podemos receber a apólice atual ou os dados desse bem para a análise?",
      "Quem vai enviar e até quando? Em qual data posso retornar?",
      "Se o momento for futuro, quando será adequado retomar a conversa?",
    ], saida: "Ação, responsável e data registrados na ficha. 'Vou pensar' precisa de uma pergunta de continuidade." },
  { n: 5, icon: FileText, title: "Fazer a passagem para o operacional", intro: "O vendedor mantém a relação com o cliente; o operacional valida a parte técnica.",
    bullets: [
      "Enviar a ficha ou apólice com os dados conhecidos e os pontos de atenção.",
      "Identificar o responsável técnico e confirmar recebimento.",
      "Pedir uma lista consolidada de pendências e um prazo de devolutiva.",
      "Atualizar o cliente quando a previsão mudar e escalar bloqueios à gestão.",
    ], saida: "Pendências e prazo de devolutiva registrados no processo." },
  { n: 6, icon: ClipboardCheck, title: "Apresentar e acompanhar a proposta", intro: "Apresente somente as condições validadas pelo operacional e pela seguradora.",
    bullets: [
      "Conferir coberturas, limites, franquias, prêmio, pagamento e previsão de vigência.",
      "Perguntar o que o cliente entendeu, o que precisa ajustar e quem mais decide.",
      "Registrar a objeção com as palavras do cliente e encaminhar dúvidas técnicas.",
      "Combinar retorno para decisão; registrar o motivo quando houver perda.",
    ], saida: "Decisão registrada com próximo passo ou motivo de perda." },
];

const CADENCIA = [
  { t: "Sem acesso ao decisor", d: "Confirmar quem decide e pedir uma apresentação. Nova tentativa em dois dias úteis; depois, em cinco dias úteis. Sem retorno, revisar a conta e a data de retomada." },
  { t: "Documentos prometidos", d: "Retornar na data combinada. Após duas cobranças sem envio, reavaliar o interesse e combinar uma ação viável." },
  { t: "Proposta apresentada", d: "Marcar a decisão na apresentação. Sem data: em dois dias úteis, esclarecer dúvidas; em cinco, tratar a decisão; em dez, definir continuidade ou registrar ausência de retorno." },
  { t: "Renovação futura", d: "Registrar o vencimento e programar o início da conversa com antecedência, usando 60 dias como referência inicial. A data acordada com o cliente prevalece." },
];

const CRITERIOS = [
  { n: 1, l: "A prospectar", d: "Conta identificada, com perfil, contato disponível e motivo para a abordagem." },
  { n: 2, l: "Contato iniciado", d: "Tentativa ou primeiro contato registrado. Identificar quem decide e como acessar essa pessoa." },
  { n: 3, l: "Qualificação", d: "Necessidade e perfil confirmados. Decisor identificado e acesso em construção." },
  { n: 4, l: "Dados em coleta", d: "Bens, apólices e dados solicitados ao cliente. Pendências rastreáveis." },
  { n: 5, l: "Cotação no operacional", d: "Processo encaminhado ao operacional, com responsável técnico e prazo de devolutiva." },
  { n: 6, l: "Proposta apresentada", d: "Condições validadas apresentadas ao cliente, com retorno combinado." },
  { n: 7, l: "Decisão", d: "Cliente avaliando a proposta. Objeção registrada e retorno de decisão agendado." },
  { n: 8, l: "Ganho", d: "Negócio efetivado e apólice emitida, ou fechamento registrado." },
  { n: 9, l: "Perdido", d: "Negócio encerrado com motivo de perda registrado." },
];

export default function GuiaPlanoTab({ onBackToOverview }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("plano");
  const [done, setDone] = useState({});
  const [apoio, setApoio] = useState({ responsavel: "", canal: "", inicio: "" });

  const toggle = (key) => setDone((d) => ({ ...d, [key]: !d[key] }));
  const salvarApoio = () => toast({ title: "Referência salva", description: "Apoio técnico guardado para esta sessão." });
  const totalDone = Object.values(done).filter(Boolean).length;
  const totalItems = WEEKS.reduce((n, w) => n + w.items.length, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 mb-1">06</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Guia de campo e plano de início</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Roteiros e critérios para desenvolver a operação presencial.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-primary hover:underline shrink-0">Visão geral ↗</button>
      </div>

      <div className="flex gap-2 border-b border-border">
        {[
          { id: "plano", label: "Plano dos primeiros 30 dias", icon: ListChecks },
          { id: "visitas", label: "Guia de visitas", icon: MapPin },
          { id: "criterios", label: "Critérios do funil", icon: ShieldCheck },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 -mb-px ${tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "plano" && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
          <div className="space-y-5">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
              <p className="text-[11px] uppercase tracking-wider text-primary/80">Do aprendizado à execução</p>
              <h3 className="font-heading font-semibold text-foreground mt-1">Uma rotina para ganhar musculatura comercial.</h3>
              <p className="text-sm text-muted-foreground mt-2">Proposta de implantação. As metas iniciais são referências de piloto: devem ser revisadas no dia 15 conforme as rotas e a capacidade real de atendimento.</p>
              <p className="text-xs text-foreground mt-3 font-medium">{totalDone} / {totalItems} etapas concluídas</p>
            </div>
            {WEEKS.map((w) => {
              const wDone = w.items.filter((_, i) => done[`${w.n}-${i}`]).length;
              return (
                <div key={w.n} className="rounded-xl border border-border bg-card p-5 shadow-soft">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{w.n}</p>
                      <h4 className="font-heading font-semibold text-foreground">{w.title}</h4>
                    </div>
                    <span className="text-xs rounded-full bg-muted px-2 py-0.5">{wDone}/{w.items.length}</span>
                  </div>
                  <ul className="space-y-3">
                    {w.items.map((it, i) => {
                      const key = `${w.n}-${i}`;
                      return (
                        <li key={key} className="flex items-start gap-3">
                          <button onClick={() => toggle(key)} className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${done[key] ? "bg-primary border-primary text-primary-foreground" : "border-border"}`}>
                            {done[key] && <Check className="h-3.5 w-3.5" />}
                          </button>
                          <div>
                            <p className="text-sm font-medium text-foreground">{it.t}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{it.d}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
          <aside className="space-y-5">
            <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
              <h4 className="font-heading font-semibold text-foreground">O que conta como execução</h4>
              <ul className="mt-3 space-y-3 text-sm">
                <li><p className="font-medium text-foreground">Visita presencial realizada</p><p className="text-xs text-muted-foreground">Houve encontro e interação comercial. Passagem na propriedade sem reunião é tentativa.</p></li>
                <li><p className="font-medium text-foreground">Conversa com decisor</p><p className="text-xs text-muted-foreground">Houve contato com quem decide ou participa da contratação. Registre no relatório da visita.</p></li>
                <li><p className="font-medium text-foreground">Oportunidade qualificada</p><p className="text-xs text-muted-foreground">Existe bem ou risco, necessidade, decisor e próximo passo identificado.</p></li>
                <li><p className="font-medium text-foreground">Continuidade</p><p className="text-xs text-muted-foreground">Retornos executados e oportunidades ativas com próxima ação e data.</p></li>
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-3">
              <h4 className="font-heading font-semibold text-foreground">Apoio técnico da equipe</h4>
              <p className="text-xs text-muted-foreground">Defina quem atende as dúvidas e cotações antes de iniciar a rota.</p>
              <div>
                <label className="text-xs text-muted-foreground">Responsável técnico</label>
                <input value={apoio.responsavel} onChange={(e) => setApoio({ ...apoio, responsavel: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-transparent px-2 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Telefone / canal</label>
                <input value={apoio.canal} onChange={(e) => setApoio({ ...apoio, canal: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-transparent px-2 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Data de início do plano</label>
                <input type="date" value={apoio.inicio} onChange={(e) => setApoio({ ...apoio, inicio: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-transparent px-2 py-1.5 text-sm" />
              </div>
              <Button onClick={salvarApoio} size="sm" className="w-full">Salvar referência</Button>
            </div>
          </aside>
        </div>
      )}

      {tab === "visitas" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GUIDE_CARDS.map((c) => (
              <div key={c.n} className="rounded-xl border border-border bg-card p-6 shadow-soft">
                <div className="flex items-center gap-3 mb-3">
                  <span className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <c.icon className="h-5 w-5 text-primary" />
                  </span>
                  <h4 className="font-heading font-semibold text-foreground text-lg">{c.n}. {c.title}</h4>
                </div>
                <p className="text-sm text-muted-foreground mb-4">{c.intro}</p>
                <ul className="space-y-2.5 text-sm text-muted-foreground list-disc pl-5 mb-4">
                  {c.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
                <div className="rounded-lg bg-slate-100 p-3 flex items-start gap-2">
                  <Check className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">Saída esperada</p>
                    <p className="text-sm text-foreground mt-0.5">{c.saida}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
            <h4 className="font-heading font-semibold text-foreground">Cadência quando o cliente não combinou outra data</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
              {CADENCIA.map((c) => (
                <div key={c.t}>
                  <p className="text-sm font-medium text-foreground">{c.t}</p>
                  <p className="text-xs text-muted-foreground mt-1">{c.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Evidência para avançar</p>
            <h4 className="font-heading font-semibold text-foreground mt-1">O funil precisa mostrar fatos.</h4>
            <ol className="mt-3 space-y-2">
              {CRITERIOS.map((c) => (
                <li key={c.n} className="flex items-start gap-3">
                  <span className="mt-0.5 h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-foreground shrink-0">{c.n}</span>
                  <div><p className="text-sm font-medium text-foreground">{c.l}</p><p className="text-xs text-muted-foreground">{c.d}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {tab === "criterios" && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
          <h4 className="font-heading font-semibold text-foreground mb-3">Critérios para avançar de etapa</h4>
          <ol className="space-y-3">
            {CRITERIOS.map((c) => (
              <li key={c.n} className="flex items-start gap-3 border-b border-border/60 pb-3 last:border-0">
                <span className="mt-0.5 h-7 w-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold shrink-0">{c.n}</span>
                <div><p className="text-sm font-semibold text-foreground">{c.l}</p><p className="text-xs text-muted-foreground mt-0.5">{c.d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}