import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Process, Proposta, Transaction } from '@/lib/types';

const storage = vi.hoisted(() => ({
  updateProcess: vi.fn(), updateProposta: vi.fn(), registrarEvento: vi.fn(), getProcesses: vi.fn(), addContrato: vi.fn(),
  getNextContratoCodigo: vi.fn(), getContratos: vi.fn(), getTransactions: vi.fn(), addTransactions: vi.fn(), addTransaction: vi.fn(),
}));
vi.mock('@/lib/storage', () => storage);

import { aprovarPropostaEGerarContrato } from '@/lib/comercial/fluxo';
import { escopoSugerido, gruposDaProposta, lerItens, montarItens, parcelasIniciais, propostaDoTrabalho } from '@/lib/comercial/propostaDoTrabalho';

const trabalho = (p: Partial<Process> = {}) => ({ id: 't1', clienteId: 'c1', objeto: 'Casa', tipoTrabalho: 'Vistoria', valorContrato: 4000, ...p } as Process);
const tx = (id: string, valor: number, data: string, p: Partial<Transaction> = {}) =>
  ({ id, valor, data, tipo: 'A Receber', status: 'Pendente', isRepasse: false, processId: 't1', clienteId: 'c1', descricao: id, categoria: 'x', ...p } as Transaction);
const proposta = (p: Partial<Proposta> = {}) => ({
  id: 'p1', codigo: 'PRP-001', clienteId: 'c1', trabalhoId: 't1', titulo: 'Vistoria', itens: [], status: 'Rascunho',
  resultado: { precoVenda: 4000, valorFechado: true }, createdAt: 1,
  parcelasPagamento: [{ descricao: 'Entrada', valor: 2000, vencimento: '2026-12-20' }, { descricao: 'Entrega', valor: 2000, vencimento: '2027-01-20' }], ...p,
} as Proposta);

beforeEach(() => {
  Object.values(storage).forEach(f => f.mockReset());
  storage.getProcesses.mockReturnValue([trabalho()]);
  storage.getContratos.mockReturnValue([]);
  storage.getTransactions.mockReturnValue([]);
  storage.getNextContratoCodigo.mockReturnValue('CTR-0001');
});

describe('aprovar proposta feita a partir do trabalho', () => {
  it('liga o contrato ao trabalho e às cobranças que já existem, sem criar outras', () => {
    storage.getTransactions.mockReturnValue([tx('b', 2000, '2027-01-20'), tx('a', 2000, '2026-12-20'), tx('r', 500, '2026-12-20', { isRepasse: true })]);
    const c = aprovarPropostaEGerarContrato(proposta());
    expect(c).toMatchObject({ trabalhoId: 't1', valor: 4000 });
    expect(c.parcelas.map(p => [p.descricao, p.transactionId])).toEqual([['Entrada', 'a'], ['Entrega', 'b']]);
    expect(storage.addTransactions).not.toHaveBeenCalled();
    expect(storage.updateProcess).toHaveBeenCalledTimes(1);
    expect(storage.updateProcess.mock.calls[0][0]).toMatchObject({ id: 't1', contratoId: c.id, valorContrato: 4000 });
  });

  it('cobranças diferentes ficam como estão; o contrato leva as parcelas aprovadas', () => {
    storage.getTransactions.mockReturnValue([tx('a', 4000, '2026-12-20')]);
    const c = aprovarPropostaEGerarContrato(proposta());
    expect(c.parcelas.map(p => [p.valor, p.transactionId])).toEqual([[2000, undefined], [2000, undefined]]);
    expect(storage.addTransactions).not.toHaveBeenCalled();
  });

  it('trabalho sem cobrança: as parcelas aprovadas viram lançamentos a receber', () => {
    const c = aprovarPropostaEGerarContrato(proposta());
    const novas = storage.addTransactions.mock.calls[0][0] as Transaction[];
    expect(novas.map(t => [t.data, t.valor, t.processId, t.tipo])).toEqual([['2026-12-20', 2000, 't1', 'A Receber'], ['2027-01-20', 2000, 't1', 'A Receber']]);
    expect(c.parcelas.map(p => p.transactionId)).toEqual(novas.map(t => t.id));
  });

  it('aprovar de novo devolve o mesmo contrato', () => {
    storage.getContratos.mockReturnValue([{ id: 'ct', propostaId: 'p1' }]);
    expect(aprovarPropostaEGerarContrato(proposta()).id).toBe('ct');
    expect(storage.addContrato).not.toHaveBeenCalled();
  });

  it('proposta sem trabalho segue como antes', () => {
    const c = aprovarPropostaEGerarContrato(proposta({ trabalhoId: null }));
    expect(c).toMatchObject({ trabalhoId: null, parcelas: [] });
    expect(storage.updateProcess).not.toHaveBeenCalled();
    expect(storage.addTransactions).not.toHaveBeenCalled();
  });
});

describe('dados que a proposta traz do trabalho', () => {
  it('usa as cobranças quando fecham com o valor; senão, uma parcela só', () => {
    expect(parcelasIniciais([tx('a', 1333.33, '2026-12-20'), tx('b', 1333.33, '2027-01-20'), tx('c', 1333.34, '2027-02-20')], 4000, '2026-12-16')).toHaveLength(3);
    expect(parcelasIniciais([tx('a', 1000, '2026-12-20')], 4000, '2026-12-16')).toEqual([{ descricao: 'Pagamento único', valor: 4000, vencimento: '2026-12-16' }]);
  });

  it('sugere o escopo pelo serviço e mantém o que foi escrito à mão', () => {
    expect(escopoSugerido('Instituição de condomínio').etapas).toContain('inst-convencao');
    expect(escopoSugerido('Regularização de imóvel').etapas).not.toContain('inst-convencao');
    expect(escopoSugerido('Vistoria')).toEqual({ etapas: [], outros: ['Vistoria'] });
    const itens = montarItens(['levantamento'], ['Vistoria', ' ']);
    expect(lerItens(itens)).toEqual({ etapas: ['levantamento'], outros: ['Vistoria'] });
    expect(gruposDaProposta(itens).slice(-1)).toEqual(['Outros serviços']);
  });

  it('mostra a proposta mais recente do trabalho, fora as perdidas', () => {
    const ps = [proposta(), proposta({ id: 'p2', createdAt: 2 }), proposta({ id: 'p3', createdAt: 3, status: 'Perdida' }), proposta({ id: 'p4', createdAt: 4, trabalhoId: 'outro' })];
    expect(propostaDoTrabalho(ps, { id: 't1' })?.id).toBe('p2');
  });
});
