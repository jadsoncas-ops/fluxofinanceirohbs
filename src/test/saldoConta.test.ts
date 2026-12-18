import { describe, it, expect } from 'vitest';
import { efeitoNaConta, saldoCalculado, baseParaSaldo, contaSugerida } from '@/lib/financeiro/saldoConta';
import type { Account, Transaction } from '@/lib/types';

const conta = (id: string, saldo: number, ativo = true): Account => ({ id, nome: id, tipo: 'Conta Corrente', saldo, ativo, createdAt: 0 });
const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(), data: '2026-12-01', tipo: 'Entrada', categoria: 'x', descricao: 'x', valor: 100,
  status: 'Concluído', isRepasse: false, ...p,
});

describe('saldo calculado da conta', () => {
  it('soma recebimentos e tira pagamentos ligados à conta', () => {
    const txs = [
      tx({ contaId: 'a', valor: 1000 }),
      tx({ contaId: 'a', tipo: 'Saída', valor: 250.5 }),
      tx({ contaId: 'a', tipo: 'Saída', valor: 100, isRepasse: true }),
      tx({ contaId: 'b', valor: 999 }),
    ];
    expect(saldoCalculado(conta('a', 500), txs)).toBe(1149.5);
  });

  it('ignora o que ainda não aconteceu e o que não tem conta', () => {
    expect(efeitoNaConta(tx({ contaId: 'a', status: 'Pendente', tipo: 'A Receber' }))).toBe(0);
    expect(efeitoNaConta(tx({ contaId: 'a', status: 'Parcial', tipo: 'A Receber' }))).toBe(0);
    expect(efeitoNaConta(tx({ valor: 300 }))).toBe(0);
  });

  it('ajustar o saldo guarda a base que leva ao valor informado', () => {
    const txs = [tx({ contaId: 'a', valor: 400 })];
    const base = baseParaSaldo('a', 1000, txs);
    expect(base).toBe(600);
    expect(saldoCalculado(conta('a', base), txs)).toBe(1000);
  });

  it('sugere a última conta usada, senão a primeira ativa fora da reserva', () => {
    const contas = [conta('reserva', 0), conta('banco', 0), conta('velha', 0, false)];
    expect(contaSugerida(contas, 'banco')).toBe('banco');
    expect(contaSugerida(contas, 'velha', 'reserva')).toBe('banco');
    expect(contaSugerida(contas, undefined, 'reserva')).toBe('banco');
    expect(contaSugerida([], undefined)).toBe('');
  });
});
