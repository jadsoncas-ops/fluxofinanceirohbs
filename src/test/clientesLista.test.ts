import { describe, it, expect } from 'vitest';
import type { Client, Process, Proposta, Transaction } from '@/lib/types';
import { linhasTrabalhos } from '@/lib/trabalhos/situacao';
import { linhasClientes } from '@/lib/clientes/lista';

const HOJE = '2026-12-14';
const MS = Date.parse('2026-12-14T12:00:00Z');
const cli = (id: string, nome: string, createdAt = MS): Client => ({ id, nome, createdAt });
const trab = (p: Partial<Process>): Process => ({ id: 't', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', etapa: 'Elaboração', notas: [], createdAt: MS, updatedAt: MS, ...p });
const tx = (t: Partial<Transaction>): Transaction => ({ id: 'x', data: HOJE, tipo: 'A Receber', categoria: '', descricao: '', valor: 100, status: 'Pendente', isRepasse: false, ...t } as Transaction);

function montar(clientes: Client[], processes: Process[], extra: { propostas?: Proposta[]; transacoes?: Transaction[] } = {}) {
  const trabalhos = linhasTrabalhos({ hoje: HOJE, processes, clients: clientes, documentos: [], transacoes: [], tarefas: [], eventos: [] });
  return linhasClientes({ hoje: HOJE, clientes, trabalhos, propostas: extra.propostas || [], transacoes: extra.transacoes || [], ultimaAtividade: new Map(), agora: MS });
}

describe('Lista de clientes', () => {
  it('quem precisa de ação vem primeiro e mostra o trabalho mais urgente', () => {
    const linhas = montar(
      [cli('c1', 'Ana'), cli('c2', 'Bruno'), cli('c3', 'Carla')],
      [trab({ id: 'a', clienteId: 'c1', prazo: '2027-01-30' }), trab({ id: 'b', clienteId: 'c2', prazo: '2026-12-10' }), trab({ id: 'c', clienteId: 'c2', prazo: '2027-02-01' })],
    );
    expect(linhas.map(l => l.cliente.nome)).toEqual(['Bruno', 'Ana', 'Carla']);
    expect(linhas[0].trabalho?.trabalho.id).toBe('b');
    expect(linhas[0].trabalhosAtivos).toBe(2);
    expect(linhas[0].filtros.has('acao')).toBe(true);
    expect(linhas[2]).toMatchObject({ semTrabalhoTexto: 'Nenhum ativo', proximaAcao: { rotulo: 'Novo trabalho' } });
  });

  it('financeiro: atraso, próximo vencimento, quitado e sem cobrança', () => {
    const linhas = montar([cli('c1', 'Ana'), cli('c2', 'Bia'), cli('c3', 'Cid'), cli('c4', 'Dan')], [], { transacoes: [
      tx({ id: '1', clienteId: 'c1', data: '2026-12-01', valor: 2400 }),
      tx({ id: '2', clienteId: 'c2', data: '2026-12-18', valor: 1500 }),
      tx({ id: '3', clienteId: 'c3', status: 'Concluído', valor: 900 }),
    ] });
    const por = Object.fromEntries(linhas.map(l => [l.cliente.id, l.financeiro]));
    expect(por.c1).toEqual({ tone: 'red', texto: 'R$ 2.400 em atraso' });
    expect(por.c2).toEqual({ tone: 'blue', texto: 'R$ 1.500 vence 18/12' });
    expect(por.c3).toEqual({ tone: 'green', texto: 'Quitado' });
    expect(por.c4).toEqual({ tone: 'gray', texto: 'Sem cobrança' });
    expect(linhas[0].cliente.id).toBe('c1');
  });

  it('proposta aberta e cliente inativo', () => {
    const prop = { id: 'p', clienteId: 'c1', status: 'Enviada', updatedAt: MS } as Proposta;
    const linhas = montar([cli('c1', 'Ana'), cli('c2', 'Bia', 0)], [], { propostas: [prop] });
    const ana = linhas.find(l => l.cliente.id === 'c1')!;
    expect(ana).toMatchObject({ semTrabalhoTexto: 'Proposta enviada', status: { texto: 'Aguardando cliente' } });
    expect(ana.filtros.has('inativos')).toBe(false);
    expect(linhas.find(l => l.cliente.id === 'c2')!.filtros.has('inativos')).toBe(true);
  });
});
