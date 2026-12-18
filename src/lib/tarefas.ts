import type { Task, TaskPriority, TaskStatus } from '@/lib/types';

export interface FormTarefa {
  titulo: string;
  descricao: string;
  status: TaskStatus;
  prioridade: TaskPriority;
  prazo: string;
  processId: string;
  clienteId: string;
}

export function formDaTarefa(t?: Partial<Task> | null): FormTarefa {
  return {
    titulo: t?.titulo || '',
    descricao: t?.descricao || '',
    status: (t?.status as TaskStatus) || 'Pendente',
    prioridade: (t?.prioridade as TaskPriority) || 'Média',
    prazo: t?.prazo || '',
    processId: t?.processId || '',
    clienteId: t?.clienteId || '',
  };
}

/** Tarefa pronta para gravar. Concluir marca a hora; reabrir apaga; editar uma já concluída
 *  mantém a hora original. */
export function montarTarefa(f: FormTarefa, editando: Task | null, agora = Date.now(), novoId: () => string = () => crypto.randomUUID()): Task {
  return {
    ...editando,
    id: editando?.id || novoId(),
    titulo: f.titulo.trim(),
    descricao: f.descricao.trim() || undefined,
    status: f.status,
    prioridade: f.prioridade,
    prazo: f.prazo || undefined,
    processId: f.processId || null,
    clienteId: f.clienteId || null,
    createdAt: editando?.createdAt || agora,
    updatedAt: agora,
    completedAt: f.status === 'Concluída' ? (editando?.completedAt || agora) : undefined,
  };
}
