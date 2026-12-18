import { describe, it, expect } from 'vitest';
import type { Partner, Process, Transaction } from '@/lib/types';
import { converterAvulsosEmRegra, planejarRepasses, repassesSemRegra } from '@/lib/financeiro/repasseRegra';

const fulano: Partner = { id: 'pa', nome: 'Fulano', createdAt: 0 };
const beltrano: Partner = { id: 'pb', nome: 'Beltrano', createdAt: 0 };
const trab = (repasses?: Process['repasses']): Process => ({ id: 't1', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', notas: [], createdAt: 0, updatedAt: 0, repasses } as Process);
const parcela = (id: string, valor: number, data: string, extra: Partial<Transaction> = {}): Transaction =>
  ({ id, data, tipo: 'A Receber', categoria: 'Serviço', descricao: `Parcela ${id}`, valor, status: 'Pendente', processId: 't1', clienteId: 'c1', ...extra } as Transaction);
const repasse = (id: string, partnerId: string, valor: number, extra: Partial<Transaction> = {}): Transaction =>
  ({ id, data: '2026-01-10', tipo: 'A Pagar', categoria: 'Comissão', descricao: `Repasse ${id}`, valor, status: 'Pendente', isRepasse: true, partnerId, processId: 't1', clienteId: 'c1', ...extra } as Transaction);
let n = 0;
const novoId = () => `novo${++n}`;

/** Aplica conversão + plano da regra e devolve o que sobra de repasse do parceiro. */
function aplicar(trabalho: Process, transacoes: Transaction[]) {
  const { regras, remover } = converterAvulsosEmRegra(trabalho, transacoes, novoId);
  let lista = transacoes.filter(t => !remover.includes(t.id));
  const t2 = { ...trabalho, repasses: regras };
  const plano = planejarRepasses(t2, lista, [fulano, beltrano], novoId);
  lista = lista.filter(t => !plano.remover.includes(t.id)).map(t => plano.atualizar.find(a => a.id === t.id) ?? t).concat(plano.criar);
  return { regras, lista };
}
const totalDe = (lista: Transaction[], p: string) => Math.round(lista.filter(t => t.isRepasse && t.partnerId === p).reduce((s, t) => s + t.valor, 0) * 100) / 100;

describe('repasses lançados à mão', () => {
  it('acha os parceiros sem regra, com total e pago', () => {
    const tx = [parcela('p1', 1000, '2026-02-01'), repasse('r1', 'pa', 300, { status: 'Concluído' }), repasse('r2', 'pa', 200), repasse('r3', 'pb', 50, { parentId: 'p1', processId: undefined })];
    expect(repassesSemRegra(trab(), tx)).toEqual([
      { partnerId: 'pa', total: 500, pago: 300, quantidade: 2 },
      { partnerId: 'pb', total: 50, pago: 0, quantidade: 1 },
    ]);
    expect(repassesSemRegra(trab([{ id: 'x', partnerId: 'pa', modo: 'valor', valor: 1 }]), tx).map(a => a.partnerId)).toEqual(['pb']);
  });

  it('vira regra sem mudar o total: o pago fica, o solto vai para as parcelas a receber', () => {
    const tx = [
      parcela('p1', 1000, '2026-01-01', { status: 'Concluído', tipo: 'Entrada' }),
      parcela('p2', 1000, '2026-02-01'), parcela('p3', 3000, '2026-03-01'),
      repasse('r1', 'pa', 300, { status: 'Concluído' }), repasse('r2', 'pa', 400),
    ];
    const { regras, lista } = aplicar(trab(), tx);
    expect(regras).toMatchObject([{ partnerId: 'pa', modo: 'valor', valor: 700 }]);
    expect(totalDe(lista, 'pa')).toBe(700);
    expect(lista.find(t => t.id === 'r1')).toBeDefined();
    expect(lista.find(t => t.id === 'r2')).toBeUndefined();
    expect(lista.filter(t => t.isRepasse && t.parentId).map(t => [t.parentId, t.valor])).toEqual([['p2', 100], ['p3', 300]]);
  });

  it('não apaga repasse de outro parceiro preso a uma parcela', () => {
    const tx = [parcela('p1', 1000, '2026-02-01'), repasse('r1', 'pa', 100, { parentId: 'p1' }), repasse('r2', 'pb', 50, { parentId: 'p1' })];
    const { lista } = aplicar(trab(), tx);
    expect(totalDe(lista, 'pa')).toBe(100);
    expect(totalDe(lista, 'pb')).toBe(50);
    expect(lista.filter(t => t.isRepasse)).toHaveLength(2);
  });

  it('repasse preso a parcela já recebida e ainda não pago continua lá', () => {
    const tx = [parcela('p1', 1000, '2026-01-01', { status: 'Concluído', tipo: 'Entrada' }), parcela('p2', 1000, '2026-02-01'), repasse('r1', 'pa', 100, { parentId: 'p1' })];
    const { lista } = aplicar(trab(), tx);
    expect(lista.find(t => t.id === 'r1')).toBeDefined();
    expect(totalDe(lista, 'pa')).toBe(100);
  });

  it('sem parcela a receber nada é apagado', () => {
    const tx = [parcela('p1', 1000, '2026-01-01', { status: 'Concluído', tipo: 'Entrada' }), repasse('r1', 'pa', 100)];
    const { remover } = converterAvulsosEmRegra(trab(), tx, novoId);
    expect(remover).toEqual([]);
    expect(totalDe(aplicar(trab(), tx).lista, 'pa')).toBe(100);
  });
});
