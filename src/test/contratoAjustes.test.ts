import { describe, it, expect } from 'vitest';
import type { AjustesClausulas } from '@/lib/types';
import { montarClausulas } from '@/lib/comercial/contratoClausulas';
import {
  acrescentarAbaixo, acrescentarNoFim, aplicarAjustes, editarLinha, proximoNumero, removerClausula, removerLinha, temAjustes,
} from '@/lib/comercial/contratoAjustes';

const padrao = (valor = 'R$ 100,00', parcelas = 2) => montarClausulas({
  plural: false, objeto: 'Objeto.', fases: ['Um', 'Dois'], prazoEntrega: 'Prazo.', valor, valorExtenso: 'cem reais', foro: 'Itabuna/BA',
  parcelas: Array.from({ length: parcelas }, (_, i) => ({ descricao: `P${i + 1}`, valor: 'R$ 50,00' })),
});
const ver = (a?: AjustesClausulas, c = padrao()) => aplicarAjustes(c, a);
const textos = (a?: AjustesClausulas, c = padrao()) => ver(a, c).flatMap(g => [g.titulo, ...g.linhas]).filter(Boolean).map(l => l!.texto);
const linha = (inicio: string, a?: AjustesClausulas) => ver(a).flatMap(g => [g.titulo!, ...g.linhas]).find(l => l?.texto.startsWith(inicio))!;
const grupo = (inicio: string, a?: AjustesClausulas) => ver(a).find(g => g.titulo?.texto.startsWith(inicio))!;

describe('cláusulas editadas no contrato', () => {
  it('sem edição sai o texto padrão', () => {
    expect(textos()).toEqual(padrao().flatMap(c => [c.titulo, ...c.blocos.map(b => b.texto)]));
    expect(temAjustes(undefined)).toBe(false);
  });

  it('as linhas que se editam têm chaves únicas', () => {
    const chaves = padrao().flatMap(c => c.blocos.map(b => b.chave)).filter(Boolean);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it('edita uma linha; parágrafos a mais entram logo abaixo', () => {
    const a = editarLinha({}, linha('d) Proceder'), ['d) Pagar.', 'Com juros.']);
    const t = textos(a);
    expect(t.slice(t.indexOf('d) Pagar.'), t.indexOf('d) Pagar.') + 2)).toEqual(['d) Pagar.', 'Com juros.']);
    expect(t.some(x => x.startsWith('d) Proceder'))).toBe(false);
  });

  it('acrescenta abaixo, edita e remove o que foi acrescentado', () => {
    let a = acrescentarAbaixo({}, linha('VII –'), ['Um.', 'Três.']);
    a = acrescentarAbaixo(a, linha('Um.', a), ['Dois.']);
    expect(grupo('VII –', a).linhas.slice(0, 3).map(l => l.texto)).toEqual(['Um.', 'Dois.', 'Três.']);
    a = removerLinha(editarLinha(a, linha('Dois.', a), ['Meio.']), linha('Um.', a));
    expect(grupo('VII –', a).linhas.slice(0, 2).map(l => l.texto)).toEqual(['Meio.', 'Três.']);
    a = removerLinha(removerLinha(a, linha('Meio.', a)), linha('Meio.', a));
    expect(textos(a)).toEqual(textos());
    expect(temAjustes(a)).toBe(false);
  });

  it('remover uma linha padrão mantém o que foi escrito abaixo dela', () => {
    const a = removerLinha(acrescentarAbaixo({}, linha('a) Se'), ['Extra.']), linha('a) Se'));
    expect(grupo('VII –', a).linhas.map(l => l.texto.slice(0, 6))).toEqual(['Extra.', 'b) Se ']);
  });

  it('valor e parcelas continuam automáticos depois da edição', () => {
    const a = editarLinha(acrescentarAbaixo({}, linha('- P2'), ['Atraso: multa de 2%.']), linha('Os pagamentos deverão ser'), ['Pagamento por PIX.']);
    const t = textos(a, padrao('R$ 999,00', 1));
    expect(t.join('\n')).toContain('R$ 999,00');
    expect(t.slice(t.indexOf('- P1 – R$ 50,00'), t.indexOf('- P1 – R$ 50,00') + 3)).toEqual(['- P1 – R$ 50,00', 'Atraso: multa de 2%.', 'Pagamento por PIX.']);
  });

  it('cláusula nova no fim vira título e sai inteira', () => {
    expect(proximoNumero(ver())).toBe('IX');
    const a = acrescentarNoFim(acrescentarNoFim({}, ['IX – DO SIGILO', 'Texto.']), ['X – OUTRA', 'a) Item.']);
    expect(grupo('IX –', a).linhas.map(l => l.texto)).toEqual(['Texto.']);
    expect(grupo('X –', a).linhas[0].recuo).toBe(true);
    const b = removerClausula(a, grupo('IX –', a));
    expect(textos(b).slice(-2)).toEqual(['X – OUTRA', 'a) Item.']);
    expect(textos(b)).not.toContain('Texto.');
  });

  it('remove a cláusula padrão inteira', () => {
    const t = textos(removerClausula({}, grupo('VII –')));
    expect(t.join()).not.toMatch(/PENAL|multa de 20%/);
    expect(t).toContain('VIII – DO FORO');
  });
});
