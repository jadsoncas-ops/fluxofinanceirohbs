import { describe, expect, it } from 'vitest';
import type { Client, Process, Transaction } from '@/lib/types';
import { computeClientFinancials, computeTrabalhoFinancials, totalAReceber, totalAPagar, entradasNoMes, saidasNoMes } from '@/lib/financials';
import { montarCobrancas } from '@/lib/financeiro/cobrancas';

/** Os números do app têm que fechar entre si: cada total com as linhas que ele soma, e o mesmo
 *  número igual em todas as telas (Início, Financeiro, ficha do cliente, trabalho). */
const hoje = '2026-12-18';
const cliente = { id: 'c1', nome: 'Ana' } as Client;
const trabA = { id: 'A', clienteId: 'c1', objeto: 'Casa', valorContrato: 1000 } as Process;
const trabB = { id: 'B', clienteId: 'c1', objeto: 'Loja' } as Process; // sem valor de contrato

let n = 0;
const tx = (o: Partial<Transaction>): Transaction => ({
  id: `t${++n}`, descricao: 'x', valor: 0, data: hoje, tipo: 'A Receber', status: 'Pendente', isRepasse: false, clienteId: 'c1', ...o,
} as Transaction);

const transacoes: Transaction[] = [
  tx({ processId: 'A', valor: 600, status: 'Concluído', data: '2026-12-02', dataConclusao: '2026-12-05' }),
  tx({ processId: 'A', valor: 300, data: '2026-12-10' }),                 // vencida
  tx({ processId: 'A', valor: 200, data: '2026-12-22', descricao: 'Taxa' }), // cobrada além do contrato
  tx({ processId: 'B', valor: 500, status: 'Concluído', data: '2026-11-10' }),
  tx({ valor: 100, data: '2027-01-15' }),                                // avulsa, sem trabalho
  tx({ processId: 'A', valor: 200, tipo: 'A Pagar', isRepasse: true, data: '2026-12-30' }),
  tx({ valor: 80, tipo: 'Saída', status: 'Concluído', data: '2026-12-03', clienteId: undefined }),
];

describe('consistência dos números', () => {
  const finA = computeTrabalhoFinancials(trabA, transacoes);
  const finB = computeTrabalhoFinancials(trabB, transacoes);
  const cli = computeClientFinancials('c1', transacoes, [trabA, trabB]);
  const cob = montarCobrancas({ hoje, transacoes, clientes: [cliente], trabalhos: [trabA, trabB] });

  it('trabalho: recebido + a receber + o que falta lançar = valor total, e nunca passa de 100%', () => {
    for (const f of [finA, finB]) {
      expect(f.recebido + f.aReceber + f.semParcelaRegistrada).toBeCloseTo(f.total, 2);
      expect(f.recebido).toBeLessThanOrEqual(f.total);
    }
    expect(finA.contratado).toBe(1000);
    expect(finA.total).toBe(1100); // cobrou R$ 100 além do contrato
    expect(finB.total).toBe(500);  // sem contrato: o total é o cobrado
  });

  it('trabalho: resultado previsto = total − repasses; realizado = recebido − repassado', () => {
    expect(finA.resultadoPrevisto).toBe(1100 - 200);
    expect(finA.resultadoRealizado).toBe(600);
  });

  it('cliente: total = soma dos trabalhos + avulsas; recebido e a receber somam os mesmos lançamentos', () => {
    expect(cli.totalContratado).toBe(finA.total + finB.total + 100);
    expect(cli.recebido).toBe(finA.recebido + finB.recebido);
    expect(cli.aReceber).toBe(finA.aReceber + finB.aReceber + 100);
    expect(cli.recebido).toBeLessThanOrEqual(cli.totalContratado);
  });

  it('Financeiro e Início: cada aba soma as próprias linhas e bate com o total geral', () => {
    for (const aba of Object.values(cob)) {
      expect(aba.total).toBeCloseTo(aba.linhas.reduce((s, l) => s + l.t.valor, 0), 2);
      expect(aba.quantidade).toBe(aba.linhas.length);
    }
    expect(cob.receber.total).toBe(totalAReceber(transacoes.filter(t => !t.isRepasse)));
    expect(cob.receber.total).toBe(cli.aReceber);
    expect(cob.atraso.total).toBe(300);
    expect(cob.atraso.total + cob.prox.total).toBeLessThanOrEqual(cob.receber.total);
  });

  it('recebido no mês usa a data em que o dinheiro entrou, igual nas duas contas', () => {
    expect(cob.pago.total).toBe(600);
    expect(entradasNoMes(transacoes, 2026, 11)).toBe(600);
  });

  it('sobrou no mês = recebido no mês − pago no mês, pela data do pagamento', () => {
    // A saída de R$ 80 foi paga em 03/12: conta em dezembro.
    expect(saidasNoMes(transacoes, 2026, 11)).toBe(80);
    expect(cob.pago.total - saidasNoMes(transacoes, 2026, 11)).toBe(520);
  });

  it('a pagar inclui repasse; a receber não', () => {
    expect(totalAPagar(transacoes)).toBe(200);
    expect(cob.receber.linhas.some(l => l.t.isRepasse)).toBe(false);
  });
});
