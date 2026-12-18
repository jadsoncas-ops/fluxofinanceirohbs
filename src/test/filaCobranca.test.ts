import { describe, it, expect } from 'vitest';
import type { Client, Transaction } from '@/lib/types';
import { montarCobrancas } from '@/lib/financeiro/cobrancas';
import { filaDeCobranca, telefoneDoTexto, diasDesdeUltimaCobranca } from '@/lib/financeiro/filaCobranca';

const hoje = '2026-12-18';
const cli = (id: string, extra: Partial<Client> = {}) => ({ id, nome: `Cliente ${id}`, ...extra }) as Client;
const tx = (id: string, clienteId: string | null, data: string, valor: number, status = 'Pendente') =>
  ({ id, tipo: 'A Receber', descricao: `Parcela ${id}`, valor, data, status, clienteId }) as unknown as Transaction;

function atrasados(transacoes: Transaction[], clientes: Client[]) {
  return montarCobrancas({ hoje, transacoes, clientes, trabalhos: [] }).atraso.linhas;
}

describe('fila de cobrança dos atrasados', () => {
  it('junta as parcelas de cada cliente e começa pela dívida mais antiga', () => {
    const clientes = [cli('a'), cli('b')];
    const { fila, semCliente } = filaDeCobranca(atrasados([
      tx('1', 'a', '2026-12-10', 100), tx('2', 'b', '2026-11-01', 50), tx('3', 'a', '2026-12-01', 200),
      tx('4', null, '2026-10-01', 70), tx('5', 'a', '2026-12-02', 999, 'Concluído'),
    ], clientes), hoje);
    expect(fila.map(f => f.cliente.id)).toEqual(['b', 'a']);
    expect(fila[1]).toMatchObject({ total: 300, maisAntiga: '2026-12-01' });
    expect(fila[1].linhas.map(l => l.t.id)).toEqual(['3', '1']);
    expect(semCliente).toBe(1);
  });

  it('avisa há quantos dias o cliente foi cobrado', () => {
    expect(diasDesdeUltimaCobranca(cli('a'), hoje)).toBeNull();
    expect(diasDesdeUltimaCobranca(cli('a', { lembretesCobranca: [Date.parse('2026-12-16T12:00:00Z'), Date.parse('2026-12-01T12:00:00Z')] }), hoje)).toBe(2);
  });

  it('entende o WhatsApp digitado de vários jeitos', () => {
    expect(telefoneDoTexto('(71) 99999-1234')).toEqual({ ddd: '71', numero: '999991234' });
    expect(telefoneDoTexto('+55 71 3333-1234')).toEqual({ ddd: '71', numero: '33331234' });
    expect(telefoneDoTexto('99999-1234')).toBeNull();
  });
});
