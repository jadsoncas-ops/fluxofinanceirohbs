import { describe, it, expect } from 'vitest';
import { toneDe, tonePrazo } from '@/lib/statusTone';

describe('statusTone', () => {
  it('cada domínio mapeia para o tom da especificação', () => {
    expect(toneDe('etapaTrabalho', 'Pendência/Exigência')).toBe('red');
    expect(toneDe('etapaTrabalho', 'Concluído')).toBe('green');
    expect(toneDe('documento', 'em_revisao')).toBe('yellow');
    expect(toneDe('documento', 'enviado')).toBe('blue');
    expect(toneDe('documento', 'Vigente')).toBe('green');
    expect(toneDe('parcela', 'Concluído')).toBe('green');
  });

  it('valor desconhecido ou vazio vira cinza', () => {
    expect(toneDe('tarefa', 'Qualquer coisa')).toBe('gray');
    expect(toneDe('proposta', undefined)).toBe('gray');
  });

  it('prazo: atrasado vermelho, hoje/amanhã amarelo, depois azul, concluído verde', () => {
    expect(tonePrazo(-1)).toBe('red');
    expect(tonePrazo(0)).toBe('yellow');
    expect(tonePrazo(1)).toBe('yellow');
    expect(tonePrazo(5)).toBe('blue');
    expect(tonePrazo(-3, true)).toBe('green');
    expect(tonePrazo(null)).toBe('gray');
  });
});
