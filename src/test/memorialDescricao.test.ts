import { describe, it, expect } from 'vitest';
import { descricaoAreas } from '@/lib/producao/documentoShared';
import { calcularQuadroFracao, formatarLinhaDescricao, formatarQuadroFracao } from '@/lib/producao/fracaoIdeal';
import { Unidade } from '@/lib/types';

// Caso real: Edifício Sousa (3 unidades, garagem só no Ap101).
const unidade = (id: string, priv: number, gar: number, extra: Partial<Unidade> = {}): Unidade => ({
  id, pavimento: id, nome: id, tipo: 'Apartamento', banheiros: 1, areaPrivativa: priv, areaGaragem: gar, areaComum: 22.3066, ...extra,
});
const units = [unidade('Ap01', 80.36, 0), unidade('Ap101', 96.11, 18.3602), unidade('Ap201', 50.62, 0)];
const quadro = calcularQuadroFracao(units, 106.79);
const linha = (id: string) => quadro.find(l => l.unidade.id === id)!;

describe('descrição dos pavimentos do memorial', () => {
  it('sem escolha, mantém as casas das linhas do quadro', () => {
    const l = linha('Ap101');
    expect(descricaoAreas(l, false, true, formatarLinhaDescricao(l))).toBe(
      'Área comum de 22,31m², área de garagem de 18,3602m², área privativa de 96,11m², área total de 136,7768m², fração ideal de 43,79%'
    );
  });

  it('usa as casas escolhidas para o texto', () => {
    const l = linha('Ap101');
    const f = formatarLinhaDescricao(l, { areaGaragem: 2, soma: 2 });
    expect(descricaoAreas(l, false, true, f)).toBe(
      'Área comum de 22,31m², área de garagem de 18,36m², área privativa de 96,11m², área total de 136,78m², fração ideal de 43,79%'
    );
  });

  it('tira do texto o que a unidade marcou como só no quadro', () => {
    const l = linha('Ap101');
    expect(descricaoAreas(l, false, true, formatarLinhaDescricao(l), ['areaGaragem'])).toBe(
      'Área comum de 22,31m², área privativa de 96,11m², área total de 136,7768m², fração ideal de 43,79%'
    );
  });

  it('reproduz o quadro aprovado pela prefeitura (garagem 18,36, tudo em 4 casas, % em 2)', () => {
    const aprovado = [unidade('Ap01', 80.36, 0), unidade('Ap101', 96.11, 18.36), unidade('Ap201', 50.62, 0)];
    const casas = { areaPrivativa: 4, areaGaragem: 4, areaComum: 4, soma: 4, fracaoM2: 4, fracaoPct: 2 };
    const { linhas, verificacao } = formatarQuadroFracao(calcularQuadroFracao(aprovado, 106.79), casas, undefined, casas);
    expect(linhas.map(l => [l.areaPrivativa, l.areaGaragem, l.areaComum, l.soma, l.fracaoM2, l.fracaoPct])).toEqual([
      ['80,3600', '0,0000', '22,3066', '102,6666', '35,0987', '32,87'],
      ['96,1100', '18,3600', '22,3066', '136,7766', '46,7599', '43,79'],
      ['50,6200', '0,0000', '22,3066', '72,9266', '24,9314', '23,35'],
    ]);
    expect(verificacao).toMatchObject({ areaPrivativa: '227,0900', areaGaragem: '18,3600', areaComum: '66,9198', soma: '312,3698', fracaoM2: '106,7900', fracaoPct: '100,00' });
  });

  it('com tudo oculto, devolve vazio', () => {
    const l = linha('Ap01');
    expect(descricaoAreas(l, false, true, formatarLinhaDescricao(l), ['areaComum', 'areaPrivativa', 'soma', 'fracaoPct'])).toBe('');
  });
});
