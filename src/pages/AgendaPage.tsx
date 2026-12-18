import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { CabecalhoPagina } from '@/components/hbs/PageHeader';
import { Botao } from '@/components/hbs/Botao';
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
      <CabecalhoPagina
        rotulo="Agenda"
        titulo="Calendário"
        contexto="Prazos, compromissos e cobranças numa linha do tempo só."
        acoes={<Botao variante="primario" onClick={() => abrirNovoCompromisso(hoje)}><Plus className="w-4 h-4" /> Novo compromisso</Botao>}
      >
        <p className="text-[14px] text-muted-foreground mt-1">
          Hoje: <strong className="text-foreground font-semibold">{compromissosHoje}</strong> compromisso{compromissosHoje === 1 ? '' : 's'} · <strong className="text-foreground font-semibold">{tarefasHoje}</strong> tarefa{tarefasHoje === 1 ? '' : 's'}{atrasadas > 0 && <> · <strong className="text-destructive font-semibold">{atrasadas}</strong> atrasada{atrasadas === 1 ? '' : 's'}</>}
        </p>
      </CabecalhoPagina>

      <div className="mt-5" />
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
