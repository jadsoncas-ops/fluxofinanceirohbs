import { describe, it, expect } from 'vitest';
import type { Partner, Process, Transaction } from '@/lib/types';
import { planejarRepasses, totalDaRegra, descreverRegra } from '@/lib/financeiro/repasseRegra';

const fulano: Partner = { id: 'pa', nome: 'Fulano', createdAt: 0 };
const trab = (repasses: Process['repasses']): Process => ({ id: 't1', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', notas: [], createdAt: 0, updatedAt: 0, repasses } as Process);
const parcela = (id: string, valor: number, data: string, extra: Partial<Transaction> = {}): Transaction =>
  ({ id, data, tipo: 'A Receber', categoria: '', descricao: `Parcela ${id}`, valor, status: 'Pendente', isRepasse: false, processId: 't1', clienteId: 'c1', ...extra });
let n = 0;
const novoId = () => `novo${++n}`;

describe('Repasse como regra do trabalho', () => {
  it('10% de cada parcela cria um repasse preso a cada parcela', () => {
    const p = planejarRepasses(trab([{ id: 'r', partnerId: 'pa', modo: 'percentual', valor: 10 }]),
      [parcela('a', 1000, '2027-01-10'), parcela('b', 500, '2027-02-10')], [fulano], novoId);
    expect(p.criar).toHaveLength(2);
    expect(p.criar[0]).toMatchObject({ parentId: 'a', valor: 100, partnerId: 'pa', processId: 't1', clienteId: 'c1', tipo: 'A Pagar', isRepasse: true, data: '2027-01-10' });
    expect(p.criar[1]).toMatchObject({ parentId: 'b', valor: 50 });
    expect(p.criar[0].descricao).toBe('Repasse — Fulano — Parcela a');
  });

  it('valor fixo é dividido na proporção das parcelas, sem perder centavo', () => {
    const p = planejarRepasses(trab([{ id: 'r', partnerId: 'pa', modo: 'valor', valor: 100 }]),
      [parcela('a', 1, '2027-01-10'), parcela('b', 1, '2027-02-10'), parcela('c', 1, '2027-03-10')], [fulano], novoId);
    expect(p.criar.map(t => t.valor)).toEqual([33.33, 33.33, 33.34]);
  });

  it('valor fixo desconta o que já foi pago ao parceiro', () => {
    const txs = [
      parcela('a', 1000, '2026-12-10', { status: 'Concluído', tipo: 'Entrada' }),
      { ...parcela('ra', 200, '2026-12-10', { status: 'Concluído', tipo: 'Saída' }), isRepasse: true, partnerId: 'pa', parentId: 'a' },
      parcela('b', 1000, '2027-01-10'),
    ];
    const p = planejarRepasses(trab([{ id: 'r', partnerId: 'pa', modo: 'valor', valor: 500 }]), txs, [fulano], novoId);
    expect(p.criar).toHaveLength(1);
    expect(p.criar[0]).toMatchObject({ parentId: 'b', valor: 300 });
  });

  it('ajusta o repasse pendente quando a parcela muda e não mexe no que já está certo', () => {
    const regra = trab([{ id: 'r', partnerId: 'pa', modo: 'percentual', valor: 10 }]);
    const rep = { ...parcela('rb', 50, '2027-02-10'), tipo: 'A Pagar' as const, isRepasse: true, partnerId: 'pa', parentId: 'b' };
    const repOk = { ...parcela('rc', 30, '2027-03-10'), tipo: 'A Pagar' as const, isRepasse: true, partnerId: 'pa', parentId: 'c' };
    const p = planejarRepasses(regra, [parcela('b', 800, '2027-02-10'), rep, parcela('c', 300, '2027-03-10'), repOk], [fulano], novoId);
    expect(p.criar).toHaveLength(0);
    expect(p.atualizar).toHaveLength(1);
    expect(p.atualizar[0]).toMatchObject({ id: 'rb', valor: 80 });
  });

  it('regra apagada remove só os repasses pendentes que ela controlava', () => {
    const rep = { ...parcela('rb', 50, '2027-02-10'), tipo: 'A Pagar' as const, isRepasse: true, partnerId: 'pa', parentId: 'b' };
    const pago = { ...parcela('ra', 50, '2026-12-10', { status: 'Concluído', tipo: 'Saída' }), isRepasse: true, partnerId: 'pa', parentId: 'a' };
    const p = planejarRepasses(trab([]), [parcela('a', 500, '2026-12-10', { status: 'Concluído', tipo: 'Entrada' }), pago, parcela('b', 500, '2027-02-10'), rep], [fulano], novoId);
    expect(p.remover).toEqual(['rb']);
  });

  it('total e frase da regra', () => {
    const t = trab([]);
    expect(totalDaRegra({ id: 'r', partnerId: 'pa', modo: 'percentual', valor: 10 }, t, [parcela('a', 1000, '2027-01-10'), parcela('b', 500, '2027-02-10')])).toBe(150);
    expect(descreverRegra({ modo: 'percentual', valor: 10 })).toBe('10% de cada parcela');
    expect(descreverRegra({ modo: 'valor', valor: 500 })).toMatch(/R\$\s?500,00 no total/);
  });
});

describe('Mudar o valor do parceiro (sem tirar a regra)', () => {
  // Caso real: R$ 250 no total já pagos na 1ª parcela; o combinado sobe para R$ 500.
  const pago = { ...parcela('r1', 250, '2026-09-30', { status: 'Concluído', tipo: 'Saída' }), isRepasse: true, partnerId: 'pa', parentId: 'a' };
  const base = [
    parcela('a', 1600, '2026-09-24', { status: 'Concluído', tipo: 'Entrada' }),
    parcela('c', 800, '2026-12-14', { status: 'Concluído', tipo: 'Entrada' }),
    parcela('b', 800, '2026-10-30'),
    pago,
  ];

  it('a diferença vira um repasse só, preso à parcela que falta receber', () => {
    const p = planejarRepasses(trab([{ id: 'r', partnerId: 'pa', modo: 'valor', valor: 500 }]), base, [fulano], novoId);
    expect(p.criar).toHaveLength(1);
    expect(p.criar[0]).toMatchObject({ parentId: 'b', valor: 250, partnerId: 'pa', status: 'Pendente' });
    expect(p.atualizar).toHaveLength(0);
    expect(p.remover).toHaveLength(0);
  });

  it('depois de pago antes da parcela, não cria outro repasse', () => {
    const pagoAgora = { ...parcela('r2', 250, '2026-10-30', { status: 'Concluído', tipo: 'Saída' }), isRepasse: true, partnerId: 'pa', parentId: 'b' };
    const p = planejarRepasses(trab([{ id: 'r', partnerId: 'pa', modo: 'valor', valor: 500 }]), [...base, pagoAgora], [fulano], novoId);
    expect(p.criar).toHaveLength(0);
    expect(p.atualizar).toHaveLength(0);
    expect(p.remover).toHaveLength(0);
  });
});
