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
  /** Apagadas pela empresa: somem da escolha e do editor. Adicionar o mesmo nome traz de volta. */
  apagadasEntrada?: string[];
  apagadasSaida?: string[];
  /** Entradas renomeadas aqui: as cobranças do serviço `de` passam a usar o nome `para`. */
  renomeadas?: { de: string; para: string }[];
}

/** O sistema usa estas quando não sabe o serviço ou o gasto; dá para esconder, não para editar nem apagar. */
export const CATEGORIA_PADRAO_ENTRADA = 'Serviço técnico';
export const CATEGORIA_PADRAO_SAIDA = CATEGORIAS_SAIDA[CATEGORIAS_SAIDA.length - 1];

let daEmpresa: CategoriasDaEmpresa = {};

/** Chamado pelo storage ao carregar ou quando outra pessoa salva. */
export function definirCategoriasDaEmpresa(valor: CategoriasDaEmpresa | null | undefined) {
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : undefined);
  daEmpresa = { entradas: lista(valor?.entradas), saidas: lista(valor?.saidas), ocultas: lista(valor?.ocultas), apagadasEntrada: lista(valor?.apagadasEntrada), apagadasSaida: lista(valor?.apagadasSaida),
    renomeadas: Array.isArray(valor?.renomeadas) ? valor.renomeadas.filter(r => typeof r?.de === 'string' && typeof r?.para === 'string') : undefined };
}

export function categoriasDaEmpresa(): CategoriasDaEmpresa {
  return daEmpresa;
}

/** Nome como aparece na tela: sem ícone. Lançamentos antigos têm o ícone gravado no texto ("📋 Vistoria");
 *  o banco não é alterado, só a exibição e as somas. */
export function nomeCategoria(c: string | null | undefined): string {
  const limpo = (c ?? '').replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}]|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim();
  return limpo || (c ?? '').trim();
}

/** Chave de comparação: sem ícone, sem acento, minúsculas. "🏠 Regularização" = "regularizacao". */
export function chaveCategoria(c: string): string {
  return c
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}]|\uFE0F|\u200D/gu, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Total por categoria, do maior para o menor. Junta as que só diferem por ícone, acento ou maiúscula. */
export function somarPorCategoria(transacoes: Pick<Transaction, 'categoria' | 'valor'>[]): { nome: string; valor: number }[] {
  const mapa = new Map<string, { nome: string; valor: number }>();
  for (const t of transacoes) {
    const nome = nomeCategoria(t.categoria) || 'Outros';
    const k = chaveCategoria(nome) || nome;
    const item = mapa.get(k);
    if (item) item.valor += t.valor;
    else mapa.set(k, { nome, valor: t.valor });
  }
  return [...mapa.values()].sort((a, b) => b.valor - a.valor);
}

function unicas(lista: string[]): string[] {
  const vistas = new Set<string>();
  return lista.map(nomeCategoria).filter(c => {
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
  const ocultas = new Set([...(valor.ocultas ?? []), ...(valor.apagadasEntrada ?? [])].map(chaveCategoria));
  // Se a empresa reescreveu o nome de um serviço (só acento ou maiúscula), vale o dela.
  const servicos = nomesDeServicos().map(s => valor.entradas?.find(c => chaveCategoria(c) === chaveCategoria(s)) ?? s);
  return unicas([...servicos, ...(valor.entradas ?? []), ...categoriasUsadas(transacoes, true)])
    .filter(c => !ocultas.has(chaveCategoria(c)));
}

export function categoriasDeSaida(transacoes: Transaction[] = [], valor: CategoriasDaEmpresa = daEmpresa): string[] {
  const ocultas = new Set([...(valor.ocultas ?? []), ...(valor.apagadasSaida ?? [])].map(chaveCategoria));
  return unicas([...(valor.saidas ?? CATEGORIAS_SAIDA), ...categoriasUsadas(transacoes, false)])
    .filter(c => !ocultas.has(chaveCategoria(c)));
}

const sem = (lista: string[] | undefined, nome: string) => lista?.filter(c => chaveCategoria(c) !== chaveCategoria(nome));

/** As padrão do sistema não podem ser editadas nem apagadas. */
export function podeMudarCategoria(nome: string, entrada: boolean): boolean {
  return chaveCategoria(nome) !== chaveCategoria(entrada ? CATEGORIA_PADRAO_ENTRADA : CATEGORIA_PADRAO_SAIDA);
}

/** Tira a categoria da empresa. Não mexe em lançamentos: quem chama decide se move antes. */
export function semCategoria(valor: CategoriasDaEmpresa, nome: string, entrada: boolean): CategoriasDaEmpresa {
  return entrada
    ? { ...valor, entradas: sem(valor.entradas, nome), apagadasEntrada: [...(sem(valor.apagadasEntrada, nome) ?? []), nome] }
    : { ...valor, saidas: sem(valor.saidas, nome), apagadasSaida: [...(sem(valor.apagadasSaida, nome) ?? []), nome] };
}

/** Acrescenta a categoria; se estava escondida ou apagada, volta. */
export function comCategoria(valor: CategoriasDaEmpresa, nome: string, entrada: boolean): CategoriasDaEmpresa {
  const base = { ...valor, ocultas: sem(valor.ocultas, nome) };
  return entrada
    ? { ...base, entradas: [...(sem(valor.entradas, nome) ?? []), nome], apagadasEntrada: sem(valor.apagadasEntrada, nome), renomeadas: valor.renomeadas?.filter(r => chaveCategoria(r.de) !== chaveCategoria(nome)) }
    : { ...base, saidas: [...(sem(valor.saidas ?? CATEGORIAS_SAIDA, nome) ?? []), nome], apagadasSaida: sem(valor.apagadasSaida, nome) };
}

/** Troca o nome da categoria, na mesma posição. Não mexe em lançamentos: quem chama decide. */
export function renomearCategoria(valor: CategoriasDaEmpresa, de: string, para: string, entrada: boolean): CategoriasDaEmpresa {
  const trocar = (lista: string[]) => {
    const i = lista.findIndex(c => chaveCategoria(c) === chaveCategoria(de));
    const limpa = lista.filter((c, j) => j === i || chaveCategoria(c) !== chaveCategoria(para));
    return i < 0 ? [...limpa, para] : limpa.map(c => (chaveCategoria(c) === chaveCategoria(de) ? para : c));
  };
  const novo = comCategoria(semCategoria(valor, de, entrada), para, entrada);
  return entrada
    ? { ...novo, entradas: trocar(valor.entradas ?? []), renomeadas: [...(novo.renomeadas ?? []).filter(r => chaveCategoria(r.de) !== chaveCategoria(de)), { de, para }] }
    : { ...novo, saidas: trocar(valor.saidas ?? CATEGORIAS_SAIDA) };
}

/** Lançamentos de um lado (entrada ou saída) que usam a categoria. */
export function lancamentosDaCategoria(transacoes: Transaction[], nome: string, entrada: boolean): Transaction[] {
  const k = chaveCategoria(nome);
  return transacoes.filter(t => !!t.categoria && ehEntrada(t.tipo) === entrada && chaveCategoria(t.categoria) === k);
}

export function categoriasPara(tipo: TransactionType, transacoes: Transaction[] = []): string[] {
  return ehEntrada(tipo) ? categoriasDeEntrada(transacoes) : categoriasDeSaida(transacoes);
}

/**
 * Categoria de uma cobrança ligada a um trabalho: o serviço dele. Sem trabalho (ou com nome que não
 * bate com nenhum serviço), o próprio texto do tipo; sem nada, `padrao`.
 */
export function categoriaDoTrabalho(tipoTrabalho: string | undefined, padrao = CATEGORIA_PADRAO_ENTRADA): string {
  const t = tipoTrabalho?.trim();
  if (!t) return padrao;
  const servico = tipoDoTrabalho(t);
  let nome = servico.id === 'generico' ? t : servico.nome;
  // Segue as renomeações feitas em Configurações › Categorias (cada uma no máximo uma vez).
  for (const _ of daEmpresa.renomeadas ?? []) {
    const r = daEmpresa.renomeadas!.find(x => chaveCategoria(x.de) === chaveCategoria(nome));
    if (!r || r.para === nome) break;
    nome = r.para;
  }
  // Categoria apagada pela empresa não volta sozinha pelo serviço do trabalho.
  return (daEmpresa.apagadasEntrada ?? []).some(c => chaveCategoria(c) === chaveCategoria(nome)) ? padrao : nomeCategoria(nome);
}
