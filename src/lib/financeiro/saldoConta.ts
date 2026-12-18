import type { Account, Transaction } from '@/lib/types';

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Quanto um registro mexe no saldo da conta dele: só o que já aconteceu (Concluído) e tem conta.
 * Recebimento soma, pagamento (inclusive repasse pago) subtrai.
 */
export function efeitoNaConta(tx: Transaction): number {
  if (!tx.contaId || tx.status !== 'Concluído') return 0;
  const entra = tx.tipo === 'Entrada' || tx.tipo === 'A Receber';
  return entra ? tx.valor : -tx.valor;
}

/** Soma do que entrou e saiu por esta conta nos registros do financeiro. */
export function movimentoDaConta(contaId: string, transacoes: Transaction[]): number {
  return centavos(transacoes.reduce((s, t) => (t.contaId === contaId ? s + efeitoNaConta(t) : s), 0));
}

/**
 * Saldo calculado = saldo que a pessoa informou (base, guardado na conta) + o que entrou − o que saiu
 * pelos registros ligados a ela. Registros antigos, sem conta, não mexem: o saldo informado já os inclui.
 */
export function saldoCalculado(conta: Account, transacoes: Transaction[]): number {
  return centavos(conta.saldo + movimentoDaConta(conta.id, transacoes));
}

/**
 * Inverso do cálculo: a pessoa diz "o saldo de hoje é X" e guardamos a base que, somada ao
 * movimento dos registros, dá X.
 */
export function baseParaSaldo(contaId: string, saldoDesejado: number, transacoes: Transaction[]): number {
  return centavos(saldoDesejado - movimentoDaConta(contaId, transacoes));
}

/** Conta sugerida ao registrar dinheiro: a última usada, se ainda ativa; senão a primeira ativa que não é a reserva. */
export function contaSugerida(contas: Account[], contaPadraoId?: string, contaReservaId?: string): string {
  const ativas = contas.filter(c => c.ativo);
  if (contaPadraoId && ativas.some(c => c.id === contaPadraoId)) return contaPadraoId;
  return (ativas.find(c => c.id !== contaReservaId) ?? ativas[0])?.id ?? '';
}
