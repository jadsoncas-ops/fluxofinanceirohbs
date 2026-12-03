import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {
  MessageCircle, Check, Wallet, CheckCircle2,
  Layers, FileStack, Handshake, Landmark, Users, ScrollText, PiggyBank, Info, ChevronRight, type LucideIcon,
  Bot, BotMessageSquare, Cpu, CalendarDays,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useShell } from '@/hooks/use-shell';
import { getAccounts, getProcesses, getClients, getTasks, getPropostas, getContratos, getDocuments, getCompanyConfig, getHistorico, updateClient, updateProcess, registrarEvento } from '@/lib/storage';
import { computeAttentionItems, AttentionItem, AttentionTipo, toggleLembreteCobranca } from '@/lib/attention';
import { computeFunilComercial } from '@/lib/comercial/funil';
import { computeReserva } from '@/lib/reserva';
import { entradasNoMes, saidasNoMes, totalAReceber, totalAPagar, dataEfetiva } from '@/lib/financials';
import { linkWhatsApp } from '@/lib/mensagens';
import { TrabalhoEtapa, HistoricoModulo } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { KpiCard } from '@/components/KpiCard';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { toast } from 'sonner';

const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const WEEKDAYS_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const STAGE_ORDER: TrabalhoEtapa[] = ['Aguardando cliente', 'Elaboração', 'Tramitando prefeitura', 'Tramitando cartório', 'Pendência/Exigência', 'Concluído'];
const STAGE_LABEL_CURTO: Record<TrabalhoEtapa, string> = {
  'Aguardando cliente': 'aguardando cliente', 'Elaboração': 'elaboração', 'Tramitando prefeitura': 'tramitando prefeitura',
  'Tramitando cartório': 'tramitando cartório', 'Pendência/Exigência': 'pendência/exigência', 'Concluído': 'concluído',
};
// Aproximação visual de "quanto falta" pra barra de progresso de "Projetos em andamento" — não é
// uma métrica nova de negócio, só mapeia a etapa (já existente em STAGE_ORDER) pra um percentual
// aproximado. "Pendência/Exigência" fica no mesmo patamar de "tramitando" porque é um bloqueio,
// não um avanço de etapa.
const STAGE_PROGRESS: Record<TrabalhoEtapa, number> = {
  'Aguardando cliente': 10, 'Elaboração': 40, 'Tramitando prefeitura': 65,
  'Tramitando cartório': 80, 'Pendência/Exigência': 70, 'Concluído': 100,
};
const CHART_PERIODS = [3, 6, 12] as const;
const DONUT_COLORS = ['hsl(var(--success))', 'hsl(var(--accent))', 'hsl(var(--warning))', 'hsl(var(--primary))', 'hsl(var(--muted-foreground-3))'];

const MODULO_ICON: Record<HistoricoModulo, { icon: LucideIcon; tone: string }> = {
  Financeiro: { icon: Landmark, tone: 'text-success' },
  Trabalhos: { icon: Layers, tone: 'text-accent' },
  'Produção Técnica': { icon: FileStack, tone: 'text-accent' },
  Clientes: { icon: Users, tone: 'text-accent' },
  Comercial: { icon: Handshake, tone: 'text-accent' },
  Cartório: { icon: ScrollText, tone: 'text-warning' },
};

function fmtMoney(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}
function fmtMoneyFull(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}
function dataPorExtenso() {
  const d = new Date();
  return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} de ${d.toLocaleDateString('pt-BR', { month: 'long' })}`;
}
function tempoRelativo(ts: number) {
  const diffH = (Date.now() - ts) / 3600000;
  if (diffH < 1) return 'há poucos minutos';
  if (diffH < 24) return `há ${Math.round(diffH)}h`;
  const diffD = Math.round(diffH / 24);
  if (diffD === 1) return 'ontem';
  if (diffD < 7) return `há ${diffD}d`;
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}
function dataCurta(d: string) {
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
}
function plural(n: number, sing: string, plur: string) {
  return n === 1 ? sing : plur;
}

const TIPO_LABEL: Record<AttentionTipo, string> = { Cobranca: 'Cobrança', Cartorio: 'Cartório', Orgao: 'Órgão', Pendencia: 'Pendência' };
const TIPO_TAG: Record<AttentionTipo, string> = { Cobranca: 'bg-destructive-soft text-destructive', Cartorio: 'bg-accent-soft text-accent', Orgao: 'bg-warning-soft text-warning', Pendencia: 'bg-neutral-soft text-mute-2' };
const TRABALHO_STATUS_TONE: Record<string, BadgeTone> = { Atrasado: 'destructive', Atenção: 'warning', 'Em andamento': 'accent' };
const CEREBRO_TONE: Record<'success' | 'accent' | 'warning' | 'primary', { icon: string; fill: string }> = {
  success: { icon: 'text-success bg-success-soft', fill: 'bg-success' },
  accent: { icon: 'text-accent bg-accent-soft', fill: 'bg-accent' },
  warning: { icon: 'text-warning bg-warning-soft', fill: 'bg-warning' },
  primary: { icon: 'text-primary bg-primary/10', fill: 'bg-primary' },
};

/** Dashboard — "centro de comando" HBS 2.3. Tela única, sem rolagem vertical em telas ≥ lg (ver
 *  AppShell.tsx — a `<main>` vira flex+overflow-hidden só pra esta rota). Pra isso, Movimentações
 *  recentes e Agenda (que já têm página própria em /caixa/receitas e /agenda) saíram desta tela, e
 *  Atividade recente/Saúde do escritório/Trabalhos por etapa/Reserva + a Fila completa viraram
 *  diálogos abertos por um link — nada foi apagado, só deixou de competir por espaço na tela
 *  principal. Financeiro (financials.ts), atenção (attention.ts) e funil comercial
 *  (comercial/funil.ts) continuam sendo a mesma fonte de verdade das outras telas. */
export default function DashboardPage() {
  const shell = useShell();
  const navigate = useNavigate();
  const { allTransactions: transactions } = shell;
  const [lembrete, setLembrete] = useState<{ clienteId?: string; clienteNome: string; telefone: { ddd: string; numero: string }; mensagem: string } | null>(null);
  const [mensagemEditada, setMensagemEditada] = useState('');
  const [filtro, setFiltro] = useState<'tudo' | AttentionTipo>('tudo');
  const [telefoneInlineId, setTelefoneInlineId] = useState<string | null>(null);
  const [telefoneDdd, setTelefoneDdd] = useState('');
  const [telefoneNumero, setTelefoneNumero] = useState('');
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [chartMeses, setChartMeses] = useState<(typeof CHART_PERIODS)[number]>(6);
  const [filaOpen, setFilaOpen] = useState(false);
  const [detalhesOpen, setDetalhesOpen] = useState(false);
  // HBS 2.1 — cartão de primeiros passos: só aparece pra quem ainda não tem cliente ou trabalho
  // real, e some sozinho (ou se a pessoa fechar) sem voltar depois. Não é onboarding obrigatório.
  const [passosFechados, setPassosFechados] = useState(() => {
    try { return localStorage.getItem('hbs_primeiros_passos_fechado') === '1'; } catch { return false; }
  });

  const {
    attention, cashflow, etapasResumo, saudeEscritorio, reserva,
    statusGeral, kpisHero, atencaoTop, trabalhosAtencao, atividadeRecente,
    clientCount, trabalhoCount, servicosMes, funilComercial, resumoEmpresa, cerebroAgentes,
  } = useMemo(() => {
    const accounts = getAccounts();
    const processes = getProcesses();
    const clients = getClients();
    const tasks = getTasks();
    const today = new Date().toISOString().slice(0, 10);
    const em7Str = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const now = new Date();
    const reserva = computeReserva(accounts, getCompanyConfig().contaReservaId);

    const saldoDisponivel = accounts.filter(a => a.ativo).reduce((s, a) => s + a.saldo, 0);
    const aReceberTx = transactions.filter(t => (t.tipo === 'Entrada' || t.tipo === 'A Receber') && t.status !== 'Concluído');
    const aPagarTx = transactions.filter(t => (t.tipo === 'Saída' || t.tipo === 'A Pagar') && t.status !== 'Concluído');
    const aReceber = totalAReceber(transactions);
    const aPagar = totalAPagar(transactions);
    const aReceberAtrasado = aReceberTx.filter(t => t.data < today).reduce((s, t) => s + t.valor, 0);

    // Contagens pro subtexto dos KPIs (mesma classificação vencido/próximos-7-dias já usada em
    // A Receber/A Pagar — não é regra nova, só conta quantos itens caem em cada balde).
    const aReceberVencidosN = aReceberTx.filter(t => t.data < today).length;
    const aReceberProx7N = aReceberTx.filter(t => t.data >= today && t.data <= em7Str).length;
    const aPagarVencidosN = aPagarTx.filter(t => t.data < today).length;
    const aPagarProx7N = aPagarTx.filter(t => t.data >= today && t.data <= em7Str).length;

    const entradasMes = entradasNoMes(transactions, now.getFullYear(), now.getMonth());
    const saidasMes = saidasNoMes(transactions, now.getFullYear(), now.getMonth());
    const resultadoMes = entradasMes - saidasMes;

    // % vs mês anterior — mesma função (entradasNoMes), só comparando com o mês -1.
    const mesAnterior = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const entradasMesAnterior = entradasNoMes(transactions, mesAnterior.getFullYear(), mesAnterior.getMonth());
    const variacaoFaturamento = entradasMesAnterior > 0
      ? Math.round(((entradasMes - entradasMesAnterior) / entradasMesAnterior) * 100)
      : (entradasMes > 0 ? 100 : 0);

    // "Serviços no mês" — mesmo critério de entradasNoMes (concluído, Entrada/A Receber, mês
    // atual), só que agrupado por categoria pra compor o donut em vez de somar tudo.
    const entradasMesTx = transactions.filter(t => {
      if (t.status !== 'Concluído' || (t.tipo !== 'Entrada' && t.tipo !== 'A Receber')) return false;
      const d = new Date(dataEfetiva(t) + 'T12:00:00');
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const porCategoria = new Map<string, number>();
    entradasMesTx.forEach(t => porCategoria.set(t.categoria || 'Outros', (porCategoria.get(t.categoria || 'Outros') || 0) + t.valor));
    const categoriasOrdenadas = Array.from(porCategoria.entries()).map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor);
    const servicosMes = categoriasOrdenadas.length > 5
      ? [...categoriasOrdenadas.slice(0, 4), { categoria: 'Outros', valor: categoriasOrdenadas.slice(4).reduce((s, c) => s + c.valor, 0) }]
      : categoriasOrdenadas;

    const trabalhosAtivos = processes.filter(p => !p.isArchived && (p.etapa || 'Elaboração') !== 'Concluído');
    const parados14d = trabalhosAtivos.filter(p => Date.now() - p.updatedAt > 14 * 86400000).length;

    const registrosComRegistro = processes.filter(p => !p.isArchived && p.registro);
    const prazosSete = registrosComRegistro.filter(p => {
      const r = p.registro!;
      const exigenciaProxima = (r.exigencias || []).some(e => e.status === 'Aberta' && e.prazo && e.prazo <= em7Str);
      const prenotacaoProxima = r.dataPrenotacao && !r.matricula && (r.prazoPrenotacaoDias ?? 30) - Math.round((Date.now() - new Date(r.dataPrenotacao + 'T12:00:00').getTime()) / 86400000) <= 7;
      return exigenciaProxima || prenotacaoProxima;
    }).length;

    const attention = computeAttentionItems(transactions, clients, tasks, processes, getPropostas());

    // Funil comercial — mesmo cálculo de ComercialPage.tsx (computeFunilComercial, lib compartilhada
    // desde a Fase 2 do redesign), só mostrando 4 dos 5 estágios reais aqui por espaço (sem
    // "Orçamentos") + a conversão já calculada. Nenhum estágio novo/fictício ("lead") foi criado.
    const { funil: funilCompleto, conversao: conversaoComercial } = computeFunilComercial(getPropostas(), getContratos());
    const funilComercial = {
      stages: [funilCompleto.stages[0], funilCompleto.stages[2], funilCompleto.stages[3], funilCompleto.stages[4]],
      maxQtd: funilCompleto.maxQtd,
      conversao: conversaoComercial,
    };

    // Resumo da empresa — 4 números reais e já existentes em outras telas (mesmo critério de
    // "tarefas pendentes" de RelatoriosPage.tsx), só reunidos aqui num único card.
    const resumoEmpresa = {
      clientesAtivos: clients.length,
      projetosAndamento: trabalhosAtivos.length,
      documentosGeradosMes: getDocuments().filter(d => {
        const dt = new Date(d.createdAt);
        return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
      }).length,
      tarefasPendentes: tasks.filter(t => t.status !== 'Concluída').length,
    };

    // Fluxo de caixa — mesmas funções da Visão Geral (entradasNoMes/saidasNoMes), só variando
    // quantos meses olhar pra trás (seletor 3/6/12 meses); nenhuma lógica financeira nova.
    const cashflow = Array.from({ length: chartMeses }).map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (chartMeses - 1) + i, 1);
      const receita = entradasNoMes(transactions, d.getFullYear(), d.getMonth());
      const despesa = saidasNoMes(transactions, d.getFullYear(), d.getMonth());
      return { mes: MONTHS_SHORT[d.getMonth()], receita, despesa };
    });

    // Resumo de etapas — só contagem, sem barra de progresso/gargalo (isso é papel do Kanban).
    const etapasResumo = STAGE_ORDER
      .map(etapa => ({ etapa, label: STAGE_LABEL_CURTO[etapa], count: trabalhosAtivos.filter(p => (p.etapa || 'Elaboração') === etapa).length }))
      .filter(e => e.count > 0);

    const inadimplenciaPct = aReceber > 0 ? Math.round((aReceberAtrasado / aReceber) * 1000) / 10 : 0;

    let nota = 100;
    const motivos: string[] = [];
    if (inadimplenciaPct > 0) { nota -= Math.min(40, inadimplenciaPct); motivos.push(`Inadimplência de ${inadimplenciaPct}%`); }
    if (parados14d > 0) { nota -= Math.min(30, parados14d * 10); motivos.push(`${parados14d} trabalho${parados14d > 1 ? 's' : ''} parado${parados14d > 1 ? 's' : ''} há mais de 14 dias`); }
    if (prazosSete > 0) { nota -= Math.min(20, prazosSete * 5); motivos.push(`${prazosSete} prazo${prazosSete > 1 ? 's' : ''} de cartório apertado${prazosSete > 1 ? 's' : ''}`); }
    nota = Math.max(0, Math.round(nota));
    const saudeEscritorio = {
      status: nota >= 80 ? 'Tudo sob controle' : nota >= 50 ? 'Atenção' : 'Situação crítica',
      tone: (nota >= 80 ? 'success' : nota >= 50 ? 'warning' : 'destructive') as 'success' | 'warning' | 'destructive',
      motivoPrincipal: motivos[0] || null,
    };

    const criticos = attention.filter(a => a.severity === 'critical').length;
    const avisos = attention.filter(a => a.severity === 'warning').length;
    const statusGeral = criticos > 0
      ? { tom: 'critical' as const, titulo: 'Atenção imediata', texto: `${criticos} situaç${criticos > 1 ? 'ões' : 'ão'} precisa${criticos > 1 ? 'm' : ''} ser resolvida${criticos > 1 ? 's' : ''} agora.` }
      : avisos > 0
        ? { tom: 'warning' as const, titulo: 'Atenção necessária', texto: `${attention.length} ponto${attention.length > 1 ? 's' : ''} precisa${attention.length > 1 ? 'm' : ''} da sua atenção hoje.` }
        : { tom: 'success' as const, titulo: 'Tudo sob controle', texto: 'Nenhuma pendência crítica no momento.' };

    // 5 indicadores principais numa linha só — saldo, a receber, a pagar, faturamento do mês e
    // resultado do mês. "Saldo projetado" saiu daqui (continua na Visão Geral) pra caber os 5 sem
    // estourar a linha.
    const kpisHero = [
      { label: 'Saldo disponível', value: saldoDisponivel, to: '/caixa/visao-geral', tone: saldoDisponivel < 0 ? 'destructive' as const : 'default' as const, subtext: 'Nas contas e caixa', highlight: true },
      { label: 'A receber', value: aReceber, to: '/caixa/cobranca', tone: 'accent' as const, subtext: `${aReceberVencidosN} vencido${plural(aReceberVencidosN, '', 's')} · ${aReceberProx7N} próx. 7 dias` },
      { label: 'A pagar', value: aPagar, to: '/caixa/apagar', tone: 'warning' as const, subtext: `${aPagarVencidosN} vencido${plural(aPagarVencidosN, '', 's')} · ${aPagarProx7N} próx. 7 dias` },
      { label: 'Faturamento (mês)', value: entradasMes, to: '/caixa/visao-geral', tone: 'success' as const, subtext: `${variacaoFaturamento >= 0 ? '↑' : '↓'} ${Math.abs(variacaoFaturamento)}% vs mês ant.` },
      { label: 'Resultado do mês', value: resultadoMes, to: '/caixa/visao-geral', tone: (resultadoMes >= 0 ? 'success' : 'destructive') as 'success' | 'destructive', subtext: 'Entradas − saídas' },
    ];

    const atencaoTop = attention.slice(0, 4);

    const trabalhosInfo = trabalhosAtivos.map(p => {
      const atrasado = !!p.prazo && p.prazo < today;
      const prazoProximo = !atrasado && !!p.prazo && p.prazo <= em7Str;
      const paradoDias = Math.round((Date.now() - p.updatedAt) / 86400000);
      const parado = !atrasado && !prazoProximo && paradoDias > 14;
      const status = atrasado ? 'Atrasado' : prazoProximo ? 'Atenção' : parado ? 'Atenção' : 'Em andamento';
      const prioridade = atrasado ? 0 : prazoProximo ? 1 : parado ? 2 : 3;
      const clienteNome = clients.find(c => c.id === p.clienteId)?.nome || 'Cliente';
      const etapa = p.etapa || 'Elaboração';
      return { id: p.id, nome: p.objeto || 'Trabalho', clienteNome, status, prazo: p.prazo, updatedAt: p.updatedAt, prioridade, progresso: STAGE_PROGRESS[etapa] };
    });
    let trabalhosAtencao = trabalhosInfo.filter(t => t.prioridade < 3).sort((a, b) => a.prioridade - b.prioridade || (a.prazo || '9999').localeCompare(b.prazo || '9999')).slice(0, 4);
    if (trabalhosAtencao.length < 3) {
      const extras = trabalhosInfo.filter(t => !trabalhosAtencao.includes(t)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4 - trabalhosAtencao.length);
      trabalhosAtencao = [...trabalhosAtencao, ...extras];
    }

    const atividadeRecente = getHistorico().slice(0, 5);

    // "O Cérebro HBS" (Início) — atividade e progresso de cada setor, só com números que já
    // existem em algum lugar do app (nada inventado): inadimplência (mesma de Saúde do
    // escritório), conversão do funil comercial (mesma de cima), % de trabalhos sem atraso/parado
    // e % de tarefas concluídas. Clicar abre o Assistente HBS com o pedido certo, como antes.
    const trabalhosEmDia = trabalhosInfo.filter(t => t.status === 'Em andamento').length;
    const tarefasConcluidas = tasks.filter(t => t.status === 'Concluída').length;
    const cerebroAgentes = [
      {
        nome: 'Financeiro', cor: 'success' as const, icon: Bot, pedido: 'Quero organizar meu financeiro',
        atividade: aReceberVencidosN > 0 ? `${aReceberVencidosN} cobrança${plural(aReceberVencidosN, '', 's')} vencida${plural(aReceberVencidosN, '', 's')}` : 'Nenhuma cobrança vencida',
        progresso: Math.max(0, Math.round(100 - inadimplenciaPct)),
      },
      {
        nome: 'Comercial', cor: 'accent' as const, icon: BotMessageSquare, pedido: 'Quero criar uma proposta',
        atividade: `${funilComercial.stages[0].qtd} proposta${plural(funilComercial.stages[0].qtd, '', 's')} no funil`,
        progresso: funilComercial.conversao ?? 0,
      },
      {
        nome: 'Operacional', cor: 'warning' as const, icon: Layers, pedido: 'Quero acompanhar meus trabalhos',
        atividade: parados14d > 0 ? `${parados14d} trabalho${plural(parados14d, '', 's')} parado${plural(parados14d, '', 's')} há +14d` : `${trabalhosAtivos.length} trabalho${plural(trabalhosAtivos.length, '', 's')} em dia`,
        progresso: trabalhosAtivos.length > 0 ? Math.round((trabalhosEmDia / trabalhosAtivos.length) * 100) : 100,
      },
      {
        nome: 'Agenda', cor: 'primary' as const, icon: CalendarDays, pedido: 'O que é urgente hoje?',
        atividade: resumoEmpresa.tarefasPendentes > 0 ? `${resumoEmpresa.tarefasPendentes} tarefa${plural(resumoEmpresa.tarefasPendentes, '', 's')} pendente${plural(resumoEmpresa.tarefasPendentes, '', 's')}` : 'Nenhuma tarefa pendente',
        progresso: tasks.length > 0 ? Math.round((tarefasConcluidas / tasks.length) * 100) : 100,
      },
    ];

    return {
      attention, cashflow, etapasResumo, saudeEscritorio, reserva,
      statusGeral, kpisHero, atencaoTop, trabalhosAtencao, atividadeRecente,
      servicosMes, funilComercial, resumoEmpresa, cerebroAgentes,
      // HBS 2.1 — só pra decidir se mostra o cartão de primeiros passos abaixo; não entra em
      // nenhum cálculo financeiro/KPI existente.
      clientCount: clients.length, trabalhoCount: processes.length,
    };
  }, [transactions, shell.refreshKey, chartMeses]);

  const tiposPresentes = Array.from(new Set(attention.map(a => a.tipo)));
  const filaVisivel = filtro === 'tudo' ? attention : attention.filter(a => a.tipo === filtro);

  function marcarCobrado(clienteId: string | undefined) {
    if (!clienteId) return;
    const client = getClients().find(c => c.id === clienteId);
    if (!client) return;
    updateClient(toggleLembreteCobranca(client));
  }

  function cumprirExigenciaInline(ref: { processId: string; exigenciaId: string }) {
    const trabalho = getProcesses().find(p => p.id === ref.processId);
    if (!trabalho?.registro) return;
    const atual = trabalho.registro.exigencias || [];
    const exigencia = atual.find(e => e.id === ref.exigenciaId);
    if (!exigencia) return;
    const atualizadas = atual.map(e => (e.id === ref.exigenciaId ? { ...e, status: 'Cumprida' as const, cumpridaEm: Date.now() } : e));
    updateProcess({ ...trabalho, registro: { ...trabalho.registro, exigencias: atualizadas } });
    registrarEvento({
      modulo: 'Cartório',
      texto: `Exigência cumprida — ${exigencia.descricao}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Exigência marcada como cumprida.');
    shell.refresh();
  }

  function abrirLembrete(a: AttentionItem) {
    if (!a.whatsapp) return;
    setLembrete({ ...a.whatsapp, clienteId: a.clienteIdParaLembrete });
    setMensagemEditada(a.whatsapp.mensagem);
  }

  function salvarTelefoneInline(clienteId: string) {
    if (!telefoneDdd.trim() || !telefoneNumero.trim()) { toast.error('Informe DDD e número.'); return; }
    const cliente = getClients().find(c => c.id === clienteId);
    if (!cliente) return;
    updateClient({ ...cliente, telefone: { ddd: telefoneDdd.replace(/\D/g, ''), numero: telefoneNumero.replace(/\D/g, '') } });
    toast.success('Telefone salvo.');
    setTelefoneInlineId(null);
    setTelefoneDdd('');
    setTelefoneNumero('');
    shell.refresh();
  }

  function atencaoItemAction(a: AttentionItem) {
    if (a.transactionId) { const tx = transactions.find(t => t.id === a.transactionId); if (tx) shell.openCompleteTransaction(tx); return; }
    if (a.exigenciaRef) { cumprirExigenciaInline(a.exigenciaRef); return; }
    navigate(a.to);
  }

  const SEVERITY_ROW = {
    critical: { wrap: 'bg-destructive-soft', dot: 'bg-destructive', titulo: 'text-destructive', btn: 'bg-destructive text-destructive-foreground' },
    warning: { wrap: 'bg-warning-soft', dot: 'bg-warning', titulo: 'text-warning', btn: 'bg-warning text-warning-foreground' },
    info: { wrap: 'bg-accent-soft', dot: 'bg-accent', titulo: 'text-accent', btn: 'bg-accent text-accent-foreground' },
  } as const;

  const SAUDE_DOT: Record<'success' | 'warning' | 'destructive', string> = {
    success: 'bg-success', warning: 'bg-warning', destructive: 'bg-destructive',
  };
  const SAUDE_TEXT: Record<'success' | 'warning' | 'destructive', string> = {
    success: 'text-success', warning: 'text-warning', destructive: 'text-destructive',
  };

  const mostrarPrimeirosPassos = !passosFechados && (clientCount === 0 || trabalhoCount === 0);
  function fecharPrimeirosPassos() {
    setPassosFechados(true);
    try { localStorage.setItem('hbs_primeiros_passos_fechado', '1'); } catch { /* modo privado, sem problema */ }
  }

  return (
    <div className="flex flex-col gap-2 animate-hbs-in">
      {mostrarPrimeirosPassos && (
        <div className="bg-accent-soft border border-accent/25 rounded-xl px-[18px] py-[15px] flex-none relative">
          <button onClick={fecharPrimeirosPassos} className="absolute top-2.5 right-3 text-mute-2 hover:text-foreground text-[11px] px-1.5 py-0.5 rounded transition-colors" aria-label="Fechar primeiros passos">✕</button>
          <div className="text-[12.5px] font-semibold text-accent">Primeiros passos</div>
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 mt-2 text-[12.5px]">
            <span className={cn('flex items-center gap-1.5', clientCount > 0 ? 'text-mute-2 line-through' : 'text-foreground font-medium')}>
              {clientCount > 0 ? <CheckCircle2 className="w-3.5 h-3.5 text-success flex-none" /> : <span className="w-3.5 h-3.5 rounded-full border-2 border-accent/40 flex-none" />}
              1. Cadastre seu primeiro cliente
            </span>
            <span className={cn('flex items-center gap-1.5', trabalhoCount > 0 ? 'text-mute-2 line-through' : clientCount > 0 ? 'text-foreground font-medium' : 'text-mute-3')}>
              {trabalhoCount > 0 ? <CheckCircle2 className="w-3.5 h-3.5 text-success flex-none" /> : <span className="w-3.5 h-3.5 rounded-full border-2 border-accent/40 flex-none" />}
              2. Crie um Trabalho para ele — o serviço técnico que a HBS presta
            </span>
            <span className="flex items-center gap-1.5 text-mute-3">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-accent/40 flex-none" />
              3. Acompanhe a execução, a produção técnica e o financeiro
            </span>
          </div>
        </div>
      )}

      {/* HERO — visão executiva, sem esconder os indicadores reais abaixo */}
      <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(120deg,hsl(var(--primary-hover)),hsl(var(--primary))_52%,hsl(var(--accent)))] text-primary-foreground px-5 py-3 lg:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 shadow-lg shadow-primary/15 flex-none">
        <div className="absolute -right-16 -top-24 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative min-w-0">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.14em] text-primary-foreground/65 font-semibold"><span className="w-2 h-2 rounded-full bg-success animate-pulse" /> Centro de comando HBS</div>
          <h1 className="text-[22px] font-semibold tracking-tight mt-1">{saudacao()}, Jádson.</h1>
          <p className="text-[12px] text-primary-foreground/75 mt-1 max-w-[420px]">Sua operação em uma visão. O sistema destaca o que precisa de decisão agora.</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2.5 lg:justify-end">
          <div className="rounded-xl bg-black/15 border border-white/10 px-3.5 py-2.5 min-w-[145px]"><div className="text-[10px] text-primary-foreground/65 uppercase tracking-wide">Status da operação</div><div className="flex items-center gap-1.5 text-[13px] font-semibold mt-1"><span className={cn('w-2 h-2 rounded-full', statusGeral.tom === 'critical' ? 'bg-destructive' : statusGeral.tom === 'warning' ? 'bg-warning' : 'bg-success')} />{statusGeral.titulo}</div></div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5 min-w-[145px]"><div className="text-[10px] text-primary-foreground/65 uppercase tracking-wide">Próxima atenção</div><div className="text-[11.5px] font-medium mt-1 truncate max-w-[145px]">{atencaoTop[0]?.title || 'Nenhuma pendência crítica'}</div></div>
          <div className="rounded-full bg-white/10 border border-white/15 pl-2 pr-3 py-1.5 flex items-center gap-1.5 flex-none">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
            <span className="text-[10.5px] font-semibold whitespace-nowrap">Cérebro HBS ativo 24h</span>
          </div>
          <span className="hidden xl:block text-[10px] text-primary-foreground/60 font-mono-hbs whitespace-nowrap">{dataPorExtenso()}</span>
        </div>
      </div>

      {/* 5 KPIs PRINCIPAIS — saldo, a receber, a pagar, faturamento do mês, resultado do mês */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-border border border-border rounded-xl overflow-hidden flex-none">
        {kpisHero.map(k => (
          <KpiCard key={k.label} label={k.label} value={fmtMoney(k.value)} tone={k.tone} subtext={k.subtext} highlight={k.highlight} onClick={() => navigate(k.to)} size="compact" />
        ))}
      </div>

      {/* ÁREA PRINCIPAL — 3 colunas proporcionais, preenchendo o espaço que sobra (lg: sem rolar) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 items-start">

        {/* COLUNA ESQUERDA — Funil comercial + Projetos em andamento */}
        <div className="flex flex-col gap-2">
          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex-none">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-[12.5px] font-semibold">Funil Comercial</div>
              {funilComercial.conversao !== null && (
                <div className="text-[10px] text-mute-2">Conversão <span className="font-mono-hbs text-foreground">{funilComercial.conversao}%</span></div>
              )}
            </div>
            <div className="flex flex-col gap-1.5 mt-1.5">
              {funilComercial.stages.map(s => (
                <div key={s.n}>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground truncate">{s.nome}</span>
                    <span className="flex items-baseline gap-1 flex-none">
                      <span className="font-mono-hbs text-foreground">{s.qtd}</span>
                      <span className="font-mono-hbs text-[10px] text-mute-2">{fmtMoney(s.valor)}</span>
                    </span>
                  </div>
                  <div className="h-[3px] rounded-full bg-bar-track mt-0.5 overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${(s.qtd / funilComercial.maxQtd) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => navigate('/comercial')} className="text-[10.5px] font-semibold text-primary mt-1.5">Ver Comercial →</button>
          </section>

          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex flex-col h-[155px] overflow-hidden">
            <div className="flex items-center justify-between flex-none">
              <div className="text-[12.5px] font-semibold">Projetos em andamento</div>
              <button onClick={() => navigate('/trabalhos')} className="text-[10.5px] font-semibold text-primary">Ver todos →</button>
            </div>
            {trabalhosAtencao.length === 0 ? (
              <div className="text-[11.5px] text-muted-foreground py-2">Nenhum trabalho ativo agora.</div>
            ) : (
              <div className="flex flex-col overflow-y-auto mt-0.5 max-h-[78px]">
                {trabalhosAtencao.map(t => (
                  <div key={t.id} onClick={() => navigate(`/trabalhos/${t.id}`)} className="flex flex-col gap-1 py-[6px] border-b border-3 last:border-b-0 cursor-pointer">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] leading-[1.25] truncate">{t.nome}</div>
                        <div className="text-[10px] text-mute-2 truncate">{t.clienteNome}</div>
                      </div>
                      <StatusBadge tone={TRABALHO_STATUS_TONE[t.status]} className="flex-none">{t.status}</StatusBadge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 h-1 rounded-full bg-surface-3 overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${t.progresso}%` }} />
                      </div>
                      <span className="font-mono-hbs text-[9.5px] text-mute-2 w-6 text-right flex-none">{t.progresso}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* COLUNA CENTRAL — Fluxo de caixa (tendência) + Serviços no mês */}
        <div className="flex flex-col gap-2">
          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex flex-col h-[155px]">
            <div className="flex items-center justify-between flex-wrap gap-1 flex-none">
              <div className="text-[12.5px] font-semibold">Fluxo de caixa</div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-2.5 text-[10px] text-mute-2">
                  <span className="flex items-center gap-1"><span className="w-[6px] h-[6px] rounded-full bg-success inline-block" />Entradas</span>
                  <span className="flex items-center gap-1"><span className="w-[6px] h-[6px] rounded-full bg-destructive inline-block" />Saídas</span>
                </span>
                <div className="flex gap-0.5 bg-surface-2 p-0.5 rounded-md border border-3">
                  {CHART_PERIODS.map(n => (
                    <button
                      key={n}
                      onClick={() => setChartMeses(n)}
                      className={cn('px-1.5 py-[2px] rounded text-[9.5px] font-medium transition-colors', chartMeses === n ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
                    >
                      {n}m
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex-1 min-h-0 -ml-3 mt-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashflow} margin={{ top: 4, right: 6, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="entradasFillDash" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="mes" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis hide domain={[0, 'dataMax']} />
                  <RechartsTooltip formatter={(value: number, name: string) => [fmtMoneyFull(value), name === 'receita' ? 'Entradas' : 'Saídas']} contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', fontSize: '11px' }} />
                  <Area type="monotone" dataKey="receita" stroke="hsl(var(--success))" strokeWidth={2} fill="url(#entradasFillDash)" />
                  <Area type="monotone" dataKey="despesa" stroke="hsl(var(--destructive))" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex flex-col h-[155px]">
            <div className="text-[12.5px] font-semibold flex-none">Serviços no mês</div>
            {servicosMes.length === 0 ? (
              <div className="flex-1 grid place-items-center text-[11px] text-muted-foreground">Nenhuma entrada concluída este mês.</div>
            ) : (
              <div className="flex items-center gap-2.5 flex-1 min-h-0">
                <div className="w-[72px] h-[72px] flex-none">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={servicosMes} dataKey="valor" nameKey="categoria" innerRadius={20} outerRadius={35} paddingAngle={2} strokeWidth={0}>
                        {servicosMes.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                      </Pie>
                      <RechartsTooltip formatter={(value: number) => fmtMoneyFull(value)} contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1 lg:overflow-y-auto lg:max-h-full">
                  {servicosMes.map((s, i) => {
                    const totalServicos = servicosMes.reduce((sum, x) => sum + x.valor, 0);
                    const pct = totalServicos > 0 ? Math.round((s.valor / totalServicos) * 100) : 0;
                    return (
                      <div key={s.categoria} className="flex items-center gap-1.5 text-[10.5px] min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                        <span className="truncate flex-1 text-muted-foreground">{s.categoria}</span>
                        <span className="font-mono-hbs text-foreground flex-none">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* COLUNA DIREITA — HBS IA + Pendências e alertas + Resumo empresarial */}
        <div className="flex flex-col gap-2">
          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2 flex items-center gap-2 flex-none">
            <div className="w-7 h-7 rounded-full bg-accent-soft text-accent grid place-items-center flex-none"><Bot className="w-3.5 h-3.5" /></div>
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-semibold leading-tight">HBS IA</div>
              <div className="text-[9.5px] text-mute-2 truncate">Seu assistente inteligente</div>
            </div>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('hbs:assistente', { detail: 'Olá! Como você pode me ajudar hoje?' }))}
              className="h-7 px-2.5 rounded-lg bg-accent text-accent-foreground text-[10.5px] font-semibold hover:opacity-90 transition-opacity flex items-center gap-1 flex-none"
            >
              <MessageCircle className="w-3 h-3" /> Conversar
            </button>
          </section>

          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex flex-col max-h-[185px]">
            <div className="flex items-baseline justify-between gap-2 flex-none">
              <div className="text-[12.5px] font-semibold">Pendências e alertas</div>
              <div className="text-[10px] text-mute-2">{attention.length} {attention.length === 1 ? 'item' : 'itens'}</div>
            </div>
            <p className="text-[10.5px] text-muted-foreground flex-none truncate">{statusGeral.texto}</p>

            {atencaoTop.length === 0 ? (
              <div className="flex-1 grid place-items-center text-[11px] text-muted-foreground flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-success" /> Nada pendente agora.
              </div>
            ) : (
              <div className="flex flex-col gap-1 mt-1 overflow-y-auto max-h-[100px]">
                {atencaoTop.map(a => {
                  const s = SEVERITY_ROW[a.severity];
                  const acaoLabel = a.transactionId ? 'Recebido' : a.exigenciaRef ? 'Cumprir' : a.cta;
                  return (
                    <div key={a.id} className={cn('flex items-center justify-between gap-2 rounded-lg px-2 py-1.5', s.wrap)}>
                      <div className="flex items-start gap-1.5 min-w-0 flex-1">
                        <span className={cn('w-1.5 h-1.5 rounded-full flex-none mt-[4px]', s.dot)} />
                        <div className={cn('text-[11px] font-medium leading-[1.25] truncate', s.titulo)}>{a.title}</div>
                      </div>
                      <button onClick={() => atencaoItemAction(a)} className={cn('flex-none h-5 px-1.5 rounded text-[10px] font-semibold whitespace-nowrap hover:opacity-90 transition-opacity', s.btn)}>
                        {acaoLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <button onClick={() => setFilaOpen(true)} className="text-[10.5px] font-semibold text-primary flex-none mt-1 text-right">Ver todas as pendências →</button>
          </section>

          <section className="hbs-dashboard-card bg-card border border-border rounded-xl p-2.5 flex-none h-[120px]">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-[12.5px] font-semibold">Resumo da empresa</div>
              <button onClick={() => setDetalhesOpen(true)} className="text-[10px] font-medium text-accent flex items-center gap-0.5">Mais detalhes <ChevronRight className="w-2.5 h-2.5" /></button>
            </div>
            <div className="grid grid-cols-4 gap-1.5 mt-1.5">
              <button onClick={() => navigate('/clientes')} className="text-left bg-surface-2 rounded-lg px-1.5 py-1.5 hover:bg-surface-3 transition-colors">
                <div className="font-mono-hbs text-[14px] leading-none">{resumoEmpresa.clientesAtivos}</div>
                <div className="text-[8.5px] text-mute-2 mt-1 leading-tight">Clientes</div>
              </button>
              <button onClick={() => navigate('/trabalhos')} className="text-left bg-surface-2 rounded-lg px-1.5 py-1.5 hover:bg-surface-3 transition-colors">
                <div className="font-mono-hbs text-[14px] leading-none">{resumoEmpresa.projetosAndamento}</div>
                <div className="text-[8.5px] text-mute-2 mt-1 leading-tight">Projetos</div>
              </button>
              <button onClick={() => navigate('/producao')} className="text-left bg-surface-2 rounded-lg px-1.5 py-1.5 hover:bg-surface-3 transition-colors">
                <div className="font-mono-hbs text-[14px] leading-none">{resumoEmpresa.documentosGeradosMes}</div>
                <div className="text-[8.5px] text-mute-2 mt-1 leading-tight">Docs/mês</div>
              </button>
              <button onClick={() => navigate('/tarefas')} className="text-left bg-surface-2 rounded-lg px-1.5 py-1.5 hover:bg-surface-3 transition-colors">
                <div className="font-mono-hbs text-[14px] leading-none">{resumoEmpresa.tarefasPendentes}</div>
                <div className="text-[8.5px] text-mute-2 mt-1 leading-tight">Tarefas</div>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* O CÉREBRO HBS — hub central conectado aos 4 setores, cada um com indicador real (mesmos
          dados já calculados acima: kpisHero, funilComercial, resumoEmpresa — nenhum número novo).
          Clicar num setor abre o Assistente HBS com o pedido certo, igual já fazia antes. */}
      <div className="hbs-dashboard-card bg-card border border-white/80 rounded-2xl px-3.5 py-3 flex-none -mt-8 relative z-10 shadow-sm">
        <div className="flex items-center gap-2 mb-2.5">
          <span className="text-[10px] uppercase tracking-[.12em] text-accent font-semibold">O Cérebro HBS</span>
          <span className="text-[10.5px] text-mute-2">conectado aos seus setores, em tempo real</span>
        </div>
        <div className="relative flex items-start gap-3">
          <div className="flex flex-col items-center flex-none w-[60px] z-10">
            <div className="hbs-cerebro-pulse w-11 h-11 rounded-full bg-accent text-accent-foreground grid place-items-center">
              <Cpu className="w-5 h-5" />
            </div>
            <span className="text-[9px] text-mute-2 mt-1 font-semibold whitespace-nowrap">Cérebro</span>
          </div>

          {/* Linha-tronco do hub até a área dos cards, e um dreno vertical por card — mesma
              posição vertical do centro do ícone (22px), só visível a partir de md (onde os 4
              cards ficam numa única fileira e os x's dos drenos batem com os das colunas). */}
          <div className="hidden md:block hbs-connector-line absolute left-[30px] right-0 top-[22px] h-px bg-accent pointer-events-none" />
          <div className="hidden md:grid absolute left-[72px] right-0 top-[22px] grid-cols-4 gap-2 h-[14px] pointer-events-none">
            {[0, 1, 2, 3].map(i => <div key={i} className="relative"><div className="hbs-connector-line absolute left-1/2 top-0 bottom-0 w-px bg-accent -translate-x-1/2" /></div>)}
          </div>

          <div className="flex-1 min-w-0 md:pt-[30px]">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {cerebroAgentes.map(a => {
                const tone = CEREBRO_TONE[a.cor];
                return (
                  <button key={a.nome} onClick={() => window.dispatchEvent(new CustomEvent('hbs:assistente', { detail: a.pedido }))} className="rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-left hover:border-accent/50 hover:bg-card transition-all group">
                    <div className="flex items-center gap-2">
                      <span className={cn('hbs-agent-float hbs-cerebro-pulse w-8 h-8 rounded-lg grid place-items-center flex-none group-hover:scale-105 transition-transform', tone.icon)}><a.icon className="w-4 h-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="text-[11px] font-semibold truncate max-w-full">HBS {a.nome}</span>
                          <span className="flex items-center gap-1 text-[8.5px] font-semibold text-success flex-none">
                            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Ativo
                          </span>
                        </span>
                        <span className="block text-[9.5px] text-mute-2 mt-0.5 truncate">{a.atividade}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5 pt-1.5 border-t border-3">
                      <div className="flex-1 h-1 rounded-full bg-surface-3 overflow-hidden">
                        <div className={cn('h-full rounded-full transition-all duration-700', tone.fill)} style={{ width: `${a.progresso}%` }} />
                      </div>
                      <span className="font-mono-hbs text-[9.5px] text-mute-2 flex-none w-6 text-right">{a.progresso}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Diálogo "Mais detalhes" — Atividade recente, Saúde do escritório, Trabalhos por etapa e
          Reserva. Nada foi removido, só saiu da tela principal (que não pode rolar) pra um
          diálogo, que pode. */}
      <Dialog open={detalhesOpen} onOpenChange={setDetalhesOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Mais detalhes da empresa</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <section className="bg-surface-2 border border-border rounded-xl p-4">
              <div className="text-[13px] font-semibold mb-3">Atividade recente</div>
              {atividadeRecente.length === 0 ? (
                <div className="text-[12px] text-muted-foreground py-2">Nenhuma atividade registrada ainda.</div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {atividadeRecente.map(ev => {
                    const m = MODULO_ICON[ev.modulo];
                    const Icon = m?.icon || CheckCircle2;
                    return (
                      <div key={ev.id} className="flex items-start gap-2.5">
                        <Icon className={cn('w-3.5 h-3.5 flex-none mt-[2px]', m?.tone || 'text-success')} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] text-foreground/85 leading-[1.4]">{ev.texto}</div>
                          <div className="text-[10.5px] text-mute-3 mt-0.5">{ev.modulo} · {tempoRelativo(ev.createdAt)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-surface-2 border border-border rounded-xl p-4 flex flex-col gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">Saúde do escritório</span>
                  <span className="flex items-center gap-1.5">
                    <span className={cn('w-1.5 h-1.5 rounded-full', SAUDE_DOT[saudeEscritorio.tone])} />
                    <span className={cn('text-[11.5px] font-semibold', SAUDE_TEXT[saudeEscritorio.tone])}>{saudeEscritorio.status}</span>
                  </span>
                </div>
                {saudeEscritorio.motivoPrincipal && <div className="text-[11px] text-muted-foreground mt-1">{saudeEscritorio.motivoPrincipal}</div>}
                <button onClick={() => { setDetalhesOpen(false); navigate('/relatorios'); }} className="text-[11.5px] font-semibold text-primary mt-1.5">Ver análise →</button>
              </div>

              <div className="pt-2.5 border-t border-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[13px] font-semibold">Trabalhos por etapa</span>
                  <button onClick={() => { setDetalhesOpen(false); navigate('/trabalhos'); }} className="text-[11px] font-medium text-accent">Kanban →</button>
                </div>
                {etapasResumo.length === 0 ? (
                  <div className="text-[11.5px] text-muted-foreground">Nenhum trabalho em andamento.</div>
                ) : (
                  <div className="text-[12px] text-muted-foreground">
                    {etapasResumo.map((e, i) => (
                      <span key={e.etapa}>{i > 0 && ' · '}<span className="font-mono-hbs text-foreground">{e.count}</span> {e.label}</span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-3">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold"><Wallet className="w-3.5 h-3.5 text-mute-2" /> Reserva &amp; disponível</div>
                  <button onClick={() => { setDetalhesOpen(false); navigate('/caixa/contas'); }} className="text-[11px] font-medium text-accent">Ver contas →</button>
                </div>
                {reserva.temContaReserva ? (
                  <div className="flex items-center gap-4">
                    <div>
                      <div className="flex items-center gap-1 text-[10px] uppercase tracking-[.06em] text-mute-2"><PiggyBank className="w-2.5 h-2.5" /> Reserva</div>
                      <div className="font-mono-hbs text-[15px] mt-0.5">{fmtMoney(reserva.reserva)}</div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] uppercase tracking-[.06em] text-mute-2">
                        Disponível para retirada
                        <Tooltip delayDuration={200}>
                          <TooltipTrigger asChild>
                            <Info className="w-2.5 h-2.5 cursor-help" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-[240px] text-[11.5px]">Saldo total das contas menos o que está guardado na reserva — é o quanto dá pra retirar sem mexer na reserva da empresa.</TooltipContent>
                        </Tooltip>
                      </div>
                      <div className={cn('font-mono-hbs text-[15px] mt-0.5', reserva.disponivelAgora < 0 ? 'text-destructive' : 'text-success')}>{fmtMoney(reserva.disponivelAgora)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-muted-foreground">
                    Marque uma conta como "reserva da empresa" em <button onClick={() => { setDetalhesOpen(false); navigate('/caixa/contas'); }} className="text-accent font-medium underline underline-offset-2">Contas</button>.
                  </div>
                )}
              </div>
            </section>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diálogo "Fila completa" — attention.ts inteiro, filtrável, com ação de cobrança em lote.
          Mesma funcionalidade de sempre, só que num diálogo em vez de uma seção fixa na página
          (que não pode mais rolar). */}
      <Dialog open={filaOpen} onOpenChange={setFilaOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader><DialogTitle>Fila completa — {filaVisivel.length} de {attention.length}</DialogTitle></DialogHeader>
          <div className="flex gap-1 flex-wrap flex-none">
            <button onClick={() => setFiltro('tudo')} className={cn('px-2 h-6 rounded-full text-[11px] font-medium border', filtro === 'tudo' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-mute-2 hover:border-hover')}>Tudo</button>
            {tiposPresentes.map(t => (
              <button key={t} onClick={() => setFiltro(t)} className={cn('px-2 h-6 rounded-full text-[11px] font-medium border', filtro === t ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-mute-2 hover:border-hover')}>{TIPO_LABEL[t]}</button>
            ))}
          </div>

          {selecionados.length > 0 && (
            <div className="flex items-center gap-2 px-1 py-1.5 bg-accent-soft rounded-md flex-none">
              <span className="text-[11.5px] font-mono-hbs font-semibold text-accent">{selecionados.length} selecionados</span>
              <div className="flex-1" />
              <button
                onClick={() => { selecionados.forEach(id => { const a = attention.find(x => x.id === id); if (a?.clienteIdParaLembrete) marcarCobrado(a.clienteIdParaLembrete); }); setSelecionados([]); }}
                className="h-6 px-2.5 rounded-md bg-warning text-warning-foreground text-[11px] font-medium"
              >Marcar como cobrado</button>
              <button onClick={() => setSelecionados([])} className="h-6 px-2 text-[11px] text-mute-2">Limpar</button>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto border border-border rounded-xl">
            {filaVisivel.length === 0 ? (
              <div className="px-3 py-8 text-center text-[12px] text-muted-foreground">Nada nesta fila. Bom sinal.</div>
            ) : (
              filaVisivel.map(a => {
                const historico = a.lembretesCobranca || [];
                const ultimoLembrete = historico.length > 0 ? Math.max(...historico) : null;
                const cobradoHoje = ultimoLembrete && new Date(ultimoLembrete).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
                const sel = selecionados.includes(a.id);
                const semTelefone = !a.whatsapp && !!a.clienteIdParaLembrete;
                const telefoneAberto = telefoneInlineId === a.clienteIdParaLembrete;
                return (
                  <div key={a.id} className={cn('px-3 py-[7px] border-b border-3 last:border-b-0', !telefoneAberto && 'hover:bg-surface-3 transition-colors')}>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {a.clienteIdParaLembrete ? (
                          <input type="checkbox" checked={sel} onChange={() => setSelecionados(s => sel ? s.filter(x => x !== a.id) : [...s, a.id])} className="w-3.5 h-3.5 accent-accent flex-none" />
                        ) : <span className="w-3.5 flex-none" />}
                        <span className={cn('w-[3px] self-stretch rounded-[2px] min-h-[24px]', a.severity === 'critical' ? 'bg-destructive' : a.severity === 'warning' ? 'bg-warning' : 'bg-mute-3')} />
                        <div onClick={() => { setFilaOpen(false); navigate(a.to); }} className="min-w-0 flex-1 cursor-pointer">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={cn('text-[8.5px] px-1.5 py-[1px] rounded-[4px] font-semibold uppercase tracking-wide flex-none', TIPO_TAG[a.tipo])}>{TIPO_LABEL[a.tipo]}</span>
                            <span className="text-[11.5px] font-medium leading-[1.3] sm:truncate">{a.title}</span>
                          </div>
                          <div className="text-[10px] text-muted-foreground sm:truncate mt-[1px]">{a.sub}{cobradoHoje && <span className="text-success font-medium"> · ✓ cobrado hoje</span>}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap flex-none pl-[23px] sm:pl-0">
                        {a.exigenciaRef && (
                          <button onClick={() => cumprirExigenciaInline(a.exigenciaRef!)} title="Marcar exigência como cumprida" className="h-6 w-6 grid place-items-center rounded-md hover:bg-success-soft text-mute-2 hover:text-success"><Check className="w-3 h-3" /></button>
                        )}
                        {a.transactionId && (
                          <button
                            onClick={() => { const tx = transactions.find(t => t.id === a.transactionId); if (tx) shell.openCompleteTransaction(tx); }}
                            title="Marcar como recebido — some da fila de verdade"
                            className="h-6 px-2 rounded-md text-[10.5px] font-medium bg-success text-success-foreground hover:opacity-90 flex-none whitespace-nowrap flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Recebido
                          </button>
                        )}
                        {a.whatsapp && (
                          <button onClick={() => abrirLembrete(a)} title="Enviar lembrete por WhatsApp" className="h-6 w-6 grid place-items-center bg-warning text-warning-foreground rounded-md hover:opacity-90"><MessageCircle className="w-3 h-3" /></button>
                        )}
                        {semTelefone ? (
                          <button
                            onClick={() => { setTelefoneInlineId(telefoneAberto ? null : a.clienteIdParaLembrete!); setTelefoneDdd(''); setTelefoneNumero(''); }}
                            className="text-[10px] font-medium text-accent whitespace-nowrap flex items-center gap-0.5"
                          >
                            + telefone
                          </button>
                        ) : (
                          <button
                            onClick={() => { setFilaOpen(false); navigate(a.to); }}
                            className={cn(
                              'h-6 px-2 rounded-md text-[10.5px] font-medium whitespace-nowrap flex-none',
                              a.severity === 'critical' ? 'bg-destructive text-destructive-foreground hover:opacity-90' : 'bg-neutral-soft text-foreground hover:bg-surface-3'
                            )}
                          >
                            {a.cta}
                          </button>
                        )}
                      </div>
                    </div>
                    {telefoneAberto && (
                      <div className="flex items-center gap-1.5 mt-1.5 pl-[23px]">
                        <Input value={telefoneDdd} onChange={e => setTelefoneDdd(e.target.value)} placeholder="DDD" maxLength={2} className="h-7 text-[11px] w-12" autoFocus />
                        <Input value={telefoneNumero} onChange={e => setTelefoneNumero(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvarTelefoneInline(a.clienteIdParaLembrete!)} placeholder="Número" maxLength={9} className="h-7 text-[11px] flex-1" />
                        <button onClick={() => salvarTelefoneInline(a.clienteIdParaLembrete!)} className="h-7 px-2.5 bg-primary text-primary-foreground rounded-md text-[11px] font-medium flex-none">Salvar</button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!lembrete} onOpenChange={v => !v && setLembrete(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Lembrete para {lembrete?.clienteNome}</DialogTitle></DialogHeader>
          <p className="text-[12px] text-muted-foreground -mt-2">Revise ou ajuste o texto antes de enviar.</p>
          <Textarea value={mensagemEditada} onChange={e => setMensagemEditada(e.target.value)} className="min-h-[220px] text-[13px]" />
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setLembrete(null)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button
              onClick={() => { if (!lembrete) return; window.open(linkWhatsApp(lembrete.telefone.ddd, lembrete.telefone.numero, mensagemEditada), '_blank', 'noreferrer'); marcarCobrado(lembrete.clienteId); setLembrete(null); }}
              className="h-9 px-3.5 bg-warning text-warning-foreground rounded-lg text-[12.5px] font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5"
            ><MessageCircle className="w-3.5 h-3.5" /> Abrir no WhatsApp</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
