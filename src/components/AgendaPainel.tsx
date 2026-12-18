import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Check, Clock3, Plus } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { getCompromissos, getTasks, updateTask } from '@/lib/storage';
import { cn } from '@/lib/utils';

function isoLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function rotuloDia(iso: string, hoje: string, amanha: string) {
  if (iso === hoje) return 'Hoje';
  if (iso === amanha) return 'Amanhã';
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

/** Agenda no topo: abre ao lado, sem sair da tela onde você está. Mostra o atrasado, o de hoje e
 *  os próximos 7 dias (tarefas e compromissos), com atalho pra concluir tarefa e pra tela cheia. */
export function AgendaPainel({ open, onOpenChange, refreshKey, onNovaTarefa, onNovoCompromisso }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  refreshKey: number;
  onNovaTarefa: () => void;
  onNovoCompromisso: () => void;
}) {
  const navigate = useNavigate();
  const [versao, setVersao] = useState(0);

  const { atrasadas, dias, hoje, amanha } = useMemo(() => {
    void refreshKey; void versao; void open;
    const agora = new Date();
    const hoje = isoLocal(agora);
    const amanha = isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1));
    const limite = isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 7));
    const tarefas = getTasks().filter(t => t.status !== 'Concluída');
    const atrasadas = tarefas.filter(t => t.prazo && t.prazo < hoje).sort((a, b) => (a.prazo || '').localeCompare(b.prazo || ''));
    type Item = { id: string; tipo: 'tarefa' | 'compromisso'; titulo: string; hora?: string; sub?: string };
    const porDia = new Map<string, Item[]>();
    const add = (dia: string, item: Item) => { porDia.set(dia, [...(porDia.get(dia) || []), item]); };
    tarefas.filter(t => t.prazo && t.prazo >= hoje && t.prazo <= limite).forEach(t => add(t.prazo!, { id: t.id, tipo: 'tarefa', titulo: t.titulo }));
    getCompromissos().filter(c => c.data >= hoje && c.data <= limite).forEach(c => add(c.data, {
      id: c.id, tipo: 'compromisso', titulo: c.titulo, hora: c.horaInicio, sub: c.comQuem,
    }));
    const dias = [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, itens]) => ({
      dia,
      itens: itens.sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99')),
    }));
    return { atrasadas, dias, hoje, amanha };
  }, [refreshKey, versao, open]);

  function concluir(id: string) {
    const t = getTasks().find(x => x.id === id);
    if (!t) return;
    updateTask({ ...t, status: 'Concluída', completedAt: Date.now(), updatedAt: Date.now() });
    setVersao(v => v + 1);
  }

  function irPara(rota: string) {
    onOpenChange(false);
    navigate(rota);
  }

  const vazio = atrasadas.length === 0 && dias.length === 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[400px] sm:max-w-[400px] p-0 flex flex-col gap-0">
        <SheetHeader className="px-5 pt-5 pb-3 border-b border-border text-left">
          <SheetTitle className="flex items-center gap-2 text-[16px]"><CalendarDays className="w-4 h-4 text-primary" /> Agenda</SheetTitle>
          <SheetDescription className="text-[12px]">Atrasado, hoje e os próximos 7 dias.</SheetDescription>
          <div className="flex gap-2 pt-2">
            <button onClick={() => { onOpenChange(false); onNovaTarefa(); }} className="h-8 px-3 rounded-lg border-2 text-[12px] font-medium flex items-center gap-1.5 hover:border-hover"><Plus className="w-3.5 h-3.5" /> Tarefa</button>
            <button onClick={() => { onOpenChange(false); onNovoCompromisso(); }} className="h-8 px-3 rounded-lg border-2 text-[12px] font-medium flex items-center gap-1.5 hover:border-hover"><Plus className="w-3.5 h-3.5" /> Compromisso</button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5">
          {vazio && <p className="text-[12.5px] text-mute-2">Nada marcado para os próximos 7 dias.</p>}

          {atrasadas.length > 0 && (
            <section>
              <h3 className="text-[12.5px] uppercase tracking-[.1em] font-semibold text-destructive mb-2">Atrasadas · {atrasadas.length}</h3>
              <ul className="flex flex-col gap-1.5">
                {atrasadas.map(t => (
                  <LinhaTarefa key={t.id} titulo={t.titulo} sub={rotuloDia(t.prazo!, hoje, amanha)} atrasada onConcluir={() => concluir(t.id)} />
                ))}
              </ul>
            </section>
          )}

          {dias.map(({ dia, itens }) => (
            <section key={dia}>
              <h3 className={cn('text-[12.5px] uppercase tracking-[.1em] font-semibold mb-2', dia === hoje ? 'text-primary' : 'text-mute-2')}>{rotuloDia(dia, hoje, amanha)}</h3>
              <ul className="flex flex-col gap-1.5">
                {itens.map(i => i.tipo === 'tarefa'
                  ? <LinhaTarefa key={i.id} titulo={i.titulo} onConcluir={() => concluir(i.id)} />
                  : (
                    <li key={i.id} className="flex items-start gap-2.5 rounded-lg bg-surface-2/60 px-3 py-2">
                      <Clock3 className="w-3.5 h-3.5 mt-0.5 text-primary flex-none" />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-medium leading-tight">{i.hora ? `${i.hora} · ` : ''}{i.titulo}</div>
                        {i.sub && <div className="text-[12.5px] text-mute-2 truncate">{i.sub}</div>}
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="border-t border-border px-5 py-3 flex gap-2">
          <button onClick={() => irPara('/tarefas')} className="flex-1 h-9 rounded-lg border-2 text-[12px] font-medium hover:border-hover">Todas as tarefas</button>
          <button onClick={() => irPara('/agenda')} className="flex-1 h-9 rounded-lg bg-primary text-primary-foreground text-[12px] font-semibold hover:bg-primary-hover">Abrir calendário</button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function LinhaTarefa({ titulo, sub, atrasada, onConcluir }: { titulo: string; sub?: string; atrasada?: boolean; onConcluir: () => void }) {
  return (
    <li className="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2">
      <button onClick={onConcluir} title="Marcar como concluída" className={cn('mt-0.5 w-4 h-4 rounded border-2 grid place-items-center flex-none hover:bg-primary/10', atrasada ? 'border-destructive/60' : 'border-border')}>
        <Check className="w-2.5 h-2.5 opacity-0 hover:opacity-60" />
      </button>
      <div className="min-w-0">
        <div className="text-[12.5px] leading-tight">{titulo}</div>
        {sub && <div className="text-[12.5px] text-destructive">{sub}</div>}
      </div>
    </li>
  );
}
