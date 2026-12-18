import { describe, it, expect } from 'vitest';
import { valorDoCampo, formatarCampoDinheiro, digitadoParaValor } from '@/components/hbs/CampoDinheiro';

describe('Campo de dinheiro', () => {
  it('lê o estado em qualquer formato que as telas guardam', () => {
    expect(valorDoCampo('')).toBeNull();
    expect(valorDoCampo(undefined)).toBeNull();
    expect(valorDoCampo(1500)).toBe(1500);
    expect(valorDoCampo('1500.5')).toBe(1500.5);
    expect(valorDoCampo('1.500,50')).toBe(1500.5);
  });

  it('mostra com R$ e milhar', () => {
    expect(formatarCampoDinheiro(1500.5)).toBe('R$ 1.500,50');
    expect(formatarCampoDinheiro(1500.5, false)).toBe('1.500,50');
    expect(formatarCampoDinheiro(null)).toBe('');
  });

  it('digitação vira centavos, sem confundir ponto e vírgula', () => {
    expect(digitadoParaValor('150000')).toBe('1500');
    expect(digitadoParaValor('R$ 1.500,005')).toBe('15000.05');
    expect(digitadoParaValor('R$ 1.500,0')).toBe('150');
    expect(digitadoParaValor('R$ ')).toBe('');
    expect(digitadoParaValor('R$ 0,005')).toBe('0.05');
  });
});
