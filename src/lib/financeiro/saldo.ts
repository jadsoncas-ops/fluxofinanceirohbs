import type { Transaction } from '@/lib/types';
import { getAccounts } from '@/lib/storage';
import { isIncome } from '@/lib/lancamentos';

/** Saldo de hoje: a soma das contas ativas (que já somam entradas e saídas ligadas a elas) ou,
 *  sem contas cadastradas, tudo o que entrou menos tudo o que saiu. */
export function saldoAtual(transacoes: Transaction[]): number {
  const ativas = getAccounts().filter(a => a.ativo);
  // Com conta cadastrada, vale o saldo das contas, mesmo que seja zero.
  if (ativas.length) return ativas.reduce((s, a) => s + a.saldo, 0);
  return transacoes.filter(t => t.status === 'Concluído').reduce((s, t) => s + (isIncome(t) ? t.valor : -t.valor), 0);
}
