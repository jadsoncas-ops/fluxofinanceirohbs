/**
 * Categorias do financeiro, por empresa. Antes eram uma lista fixa no código; agora:
 * - entradas = os serviços da empresa (Configurações › Serviços) + as que a empresa criou;
 * - saídas = a lista da empresa (começa com a padrão);
 * - nos dois casos, as categorias já usadas em lançamentos continuam aparecendo (nada antigo some);
 * - "ocultas" só tira da lista de escolha: lançamentos antigos mantêm o texto e os relatórios somam igual.
 * Guardado em hbs_app_settings (chave `categorias_financeiro`), sem migração.
 */
import { CATEGORIAS_SAIDA, type Transaction, type TransactionType } from '@/lib/types';
import { nomesDeServicos, tipoDoTrabalho } from '@/lib/trabalhos/tiposServico';

export interface CategoriasDaEmpresa {
  /** Categorias de entrada criadas pela empresa (além dos serviços). */
  entradas?: string[];
  /** Lista de saídas da empresa; sem ela, vale a padrão. */
  saidas?: string[];
  /** Escondidas da lista de escolha (comparação sem acento/emoji). */
  ocultas?: string[];
}

let daEmpresa: CategoriasDaEmpresa = {};

/** Chamado pelo storage ao carregar ou quando outra pessoa salva. */
export function definirCategoriasDaEmpresa(valor: CategoriasDaEmpresa | null | undefined) {
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : undefined);
  daEmpresa = { entradas: lista(valor?.entradas), saidas: lista(valor?.saidas), ocultas: lista(valor?.ocultas) };
}

export function categoriasDaEmpresa(): CategoriasDaEmpresa {
  return daEmpresa;
}

/** Chave de comparação: sem emoji, sem acento, minúsculas. "🏠 Regularização" = "regularizacao". */
export function chaveCategoria(c: string): string {
  return c
    .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().toLowerCase().replace(/\s+/g, ' ');
}

function unicas(lista: string[]): string[] {
  const vistas = new Set<string>();
  return lista.filter(c => {
    const k = chaveCategoria(c);
    if (!k || vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

const ehEntrada = (tipo: TransactionType) => tipo === 'Entrada' || tipo === 'A Receber';

/** Categorias já usadas nos lançamentos do mesmo lado (entrada ou saída), mais usadas primeiro. */
export function categoriasUsadas(transacoes: Transaction[], entrada: boolean): string[] {
  const conta = new Map<string, number>();
  for (const t of transacoes) {
    if (!t.categoria || ehEntrada(t.tipo) !== entrada) continue;
    conta.set(t.categoria, (conta.get(t.categoria) ?? 0) + 1);
  }
  return [...conta.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

export function categoriasDeEntrada(transacoes: Transaction[] = [], valor: CategoriasDaEmpresa = daEmpresa): string[] {
  const ocultas = new Set((valor.ocultas ?? []).map(chaveCategoria));
  return unicas([...nomesDeServicos(), ...(valor.entradas ?? []), ...categoriasUsadas(transacoes, true)])
    .filter(c => !ocultas.has(chaveCategoria(c)));
}

export function categoriasDeSaida(transacoes: Transaction[] = [], valor: CategoriasDaEmpresa = daEmpresa): string[] {
  const ocultas = new Set((valor.ocultas ?? []).map(chaveCategoria));
  return unicas([...(valor.saidas ?? CATEGORIAS_SAIDA), ...categoriasUsadas(transacoes, false)])
    .filter(c => !ocultas.has(chaveCategoria(c)));
}

export function categoriasPara(tipo: TransactionType, transacoes: Transaction[] = []): string[] {
  return ehEntrada(tipo) ? categoriasDeEntrada(transacoes) : categoriasDeSaida(transacoes);
}

/**
 * Categoria de uma cobrança ligada a um trabalho: o serviço dele. Sem trabalho (ou com nome que não
 * bate com nenhum serviço), o próprio texto do tipo; sem nada, `padrao`.
 */
export function categoriaDoTrabalho(tipoTrabalho: string | undefined, padrao = 'Serviço técnico'): string {
  const t = tipoTrabalho?.trim();
  if (!t) return padrao;
  const servico = tipoDoTrabalho(t);
  return servico.id === 'generico' ? t : servico.nome;
}
