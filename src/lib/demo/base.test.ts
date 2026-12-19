import { describe, expect, it } from 'vitest';
import { montarBaseDemo } from './base';
import { computeClientFinancials, computeTrabalhoFinancials } from '@/lib/financials';
import { montarCobrancas } from '@/lib/financeiro/cobrancas';
import { taxaConversao } from '@/lib/comercial/conversao';
import { resumoTrabalho } from '@/lib/trabalhos/fluxo';

const agora = new Date(2026, 11, 18, 9);
const base = montarBaseDemo(agora);
const hoje = '2026-12-18';

describe('base da demonstração', () => {
  it('tudo aponta para algo que existe', () => {
    const clientes = new Set(base.clients.map(c => c.id));
    const trabalhos = new Set(base.processes.map(p => p.id));
    for (const p of base.processes) expect(clientes.has(p.clienteId)).toBe(true);
    for (const t of base.transactions) {
      if (t.clienteId) expect(clientes.has(t.clienteId)).toBe(true);
      if (t.processId) expect(trabalhos.has(t.processId)).toBe(true);
    }
    for (const d of base.documents) expect(trabalhos.has(d.processId!)).toBe(true);
    const txs = new Set(base.transactions.map(t => t.id));
    for (const c of base.contratos) for (const p of c.parcelas) expect(txs.has(p.transactionId!)).toBe(true);
    expect(new Set(base.transactions.map(t => t.id)).size).toBe(base.transactions.length);
  });

  it('nenhum telefone real: todos com DDD 00', () => {
    for (const c of base.clients) expect(c.telefone?.ddd ?? '00').toBe('00');
  });

  it('os números fecham: cada contrato soma as parcelas e nenhum recebido passa do total', () => {
    for (const c of base.contratos) expect(c.parcelas.reduce((s, p) => s + p.valor, 0)).toBe(c.valor);
    for (const p of base.processes) {
      const f = computeTrabalhoFinancials(p, base.transactions);
      expect(f.recebido).toBeLessThanOrEqual(f.total);
      expect(f.recebido + f.aReceber + f.semParcelaRegistrada).toBeCloseTo(f.total, 2);
    }
    for (const c of base.clients) {
      const f = computeClientFinancials(c.id, base.transactions, base.processes);
      expect(f.recebido).toBeLessThanOrEqual(f.totalContratado);
    }
  });

  it('mostra o que o sistema faz: cobrança vencida, proposta vencida, trabalho parado e exigência', () => {
    const cob = montarCobrancas({ hoje, transacoes: base.transactions, clientes: base.clients, trabalhos: base.processes });
    expect(cob.atraso.quantidade).toBeGreaterThanOrEqual(2);
    expect(cob.prox.quantidade).toBeGreaterThanOrEqual(1);
    const conv = taxaConversao(base.propostas, agora.getTime(), 30);
    expect(conv.vencidasSemResposta).toBe(1);
    expect(conv.pct).toBeGreaterThan(0);
    expect(conv.pct).toBeLessThan(100);
    expect(base.processes.some(p => p.registro?.exigencias?.some(e => e.status === 'Aberta'))).toBe(true);
    const etapas = new Set(base.processes.map(p => p.etapa));
    for (const e of ['Aguardando cliente', 'Elaboração', 'Tramitando prefeitura', 'Tramitando cartório', 'Pendência/Exigência', 'Concluído']) expect(etapas.has(e as never)).toBe(true);
  });

  it('o próximo passo de cada trabalho ativo sai sem erro', () => {
    for (const p of base.processes.filter(x => x.etapa !== 'Concluído')) {
      const r = resumoTrabalho({ trabalho: p, documentos: base.documents, transacoes: base.transactions, tarefas: base.tasks, hoje });
      expect(r).toBeTruthy();
    }
  });
});
