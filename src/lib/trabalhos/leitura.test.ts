import { describe, expect, it } from 'vitest';
import { lerTrabalho } from './leitura';
import type { ResumoTrabalho } from './fluxo';
import type { Transaction } from '@/lib/types';

const etapa = (id: string, nome: string) => ({ id, nome } as unknown as ResumoTrabalho['etapas'][number]['etapa']);
function resumo(over: Partial<ResumoTrabalho> = {}): ResumoTrabalho {
  return {
    tipo: {} as ResumoTrabalho['tipo'],
    etapas: [
      { etapa: etapa('a', 'Levantamento'), estado: 'feita', data: '2026-11-01' },
      { etapa: etapa('b', 'Prefeitura'), estado: 'atual', data: '2026-12-06' },
      { etapa: etapa('c', 'Entrega'), estado: 'futura' },
    ],
    indiceAtual: 1, checklist: [], obrigatoriosFeitos: 0, obrigatoriosTotal: 0, podeAvancar: false, feito: [], pendentes: [], proximo: null,
    ...over,
  };
}
const parcela = (id: string, data: string, valor = 1000): Transaction => ({ id, data, valor, tipo: 'A Receber', status: 'Pendente', isRepasse: false } as unknown as Transaction);
const hoje = '2026-12-18';

describe('lerTrabalho', () => {
  it('monta a frase do "cliente João": etapa e tempo, parado, falta do cliente e parcela que vence', () => {
    const l = lerTrabalho({
      hoje, diasParado: 12, transacoes: [parcela('p2', '2026-12-22')],
      resumo: resumo({
        pendentes: [{ id: 'rg', texto: 'RG do proprietário', detalhe: 'Depende do cliente', tom: 'yellow', acao: { tipo: 'lembrete', assunto: 'RG do proprietário' } }],
        proximo: { texto: 'Cobrar do cliente: RG do proprietário', acao: { tipo: 'lembrete', assunto: 'RG do proprietário' } },
      }),
    });
    expect(l.frase).toBe('Na etapa Prefeitura há 12 dias, sem movimento. Falta do cliente: RG do proprietário. A parcela de R$ 1.000,00 vence em 4 dias.');
    expect(l.acoes.map(a => a.rotulo)).toEqual(['Pedir ao cliente', 'Lembrar da parcela']);
  });

  it('parcela vencida tem prioridade sobre a próxima, e não repete botão de cobrança', () => {
    const l = lerTrabalho({
      hoje, diasParado: 0, transacoes: [parcela('v', '2026-12-10', 500), parcela('p', '2026-12-20')],
      resumo: resumo({ proximo: { texto: 'Memorial', acao: { tipo: 'documento', slug: 'memorial' } } }),
    });
    expect(l.frase).toContain('A parcela de R$ 500,00 venceu há 8 dias.');
    expect(l.frase).not.toContain('sem movimento');
    expect(l.acoes.map(a => a.rotulo)).toEqual(['Gerar documento', 'Cobrar a parcela']);
  });

  it('ignora repasse e parcelas pagas; documento começado vira "Continuar documento"', () => {
    const repasse = { ...parcela('r', '2026-12-10'), isRepasse: true } as Transaction;
    const paga = { ...parcela('x', '2026-12-10'), status: 'Concluído' } as Transaction;
    const l = lerTrabalho({
      hoje, diasParado: 3, transacoes: [repasse, paga], documentoComecado: () => true,
      resumo: resumo({ proximo: { texto: 'Memorial', acao: { tipo: 'documento', slug: 'memorial' } } }),
    });
    expect(l.frase).toBe('Na etapa Prefeitura há 12 dias.');
    expect(l.acoes.map(a => a.rotulo)).toEqual(['Continuar documento']);
  });

  it('parado há menos tempo que a etapa diz os dias parados', () => {
    const l = lerTrabalho({ hoje, diasParado: 10, transacoes: [], resumo: resumo() });
    expect(l.frase).toBe('Na etapa Prefeitura há 12 dias, sem movimento há 10 dias.');
  });

  it('diz quando o prazo final já venceu', () => {
    const l = lerTrabalho({ hoje, diasParado: 0, prazo: '2026-09-30', transacoes: [], resumo: resumo() });
    expect(l.frase).toBe('Na etapa Prefeitura há 12 dias. O prazo final venceu há 79 dias.');
  });

  it('trabalho concluído', () => {
    const l = lerTrabalho({ hoje, diasParado: 40, transacoes: [], resumo: resumo({ indiceAtual: 3 }) });
    expect(l.frase).toBe('Todas as etapas foram feitas.');
    expect(l.acoes).toEqual([]);
  });
});
