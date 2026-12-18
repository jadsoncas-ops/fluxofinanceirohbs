import { describe, it, expect } from 'vitest';
import { dataDoRestante, umMesDepois, dataBr } from '@/lib/financeiro/dataRestante';

describe('data do restante', () => {
  it('mesma data fica no vencimento', () => {
    expect(dataDoRestante('mesma', '2026-12-10', '', '2026-12-20')).toBe('2026-12-10');
  });
  it('daqui a 1 mês conta de hoje quando já venceu', () => {
    expect(umMesDepois('2026-11-10', '2026-12-20')).toBe('2027-01-10');
  });
  it('daqui a 1 mês conta do vencimento quando ainda vai vencer', () => {
    expect(umMesDepois('2027-02-05', '2026-12-20')).toBe('2027-03-05');
  });
  it('dia 31 vira o último dia do mês curto', () => {
    expect(umMesDepois('2027-01-31', '2026-12-20')).toBe('2027-02-28');
  });
  it('outra data usa a escolhida', () => {
    expect(dataDoRestante('outra', '2026-12-10', '2027-04-15', '2026-12-20')).toBe('2027-04-15');
  });
  it('formata em dia/mês/ano', () => {
    expect(dataBr('2026-12-30')).toBe('30/12/2026');
  });
});
