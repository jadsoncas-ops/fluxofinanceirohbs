import { describe, it, expect } from 'vitest';
import { dividirParcelas, lerValor, somarMeses } from '@/lib/novoServico';

describe('novo serviço', () => {
  it('lê valor no padrão brasileiro e com ponto', () => {
    expect(lerValor('1.500,50')).toBe(1500.5);
    expect(lerValor('R$ 3.000')).toBe(3000);
    expect(lerValor('2500.75')).toBe(2500.75);
    expect(lerValor('')).toBe(0);
  });

  it('soma meses sem pular para o mês seguinte no fim do mês', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(somarMeses('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('divide em parcelas que fecham o total exato', () => {
    const p = dividirParcelas(1000, 3, '2026-12-14');
    expect(p.map(x => x.valor)).toEqual([333.33, 333.33, 333.34]);
    expect(p.map(x => x.data)).toEqual(['2026-12-14', '2027-01-14', '2027-02-14']);
    expect(dividirParcelas(800, 1, '2026-12-20')).toEqual([{ data: '2026-12-20', valor: 800 }]);
  });
});
