import type { AjustesClausulas } from '@/lib/types';
import type { ClausulaPadrao } from './contratoClausulas';

/**
 * Cláusulas alteradas, acrescentadas ou removidas em um contrato. Guarda só a diferença para o
 * texto padrão, linha a linha: valor, parcelas, objeto e fases continuam vindo dos dados do contrato
 * mesmo depois de outra cláusula ter sido editada.
 */

/** Uma linha do contrato na folha: título de cláusula ou parágrafo. */
export interface LinhaContrato {
  texto: string;
  recuo?: boolean;
  titulo?: boolean;
  /** Cláusula padrão de onde a linha veio. */
  clausula?: string;
  /** Linha padrão em que a edição e os acréscimos se prendem. Sem isto, nada entra logo abaixo. */
  chave?: string;
  /** Vem de um dado do contrato: muda no campo próprio, não na cláusula. */
  auto?: 'servico' | 'pagamento';
  /** Posição em `depois[chave]`, quando a linha foi acrescentada à mão. */
  extra?: number;
}

export interface GrupoContrato { titulo?: LinhaContrato; linhas: LinhaContrato[] }

/** Chave dos acréscimos no fim do contrato, depois da última cláusula padrão. */
const FIM = 'fim';

const ehTitulo = (t: string) => /^(CL[ÁA]USULA\b|[IVXL]+\s*[–—-]\s*\S)/.test(t);
const temRecuo = (t: string) => /^([a-z]\)|\d+[.)]\s|-\s)/.test(t);

export function aplicarAjustes(clausulas: ClausulaPadrao[], ajustes: AjustesClausulas = {}): GrupoContrato[] {
  const linhas: LinhaContrato[] = [];
  const acrescentar = (chave: string, clausula?: string) => (ajustes.depois?.[chave] ?? []).forEach((texto, extra) =>
    linhas.push({ texto, chave, clausula, extra, titulo: ehTitulo(texto), recuo: temRecuo(texto) }));

  for (const c of clausulas) {
    if (ajustes.removidas?.includes(c.id)) continue;
    const padrao: LinhaContrato[] = [{ texto: c.titulo, titulo: true, chave: `${c.id}.titulo` }, ...c.blocos];
    for (const b of padrao) {
      const editado = b.chave && !b.auto ? ajustes.textos?.[b.chave] : undefined;
      if (editado !== null) linhas.push({ ...b, clausula: c.id, ...(editado !== undefined ? { texto: editado, recuo: b.titulo ? undefined : temRecuo(editado) } : {}) });
      if (b.chave) acrescentar(b.chave, c.id);
    }
  }
  acrescentar(FIM);

  const grupos: GrupoContrato[] = [];
  for (const l of linhas) {
    if (l.titulo || grupos.length === 0) grupos.push(l.titulo ? { titulo: l, linhas: [] } : { linhas: [l] });
    else grupos[grupos.length - 1].linhas.push(l);
  }
  return grupos;
}

const trocar = (a: AjustesClausulas, chave: string, indice: number, remover: number, novos: string[]): AjustesClausulas => {
  const lista = [...(a.depois?.[chave] ?? [])];
  lista.splice(indice, remover, ...novos);
  const { [chave]: _antiga, ...outras } = a.depois ?? {};
  return { ...a, depois: lista.length ? { ...outras, [chave]: lista } : outras };
};

/** O primeiro parágrafo digitado toma o lugar da linha; os demais entram logo abaixo. */
export function editarLinha(a: AjustesClausulas, l: LinhaContrato, novos: string[]): AjustesClausulas {
  if (!l.chave || novos.length === 0) return a;
  if (l.extra !== undefined) return trocar(a, l.chave, l.extra, 1, novos);
  return trocar({ ...a, textos: { ...a.textos, [l.chave]: novos[0] } }, l.chave, 0, 0, novos.slice(1));
}

export function acrescentarAbaixo(a: AjustesClausulas, l: LinhaContrato, novos: string[]): AjustesClausulas {
  return l.chave ? trocar(a, l.chave, l.extra === undefined ? 0 : l.extra + 1, 0, novos) : a;
}

export function acrescentarNoFim(a: AjustesClausulas, novos: string[]): AjustesClausulas {
  return trocar(a, FIM, a.depois?.[FIM]?.length ?? 0, 0, novos);
}

export function removerLinha(a: AjustesClausulas, l: LinhaContrato): AjustesClausulas {
  if (!l.chave) return a;
  if (l.extra !== undefined) return trocar(a, l.chave, l.extra, 1, []);
  return { ...a, textos: { ...a.textos, [l.chave]: null } };
}

/** Tira a cláusula inteira: a padrão pelo id; a acrescentada, do título até o próximo título. */
export function removerClausula(a: AjustesClausulas, g: GrupoContrato): AjustesClausulas {
  const t = g.titulo;
  if (!t?.chave) return a;
  if (t.extra === undefined) return t.clausula ? { ...a, removidas: [...(a.removidas ?? []), t.clausula] } : a;
  const quantas = 1 + g.linhas.filter(l => l.chave === t.chave && l.extra !== undefined).length;
  return trocar(a, t.chave, t.extra, quantas, []);
}

export const temAjustes = (a: AjustesClausulas | undefined) =>
  !!a && (Object.keys(a.textos ?? {}).length > 0 || Object.keys(a.depois ?? {}).length > 0 || !!a.removidas?.length);

const ROMANOS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
/** Número sugerido para uma cláusula nova no fim ("IX"). */
export function proximoNumero(grupos: GrupoContrato[]): string {
  let n = grupos.filter(g => g.titulo).length + 1;
  let r = '';
  for (const [v, s] of ROMANOS) while (n >= v) { r += s; n -= v; }
  return r;
}
