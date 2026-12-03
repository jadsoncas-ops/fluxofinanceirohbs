import { describe, expect, it } from 'vitest';
import { interpretarPedido } from '@/lib/assistenteFluxos';

describe('interpretarPedido', () => {
  it('identifica proposta e pergunta o próximo dado', () => {
    const resultado = interpretarPedido('preciso gerar uma proposta');
    expect(resultado.fluxo).toBe('proposta');
    expect(resultado.pergunta).toContain('nome do cliente');
    expect(resultado.acao?.rota).toBe('/comercial');
  });

  it('identifica entrada financeira', () => {
    const resultado = interpretarPedido('registrar recebimento do cliente');
    expect(resultado.fluxo).toBe('entrada');
    expect(resultado.acao?.rota).toBe('/caixa');
  });

  it('oferece ajuda quando não reconhece o pedido', () => {
    const resultado = interpretarPedido('preciso de ajuda');
    expect(resultado.fluxo).toBeNull();
    expect(resultado.acao).toBeNull();
  });
});
