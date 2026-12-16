import { describe, expect, it } from 'vitest';
import { assinaturasTitulares, corDaMarca, empresaDoDocumento } from '@/components/documento/FolhaPadrao';
import { montarCssPaginas } from '@/components/documento/DocumentoBase';
import { dataPorExtenso, localEData } from '@/lib/documentos/localData';
import { calcularCortes } from '@/lib/documentos/ciclo';

describe('folha padrão', () => {
  it('usa a cor da empresa só quando é válida', () => {
    expect(corDaMarca({ corPrimaria: '#1F5EAE' })).toBe('#1F5EAE');
    expect(corDaMarca({})).toBeUndefined();
    expect(corDaMarca({ corPrimaria: 'azul' })).toBeUndefined();
  });
  it('a logo reserva só entra quando a empresa não enviou a dela', () => {
    expect(empresaDoDocumento({ razaoSocial: 'A' }, 'hbs.png').logoUrl).toBe('hbs.png');
    expect(empresaDoDocumento({ razaoSocial: 'A', logoUrl: 'a.png' }, 'hbs.png').logoUrl).toBe('a.png');
  });
  it('o cônjuge assina antes do titular', () => {
    const a = assinaturasTitulares([{ nome: 'Marina', cpf: '1', conjuge: { nome: 'Paulo' }, unidades: 'Térreo (01)' }], 'Requerente');
    expect(a.map(x => x.nome)).toEqual(['Paulo', 'Marina']);
    expect(a[1].papel).toBe('Requerente · CPF/CNPJ 1 · Térreo (01)');
  });
  it('sem titular, mantém o espaço de assinatura', () => {
    expect(assinaturasTitulares([], 'Requerente')).toEqual([{ nome: '(a preencher)', papel: 'Requerente' }]);
  });
  it('o nome da empresa não quebra o CSS das margens', () => {
    const css = montarCssPaginas({ nome: 'A "B" </style>' }, 'T');
    expect(css).toContain('\\"B\\"');
    expect(css).not.toContain('</style>');
  });
});

describe('local e data', () => {
  it('escreve a data por extenso e completa a UF de Itabuna', () => {
    expect(localEData('Itabuna', '16/12/2026')).toBe('Itabuna/BA, 16 de dezembro de 2026.');
    expect(localEData('Itabuna/BA', new Date(2026, 0, 5))).toBe('Itabuna/BA, 5 de janeiro de 2026.');
    expect(localEData('Ilhéus', '01/03/2026')).toBe('Ilhéus, 1 de março de 2026.');
    expect(localEData('', '01/03/2026')).toBe('1 de março de 2026.');
  });
  it('mantém o que não é data', () => expect(dataPorExtenso('(data)')).toBe('(data)'));
});

describe('cortes do PDF da aprovação', () => {
  it('documento curto fica em uma página', () => expect(calcularCortes(500, 1000, 900, [])).toEqual([0, 500]));
  it('não corta dentro de uma faixa, nem quando elas se encadeiam', () => {
    expect(calcularCortes(1500, 1000, 900, [{ topo: 980, fim: 1020 }, { topo: 950, fim: 985 }])).toEqual([0, 950, 1500]);
  });
  it('faixa maior que a página é cortada, sem laço infinito', () => {
    expect(calcularCortes(2500, 1000, 900, [{ topo: 0, fim: 2500 }])).toEqual([0, 1000, 1900, 2500]);
  });
  it('respeita a quebra forçada dos anexos', () => expect(calcularCortes(800, 1000, 900, [], [300])).toEqual([0, 300, 800]));
});
