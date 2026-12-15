import { describe, expect, it } from 'vitest';
import { situacaoDoPlano } from '@/lib/plano';

describe('situação do plano', () => {
  const hoje = '2026-12-15';
  it('cortesia nunca avisa', () => {
    expect(situacaoDoPlano({ plano: 'cortesia' }, hoje)).toMatchObject({ estado: 'cortesia', avisar: false });
  });
  it('teste: avisa na última semana', () => {
    expect(situacaoDoPlano({ plano: 'teste', teste_ate: '2026-12-29' }, hoje)).toMatchObject({ estado: 'teste', dias: 14, avisar: false });
    expect(situacaoDoPlano({ plano: 'teste', teste_ate: '2026-12-20' }, hoje)).toMatchObject({ estado: 'teste', dias: 5, avisar: true });
  });
  it('teste vencido sem pagamento fica somente leitura no dia seguinte', () => {
    expect(situacaoDoPlano({ plano: 'teste', teste_ate: '2026-12-14' }, hoje).estado).toBe('somente_leitura');
  });
  it('pago vencido tem 7 dias de tolerância', () => {
    expect(situacaoDoPlano({ plano: 'essencial', pago_ate: '2026-12-10' }, hoje)).toMatchObject({ estado: 'tolerancia', bloqueiaEm: '2026-12-17' });
    expect(situacaoDoPlano({ plano: 'essencial', pago_ate: '2026-12-07' }, hoje).estado).toBe('somente_leitura');
  });
  it('pago em dia', () => {
    expect(situacaoDoPlano({ plano: 'escritorio', teste_ate: '2026-11-01', pago_ate: '2027-01-15' }, hoje)).toMatchObject({ estado: 'em_dia', avisar: false });
  });
});
