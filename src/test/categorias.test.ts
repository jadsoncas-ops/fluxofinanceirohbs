import { afterEach, describe, expect, it } from 'vitest';
import { renomearCategoria, comCategoria, lancamentosDaCategoria, podeMudarCategoria, semCategoria, categoriaDoTrabalho, categoriasDeEntrada, categoriasDeSaida, chaveCategoria, nomeCategoria, somarPorCategoria, definirCategoriasDaEmpresa } from '@/lib/financeiro/categorias';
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
    expect(lista).toContain('Elaboração de Projeto');
    expect(lista).not.toContain('Despachante');
    expect(new Set(lista.map(chaveCategoria)).size).toBe(lista.length);
  });

  it('ocultas saem da lista de escolha', () => {
    definirCategoriasDaEmpresa({ ocultas: ['Elaboração de Projeto'] });
    expect(categoriasDeEntrada([tx('A Receber', '📐 Elaboração de Projeto')])).not.toContain('Elaboração de Projeto');
  });

  it('saídas começam pela padrão e aceitam lista própria', () => {
    expect(categoriasDeSaida()).toContain('Despachante');
    definirCategoriasDaEmpresa({ saidas: ['Taxa da prefeitura'] });
    expect(categoriasDeSaida([tx('Saída', '📄 Pagamento de ART')])).toEqual(['Taxa da prefeitura', 'Pagamento de ART']);
  });

  it('apagada some da lista mesmo já usada, e volta ao adicionar de novo', () => {
    const usados = [tx('Entrada', '📐 Elaboração de Projeto')];
    const apagada = semCategoria({ entradas: ['Laudo'] }, '📐 Elaboração de Projeto', true);
    expect(categoriasDeEntrada(usados, apagada)).not.toContain('Elaboração de Projeto');
    expect(categoriasDeEntrada(usados, apagada)).toContain('Laudo');
    expect(categoriasDeEntrada(usados, comCategoria(apagada, 'Elaboração de Projeto', true))).toContain('Elaboração de Projeto');
  });

  it('apagar saída da lista padrão mantém as outras, e não mexe nas entradas', () => {
    const v = semCategoria({}, 'Vistoria', false);
    expect(categoriasDeEntrada([], v)).toContain('Vistoria');
    const w = semCategoria({}, '🏃 Despachante', false);
    expect(categoriasDeSaida([], w)).not.toContain('Despachante');
    expect(categoriasDeSaida([], w)).toContain('Comissão');
  });

  it('soma junto o que só difere por ícone, acento ou maiúscula, sem perder valor', () => {
    const t = (categoria: string, valor: number) => ({ categoria, valor });
    expect(somarPorCategoria([t('📋 Vistoria', 100), t('Vistoria', 50), t('⚙️ Custos operacionais', 120), t('', 5), t('🔄 Outros', 5)]))
      .toEqual([{ nome: 'Vistoria', valor: 150 }, { nome: 'Custos operacionais', valor: 120 }, { nome: 'Outros', valor: 10 }]);
    expect(nomeCategoria('⛽ Deslocamento/Combustível')).toBe('Deslocamento/Combustível');
    expect(nomeCategoria('NBR 12721 #2')).toBe('NBR 12721 #2');
  });

  it('acha só os lançamentos do mesmo lado', () => {
    const lista = [tx('Entrada', '📋 Vistoria'), tx('A Receber', 'Vistoria'), tx('Saída', 'Vistoria'), tx('Entrada', 'Outra')];
    expect(lancamentosDaCategoria(lista, 'Vistoria', true)).toHaveLength(2);
  });

  it('serviço com categoria apagada cai na padrão, que não pode ser apagada', () => {
    definirCategoriasDaEmpresa(semCategoria({}, 'Vistoria', true));
    expect(categoriaDoTrabalho('Vistoria')).toBe('Serviço técnico');
    expect(podeMudarCategoria('Serviço técnico', true)).toBe(false);
    expect(podeMudarCategoria('🔄 Outros', false)).toBe(false);
    expect(podeMudarCategoria('Vistoria', true)).toBe(true);
  });

  it('editar o nome: troca na lista e as cobranças do serviço seguem, mesmo renomeando de novo', () => {
    let v = renomearCategoria({}, 'Vistoria', 'Vistoria cautelar', true);
    expect(categoriasDeEntrada([], v)).toContain('Vistoria cautelar');
    expect(categoriasDeEntrada([], v)).not.toContain('Vistoria');
    v = renomearCategoria(v, 'Vistoria cautelar', 'Laudo cautelar', true);
    definirCategoriasDaEmpresa(v);
    expect(categoriaDoTrabalho('Vistoria')).toBe('Laudo cautelar');
    definirCategoriasDaEmpresa(renomearCategoria(v, 'Laudo cautelar', 'Vistoria', true));
    expect(categoriaDoTrabalho('Vistoria')).toBe('Vistoria');
    expect(categoriasDeEntrada()).toContain('Vistoria');
  });

  it('ícone escrito no nome não aparece, e a saída mantém a posição', () => {
    const v = renomearCategoria({}, 'Vistoria', '📋 Vistoria', true);
    expect(categoriasDeEntrada([], v).filter(c => chaveCategoria(c) === 'vistoria')).toEqual(['Vistoria']);
    definirCategoriasDaEmpresa(v);
    expect(categoriaDoTrabalho('Vistoria')).toBe('Vistoria');
    const antes = categoriasDeSaida([], {});
    const depois = categoriasDeSaida([], renomearCategoria({}, '🏃 Despachante', 'Cartório', false));
    expect(depois.indexOf('Cartório')).toBe(antes.indexOf('Despachante'));
    expect(depois).toHaveLength(antes.length);
  });

  it('categoria do trabalho é o serviço dele', () => {
    expect(categoriaDoTrabalho(undefined)).toBe('Serviço técnico');
    expect(categoriaDoTrabalho('Algo que não é serviço')).toBe('Algo que não é serviço');
  });
});
