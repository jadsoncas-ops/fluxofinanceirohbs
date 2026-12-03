import { describe, expect, it } from 'vitest';
import { nomeDoPapel, PERMISSOES } from '@/lib/permissoes';

describe('permissoes do HBS', () => {
  it('mantém configurações administrativas apenas para admin', () => {
    expect(PERMISSOES.configuracoes('admin')).toBe(true);
    expect(PERMISSOES.configuracoes('membro')).toBe(false);
  });

  it('permite operação para a equipe e mostra o nome correto do papel', () => {
    expect(PERMISSOES.podeOperar('membro')).toBe(true);
    expect(nomeDoPapel('admin')).toBe('Administrador');
    expect(nomeDoPapel('membro')).toBe('Membro da equipe');
  });
});
