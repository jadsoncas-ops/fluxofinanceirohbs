import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer, BlocoPainel, Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { Opcoes } from '@/components/hbs/Opcoes';
import { addTask, updateTask, getClients, getProcesses } from '@/lib/storage';
import { formDaTarefa, montarTarefa, type FormTarefa } from '@/lib/tarefas';
import { cn } from '@/lib/utils';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';

const PRIORIDADES = [{ valor: 'Baixa', texto: 'Baixa' }, { valor: 'Média', texto: 'Média' }, { valor: 'Alta', texto: 'Alta' }] as const;
const SITUACOES = [{ valor: 'Pendente', texto: 'A fazer' }, { valor: 'Em Andamento', texto: 'Fazendo' }, { valor: 'Concluída', texto: 'Feita' }] as const;

/** Criar e editar tarefa no painel lateral do padrão novo. */
export function TarefaPainel({ open, onClose, tarefa, semente, onSaved, onExcluir }: {
  open: boolean;
  onClose: () => void;
  /** Tarefa a editar; sem ela, cria uma nova. */
  tarefa?: Task | null;
  /** Valores iniciais de uma tarefa nova (vindos do "+ Novo", da ficha do trabalho etc.). */
  semente?: Partial<Task> | null;
  onSaved: () => void;
  onExcluir?: (t: Task) => void;
}) {
  const [form, setForm] = useState<FormTarefa>(formDaTarefa());
  const set = <K extends keyof FormTarefa>(k: K, v: FormTarefa[K]) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => { if (open) setForm(formDaTarefa(tarefa || semente)); }, [open, tarefa, semente]);

  const { clientes, trabalhos } = useMemo(() => {
    void open;
    const clientes = getClients().sort((a, b) => a.nome.localeCompare(b.nome));
    const nome = new Map(clientes.map(c => [c.id, c.nome]));
    const trabalhos = getProcesses().filter(p => !p.isArchived || p.id === tarefa?.processId)
      .map(p => ({ id: p.id, clienteId: p.clienteId, texto: `${nome.get(p.clienteId) || 'Sem cliente'} · ${p.objeto || 'Serviço'}` }))
      .sort((a, b) => a.texto.localeCompare(b.texto));
    return { clientes, trabalhos };
  }, [open, tarefa]);

  const hoje = new Date().toISOString().slice(0, 10);
  const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  function salvar() {
    if (!form.titulo.trim()) { toast.error('Escreva o que precisa ser feito.'); return; }
    const t = montarTarefa(form, tarefa || null);
    if (tarefa) updateTask(t); else addTask(t);
    toast.success(tarefa ? 'Tarefa atualizada.' : 'Tarefa criada.');
    onSaved();
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Tarefas"
      titulo={tarefa ? 'Editar tarefa' : 'Nova tarefa'}
      descricao="O que precisa acontecer e até quando. Ligue a um trabalho para ela aparecer na ficha dele."
      largura={640}
      rodape={
        <>
          {tarefa && onExcluir
            ? <Botao onClick={() => onExcluir(tarefa)} className="text-destructive"><Trash2 className="w-4 h-4" /> Excluir</Botao>
            : <span />}
          <div className="flex flex-wrap gap-2">
            <Botao onClick={onClose}>Cancelar</Botao>
            <Botao variante="primario" onClick={salvar}>{tarefa ? 'Salvar' : 'Criar tarefa'}</Botao>
          </div>
        </>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); salvar(); }}>
        <BlocoPainel>
          <div className="flex flex-col gap-4">
            <Campo rotulo="O que fazer" obrigatorio>
              <input autoFocus value={form.titulo} onChange={e => set('titulo', e.target.value)} placeholder="Ex.: Enviar a ART para o cliente" className={CAMPO} />
            </Campo>
            <Campo rotulo="Prazo">
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" value={form.prazo} onChange={e => set('prazo', e.target.value)} className={cn(CAMPO, 'w-auto flex-[1_1_180px]')} />
                <Botao pequeno onClick={() => set('prazo', hoje)}>Hoje</Botao>
                <Botao pequeno onClick={() => set('prazo', amanha)}>Amanhã</Botao>
                {form.prazo && <Botao pequeno onClick={() => set('prazo', '')}>Sem prazo</Botao>}
              </div>
            </Campo>
            <Campo rotulo="Prioridade">
              <Opcoes rotulo="Prioridade" valor={form.prioridade} opcoes={PRIORIDADES} onChange={v => set('prioridade', v as TaskPriority)} />
            </Campo>
            <Campo rotulo="Situação">
              <Opcoes rotulo="Situação" valor={form.status} opcoes={SITUACOES} onChange={v => set('status', v as TaskStatus)} />
            </Campo>
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Ligar a" descricao="Opcional.">
          <div className="flex flex-col gap-4">
            <Campo rotulo="Trabalho">
              <select className={CAMPO} value={form.processId} onChange={e => {
                const p = trabalhos.find(x => x.id === e.target.value);
                setForm(f => ({ ...f, processId: e.target.value, clienteId: p ? p.clienteId : f.clienteId }));
              }}>
                <option value="">Nenhum</option>
                {trabalhos.map(p => <option key={p.id} value={p.id}>{p.texto}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Cliente">
              <select className={CAMPO} value={form.clienteId} onChange={e => set('clienteId', e.target.value)}>
                <option value="">Nenhum</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Campo>
          </div>
        </BlocoPainel>

        <Campo rotulo="Detalhes" dica="Opcional: links, contexto, o que combinou.">
          <textarea value={form.descricao} onChange={e => set('descricao', e.target.value)} rows={4} className={cn(CAMPO, 'py-3 leading-relaxed')} />
        </Campo>
        <button type="submit" className="hidden" />
      </form>
    </SideDrawer>
  );
}
