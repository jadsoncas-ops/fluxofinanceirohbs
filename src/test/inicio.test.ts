import { describe, it, expect } from 'vitest';
import type { Client, Compromisso, Process, Proposta, Task, Transaction } from '@/lib/types';
import { montarInicio, type DadosInicio } from '@/lib/inicio';

const HOJE = '2026-12-14';
const MS_HOJE = Date.parse('2026-12-14T12:00:00Z');
const cli = (id: string, nome: string) => ({ id, nome } as Client);
const trab = (p: Partial<Process>): Process => ({ id: 't', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', etapa: 'Elaboração', notas: [], createdAt: MS_HOJE, updatedAt: MS_HOJE, ...p });
const tx = (p: Partial<Transaction>): Transaction => ({ id: 'x', data: HOJE, tipo: 'A Receber', categoria: '', descricao: 'Parcela 1/2', valor: 1000, status: 'Pendente', ...p } as Transaction);
const base = (o: Partial<DadosInicio> = {}): DadosInicio => ({
  hoje: HOJE, agora: MS_HOJE, processes: [], clients: [cli('c1', 'Ana Souza')], tasks: [], compromissos: [], propostas: [], documentos: [], transacoes: [], eventos: [], ...o,
});

describe('Início', () => {
  it('sem nada: listas vazias e sem "Comece por aqui"', () => {
    const r = montarInicio(base());
    expect(r.comece).toBeNull();
    expect([r.pendencias, r.trabalhos, r.documentos, r.proximas, r.cobrancas].every(l => l.length === 0)).toBe(true);
  });

  it('trabalho atrasado vem antes do parado, e o atrasado vira o "Comece por aqui" com a parcela que segura', () => {
    const atrasado = trab({ id: 'a', tipoTrabalho: 'Vistoria', prazo: '2026-12-11' });
    const parado = trab({ id: 'b', createdAt: 0, updatedAt: Date.parse('2026-11-30T12:00:00Z') });
    const r = montarInicio(base({ processes: [parado, atrasado], transacoes: [tx({ processId: 'a', data: '2026-12-20', valor: 2400 })] }));
    expect(r.trabalhos.map(l => l.chip?.texto)).toEqual(['Atrasado 3 dias', 'Parado há 14 dias']);
    expect(r.comece?.frase).toBe('Destravar Vistoria de Ana Souza.');
    expect(r.comece?.detalhe).toBe('Está 3 dias atrasado e segura a parcela de R$ 2.400,00.');
  });

  it('trabalho aguardando o cliente oferece "Cobrar cliente"; concluído e arquivado não aparecem', () => {
    const r = montarInicio(base({ processes: [
      trab({ id: 'a', etapa: 'Aguardando cliente', prazo: '2026-12-01' }),
      trab({ id: 'b', etapa: 'Concluído', prazo: '2026-12-01' }),
      trab({ id: 'c', isArchived: true, prazo: '2026-12-01' }),
    ] }));
    expect(r.trabalhos).toHaveLength(1);
    expect(r.trabalhos[0].rotulo).toBe('Cobrar cliente');
  });

  it('pendências de hoje: compromisso com hora, exigência e tarefa atrasadas, tarefa de hoje, proposta sem resposta', () => {
    const r = montarInicio(base({
      compromissos: [{ id: 'k', titulo: 'Vistoria', data: HOJE, horaInicio: '09:00', cor: 'blue', createdAt: 0, updatedAt: 0 } as Compromisso],
      processes: [trab({ id: 'a', registro: { exigencias: [{ id: 'e', descricao: 'Certidão', prazo: '2026-12-10', status: 'Aberta', criadaEm: 0 }] } })],
      tasks: [
        { id: '1', titulo: 'Ligar', status: 'Pendente', prioridade: 'Média', prazo: '2026-12-12', createdAt: 0, updatedAt: 0 } as Task,
        { id: '2', titulo: 'Protocolar', status: 'Pendente', prioridade: 'Média', prazo: HOJE, createdAt: 0, updatedAt: 0 } as Task,
        { id: '3', titulo: 'Feita', status: 'Concluída', prioridade: 'Média', prazo: HOJE, createdAt: 0, updatedAt: 0 } as Task,
      ],
      propostas: [{ id: 'p', status: 'Enviada', enviadaEm: MS_HOJE - 8 * 86400000, clienteId: 'c1', titulo: 'Desmembramento' } as Proposta],
    }));
    expect(r.pendencias.map(p => p.marca)).toEqual(['09:00', 'Atraso', 'Atraso', 'Hoje', 'Hoje']);
    expect(r.pendencias[4]).toMatchObject({ titulo: 'Retornar Ana Souza sobre a proposta', rotulo: 'Registrar contato' });
    expect(r.comece?.frase).toContain('exigência do cartório');
  });

  it('cobranças: vencida com lembrete, hoje amarela, semana azul, fora da semana não entra', () => {
    const r = montarInicio(base({ transacoes: [
      tx({ id: 'v', data: '2026-12-08', clienteId: 'c1' }),
      tx({ id: 'h', data: HOJE, clienteId: 'c1' }),
      tx({ id: 's', data: '2026-12-18', clienteId: 'c1' }),
      tx({ id: 'f', data: '2027-01-30', clienteId: 'c1' }),
      tx({ id: 'pago', data: '2026-12-01', status: 'Concluído', clienteId: 'c1' }),
      tx({ id: 'rep', data: '2026-12-01', isRepasse: true }),
    ] }));
    expect(r.cobrancas.map(c => [c.chip?.tone, c.chip?.texto, c.rotulo])).toEqual([
      ['red', 'Vencida há 6 dias', 'Enviar lembrete'],
      ['yellow', 'Vence hoje', 'Registrar pagamento'],
      ['blue', 'Vence 18/12', 'Registrar pagamento'],
    ]);
    expect(r.cobrancasVencidas).toBe(1);
    expect(r.cobrancas[0].titulo).toBe('R$ 1.000,00 · Ana Souza');
  });

  it('documentos: os que faltam no trabalho ativo aparecem "A gerar", na ordem do prazo', () => {
    const r = montarInicio(base({ processes: [
      trab({ id: 'b', objeto: 'Ed. B', tipoTrabalho: 'Vistoria', prazo: '2026-12-30' }),
      trab({ id: 'a', objeto: 'Casa A', tipoTrabalho: 'Convenção de condomínio', prazo: '2026-12-17' }),
    ] }));
    expect(r.documentos.map(d => d.titulo)).toEqual(['Convenção de Condomínio · Casa A', 'Laudo de Habitabilidade · Ed. B']);
    expect(r.documentos[0]).toMatchObject({ chip: { tone: 'gray', texto: 'A gerar' }, rotulo: 'Gerar', meta: 'Prazo do trabalho: 17/12' });
  });

  it('próximas tarefas dos próximos 7 dias com o dia da semana', () => {
    const r = montarInicio(base({ tasks: [
      { id: '1', titulo: 'Entregar laudo', status: 'Pendente', prioridade: 'Média', prazo: '2026-12-17', createdAt: 0, updatedAt: 0 } as Task,
      { id: '2', titulo: 'Longe', status: 'Pendente', prioridade: 'Média', prazo: '2026-12-30', createdAt: 0, updatedAt: 0 } as Task,
    ] }));
    expect(r.proximas.map(p => [p.marca, p.titulo])).toEqual([['Qui 17', 'Entregar laudo']]);
  });
});
