import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Contrato, ContratoParcela, Process, Proposta, Transaction } from '@/lib/types';

const storage = vi.hoisted(() => ({
  updateProcess: vi.fn(), updateProposta: vi.fn(), registrarEvento: vi.fn(), getProcesses: vi.fn(), addContrato: vi.fn(),
  getNextContratoCodigo: vi.fn(), getContratos: vi.fn(), getTransactions: vi.fn(), addTransactions: vi.fn(), addTransaction: vi.fn(),
  updateTransaction: vi.fn(), deleteTransaction: vi.fn(),
}));
vi.mock('@/lib/storage', () => storage);

import { aprovarPropostaEGerarContrato, cobrancasAParte, impedimentoDasParcelas, sincronizarParcelas } from '@/lib/comercial/fluxo';
import { FORMAS_PADRAO } from '@/lib/comercial/formasPagamento';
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

  it('parcela por etapa casa com a cobrança pelo valor e guarda a data dela', () => {
    storage.getTransactions.mockReturnValue([tx('b', 2000, '2027-01-17'), tx('a', 2000, '2026-12-17')]);
    const c = aprovarPropostaEGerarContrato(proposta({ parcelasPagamento: [
      { descricao: 'Na assinatura', valor: 2000, vencimento: '2026-12-16', marco: true }, { descricao: 'No protocolo', valor: 2000, vencimento: '2027-01-16', marco: true },
    ] }));
    expect(c.parcelas.map(p => [p.descricao, p.transactionId, p.vencimento, p.marco])).toEqual([['Na assinatura', 'a', '2026-12-17', true], ['No protocolo', 'b', '2027-01-17', true]]);
    expect(storage.addTransactions).not.toHaveBeenCalled();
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

describe('mudar as parcelas de um contrato', () => {
  const parcela = (id: string, valor: number, p: Partial<ContratoParcela> = {}): ContratoParcela => ({ id, descricao: id, valor, vencimento: '2026-12-20', transactionId: `tx-${id}`, ...p });
  const contrato = (parcelas: ContratoParcela[]) => ({ id: 'ct', trabalhoId: 't1', parcelas } as Contrato);
  const antes = [parcela('a', 2000), parcela('b', 2000)];

  it('muda só a cobrança que mudou, cria a nova e retira a removida', () => {
    storage.getTransactions.mockReturnValue([tx('tx-a', 2000, '2026-12-20'), tx('tx-b', 2000, '2026-12-20')]);
    const r = sincronizarParcelas(contrato(antes), [antes[0], parcela('n', 2000, { descricao: 'No protocolo', transactionId: undefined, marco: true })]);
    expect(storage.updateTransaction).not.toHaveBeenCalled();
    expect(storage.deleteTransaction.mock.calls).toEqual([['tx-b']]);
    expect(storage.addTransaction).toHaveBeenCalledTimes(1);
    expect(r[1]).toMatchObject({ marco: true, transactionId: storage.addTransaction.mock.calls[0][0].id });

    sincronizarParcelas(contrato(antes), [parcela('a', 1500, { descricao: 'Na assinatura' }), parcela('b', 2500)]);
    expect(storage.updateTransaction.mock.calls.map(c => [c[0].id, c[0].valor, c[0].descricao])).toEqual([['tx-a', 1500, 'Na assinatura — Casa'], ['tx-b', 2500, 'tx-b']]);
  });

  it('cobranças lançadas à parte não mudam nem se repetem', () => {
    storage.getTransactions.mockReturnValue([tx('x', 4000, '2026-12-20')]);
    const c = contrato([parcela('a', 4000, { transactionId: undefined })]);
    expect(cobrancasAParte(c)).toBe(true);
    sincronizarParcelas(c, [parcela('a', 2000, { transactionId: undefined }), parcela('b', 2000, { transactionId: undefined })]);
    for (const f of [storage.addTransaction, storage.updateTransaction, storage.deleteTransaction]) expect(f).not.toHaveBeenCalled();
  });

  it('não deixa tirar parcela já recebida nem com repasse', () => {
    storage.getTransactions.mockReturnValue([tx('tx-a', 2000, '2026-12-20', { status: 'Concluído' }), tx('tx-b', 2000, '2026-12-20'), tx('r', 100, '2026-12-20', { parentId: 'tx-b', isRepasse: true })]);
    expect(impedimentoDasParcelas(contrato(antes), [antes[1]])).toContain('já foi recebida');
    expect(impedimentoDasParcelas(contrato(antes), [antes[0]])).toContain('repasse');
    expect(impedimentoDasParcelas(contrato(antes), antes)).toBeNull();
  });
});

describe('dados que a proposta traz do trabalho', () => {
  it('usa as cobranças quando fecham com o valor; senão, a forma de pagamento padrão', () => {
    expect(parcelasIniciais([tx('a', 1333.33, '2026-12-20'), tx('b', 1333.33, '2027-01-20'), tx('c', 1333.34, '2027-02-20')], 4000, '2026-12-16', FORMAS_PADRAO[0])).toHaveLength(3);
    expect(parcelasIniciais([tx('a', 1000, '2026-12-20')], 4000, '2026-12-16', FORMAS_PADRAO[0]).map(p => [p.valor, p.marco])).toEqual([[2000, true], [2000, true]]);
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
