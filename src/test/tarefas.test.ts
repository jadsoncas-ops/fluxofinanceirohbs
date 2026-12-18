import { describe, it, expect } from 'vitest';
import type { Task } from '@/lib/types';
import { formDaTarefa, montarTarefa } from '@/lib/tarefas';

const base: Task = { id: 't1', titulo: 'Enviar ART', status: 'Pendente', prioridade: 'Média', createdAt: 100, updatedAt: 100, processId: 'p1', clienteId: 'c1' };

describe('formulário de tarefa', () => {
  it('tarefa nova começa a fazer, média, sem vínculo', () => {
    expect(formDaTarefa()).toEqual({ titulo: '', descricao: '', status: 'Pendente', prioridade: 'Média', prazo: '', processId: '', clienteId: '' });
    expect(formDaTarefa({ processId: 'p9' }).processId).toBe('p9');
  });

  it('cria com id novo e sem vínculo vira null', () => {
    const t = montarTarefa({ ...formDaTarefa(), titulo: '  Ligar para o cartório ' }, null, 500, () => 'novo');
    expect(t).toMatchObject({ id: 'novo', titulo: 'Ligar para o cartório', processId: null, clienteId: null, createdAt: 500, completedAt: undefined });
  });

  it('concluir marca a hora, editar concluída mantém, reabrir apaga', () => {
    const feita = montarTarefa({ ...formDaTarefa(base), status: 'Concluída' }, base, 700);
    expect(feita.completedAt).toBe(700);
    expect(feita.createdAt).toBe(100);
    expect(montarTarefa({ ...formDaTarefa(feita), titulo: 'Outro' }, feita, 900).completedAt).toBe(700);
    expect(montarTarefa({ ...formDaTarefa(feita), status: 'Pendente' }, feita, 900).completedAt).toBeUndefined();
  });
});
