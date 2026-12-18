import { describe, it, expect } from 'vitest';
import type { PrecificacaoConfig } from '@/lib/types';
import { calcularPeloCusto, itensComTempos, resultadoDaProposta, temposIniciais } from '@/lib/comercial/calculoProposta';
import { calcularPrecoFinal } from '@/lib/comercial/precificacao';

// 10.000 de custo por mês / 100 horas produtivas = R$ 100 por hora.
const config: PrecificacaoConfig = {
  custosDiretos: [{ id: 'a', descricao: 'Escritório', valor: 10000, tipo: 'fixo' }], custosIndiretos: [],
  horasDisponiveis: 120, horasNaoFaturaveis: 20,
  custosProtocolo: { art: 100, assinatura: 50 },
  lucroPercentPadrao: 20, impostosPercentPadrao: 10, comissaoPercentPadrao: 0,
};

describe('calcular a proposta pelo custo', () => {
  it('visita vale 8 horas e soma protocolos, margem e impostos', () => {
    const r = calcularPeloCusto({ etapas: ['levantamento', 'arq'], tempos: { levantamento: { v: 1, h: 0 }, arq: { v: 0, h: 12 } }, protocolos: { art: true, assinatura: false }, lucroPercent: 20, impostosPercent: 10, comissaoPercent: 0 }, config);
    expect(r.custoHora).toBe(100);
    expect(r.horas).toBe(20);
    expect(r.custoTecnico).toBe(2000);
    expect(r.custoProtocolos).toBe(100);
    expect(r.precoVenda).toBe(calcularPrecoFinal(2000, 100, 20, 10, 0).precoVenda);
    expect(r.precoVenda).toBe(2730);
  });

  it('serviço não marcado não entra na conta', () => {
    const r = calcularPeloCusto({ etapas: [], tempos: temposIniciais(), protocolos: { art: false, assinatura: false }, lucroPercent: 20, impostosPercent: 10, comissaoPercent: 0 }, config);
    expect(r.precoVenda).toBe(0);
  });

  it('o valor digitado manda; o cálculo só guarda os custos', () => {
    const calc = calcularPeloCusto({ etapas: ['levantamento'], tempos: { levantamento: { v: 1, h: 0 } }, protocolos: { art: false, assinatura: false }, lucroPercent: 25, impostosPercent: 0, comissaoPercent: 0 }, config);
    expect(calc.precoVenda).toBe(1000);
    const igual = resultadoDaProposta(1000, calc);
    expect(igual.precoVenda).toBe(1000);
    expect(igual.valorFechado).toBeUndefined();
    const outro = resultadoDaProposta(1200, calc);
    expect(outro).toMatchObject({ precoVenda: 1200, custoTotal: 800, valorFechado: true });
    expect(Math.round(outro.margem)).toBe(33);
    expect(resultadoDaProposta(900, null)).toMatchObject({ precoVenda: 900, custoTotal: 0, valorFechado: true });
  });

  it('tempos da proposta salva vêm por cima dos padrões e voltam nos itens', () => {
    const t = temposIniciais([{ etapaId: 'arq', nome: 'Arq', grupo: 'g', visitas: 2, horas: 5 }]);
    expect(t.arq).toEqual({ v: 2, h: 5 });
    const itens = itensComTempos(['arq'], ['Vistoria extra'], t);
    expect(itens[0]).toMatchObject({ etapaId: 'arq', visitas: 2, horas: 5 });
    expect(itens[1]).toMatchObject({ nome: 'Vistoria extra', visitas: 0, horas: 0 });
  });
});
