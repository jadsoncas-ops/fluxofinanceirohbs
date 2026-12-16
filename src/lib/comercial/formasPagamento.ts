import { somarMeses } from '@/lib/novoServico';
import type { PropostaParcela } from '@/lib/types';

/**
 * Formas de pagamento da empresa (Configurações › Formas de pagamento). A primeira da lista é a
 * que já vem nas propostas novas. Guardado em hbs_app_settings (chave `formas_pagamento`), sem migração.
 */

export interface ParcelaForma {
  descricao: string;
  percentual: number;
  /** Vence quando a etapa acontece (assinatura, protocolo…), e não numa data. */
  marco: boolean;
  /** Dias, a partir de hoje, até o vencimento. Com `marco`, é só a previsão para o Financeiro. */
  dias: number;
}

export interface FormaPagamento { id: string; nome: string; parcelas: ParcelaForma[] }
export interface FormasDaEmpresa { formas: FormaPagamento[] }

/** Etapas que costumam disparar um pagamento: sugestões ao escrever a parcela. */
export const MARCOS_SUGERIDOS = [
  'Na assinatura do contrato',
  'No protocolo do processo na prefeitura',
  'Na entrega dos projetos',
  'Na entrega da documentação completa',
  'Na emissão do alvará ou habite-se',
  'No protocolo no cartório',
];

const marco = (descricao: string, percentual: number, dias: number): ParcelaForma => ({ descricao, percentual, marco: true, dias });
const data = (descricao: string, percentual: number, dias: number): ParcelaForma => ({ descricao, percentual, marco: false, dias });

export const FORMAS_PADRAO: FormaPagamento[] = [
  { id: 'assinatura-protocolo', nome: 'Assinatura + protocolo na prefeitura', parcelas: [marco(MARCOS_SUGERIDOS[0], 50, 0), marco(MARCOS_SUGERIDOS[1], 50, 30)] },
  { id: 'assinatura-entrega', nome: 'Assinatura + entrega', parcelas: [marco(MARCOS_SUGERIDOS[0], 50, 0), marco(MARCOS_SUGERIDOS[3], 50, 30)] },
  { id: 'assinatura-protocolo-entrega', nome: 'Assinatura + protocolo + entrega', parcelas: [marco(MARCOS_SUGERIDOS[0], 40, 0), marco(MARCOS_SUGERIDOS[1], 30, 30), marco(MARCOS_SUGERIDOS[3], 30, 60)] },
  { id: 'a-vista', nome: 'À vista na assinatura', parcelas: [marco(MARCOS_SUGERIDOS[0], 100, 0)] },
  { id: '2x', nome: '2 parcelas mensais', parcelas: [data('Parcela 1 de 2', 50, 0), data('Parcela 2 de 2', 50, 30)] },
  { id: '3x', nome: '3 parcelas mensais', parcelas: [data('Parcela 1 de 3', 100 / 3, 0), data('Parcela 2 de 3', 100 / 3, 30), data('Parcela 3 de 3', 100 / 3, 60)] },
];

let daEmpresa: FormaPagamento[] | null = null;

const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Chamado pelo storage ao carregar ou quando outra pessoa salva. */
export function definirFormasDaEmpresa(valor: FormasDaEmpresa | null | undefined) {
  if (!Array.isArray(valor?.formas)) { daEmpresa = null; return; }
  const formas = valor.formas
    .filter(f => typeof f?.id === 'string' && typeof f?.nome === 'string' && Array.isArray(f?.parcelas) && f.parcelas.length > 0)
    .map(f => ({ id: f.id, nome: f.nome, parcelas: f.parcelas.map(p => ({ descricao: String(p?.descricao ?? ''), percentual: numero(p?.percentual), marco: !!p?.marco, dias: numero(p?.dias) })) }));
  daEmpresa = formas.length ? formas : null;
}

/** O que está gravado; `null` = a empresa ainda usa as formas padrão. */
export const formasGravadas = (): FormasDaEmpresa | null => (daEmpresa ? { formas: daEmpresa } : null);
export const formasDePagamento = (): FormaPagamento[] => daEmpresa ?? FORMAS_PADRAO;

export const somaPercentual = (parcelas: Pick<ParcelaForma, 'percentual'>[]) => Math.round(parcelas.reduce((s, p) => s + p.percentual, 0) * 100) / 100;

/** O que impede de salvar a forma; `null` = está certa. */
export function erroDaForma(f: FormaPagamento): string | null {
  if (!f.nome.trim()) return 'Dê um nome para a forma de pagamento.';
  if (f.parcelas.length === 0) return 'Inclua ao menos uma parcela.';
  if (f.parcelas.some(p => !p.descricao.trim() || !(p.percentual > 0))) return 'Preencha a descrição e o percentual de cada parcela.';
  const soma = somaPercentual(f.parcelas);
  // 3 × 33,33% é divisão por três, não erro de digitação.
  return Math.abs(soma - 100) < 0.05 ? null : `Os percentuais somam ${String(soma).replace('.', ',')}%. Precisam somar 100%.`;
}

/** Divide o total na proporção dos percentuais; a última parcela fica com o resto dos centavos. */
export function dividirPorPercentual(total: number, percentuais: number[]): number[] {
  const centavos = Math.round(total * 100);
  const soma = percentuais.reduce((s, p) => s + p, 0) || 1;
  let usado = 0;
  return percentuais.map((p, i) => {
    const c = i === percentuais.length - 1 ? centavos - usado : Math.round((centavos * p) / soma);
    usado += c;
    return c / 100;
  });
}

/** 30, 60, 90… dias são meses: a parcela mensal cai sempre no mesmo dia. */
export function somarDias(iso: string, dias: number): string {
  if (dias % 30 === 0) return somarMeses(iso, dias / 30);
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function aplicarForma(forma: FormaPagamento, total: number, hoje: string): PropostaParcela[] {
  const valores = dividirPorPercentual(total, forma.parcelas.map(p => p.percentual));
  return forma.parcelas.map((p, i) => ({
    descricao: p.descricao, valor: valores[i], vencimento: somarDias(hoje, p.dias), ...(p.marco ? { marco: true } : {}),
  }));
}
