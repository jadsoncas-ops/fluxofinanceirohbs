import { describe, expect, it } from 'vitest';
import { estiloDaMarca } from '@/components/documento/FolhaPadrao';

describe('estiloDaMarca', () => {
  it('aplica a cor da empresa na folha', () => {
    expect(estiloDaMarca({ corPrimaria: '#1F5EAE' })).toEqual({ '--doc-accent': '#1F5EAE', '--doc-accent-soft': '#1F5EAE1A' });
  });
  it('sem cor válida mantém o padrão', () => {
    expect(estiloDaMarca({})).toBeUndefined();
    expect(estiloDaMarca({ corPrimaria: 'azul' })).toBeUndefined();
  });
});
