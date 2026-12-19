import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Opcoes } from '@/components/hbs/Opcoes';
import { ValorMonetario } from '@/components/ValorMonetario';
import { useShell } from '@/hooks/use-shell';
import { getClients, getProcesses } from '@/lib/storage';
import { computeTrabalhoFinancials } from '@/lib/financials';
import { isIncome } from '@/lib/lancamentos';
import { saldoAtual } from '@/lib/financeiro/saldo';

// O gráfico só é baixado quando esta parte aparece.
const GraficoSaldo = lazy(() => import('@/components/financeiro/GraficoSaldo'));

const PERIODOS = [
  { valor: '7', texto: 'Semana', dias: 7 },
  { valor: '30', texto: 'Mês', dias: 30 },
  { valor: '90', texto: '3 meses', dias: 90 },
  { valor: '180', texto: '6 meses', dias: 180 },
  { valor: '365', texto: '12 meses', dias: 365 },
];

const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Análise do caixa em Relatórios: saldo projetado no período e lucro por trabalho. Antes ficava
 *  na aba "Resumo" do Financeiro; o Financeiro ficou só com o dia a dia. */
export function AnaliseCaixa() {
  const { allTransactions } = useShell();
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState(PERIODOS[2]);

  const { pontos, alerta, lucroTrabalhos, lucroTotal } = useMemo(() => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const hojeStr = hoje.toISOString().slice(0, 10);
    const fim = new Date(hoje); fim.setDate(fim.getDate() + periodo.dias);
    const fimStr = fim.toISOString().slice(0, 10);
    const saldo = saldoAtual(allTransactions);

    const porDia = new Map<string, number>();
    allTransactions
      .filter(t => t.status !== 'Concluído' && t.data >= hojeStr && t.data <= fimStr)
      .forEach(t => porDia.set(t.data, (porDia.get(t.data) || 0) + (isIncome(t) ? t.valor : -t.valor)));
    let corrente = saldo;
    const pontos: { date: string; saldo: number }[] = [{ date: 'Hoje', saldo }];
    let alerta: { date: string; saldo: number } | null = null;
    for (const d of Array.from(porDia.keys()).sort()) {
      corrente += porDia.get(d)!;
      const [, m, dia] = d.split('-');
      pontos.push({ date: `${dia}/${m}`, saldo: corrente });
      if (corrente < 0 && !alerta) alerta = { date: `${dia}/${m}`, saldo: corrente };
    }

    const clientes = new Map(getClients().map(c => [c.id, c.nome]));
    const lucroTrabalhos = getProcesses()
      .filter(p => !p.isArchived)
      .map(p => {
        const fin = computeTrabalhoFinancials(p, allTransactions);
        return { id: p.id, nome: p.objeto || 'Trabalho', cliente: clientes.get(p.clienteId || '') || 'Sem cliente', previsto: fin.resultadoPrevisto, realizado: fin.resultadoRealizado };
      })
      .filter(t => t.previsto !== 0 || t.realizado !== 0)
      .sort((a, b) => b.previsto - a.previsto);
    return { pontos, alerta, lucroTrabalhos, lucroTotal: lucroTrabalhos.reduce((s, t) => s + t.realizado, 0) };
  }, [allTransactions, periodo]);

  return (
    <>
      <section className="bg-card border border-border rounded-xl px-5 py-[18px] flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-[17px] font-bold">Fluxo de caixa projetado</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">O saldo de hoje somado ao que está previsto para entrar e sair.</p>
          </div>
          <Opcoes rotulo="Período" valor={periodo.valor} onChange={v => setPeriodo(PERIODOS.find(p => p.valor === v) || PERIODOS[2])} opcoes={PERIODOS.map(p => ({ valor: p.valor, texto: p.texto }))} />
        </div>
        {alerta && (
          <p className="flex items-center gap-2.5 rounded-[10px] bg-tone-red-bg text-tone-red-fg px-3.5 py-3 text-[14px]">
            <AlertTriangle className="w-4 h-4 flex-none" />
            <span>O caixa fica <strong>negativo em <ValorMonetario value={fmt(Math.abs(alerta.saldo))} /></strong> por volta de <strong>{alerta.date}</strong>.</span>
          </p>
        )}
        <div className="h-[240px]">
          <Suspense fallback={<div className="h-full grid place-items-center text-[14px] text-muted-foreground">Carregando o gráfico…</div>}>
            <GraficoSaldo pontos={pontos} formatar={fmt} />
          </Suspense>
        </div>
      </section>

      {lucroTrabalhos.length > 0 && (
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold">Lucro por trabalho</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">Previsto: valor do trabalho menos os repasses. Até agora: o que já recebeu menos o que já repassou.</p>
            </div>
            <div className="text-right flex-none">
              <div className="text-[13px] text-muted-foreground">até agora</div>
              <div className="font-mono-hbs text-[15px] font-semibold"><ValorMonetario value={fmt(lucroTotal)} /></div>
            </div>
          </div>
          {lucroTrabalhos.map(t => (
            <button key={t.id} onClick={() => navigate(`/trabalhos/${t.id}`)} className="w-full text-left flex items-center gap-4 px-5 py-3 border-b border-3 last:border-b-0 hover:bg-bg-header transition-colors">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold truncate">{t.nome}</div>
                <div className="text-[13px] text-muted-foreground mt-0.5 truncate">{t.cliente}</div>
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
    </>
  );
}
