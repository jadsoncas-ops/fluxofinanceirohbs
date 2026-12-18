import { lazy, Suspense, useMemo, useState } from 'react';
import { CabecalhoPagina } from '@/components/hbs/PageHeader';
import { Botao } from '@/components/hbs/Botao';
import { useNavigate } from 'react-router-dom';
import { Opcoes } from '@/components/hbs/Opcoes';
import { AlertTriangle, CheckCircle2, Plus, ArrowDownCircle, ArrowUpCircle, ArrowRight } from 'lucide-react';
import { useShell } from '@/hooks/use-shell';
import { getClients, getAccounts, getProcesses, getPartners } from '@/lib/storage';
import { computeTrabalhoFinancials, dataEfetiva, entradasNoMes, saidasNoMes, totalAReceber, totalAPagar } from '@/lib/financials';
import { agruparLancamentos, isIncome, LancamentoGrupo } from '@/lib/lancamentos';
import { ValorMonetario } from '@/components/ValorMonetario';
import { KpiCard } from '@/components/KpiCard';
import { StatusBadge } from '@/components/StatusBadge';
import { DetalheLancamentoDialog } from '@/components/financeiro/DetalheLancamentoDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';

// O gráfico só é baixado quando a análise do caixa é aberta.
const GraficoSaldo = lazy(() => import('@/components/financeiro/GraficoSaldo'));

const HORIZONS = [
  { key: '7', label: 'Semana', days: 7 },
  { key: '30', label: 'Mês', days: 30 },
  { key: '90', label: '3 meses', days: 90 },
  { key: '180', label: '6 meses', days: 180 },
  { key: '365', label: '12 meses', days: 365 },
] as const;

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function FinanceiroVisaoGeralPage() {
  const { allTransactions, openNewTransaction, openNovoRecebimento } = useShell();
  const navigate = useNavigate();
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>(HORIZONS[2]);
  const [detalhe, setDetalhe] = useState<Transaction | null>(null);
  const [mostrarAnalise, setMostrarAnalise] = useState(false);

  const {
    kpis, points, negativeAlert, clientesMap, partnersMap, lucroTrabalhos, lucroLiquidoRealizadoTotal,
    ultimas, status, proximosRecebimentos, proximosPagamentos,
  } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10);
    const em7 = new Date(today); em7.setDate(em7.getDate() + 7);
    const em7Str = em7.toISOString().slice(0, 10);
    const clientes = getClients();
    const clientesMap = new Map(clientes.map(c => [c.id, c]));
    const partnersMap = new Map(getPartners().map(p => [p.id, p]));
    const contasSaldo = getAccounts().filter(a => a.ativo).reduce((s, a) => s + a.saldo, 0);

    const isExpense = (t: Transaction) => !isIncome(t);

    const realizadas = allTransactions.filter(t => t.status === 'Concluído');
    const saldoRealizado = realizadas.reduce((s, t) => s + (isIncome(t) ? t.valor : -t.valor), 0);
    const saldoAtual = contasSaldo || saldoRealizado;

    const entradasMes = entradasNoMes(allTransactions, today.getFullYear(), today.getMonth());
    const saidasMes = saidasNoMes(allTransactions, today.getFullYear(), today.getMonth());

    const pendentes = allTransactions.filter(t => t.status !== 'Concluído');
    const aReceber = totalAReceber(allTransactions);
    const aPagar = totalAPagar(allTransactions);
    const saldoProjetado = saldoAtual + aReceber - aPagar;

    // Status do caixa em 1 linha — mesma prioridade da Dashboard (attention.ts): vencido pra
    // receber > vencido pra pagar > pagamento próximo > tudo em dia. Não é um cálculo novo, só
    // reaproveita os mesmos lançamentos pendentes já filtrados acima.
    const receberVencido = pendentes.filter(isIncome).filter(t => t.data < todayStr).reduce((s, t) => s + t.valor, 0);
    const pagarVencido = pendentes.filter(isExpense).filter(t => t.data < todayStr).reduce((s, t) => s + t.valor, 0);
    const pagarProximo = pendentes.filter(isExpense).filter(t => t.data >= todayStr && t.data <= em7Str).reduce((s, t) => s + t.valor, 0);
    let status: { tone: 'critical' | 'warning' | 'success'; text: string };
    if (receberVencido > 0) status = { tone: 'critical', text: `Você tem ${fmt(receberVencido)} em recebimentos vencidos.` };
    else if (pagarVencido > 0) status = { tone: 'warning', text: `Você tem ${fmt(pagarVencido)} em pagamentos vencidos.` };
    else if (pagarProximo > 0) status = { tone: 'warning', text: `${fmt(pagarProximo)} em pagamentos vencem nos próximos 7 dias.` };
    else status = { tone: 'success', text: 'Seu caixa está em dia — nada vencido ou vencendo esta semana.' };

    // Próximos recebimentos/pagamentos — mesmo agrupamento de parcelamento já usado em A Receber/
    // A Pagar (agruparLancamentos), só os 3 mais urgentes de cada lado, sem duplicar a lista
    // completa que já vive em /caixa (aba A receber) e /caixa/apagar.
    const gruposPendentes = agruparLancamentos(allTransactions).filter(g => g.valorRestante > 0);
    const porVencimento = (a: LancamentoGrupo, b: LancamentoGrupo) => (a.proximoVencimento || '9999').localeCompare(b.proximoVencimento || '9999');
    const proximosRecebimentos = gruposPendentes.filter(g => isIncome(g.itens[0])).sort(porVencimento).slice(0, 3);
    const proximosPagamentos = gruposPendentes.filter(g => !isIncome(g.itens[0])).sort(porVencimento).slice(0, 3);

    // Projeção de saldo no horizonte selecionado (usada no gráfico)
    const horizonEnd = new Date(today);
    horizonEnd.setDate(horizonEnd.getDate() + horizon.days);
    const horizonEndStr = horizonEnd.toISOString().slice(0, 10);
    const futuras = pendentes.filter(t => t.data >= todayStr && t.data <= horizonEndStr).sort((a, b) => a.data.localeCompare(b.data));
    const byDate = new Map<string, number>();
    futuras.forEach(t => byDate.set(t.data, (byDate.get(t.data) || 0) + (isIncome(t) ? t.valor : -t.valor)));
    const dates = Array.from(byDate.keys()).sort();
    let running = saldoAtual;
    const points: { date: string; saldo: number }[] = [{ date: 'Hoje', saldo: saldoAtual }];
    let negativeAlert: { date: string; saldo: number } | null = null;
    dates.forEach(d => {
      running += byDate.get(d)!;
      const [, m, day] = d.split('-');
      points.push({ date: `${day}/${m}`, saldo: running });
      if (running < 0 && !negativeAlert) negativeAlert = { date: `${day}/${m}`, saldo: running };
    });

    const nomeCliente = (id?: string | null) => clientesMap.get(id || '')?.nome || 'Sem cliente';

    // Últimas movimentações — só as mais recentes já concluídas, pela data real (dataEfetiva), pra
    // dar um resumo rápido do que aconteceu. O extrato completo com previsto/realizado por
    // categoria já vive em Movimentações — não duplica aqui.
    const ultimas = realizadas
      .slice()
      .sort((a, b) => dataEfetiva(b).localeCompare(dataEfetiva(a)))
      .slice(0, 6)
      .map(t => ({ ...t, dataReal: dataEfetiva(t), clienteNome: nomeCliente(t.clienteId), isIncome: isIncome(t) }));

    // Lucro previsto por trabalho = a receber (só o que já está lançado) − repasse pendente daquele
    // trabalho. Antes usava o valor total do contrato, que incluía parcelas nem lançadas ainda —
    // isso fazia o total daqui não bater com os cards "A receber"/"A pagar" ali em cima. Agora bate
    // sempre, porque vem exatamente dos mesmos lançamentos.
    const lucroTrabalhos = getProcesses()
      .filter(p => !p.isArchived)
      .map(p => {
        const fin = computeTrabalhoFinancials(p, allTransactions);
        return { id: p.id, nome: p.objeto || 'Trabalho', clienteNome: nomeCliente(p.clienteId), previsto: fin.aReceber - fin.repasseAPagar, realizado: fin.resultadoRealizado };
      })
      .filter(t => t.previsto !== 0 || t.realizado !== 0)
      .sort((a, b) => b.previsto - a.previsto);
    const lucroLiquidoRealizadoTotal = lucroTrabalhos.reduce((s, t) => s + t.realizado, 0);
    // Resultado líquido do mês = entradas realizadas − saídas realizadas, ambas já calculadas
    // acima (dataEfetiva, sem duplicar critério nenhum) — não é a mesma coisa que "lucro por
    // trabalho" (que já desconta repasse por trabalho); aqui é só o extrato bruto do mês, líquido
    // entre os dois lados.
    const resultadoLiquidoMes = entradasMes - saidasMes;

    return {
      kpis: { saldoAtual, entradasMes, saidasMes, resultadoLiquidoMes, aReceber, aPagar, saldoProjetado },
      points, negativeAlert, clientesMap, partnersMap, lucroTrabalhos, lucroLiquidoRealizadoTotal, ultimas, status,
      proximosRecebimentos, proximosPagamentos,
    };
  }, [allTransactions, horizon]);

  const statusStyle = {
    critical: { icon: AlertTriangle, wrap: 'bg-destructive-soft border-destructive/30', icon_: 'text-destructive', text: 'text-foreground' },
    warning: { icon: AlertTriangle, wrap: 'bg-warning-soft border-warning/30', icon_: 'text-warning', text: 'text-foreground' },
    success: { icon: CheckCircle2, wrap: 'bg-success-soft border-success/30', icon_: 'text-success', text: 'text-foreground' },
  }[status.tone];
  const StatusIcon = statusStyle.icon;

  return (
    <div className="space-y-[18px] pb-10 animate-hbs-in">
      <CabecalhoPagina rotulo="Financeiro" titulo="Resumo" contexto="O que entra, o que sai e o que pede ação neste mês." acoes={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Botao variante="primario"><Plus className="w-4 h-4" /> Nova movimentação</Botao>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openNovoRecebimento()} className="text-[12.5px] gap-2">
              <ArrowDownCircle className="w-3.5 h-3.5 text-success" /> Entrada / recebimento
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openNewTransaction({ tipo: 'Saída' })} className="text-[12.5px] gap-2">
              <ArrowUpCircle className="w-3.5 h-3.5 text-destructive" /> Saída / pagamento
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      } />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button onClick={() => openNovoRecebimento()} className="rounded-xl bg-success-soft border border-success/25 px-3.5 py-3 text-left hover:border-success transition-colors"><ArrowDownCircle className="w-4 h-4 text-success mb-2" /><div className="text-[12px] font-semibold">Registrar entrada</div><div className="text-[12px] text-muted-foreground mt-0.5">Recebimento ou receita</div></button>
        <button onClick={() => openNewTransaction({ tipo: 'Saída' })} className="rounded-xl bg-destructive-soft border border-destructive/25 px-3.5 py-3 text-left hover:border-destructive transition-colors"><ArrowUpCircle className="w-4 h-4 text-destructive mb-2" /><div className="text-[12px] font-semibold">Registrar saída</div><div className="text-[12px] text-muted-foreground mt-0.5">Despesa ou pagamento</div></button>
        <button onClick={() => navigate('/caixa?aba=receber')} className="rounded-xl bg-accent-soft border border-accent/25 px-3.5 py-3 text-left hover:border-accent transition-colors"><ArrowRight className="w-4 h-4 text-accent mb-2" /><div className="text-[12px] font-semibold">Cobrar clientes</div><div className="text-[12px] text-muted-foreground mt-0.5">Ver recebimentos pendentes</div></button>
        <button onClick={() => navigate('/caixa/apagar')} className="rounded-xl bg-warning-soft border border-warning/25 px-3.5 py-3 text-left hover:border-warning transition-colors"><ArrowRight className="w-4 h-4 text-warning mb-2" /><div className="text-[12px] font-semibold">Contas a pagar</div><div className="text-[12px] text-muted-foreground mt-0.5">Ver compromissos de saída</div></button>
      </div>

      {/* KPIs primários — Saldo disponível com destaque visual maior que os outros 3 */}
      <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_1fr_1fr] gap-px bg-border border border-border rounded-xl overflow-hidden">
        <KpiCard label="Saldo disponível" value={fmt(kpis.saldoAtual)} size="hero" tone={kpis.saldoAtual < 0 ? 'destructive' : 'default'} />
        <KpiCard label="Entradas do mês" value={fmt(kpis.entradasMes)} tone="success" />
        <KpiCard label="Saídas do mês" value={fmt(kpis.saidasMes)} tone="destructive" />
        <KpiCard label="Resultado do mês" value={fmt(kpis.resultadoLiquidoMes)} tone={kpis.resultadoLiquidoMes >= 0 ? 'success' : 'destructive'} />
      </div>

      {/* KPIs secundários — visualmente subordinados aos 4 de cima */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border border border-border rounded-xl overflow-hidden">
        <KpiCard label="A receber" value={fmt(kpis.aReceber)} size="compact" tone="accent" active onClick={() => navigate('/caixa?aba=receber')} />
        <KpiCard label="A pagar" value={fmt(kpis.aPagar)} size="compact" tone="warning" active onClick={() => navigate('/caixa/apagar')} />
        <KpiCard label="Saldo projetado" value={fmt(kpis.saldoProjetado)} size="compact" tone={kpis.saldoProjetado < 0 ? 'destructive' : 'default'} active />
      </div>

      {/* Status do caixa em 1 linha */}
      <div className={cn('border rounded-xl p-[13px_18px] flex items-center gap-3', statusStyle.wrap)}>
        <StatusIcon className={cn('w-4.5 h-4.5 flex-none', statusStyle.icon_)} />
        <p className={cn('text-[12.5px]', statusStyle.text)}>{status.text}</p>
      </div>

      {/* Próximos recebimentos / pagamentos — só os 3 mais urgentes de cada lado; a lista
          completa com todos os buckets vive em A Receber/A Pagar. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[18px]">
        <BlocoProximos
          titulo="Próximos recebimentos"
          grupos={proximosRecebimentos}
          nomeLinha={g => clientesMap.get(g.itens[0].clienteId || '')?.nome || 'Cliente'}
          verTodosLabel="Ver A Receber"
          onVerTodos={() => navigate('/caixa?aba=receber')}
          onAbrirDetalhe={g => setDetalhe(g.itens.find(t => t.status !== 'Concluído') || g.itens[0])}
        />
        <BlocoProximos
          titulo="Próximos pagamentos"
          grupos={proximosPagamentos}
          nomeLinha={g => partnersMap.get(g.itens[0].partnerId || '')?.nome || clientesMap.get(g.itens[0].clienteId || '')?.nome || 'Beneficiário'}
          verTodosLabel="Ver A Pagar"
          onVerTodos={() => navigate('/caixa/apagar')}
          onAbrirDetalhe={g => setDetalhe(g.itens.find(t => t.status !== 'Concluído') || g.itens[0])}
        />
      </div>

      {negativeAlert && (
        <div className="bg-destructive-soft border border-destructive/30 rounded-xl p-[14px_18px] flex items-center gap-3">
          <AlertTriangle className="w-4.5 h-4.5 text-destructive flex-none" />
          <p className="text-[12.5px] text-foreground">
            Seu caixa projetado fica <strong className="text-destructive">negativo em {fmt(Math.abs(negativeAlert.saldo))}</strong> por volta de <strong>{negativeAlert.date}</strong>, considerando o que está previsto até {horizon.label.toLowerCase()}.
          </p>
        </div>
      )}

      <button onClick={() => setMostrarAnalise(v => !v)} aria-expanded={mostrarAnalise} className="w-full min-h-11 rounded-[10px] border border-input-border text-[14px] font-semibold text-foreground hover:bg-bg-header transition-colors">
        {mostrarAnalise ? 'Ocultar análise detalhada' : 'Ver análise completa do caixa'}
      </button>

      {mostrarAnalise && <>

      <section className="bg-card border border-border rounded-xl px-5 py-[18px]">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-[17px] font-bold">Fluxo de caixa projetado</h2>
          <Opcoes rotulo="Período" valor={horizon.key} onChange={v => setHorizon(HORIZONS.find(h => h.key === v) || HORIZONS[2])} opcoes={HORIZONS.map(h => ({ valor: h.key, texto: h.label }))} />
        </div>
        <div className="h-[220px] mt-3">
          <Suspense fallback={<div className="h-full grid place-items-center text-[14px] text-muted-foreground">Carregando o gráfico…</div>}>
            <GraficoSaldo pontos={points} formatar={fmt} />
          </Suspense>
        </div>
      </section>

      {/* Últimas movimentações — resumo curto; extrato completo fica em Movimentações */}
      <section className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-3 flex items-center justify-between">
          <h2 className="text-[17px] font-bold">Últimas movimentações</h2>
          <button onClick={() => navigate('/caixa/receitas')} className="min-h-10 flex items-center gap-1 text-[14px] font-semibold text-action hover:text-action-hover">
            Ver todas <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        {ultimas.length === 0 ? (
          <div className="px-5 py-4 text-[14px] text-muted-foreground">Nenhuma movimentação concluída ainda.</div>
        ) : (
          ultimas.map(t => (
            <button key={t.id} onClick={() => setDetalhe(t)} className="w-full text-left flex items-center gap-3 px-5 py-3 border-b border-3 last:border-b-0 hover:bg-bg-header transition-colors">
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold truncate">{t.descricao}</div>
                <div className="text-[13px] text-muted-foreground truncate">{t.clienteNome} · {new Date(t.dataReal + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
              </div>
              <div className={cn('font-mono-hbs text-[15px] font-semibold flex-none', t.isIncome ? 'text-tone-green-fg' : 'text-tone-red-fg')}>
                {t.isIncome ? '+' : '−'} <ValorMonetario value={fmt(t.valor)} />
              </div>
            </button>
          ))
        )}
      </section>

      {lucroTrabalhos.length > 0 && (
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-3 flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold">Lucro líquido por trabalho</h2>
              <div className="text-[13px] text-muted-foreground mt-0.5">a receber − repasse pendente, por trabalho</div>
            </div>
            <div className="text-right">
              <div className="text-[13px] text-muted-foreground">até agora</div>
              <div className="font-mono-hbs text-[15px]"><ValorMonetario value={fmt(lucroLiquidoRealizadoTotal)} /></div>
            </div>
          </div>
          {lucroTrabalhos.map(t => (
            <button key={t.id} onClick={() => navigate(`/trabalhos/${t.id}`)} className="w-full text-left flex items-center gap-4 px-5 py-3 border-b border-3 last:border-b-0 hover:bg-bg-header transition-colors">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold truncate">{t.nome}</div>
                <div className="text-[13px] text-muted-foreground mt-0.5 truncate">{t.clienteNome}</div>
              </div>
              <div className="text-right flex-none">
                <div className="text-[13px] text-muted-foreground">previsto</div>
                <div className="font-mono-hbs text-[15px]"><ValorMonetario value={fmt(t.previsto)} /></div>
              </div>
              <div className="text-right flex-none">
                <div className="text-[13px] text-muted-foreground">até agora</div>
                <div className="font-mono-hbs text-[15px] font-semibold text-tone-green-fg"><ValorMonetario value={fmt(t.realizado)} /></div>
              </div>
            </button>
          ))}
        </section>
      )}

      </>}

      <DetalheLancamentoDialog transaction={detalhe} onClose={() => setDetalhe(null)} />
    </div>
  );
}

function BlocoProximos({ titulo, grupos, nomeLinha, verTodosLabel, onVerTodos, onAbrirDetalhe }: {
  titulo: string;
  grupos: LancamentoGrupo[];
  nomeLinha: (g: LancamentoGrupo) => string;
  verTodosLabel: string;
  onVerTodos: () => void;
  onAbrirDetalhe: (g: LancamentoGrupo) => void;
}) {
  const hoje = new Date().toISOString().slice(0, 10);
  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-3 flex items-center justify-between">
        <h2 className="text-[17px] font-bold">{titulo}</h2>
        <button onClick={onVerTodos} className="flex items-center gap-1 min-h-10 text-[14px] text-primary font-semibold">
          {verTodosLabel} <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      {grupos.length === 0 ? (
        <div className="px-5 py-4 text-[14px] text-muted-foreground">Nada pendente.</div>
      ) : (
        grupos.map(g => {
          const v = g.proximoVencimento;
          const vencido = v ? v < hoje : false;
          const hojeVenc = v === hoje;
          return (
            <button key={g.chave} onClick={() => onAbrirDetalhe(g)} className="w-full text-left flex items-center gap-3 px-5 py-3 border-b border-3 last:border-b-0 hover:bg-bg-header transition-colors">
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold truncate">{nomeLinha(g)}</div>
                <div className="text-[13px] text-muted-foreground truncate">{g.itens[0].descricao.replace(/\s*\(Restante\)\s*$/i, '')}</div>
              </div>
              <div className="text-right flex-none">
                <div className="font-mono-hbs text-[15px] font-semibold"><ValorMonetario value={fmt(g.valorRestante)} /></div>
                {v && (
                  <StatusBadge tone={vencido ? 'destructive' : hojeVenc ? 'warning' : 'neutral'} className="mt-1">
                    {vencido ? 'Vencido' : hojeVenc ? 'Hoje' : new Date(v + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </StatusBadge>
                )}
              </div>
            </button>
          );
        })
      )}
    </section>
  );
}
