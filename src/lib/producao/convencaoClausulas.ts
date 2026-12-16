import { ClausulasConvencao, DadosTecnicosTrabalho } from '@/lib/types';
import { CONVENCAO_ARTIGOS, CONVENCAO_DUAS_UNIDADES } from './convencaoArtigos';

/** Cláusulas da Convenção (capítulos II em diante): texto padrão ou o editado neste trabalho.
 *  As partes ficam separadas para que marcar ou desmarcar "duas unidades" depois da edição
 *  continue ligando e desligando só o Capítulo IX. */
export type ParteClausulas = keyof ClausulasConvencao;
export interface Clausula { parte: ParteClausulas; indice: number; texto: string }

type Tecnico = Pick<DadosTecnicosTrabalho, 'condominioDuasUnidades' | 'convencaoClausulas'> | undefined;

const PADRAO: Required<ClausulasConvencao> = { corpo: CONVENCAO_ARTIGOS, duasUnidades: CONVENCAO_DUAS_UNIDADES, final: [] };

const textos = (tecnico: Tecnico, parte: ParteClausulas) => tecnico?.convencaoClausulas?.[parte] ?? PADRAO[parte];

export function clausulasDoTrabalho(tecnico: Tecnico): Clausula[] {
  const partes: ParteClausulas[] = tecnico?.condominioDuasUnidades ? ['corpo', 'duasUnidades', 'final'] : ['corpo', 'final'];
  return partes.flatMap(parte => textos(tecnico, parte).map((texto, indice) => ({ parte, indice, texto })));
}

/** Cada linha do que foi digitado vira um parágrafo; linhas vazias são ignoradas. */
export function paragrafosDigitados(texto: string): string[] {
  return texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
}

/** Troca `remover` parágrafos a partir de `indice` pelos `novos`. Serve para editar, acrescentar e remover. */
export function alterarClausulas(tecnico: Tecnico, parte: ParteClausulas, indice: number, remover: number, novos: string[]): ClausulasConvencao {
  const lista = [...textos(tecnico, parte)];
  lista.splice(indice, remover, ...novos);
  return { ...tecnico?.convencaoClausulas, [parte]: lista };
}

/** Onde entra uma cláusula nova logo abaixo desta. Depois da última do Capítulo IX ela vai para o
 *  fim do documento, para não sumir se o trabalho deixar de ser de duas unidades. */
export function posicaoAbaixo(clausulas: Clausula[], i: number): { parte: ParteClausulas; indice: number } {
  const c = clausulas[i];
  const ultimaDaParte = clausulas[i + 1]?.parte !== c.parte;
  return c.parte === 'duasUnidades' && ultimaDaParte ? { parte: 'final', indice: 0 } : { parte: c.parte, indice: c.indice + 1 };
}

/** Número sugerido para um artigo acrescentado no fim. */
export function proximoArtigo(clausulas: Clausula[]): number {
  return Math.max(1, ...clausulas.map(c => Number(/^ART\.?\s*(\d+)/i.exec(c.texto)?.[1] ?? 0))) + 1;
}
