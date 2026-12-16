import { describe, it, expect, afterEach } from 'vitest';
import { aplicarForma, definirFormasDaEmpresa, dividirPorPercentual, erroDaForma, FORMAS_PADRAO, formasDePagamento } from '@/lib/comercial/formasPagamento';

afterEach(() => definirFormasDaEmpresa(null));
const forma = (id: string) => FORMAS_PADRAO.find(f => f.id === id)!;

describe('formas de pagamento', () => {
  it('a padrão é metade na assinatura e metade no protocolo na prefeitura', () => {
    expect(aplicarForma(formasDePagamento()[0], 3500, '2026-12-16')).toEqual([
      { descricao: 'Na assinatura do contrato', valor: 1750, vencimento: '2026-12-16', marco: true },
      { descricao: 'No protocolo do processo na prefeitura', valor: 1750, vencimento: '2027-01-16', marco: true },
    ]);
  });

  it('todas as formas prontas são válidas e fecham centavo por centavo', () => {
    for (const f of FORMAS_PADRAO) {
      expect(erroDaForma(f)).toBeNull();
      const centavos = aplicarForma(f, 1000.01, '2026-12-16').reduce((s, p) => s + Math.round(p.valor * 100), 0);
      expect(centavos).toBe(100001);
    }
  });

  it('três vezes sai em partes iguais e no mesmo dia do mês', () => {
    expect(aplicarForma(forma('3x'), 4000, '2026-12-31').map(p => [p.valor, p.vencimento])).toEqual([[1333.33, '2026-12-31'], [1333.33, '2027-01-31'], [1333.34, '2027-02-28']]);
    expect(dividirPorPercentual(4000, [33.33, 33.33, 33.33])).toEqual([1333.33, 1333.33, 1333.34]);
  });

  it('recusa percentual que não fecha', () => {
    const f = forma('assinatura-entrega');
    expect(erroDaForma({ ...f, parcelas: [{ ...f.parcelas[0], percentual: 40 }, f.parcelas[1]] })).toContain('somam 90%');
    expect(erroDaForma({ ...f, nome: ' ' })).toContain('nome');
  });

  it('usa as da empresa; gravação inválida volta para as padrão', () => {
    definirFormasDaEmpresa({ formas: [forma('a-vista')] });
    expect(formasDePagamento()).toHaveLength(1);
    definirFormasDaEmpresa({ formas: [] });
    expect(formasDePagamento()).toBe(FORMAS_PADRAO);
  });
});
