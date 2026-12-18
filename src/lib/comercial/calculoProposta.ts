import type { PrecificacaoConfig, PropostaItem, PropostaResultado } from '@/lib/types';
import {
  ETAPAS_PADRAO, TEMPOS_PADRAO_INICIAIS,
  calcularCustoHora, calcularCustoOperacionalTotal, calcularHorasProdutivas, calcularPrecoFinal, calcularTotalProtocolos,
} from './precificacao';
import { montarItens } from './propostaDoTrabalho';

/**
 * "Calcular pelo custo" dentro da proposta: horas de cada serviço × custo/hora do escritório, mais
 * protocolos, margem, impostos e comissão. É uma ajuda para chegar no valor; o valor da proposta é
 * sempre o que fica no campo "Valor".
 */

export type Tempos = Record<string, { v: number; h: number }>;

export interface EntradaCalculo {
  etapas: string[];
  tempos: Tempos;
  protocolos: { art: boolean; assinatura: boolean };
  lucroPercent: number;
  impostosPercent: number;
  comissaoPercent: number;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

export function custoHoraDaConfig(config: PrecificacaoConfig): number {
  return calcularCustoHora(
    calcularCustoOperacionalTotal(config.custosDiretos, config.custosIndiretos),
    calcularHorasProdutivas(config.horasDisponiveis, config.horasNaoFaturaveis),
  );
}

export function calcularPeloCusto(e: EntradaCalculo, config: PrecificacaoConfig) {
  const custoHora = custoHoraDaConfig(config);
  const horas = e.etapas.reduce((s, id) => s + (e.tempos[id]?.v || 0) * 8 + (e.tempos[id]?.h || 0), 0);
  const custoTecnico = horas * custoHora;
  const custoProtocolos = calcularTotalProtocolos(e.protocolos, config.custosProtocolo);
  const final = calcularPrecoFinal(custoTecnico, custoProtocolos, e.lucroPercent, e.impostosPercent, e.comissaoPercent);
  return { custoHora, horas, custoTecnico, custoProtocolos, ...final, precoVenda: centavos(final.precoVenda) };
}

/** Tempos padrão de cada serviço, com o que a proposta já tinha por cima. */
export function temposIniciais(itens: PropostaItem[] = []): Tempos {
  const t: Tempos = {};
  for (const e of ETAPAS_PADRAO) t[e.id] = { v: TEMPOS_PADRAO_INICIAIS[e.id]?.v || 0, h: TEMPOS_PADRAO_INICIAIS[e.id]?.h || 0 };
  for (const i of itens) if (t[i.etapaId]) t[i.etapaId] = { v: i.visitas, h: i.horas };
  return t;
}

export function itensComTempos(etapas: string[], outros: string[], tempos: Tempos): PropostaItem[] {
  return montarItens(etapas, outros).map(i => (tempos[i.etapaId] ? { ...i, visitas: tempos[i.etapaId].v, horas: tempos[i.etapaId].h } : i));
}

/** Resultado gravado na proposta. Com cálculo, guarda os custos; o preço é sempre o valor digitado.
 *  Se o valor não é o sugerido pelo cálculo, a proposta conta como valor combinado. */
export function resultadoDaProposta(preco: number, calculo: ReturnType<typeof calcularPeloCusto> | null): PropostaResultado {
  if (!calculo) return { custoTecnico: 0, custoProtocolos: 0, custoTotal: 0, lucro: 0, imposto: 0, comissao: 0, precoVenda: preco, margem: 0, valorFechado: true };
  const margem = preco > 0 ? ((preco - calculo.custoTotal) / preco) * 100 : 0;
  return {
    custoTecnico: calculo.custoTecnico, custoProtocolos: calculo.custoProtocolos, custoTotal: calculo.custoTotal,
    lucro: calculo.lucro, imposto: calculo.imposto, comissao: calculo.comissao,
    precoVenda: preco, margem,
    ...(Math.abs(preco - calculo.precoVenda) > 0.005 ? { valorFechado: true } : {}),
  };
}
