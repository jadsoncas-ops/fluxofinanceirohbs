import type { Account, AccountMovimentacao } from './types';

type DadosMovimentacao = Pick<AccountMovimentacao, 'tipo' | 'valor' | 'data' | 'observacao'>;

/** Quanto esta movimentação soma (+) ou subtrai (−) do saldo da conta. */
export function efeitoNoSaldo(m: Pick<AccountMovimentacao, 'tipo' | 'valor'>): number {
  return m.tipo === 'Aporte' ? m.valor : -m.valor;
}

function arredondarCentavos(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Troca os dados de uma movimentação já registrada e corrige o saldo: desfaz o efeito antigo e
 *  aplica o novo (ex.: aporte de 100 virando retirada de 100 muda o saldo em −200). Mantém o id e a
 *  data de criação. Devolve null se a movimentação não existe na conta. */
export function editarMovimentacao(conta: Account, movId: string, novo: DadosMovimentacao): Account | null {
  const movimentacoes = conta.movimentacoes || [];
  const antiga = movimentacoes.find(m => m.id === movId);
  if (!antiga) return null;
  return {
    ...conta,
    saldo: arredondarCentavos(conta.saldo - efeitoNoSaldo(antiga) + efeitoNoSaldo(novo)),
    movimentacoes: movimentacoes.map(m => (m.id === movId ? { ...m, ...novo, observacao: novo.observacao || undefined } : m)),
  };
}
