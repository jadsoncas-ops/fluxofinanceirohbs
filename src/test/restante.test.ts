import { describe, it, expect } from 'vitest';
import type { Transaction } from '@/lib/types';
import { restanteDe } from '@/lib/financeiro/restante';

const parcela: Transaction = {
  id: 'p1', data: '2026-12-10', tipo: 'A Receber', categoria: 'Vistoria', descricao: 'Parcela 1',
  valor: 1000, status: 'Pendente', isRepasse: false, clienteId: 'c1', processId: 't1',
  dataConclusao: '2026-12-09', updatedAt: 123,
};

describe('Restante do pagamento parcial', () => {
  it('mantém cliente e trabalho da parcela original', () => {
    const r = restanteDe(parcela, { id: 'p2', valor: 400, data: '2027-01-10' });
    expect(r).toMatchObject({ id: 'p2', clienteId: 'c1', processId: 't1', categoria: 'Vistoria', valor: 400, data: '2027-01-10', status: 'Parcial', descricao: 'Parcela 1 (Restante)', originalTotal: 1000 });
    expect(r.dataConclusao).toBeUndefined();
  });

  it('repasse restante mantém parceiro, cliente e trabalho e aponta para o novo pai', () => {
    const repasse: Transaction = { ...parcela, id: 'r1', tipo: 'A Pagar', isRepasse: true, partnerId: 'pa1', parentId: 'p1', valor: 200, descricao: 'Repasse — Ana' };
    const r = restanteDe(repasse, { id: 'r2', valor: 80, data: '2027-01-10', parentId: 'p2' });
    expect(r).toMatchObject({ partnerId: 'pa1', clienteId: 'c1', processId: 't1', isRepasse: true, parentId: 'p2', tipo: 'A Pagar', originalTotal: 200 });
  });

  it('não repete "(Restante)" nem perde o total original em pagamentos parciais seguidos', () => {
    const r = restanteDe({ ...parcela, descricao: 'Parcela 1 (Restante)', originalTotal: 1000, valor: 400 }, { id: 'p3', valor: 100, data: '2027-02-10' });
    expect(r.descricao).toBe('Parcela 1 (Restante)');
    expect(r.originalTotal).toBe(1000);
  });
});
