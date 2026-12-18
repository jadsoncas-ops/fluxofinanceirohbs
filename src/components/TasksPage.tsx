import { useState, useMemo, useEffect, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Task, TaskStatus, TaskPriority, Client, Process } from '@/lib/types';
import { getTasks, addTask, updateTask, deleteTask, getClients, getProcesses } from '@/lib/storage';
import { toast } from 'sonner';
import { Plus, CheckCircle2, Clock3, AlertTriangle, Trash2, Pencil, CalendarDays, Briefcase, Circle, PlayCircle } from 'lucide-react';
import { KpiCard, type KpiTone } from '@/components/KpiCard';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { OperationContextBar } from '@/components/OperationContextBar';
import { excluirComDesfazer } from '@/lib/lixeira';

type FilterTab = 'todas' | 'hoje' | 'atrasadas' | 'semana' | 'concluidas';

const FILTROS: { key: FilterTab; label: string }[] = [
  { key: 'todas', label: 'Abertas' },
  { key: 'hoje', label: 'Hoje' },
  { key: 'atrasadas', label: 'Atrasadas' },
  { key: 'semana', label: 'Semana' },
  { key: 'concluidas', label: 'Concluídas' },
];

const PRIORIDADE_TONE: Record<TaskPriority, BadgeTone> = { Alta: 'destructive', Média: 'warning', Baixa: 'neutral' };

interface Props {
  initialTask?: Partial<Task> | null;
  onConsumed?: () => void;
}

export function TasksPage({ initialTask, onConsumed }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState<FilterTab>('todas');
  const [viewMode, setViewMode] = useState<'fluxo' | 'lista'>('fluxo');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const [form, setForm] = useState<{
    titulo: string;
    descricao: string;
    status: TaskStatus;
    prioridade: TaskPriority;
    prazo: string;
    processId: string;
    clienteId: string;
  }>({
    titulo: '',
    descricao: '',
    status: 'Pendente',
    prioridade: 'Média',
    prazo: '',
    processId: 'none',
    clienteId: 'none',
  });

  const [clientes, setClientes] = useState<Client[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);

  useEffect(() => {
    setClientes(getClients());
    setProcesses(getProcesses());
  }, [refreshKey]);

  const tasks = useMemo(() => {
    void refreshKey;
    return getTasks().sort((a, b) => {
      // Concluídas no final
      if (a.status === 'Concluída' && b.status !== 'Concluída') return 1;
      if (b.status === 'Concluída' && a.status !== 'Concluída') return -1;
      // Por prazo (sem prazo no final)
      if (a.prazo && b.prazo) return a.prazo.localeCompare(b.prazo);
      if (a.prazo) return -1;
      if (b.prazo) return 1;
      return b.createdAt - a.createdAt;
    });
  }, [refreshKey]);

  const refresh = useCallback(() => setRefreshKey(k => k + 1), []);

  // Abre o formulário com initialTask como semente (ex.: vindo do Command Palette ou do "+Novo")
  useEffect(() => {
    if (initialTask) {
      openCreate(initialTask);
      onConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTask]);

  function openCreate(seed?: Partial<Task>) {
    setEditing(null);
    setForm({
      titulo: seed?.titulo || '',
      descricao: seed?.descricao || '',
      status: (seed?.status as TaskStatus) || 'Pendente',
      prioridade: (seed?.prioridade as TaskPriority) || 'Média',
      prazo: seed?.prazo || '',
      processId: seed?.processId || 'none',
      clienteId: seed?.clienteId || 'none',
    });
    setFormOpen(true);
  }

  function openEdit(t: Task) {
    setEditing(t);
    setForm({
      titulo: t.titulo,
      descricao: t.descricao || '',
      status: t.status,
      prioridade: t.prioridade,
      prazo: t.prazo || '',
      processId: t.processId || 'none',
      clienteId: t.clienteId || 'none',
    });
    setFormOpen(true);
  }

  function handleSave() {
    if (!form.titulo.trim()) {
      toast.error('Título é obrigatório.');
      return;
    }
    const payload: Task = {
      id: editing?.id || crypto.randomUUID(),
      titulo: form.titulo.trim(),
      descricao: form.descricao.trim() || undefined,
      status: form.status,
      prioridade: form.prioridade,
      prazo: form.prazo || undefined,
      processId: form.processId === 'none' ? null : form.processId,
      clienteId: form.clienteId === 'none' ? null : form.clienteId,
      createdAt: editing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      completedAt: form.status === 'Concluída' ? (editing?.completedAt || Date.now()) : undefined,
    };
    if (editing) {
      updateTask(payload);
      toast.success('Tarefa atualizada.');
    } else {
      addTask(payload);
      toast.success('Tarefa criada.');
    }
    setFormOpen(false);
    refresh();
  }

  function toggleComplete(t: Task) {
    const updated: Task = {
      ...t,
      status: t.status === 'Concluída' ? 'Pendente' : 'Concluída',
      completedAt: t.status === 'Concluída' ? undefined : Date.now(),
      updatedAt: Date.now(),
    };
    updateTask(updated);
    refresh();
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const t = deleteTarget;
    excluirComDesfazer('Tarefa', t.titulo, l => deleteTask(t.id, l));
    setDeleteTarget(null);
    refresh();
  }

  const counts = useMemo(() => {
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndStr = weekEnd.toISOString().slice(0, 10);
    return {
      todas: tasks.filter(t => t.status !== 'Concluída').length,
      hoje: tasks.filter(t => t.status !== 'Concluída' && t.prazo === today).length,
      atrasadas: tasks.filter(t => t.status !== 'Concluída' && t.prazo && t.prazo < today).length,
      semana: tasks.filter(t => t.status !== 'Concluída' && t.prazo && t.prazo >= today && t.prazo <= weekEndStr).length,
      concluidas: tasks.filter(t => t.status === 'Concluída').length,
    };
  }, [tasks, today]);

  const filtered = useMemo(() => {
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndStr = weekEnd.toISOString().slice(0, 10);
    let result = tasks;
    switch (filter) {
      case 'hoje':
        result = tasks.filter(t => t.status !== 'Concluída' && t.prazo === today); break;
      case 'atrasadas':
        result = tasks.filter(t => t.status !== 'Concluída' && t.prazo && t.prazo < today); break;
      case 'semana':
        result = tasks.filter(t => t.status !== 'Concluída' && t.prazo && t.prazo >= today && t.prazo <= weekEndStr); break;
      case 'concluidas':
        result = tasks.filter(t => t.status === 'Concluída'); break;
      default:
        result = tasks.filter(t => t.status !== 'Concluída'); break;
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(t => t.titulo.toLowerCase().includes(s) || (t.descricao || '').toLowerCase().includes(s));
    }
    return result;
  }, [tasks, filter, search, today]);

  function getProcessName(id?: string | null) {
    if (!id) return null;
    const p = processes.find(p => p.id === id);
    if (!p) return null;
    const c = clientes.find(c => c.id === p.clienteId);
    return `${c?.nome || '?'} — ${p.objeto || 'Serviço'}`;
  }

  function getClientName(id?: string | null) {
    if (!id) return null;
    return clientes.find(c => c.id === id)?.nome || null;
  }

  function statusIcon(s: TaskStatus) {
    if (s === 'Concluída') return <CheckCircle2 className="w-4 h-4 text-success" />;
    if (s === 'Em Andamento') return <PlayCircle className="w-4 h-4 text-accent" />;
    return <Circle className="w-4 h-4 text-muted-foreground" />;
  }

  return (
    <div className="flex flex-col gap-[18px] pb-10 animate-hbs-in">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[19px] font-semibold -tracking-[.02em] leading-tight">Tarefas</h1>
          <p className="text-[11px] text-mute-2 font-mono-hbs mt-0.5">Tudo que precisa acontecer hoje, nos próximos dias e em cada trabalho</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-3">
            <button onClick={() => setViewMode('fluxo')} className={cn('h-8 px-2.5 rounded-md text-[11.5px] font-medium', viewMode === 'fluxo' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>Fluxo</button>
            <button onClick={() => setViewMode('lista')} className={cn('h-8 px-2.5 rounded-md text-[11.5px] font-medium', viewMode === 'lista' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>Lista</button>
          </div>
          <button onClick={() => openCreate()} className="h-[34px] px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] hover:bg-primary-hover transition-colors flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Nova tarefa</button>
        </div>
      </div>

      <OperationContextBar eyebrow="Hoje" title="Uma fila simples para saber o que fazer agora" description="Priorize atrasadas, execute o que vence hoje e deixe o sistema organizar o restante." next="Criar tarefa" onNext={() => openCreate()} />

      {/* Stats — também funcionam como filtro, mesmo padrão da KPI strip do Início */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {[
          { key: 'hoje' as const, label: 'Hoje', value: counts.hoje, tone: 'default' as KpiTone },
          { key: 'atrasadas' as const, label: 'Atrasadas', value: counts.atrasadas, tone: (counts.atrasadas > 0 ? 'destructive' : 'default') as KpiTone },
          { key: 'semana' as const, label: 'Semana', value: counts.semana, tone: (counts.semana > 0 ? 'warning' : 'default') as KpiTone },
          { key: 'todas' as const, label: 'Abertas', value: counts.todas, tone: 'default' as KpiTone },
        ].map(s => (
          <KpiCard key={s.key} label={s.label} value={String(s.value)} tone={s.tone} onClick={() => setFilter(s.key)} active={filter === s.key} />
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex gap-1 flex-1 min-w-0 flex-wrap">
          {FILTROS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn('px-2.5 h-7 rounded-full text-[11px] font-medium border', filter === f.key ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-mute-2 hover:border-hover')}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar…" className="h-8 text-xs w-44" />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-xl px-[18px] py-8 text-center">
          <p className="text-sm font-medium">Nenhuma tarefa</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto leading-relaxed">Crie a primeira tarefa para acompanhar prazos, follow-ups e pendências dos seus trabalhos.</p>
          <button onClick={() => openCreate()} className="mt-3 h-8 px-3 rounded-lg border-2 text-[11.5px] font-medium hover:border-hover transition-colors inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Nova tarefa
          </button>
        </div>
      ) : viewMode === 'fluxo' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
          {(['Pendente', 'Em Andamento', 'Concluída'] as TaskStatus[]).map(status => {
            const items = filtered.filter(t => t.status === status);
            return (
              <section key={status} className="bg-kanban border border-border rounded-xl p-3 min-h-[180px]">
                <div className="flex items-center justify-between px-1 pb-2.5"><span className="text-[12px] font-semibold">{status}</span><span className="text-[10.5px] font-mono-hbs text-mute-2">{items.length}</span></div>
                <div className="flex flex-col gap-2">
                  {items.map(t => {
                    const isLate = t.status !== 'Concluída' && !!t.prazo && t.prazo < today;
                    return <div key={t.id} className={cn('bg-card border border-border rounded-lg p-3 group', isLate && 'border-destructive/40')}>
                      <div className="flex items-start gap-2"><button onClick={() => toggleComplete(t)} className="alvo-toque mt-0.5 shrink-0" aria-label="Alternar conclusão">{statusIcon(t.status)}</button><div className="min-w-0 flex-1"><p className="text-[12.5px] font-medium leading-[1.35] line-clamp-2">{t.titulo}</p><div className="flex items-center gap-1.5 mt-2 flex-wrap">{t.prioridade && <StatusBadge tone={PRIORIDADE_TONE[t.prioridade]}>{t.prioridade}</StatusBadge>}{t.prazo && <StatusBadge tone={isLate ? 'destructive' : t.prazo === today ? 'accent' : 'neutral'}>{new Date(t.prazo + 'T12:00:00').toLocaleDateString('pt-BR')}</StatusBadge>}</div></div><div className="flex gap-1 acao-hover"><button onClick={() => openEdit(t)} aria-label="Editar tarefa" title="Editar" className="w-7 h-7 grid place-items-center rounded-md hover:bg-surface-3 text-mute-2"><Pencil className="w-3.5 h-3.5" /></button><button onClick={() => setDeleteTarget(t)} aria-label="Excluir tarefa" title="Excluir" className="w-7 h-7 grid place-items-center rounded-md hover:bg-destructive-soft text-destructive"><Trash2 className="w-3.5 h-3.5" /></button></div></div>
                    </div>;
                  })}
                  {items.length === 0 && <div className="border border-dash border-2 rounded-lg py-6 text-center text-[11px] text-mute-2">Nenhuma tarefa aqui.</div>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          {filtered.map((t, i) => {
            const isLate = t.status !== 'Concluída' && !!t.prazo && t.prazo < today;
            const isToday = t.prazo === today && t.status !== 'Concluída';
            const procName = getProcessName(t.processId);
            const cliName = procName ? null : getClientName(t.clienteId);
            return (
              <div key={t.id} className={cn('group flex items-start gap-[11px] px-[18px] py-[11px] hover:bg-surface-3 transition-colors', i > 0 && 'border-t border-3', isLate && 'bg-destructive-soft')}>
                <button onClick={() => toggleComplete(t)} className="alvo-toque mt-0.5 shrink-0 hover:scale-110 transition-transform" aria-label="Alternar conclusão">
                  {statusIcon(t.status)}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={cn('text-[13px] font-medium leading-tight break-words', t.status === 'Concluída' && 'line-through text-muted-foreground')}>{t.titulo}</p>
                  {t.descricao && <p className="text-[11px] text-muted-foreground mt-1 leading-snug line-clamp-2 break-words">{t.descricao}</p>}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <StatusBadge tone={PRIORIDADE_TONE[t.prioridade]}>{t.prioridade}</StatusBadge>
                    {t.prazo && (
                      <StatusBadge tone={isLate ? 'destructive' : isToday ? 'accent' : 'neutral'} icon={isLate ? AlertTriangle : CalendarDays}>
                        {new Date(t.prazo + 'T12:00:00').toLocaleDateString('pt-BR')}
                        {isLate && ' · atrasada'}
                        {isToday && ' · hoje'}
                      </StatusBadge>
                    )}
                    {procName && (
                      <StatusBadge tone="accent" icon={Briefcase} className="max-w-[220px]">
                        <span className="truncate">{procName}</span>
                      </StatusBadge>
                    )}
                    {cliName && <StatusBadge tone="neutral">{cliName}</StatusBadge>}
                  </div>
                </div>
                <div className="flex-none flex items-center gap-1 acao-hover">
                  <button onClick={() => openEdit(t)} className="h-7 w-7 grid place-items-center rounded-md hover:bg-surface-3 text-mute-2" title="Editar" aria-label="Editar tarefa">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setDeleteTarget(t)} className="h-7 w-7 grid place-items-center rounded-md hover:bg-destructive-soft text-mute-2 hover:text-destructive" title="Excluir" aria-label="Excluir tarefa">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar tarefa' : 'Nova tarefa'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Título *</label>
              <Input value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} placeholder="Ex: Enviar ART para cliente" className="h-9 text-[12.5px] mt-1" autoFocus />
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Descrição (opcional)</label>
              <Textarea value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} placeholder="Detalhes, links, contexto…" rows={3} className="text-[12.5px] mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Prazo</label>
                <Input type="date" value={form.prazo} onChange={e => setForm({ ...form, prazo: e.target.value })} className="h-9 text-[12.5px] mt-1 font-mono-hbs" />
              </div>
              <div>
                <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Prioridade</label>
                <Select value={form.prioridade} onValueChange={v => setForm({ ...form, prioridade: v as TaskPriority })}>
                  <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Baixa">Baixa</SelectItem>
                    <SelectItem value="Média">Média</SelectItem>
                    <SelectItem value="Alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Status</label>
              <Select value={form.status} onValueChange={v => setForm({ ...form, status: v as TaskStatus })}>
                <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pendente">Pendente</SelectItem>
                  <SelectItem value="Em Andamento">Em Andamento</SelectItem>
                  <SelectItem value="Concluída">Concluída</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Vincular a trabalho</label>
              <Select value={form.processId} onValueChange={v => {
                const proc = processes.find(p => p.id === v);
                setForm({ ...form, processId: v, clienteId: proc ? proc.clienteId : form.clienteId });
              }}>
                <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue placeholder="Sem vínculo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none"><span className="italic text-muted-foreground">Sem vínculo</span></SelectItem>
                  {processes.filter(p => !p.isArchived).map(p => {
                    const c = clientes.find(c => c.id === p.clienteId);
                    return <SelectItem key={p.id} value={p.id}>{c?.nome || '?'} — {p.objeto || 'Serviço'}</SelectItem>;
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Vincular a cliente (opcional)</label>
              <Select value={form.clienteId} onValueChange={v => setForm({ ...form, clienteId: v })}>
                <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue placeholder="Sem vínculo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none"><span className="italic text-muted-foreground">Sem vínculo</span></SelectItem>
                  {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setFormOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={handleSave} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors">{editing ? 'Salvar' : 'Criar tarefa'}</button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={v => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar tarefa?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.titulo}" será removida. Fica 30 dias na lixeira, de onde dá para trazer de volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
