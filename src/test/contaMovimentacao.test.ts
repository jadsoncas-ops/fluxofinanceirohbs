import { describe, expect, it } from 'vitest';
import { editarMovimentacao } from '@/lib/contaMovimentacao';
import type { Account } from '@/lib/types';

function conta(): Account {
  return {
    id: 'c1', nome: 'Inter', tipo: 'Conta Corrente', saldo: 1000, ativo: true, createdAt: 1,
    movimentacoes: [
      { id: 'm1', tipo: 'Aporte', valor: 100, data: '2026-10-01', observacao: 'Compras', createdAt: 10 },
      { id: 'm2', tipo: 'Retirada', valor: 50, data: '2026-09-29', createdAt: 20 },
    ],
  };
}

describe('editarMovimentacao', () => {
  it('aporte cadastrado por engano vira retirada: saldo muda em −2× o valor', () => {
    const r = editarMovimentacao(conta(), 'm1', { tipo: 'Retirada', valor: 100, data: '2026-10-01', observacao: 'Compras' })!;
    expect(r.saldo).toBe(800);
    expect(r.movimentacoes![0]).toMatchObject({ id: 'm1', tipo: 'Retirada', valor: 100, createdAt: 10 });
  });

  it('corrigir só o valor ajusta pela diferença', () => {
    const r = editarMovimentacao(conta(), 'm2', { tipo: 'Retirada', valor: 80, data: '2026-09-29' })!;
    expect(r.saldo).toBe(970);
  });

  it('corrigir só data e observação não mexe no saldo', () => {
    const r = editarMovimentacao(conta(), 'm1', { tipo: 'Aporte', valor: 100, data: '2026-10-02', observacao: 'Outra' })!;
    expect(r.saldo).toBe(1000);
    expect(r.movimentacoes![0]).toMatchObject({ data: '2026-10-02', observacao: 'Outra' });
  });

  it('observação vazia vira indefinida e as outras movimentações ficam intactas', () => {
    const r = editarMovimentacao(conta(), 'm1', { tipo: 'Aporte', valor: 100, data: '2026-10-01', observacao: '' })!;
    expect(r.movimentacoes![0].observacao).toBeUndefined();
    expect(r.movimentacoes![1]).toEqual(conta().movimentacoes![1]);
  });

  it('não acumula erro de ponto flutuante nos centavos', () => {
    const c = { ...conta(), saldo: 0.1 };
    const r = editarMovimentacao(c, 'm1', { tipo: 'Aporte', valor: 100.2, data: '2026-10-01' })!;
    expect(r.saldo).toBe(0.3);
  });

  it('devolve null se a movimentação não existe', () => {
    expect(editarMovimentacao(conta(), 'nao-existe', { tipo: 'Aporte', valor: 1, data: '2026-10-01' })).toBeNull();
  });

  it('não altera o objeto original', () => {
    const c = conta();
    editarMovimentacao(c, 'm1', { tipo: 'Retirada', valor: 100, data: '2026-10-01' });
    expect(c.saldo).toBe(1000);
    expect(c.movimentacoes![0].tipo).toBe('Aporte');
  });
});
