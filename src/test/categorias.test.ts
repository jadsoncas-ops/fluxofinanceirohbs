import { afterEach, describe, expect, it } from 'vitest';
import { categoriaDoTrabalho, categoriasDeEntrada, categoriasDeSaida, chaveCategoria, definirCategoriasDaEmpresa } from '@/lib/financeiro/categorias';
import type { Transaction } from '@/lib/types';

const tx = (tipo: Transaction['tipo'], categoria: string): Transaction =>
  ({ id: crypto.randomUUID(), data: '2026-12-01', tipo, categoria, descricao: 'x', valor: 1, status: 'Pendente', isRepasse: false }) as Transaction;

describe('categorias do financeiro', () => {
  afterEach(() => definirCategoriasDaEmpresa(undefined));

  it('compara sem emoji e sem acento', () => {
    expect(chaveCategoria('🏠 Regularização Parcial')).toBe('regularizacao parcial');
  });

  it('entradas = serviços + criadas + já usadas, sem repetir', () => {
    definirCategoriasDaEmpresa({ entradas: ['Laudo de vizinhança'] });
    const lista = categoriasDeEntrada([tx('Entrada', '📐 Elaboração de Projeto'), tx('Saída', 'Despachante')]);
    expect(lista).toContain('Laudo de vizinhança');
    expect(lista).toContain('📐 Elaboração de Projeto');
    expect(lista).not.toContain('Despachante');
    expect(new Set(lista.map(chaveCategoria)).size).toBe(lista.length);
  });

  it('ocultas saem da lista de escolha', () => {
    definirCategoriasDaEmpresa({ ocultas: ['Elaboração de Projeto'] });
    expect(categoriasDeEntrada([tx('A Receber', '📐 Elaboração de Projeto')])).not.toContain('📐 Elaboração de Projeto');
  });

  it('saídas começam pela padrão e aceitam lista própria', () => {
    expect(categoriasDeSaida()).toContain('🏃 Despachante');
    definirCategoriasDaEmpresa({ saidas: ['Taxa da prefeitura'] });
    expect(categoriasDeSaida([tx('Saída', '📄 Pagamento de ART')])).toEqual(['Taxa da prefeitura', '📄 Pagamento de ART']);
  });

  it('categoria do trabalho é o serviço dele', () => {
    expect(categoriaDoTrabalho(undefined)).toBe('Serviço técnico');
    expect(categoriaDoTrabalho('Algo que não é serviço')).toBe('Algo que não é serviço');
  });
});
