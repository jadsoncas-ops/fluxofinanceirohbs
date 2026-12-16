import { describe, expect, it } from 'vitest';
import { alterarClausulas, clausulasDoTrabalho, paragrafosDigitados, posicaoAbaixo, proximoArtigo } from '@/lib/producao/convencaoClausulas';
import { CONVENCAO_ARTIGOS, CONVENCAO_DUAS_UNIDADES } from '@/lib/producao/convencaoArtigos';

const textos = (t: Parameters<typeof clausulasDoTrabalho>[0]) => clausulasDoTrabalho(t).map(c => c.texto);

describe('cláusulas da convenção por trabalho', () => {
  it('sem edição, sai o texto padrão', () => {
    expect(textos(undefined)).toEqual(CONVENCAO_ARTIGOS);
    expect(textos({ condominioDuasUnidades: true })).toEqual([...CONVENCAO_ARTIGOS, ...CONVENCAO_DUAS_UNIDADES]);
  });

  it('edita, acrescenta e remove sem mexer no padrão', () => {
    const antes = [...CONVENCAO_ARTIGOS];
    let c = alterarClausulas(undefined, 'corpo', 1, 1, ['Trocada.']);
    c = alterarClausulas({ convencaoClausulas: c }, 'corpo', 2, 0, ['Nova A.', 'Nova B.']);
    c = alterarClausulas({ convencaoClausulas: c }, 'corpo', 0, 1, []);
    expect(textos({ convencaoClausulas: c })).toEqual(['Trocada.', 'Nova A.', 'Nova B.', ...antes.slice(2)]);
    expect(CONVENCAO_ARTIGOS).toEqual(antes);
  });

  it('o Capítulo IX continua ligando e desligando depois da edição', () => {
    const convencaoClausulas = alterarClausulas(undefined, 'final', 0, 0, ['ART. 49º – Nova.']);
    expect(textos({ convencaoClausulas })).toEqual([...CONVENCAO_ARTIGOS, 'ART. 49º – Nova.']);
    expect(textos({ convencaoClausulas, condominioDuasUnidades: true })).toEqual([...CONVENCAO_ARTIGOS, ...CONVENCAO_DUAS_UNIDADES, 'ART. 49º – Nova.']);
  });

  it('abaixo da última do Capítulo IX, a nova vai para o fim', () => {
    const lista = clausulasDoTrabalho({ condominioDuasUnidades: true });
    expect(posicaoAbaixo(lista, lista.length - 1)).toEqual({ parte: 'final', indice: 0 });
    expect(posicaoAbaixo(lista, 3)).toEqual({ parte: 'corpo', indice: 4 });
  });

  it('sugere o próximo artigo e separa parágrafos', () => {
    expect(proximoArtigo(clausulasDoTrabalho(undefined))).toBe(46);
    expect(proximoArtigo(clausulasDoTrabalho({ condominioDuasUnidades: true }))).toBe(49);
    expect(paragrafosDigitados(' a \r\n\r\nb\n')).toEqual(['a', 'b']);
  });
});
