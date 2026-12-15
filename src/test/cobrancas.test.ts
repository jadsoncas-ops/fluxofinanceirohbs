import { describe, it, expect } from 'vitest';
import type { Client, Process, Transaction } from '@/lib/types';
import { montarCobrancas } from '@/lib/financeiro/cobrancas';

const HOJE = '2026-12-14';
const tx = (t: Partial<Transaction>): Transaction => ({ id: 'x', data: HOJE, tipo: 'A Receber', categoria: '', descricao: 'Parcela', valor: 100, status: 'Pendente', isRepasse: false, ...t } as Transaction);
const trab = { id: 't1', clienteId: 'c1', objeto: 'Casa', tipoTrabalho: 'Regularização de imóvel' } as Process;
const cli = { id: 'c1', nome: 'Ana' } as Client;

describe('Cobranças do Financeiro', () => {
  it('separa atraso, próximos 7 dias, a receber e recebido no mês', () => {
    const r = montarCobrancas({ hoje: HOJE, clientes: [cli], trabalhos: [trab], transacoes: [
      tx({ id: 'a', data: '2026-12-02', valor: 300, processId: 't1' }),
      tx({ id: 'b', data: '2026-12-17', valor: 200, processId: 't1' }),
      tx({ id: 'c', data: '2027-01-10', valor: 500, processId: 't1' }),
      tx({ id: 'd', data: '2026-11-30', status: 'Concluído', dataConclusao: '2026-12-05', valor: 400, clienteId: 'c1' }),
      tx({ id: 'e', data: '2026-12-01', tipo: 'A Pagar' }),
      tx({ id: 'f', data: '2026-12-01', isRepasse: true }),
    ] });
    expect(r.atraso).toMatchObject({ quantidade: 1, total: 300 });
    expect(r.prox).toMatchObject({ quantidade: 1, total: 200 });
    expect(r.receber).toMatchObject({ quantidade: 3, total: 1000 });
    expect(r.pago).toMatchObject({ quantidade: 1, total: 400 });
    const [a] = r.atraso.linhas;
    expect(a.chip).toEqual({ tone: 'red', texto: 'Vencida há 12 dias' });
    expect(a.detalhe).toBe('Regularização de imóvel · Casa · parcela 1 de 3');
    expect(a.cliente?.nome).toBe('Ana');
    expect(r.prox.linhas[0].chip).toEqual({ tone: 'blue', texto: 'Vence 17/12' });
    expect(r.receber.linhas[2].chip.tone).toBe('gray');
    expect(r.pago.linhas[0].chip).toEqual({ tone: 'green', texto: 'Recebido 05/12' });
  });
});
