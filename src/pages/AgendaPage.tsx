import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle2, Clock3 } from 'lucide-react';
import { useShell } from '@/hooks/use-shell';
import { getCompromissos, getClients, getTasks } from '@/lib/storage';
import { Compromisso, Task } from '@/lib/types';
import { CalendarioAgenda } from '@/components/CalendarioAgenda';
import { NovoCompromissoDialog } from '@/components/dashboard/NovoCompromissoDialog';
import { TarefaPainel } from '@/components/agenda/TarefaPainel';
import { SubTabs } from '@/components/SubTabs';
import { EQUIPE_TABS } from '@/lib/navigation';

/** Módulo Agenda — mesmo CalendarioAgenda.tsx que antes vivia embutido no fim do Dashboard,
 *  agora com rota própria. Sem alteração no componente do calendário em si (semana/mês,
 *  drag-and-drop, popup de dia, compromissos/tarefas/cobranças) nem no diálogo de novo
 *  compromisso — só migraram de página-mãe. */
export default function AgendaPage() {
  const shell = useShell();
  const [compromissoDialogOpen, setCompromissoDialogOpen] = useState(false);
  const [compromissoEditando, setCompromissoEditando] = useState<Compromisso | undefined>(undefined);
  const [novoCompromissoData, setNovoCompromissoData] = useState<string | undefined>(undefined);
  const [tarefaEditando, setTarefaEditando] = useState<Task | null>(null);

  const { compromissos, tasks, clients } = useMemo(() => {
    void shell.refreshKey;
    return { compromissos: getCompromissos(), tasks: getTasks(), clients: getClients() };
  }, [shell.refreshKey]);

  const hoje = new Date().toISOString().slice(0, 10);
  const tarefasHoje = tasks.filter(t => t.status !== 'Concluída' && t.prazo === hoje).length;
  const atrasadas = tasks.filter(t => t.status !== 'Concluída' && t.prazo && t.prazo < hoje).length;
  const compromissosHoje = compromissos.filter(c => c.data === hoje).length;

  function abrirNovoCompromisso(data?: string) {
    setCompromissoEditando(undefined);
    setNovoCompromissoData(data);
    setCompromissoDialogOpen(true);
  }
  function abrirEditarCompromisso(c: Compromisso) {
    setCompromissoEditando(c);
    setCompromissoDialogOpen(true);
  }

  return (
    <div className="animate-hbs-in">
      <SubTabs items={EQUIPE_TABS} />
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-5 mb-4 shadow-lg shadow-primary/10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-primary-foreground/70 text-[10px] uppercase tracking-[.14em] font-semibold"><CalendarDays className="w-3.5 h-3.5" /> Centro do dia</div>
            <h1 className="text-[24px] font-semibold tracking-tight mt-2">Sua agenda de trabalho</h1>
            <p className="text-[12.5px] text-primary-foreground/75 mt-1">Veja prazos, compromissos e cobranças em uma única linha do tempo.</p>
          </div>
          <button onClick={() => abrirNovoCompromisso(hoje)} className="h-9 px-3.5 rounded-xl bg-white text-primary text-[12px] font-semibold hover:bg-white/90 transition-colors">+ Novo compromisso</button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
          <div className="rounded-xl bg-white/10 p-2.5"><div className="flex items-center gap-1.5 text-[10px] text-primary-foreground/70"><Clock3 className="w-3.5 h-3.5" /> Hoje</div><div className="text-[18px] font-semibold mt-1">{tarefasHoje}</div><div className="text-[10px] text-primary-foreground/65">tarefas</div></div>
          <div className="rounded-xl bg-white/10 p-2.5"><div className="flex items-center gap-1.5 text-[10px] text-primary-foreground/70"><CalendarDays className="w-3.5 h-3.5" /> Agenda</div><div className="text-[18px] font-semibold mt-1">{compromissosHoje}</div><div className="text-[10px] text-primary-foreground/65">compromissos</div></div>
          <div className="rounded-xl bg-white/10 p-2.5"><div className="flex items-center gap-1.5 text-[10px] text-primary-foreground/70"><AlertTriangle className="w-3.5 h-3.5" /> Atenção</div><div className="text-[18px] font-semibold mt-1">{atrasadas}</div><div className="text-[10px] text-primary-foreground/65">atrasadas</div></div>
          <div className="rounded-xl bg-white/10 p-2.5"><div className="flex items-center gap-1.5 text-[10px] text-primary-foreground/70"><CheckCircle2 className="w-3.5 h-3.5" /> Visão</div><div className="text-[18px] font-semibold mt-1">{clients.length}</div><div className="text-[10px] text-primary-foreground/65">clientes ativos</div></div>
        </div>
      </div>

      <CalendarioAgenda
        compromissos={compromissos}
        tasks={tasks}
        transactions={shell.allTransactions}
        clients={clients}
        onNovo={abrirNovoCompromisso}
        onEditar={abrirEditarCompromisso}
        onEditarTarefa={setTarefaEditando}
      />

      <TarefaPainel open={!!tarefaEditando} onClose={() => setTarefaEditando(null)} tarefa={tarefaEditando} onSaved={() => shell.refresh()} />

      <NovoCompromissoDialog
        open={compromissoDialogOpen}
        onClose={() => setCompromissoDialogOpen(false)}
        compromisso={compromissoEditando}
        dataInicial={novoCompromissoData}
      />
    </div>
  );
}
