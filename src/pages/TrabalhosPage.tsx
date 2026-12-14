import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { getProcesses, getClients, getTransactions, updateProcess, registrarEvento } from '@/lib/storage';
import { Process, TrabalhoEtapa } from '@/lib/types';
import { NovoTrabalhoDiretoDialog } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ETAPA_DESCRICAO } from '@/lib/etapas';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { SubTabs } from '@/components/SubTabs';
import { TRABALHOS_TABS } from '@/lib/navigation';
import { OperationContextBar } from '@/components/OperationContextBar';

const COLUNAS: TrabalhoEtapa[] = ['Aguardando cliente', 'Elaboração', 'Tramitando prefeitura', 'Tramitando cartório', 'Pendência/Exigência', 'Concluído'];

// Mesmo padrão de tom por etapa já usado em ClienteDetailPage.tsx (Fase Clientes) — reaproveitado
// aqui tal como está, sem virar um util compartilhado ainda. Se essa duplicação (2 arquivos até
// agora) crescer, uma fase futura de Design System/limpeza pode extrair um único ETAPA_TONE.
const ETAPA_TONE: Record<string, BadgeTone> = {
  'Aguardando cliente': 'warning',
  'Elaboração': 'neutral',
  'Tramitando prefeitura': 'accent',
  'Tramitando cartório': 'accent',
  'Pendência/Exigência': 'destructive',
  'Concluído': 'success',
};
const TONE_TEXT_CLASS: Record<BadgeTone, string> = {
  destructive: 'text-destructive', warning: 'text-warning', success: 'text-success', neutral: 'text-mute-2', accent: 'text-accent',
};

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function prazoInfo(prazo?: string, etapa?: TrabalhoEtapa): { label: string; tone: BadgeTone } {
  if (etapa === 'Concluído') return { label: 'Entregue', tone: 'success' };
  if (!prazo) return { label: '—', tone: 'neutral' };
  const dias = Math.round((new Date(prazo + 'T12:00:00').getTime() - Date.now()) / 86400000);
  if (dias < 0) return { label: `Vencido há ${Math.abs(dias)}d`, tone: 'destructive' };
  if (dias <= 7) return { label: `${dias}d`, tone: 'warning' };
  return { label: new Date(prazo + 'T12:00:00').toLocaleDateString('pt-BR'), tone: 'neutral' };
}

export default function TrabalhosPage() {
  const [view, setView] = useState<'fluxo' | 'kanban' | 'lista'>('fluxo');
  const [selectedEtapa, setSelectedEtapa] = useState<TrabalhoEtapa>('Aguardando cliente');
  const [key, setKey] = useState(0);
  const [novoOpen, setNovoOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const { trabalhos, clients, ativos, aguardando, proximoPagamentoPorTrabalho } = useMemo(() => {
    void key;
    const trabalhos = getProcesses().filter(p => !p.isArchived);
    const clients = getClients();

    const proximoPagamentoPorTrabalho = new Map<string, { data: string; valor: number }>();
    getTransactions()
      .filter(t => t.processId && t.tipo === 'A Receber' && (t.status === 'Pendente' || t.status === 'Parcial'))
      .sort((a, b) => a.data.localeCompare(b.data))
      .forEach(t => {
        if (!proximoPagamentoPorTrabalho.has(t.processId!)) {
          proximoPagamentoPorTrabalho.set(t.processId!, { data: t.data, valor: t.valor });
        }
      });

    return {
      trabalhos, clients, proximoPagamentoPorTrabalho,
      ativos: trabalhos.filter(t => (t.etapa || 'Elaboração') !== 'Concluído').length,
      aguardando: trabalhos.filter(t => t.etapa === 'Aguardando cliente').length,
    };
  }, [key]);

  const clienteNome = (id: string) => clients.find(c => c.id === id)?.nome || 'Cliente';

  // Busca simples client-side — cliente/objeto/tipo de trabalho, mesmo padrão de ClientsList.
  // Aplicada antes de Kanban/Lista lerem os dados, então os dois modos sempre mostram o mesmo
  // conjunto filtrado.
  const trabalhosFiltrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return trabalhos;
    return trabalhos.filter(t =>
      t.objeto.toLowerCase().includes(q) ||
      (t.tipoTrabalho || '').toLowerCase().includes(q) ||
      clienteNome(t.clienteId).toLowerCase().includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trabalhos, clients, search]);

  const semResultado = search.trim().length > 0 && trabalhosFiltrados.length === 0;

  function moverEtapa(id: string, etapa: TrabalhoEtapa) {
    const t = trabalhos.find(x => x.id === id);
    if (!t || (t.etapa || 'Elaboração') === etapa) return;
    updateProcess({ ...t, etapa });
    registrarEvento({ modulo: 'Trabalhos', texto: `"${t.objeto}" movido para ${etapa}`, clienteId: t.clienteId, trabalhoId: t.id });
    toast.success(`Movido para ${etapa}.`);
    setKey(k => k + 1);
  }

  return (
    <div className="space-y-[18px] pb-10 animate-hbs-in">
      <SubTabs items={TRABALHOS_TABS} />
      <OperationContextBar eyebrow="Execução" title="Aqui o contrato vira trabalho acompanhado" description="Escolha uma etapa para saber o que está parado e qual cliente precisa de atenção." next="Criar trabalho" onNext={() => setNovoOpen(true)} />
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex gap-1 bg-surface-2 p-1 rounded-xl border border-3">
            <button onClick={() => setView('fluxo')} className={cn('px-3 py-[6px] rounded-lg text-[12px] font-medium transition-colors', view === 'fluxo' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Fluxo</button>
            <button onClick={() => setView('kanban')} className={cn('px-3 py-[6px] rounded-lg text-[12px] font-medium transition-colors', view === 'kanban' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Kanban</button>
            <button onClick={() => setView('lista')} className={cn('px-3 py-[6px] rounded-lg text-[12px] font-medium transition-colors', view === 'lista' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Lista</button>
          </div>
          <span className="text-[12px] text-mute-2 font-mono-hbs">{ativos} ativos · {aguardando} aguardando cliente</span>
        </div>
        <button onClick={() => setNovoOpen(true)} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Novo trabalho
        </button>
      </div>

      <Input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Buscar por cliente, objeto ou tipo de trabalho..."
        className="h-9 text-[13px] border-2 max-w-md"
      />

      {semResultado ? (
        <div className="bg-card border border-dash border-2 rounded-xl py-16 text-center">
          <p className="text-sm font-semibold">Nenhum trabalho encontrado</p>
          <p className="text-xs text-muted-foreground mt-1.5">Tente buscar por outro cliente, objeto ou tipo de trabalho.</p>
        </div>
      ) : trabalhos.length === 0 ? (
        <div className="bg-card border border-dash border-2 rounded-xl py-16 text-center px-6">
          <p className="text-sm font-semibold">Você ainda não tem nenhum Trabalho</p>
          <p className="text-xs text-muted-foreground mt-1.5 max-w-[360px] mx-auto">Trabalho é o serviço técnico que a HBS presta para um cliente — regularização, projeto, laudo... Crie o primeiro pra começar a acompanhar etapa, produção e financeiro num só lugar.</p>
          <button onClick={() => setNovoOpen(true)} className="mt-4 h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Novo trabalho
          </button>
        </div>
      ) : view === 'fluxo' ? (
        <div className="space-y-3">
          <div className="bg-card border border-border rounded-xl p-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {COLUNAS.map(col => {
              const count = trabalhosFiltrados.filter(t => (t.etapa || 'Elaboração') === col).length;
              const active = selectedEtapa === col;
              return (
                <button
                  key={col}
                  onClick={() => setSelectedEtapa(col)}
                  className={cn(
                    'text-left rounded-lg px-3 py-2.5 border transition-all min-w-0',
                    active ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-surface-2 border-transparent hover:border-border-hover'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold truncate">{col}</span>
                    <span className={cn('text-[11px] font-mono-hbs', active ? 'text-primary-foreground/75' : 'text-mute-2')}>{count}</span>
                  </div>
                  <div className={cn('h-1 rounded-full mt-2', active ? 'bg-white/25' : 'bg-border')}>
                    <div className={cn('h-full rounded-full', active ? 'bg-white/80' : 'bg-accent')} style={{ width: `${count ? Math.max(12, Math.min(100, count * 12)) : 0}%` }} />
                  </div>
                </button>
              );
            })}
          </div>

          <section className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[13px] font-semibold">{selectedEtapa}</h2>
                <p className="text-[11px] text-mute-2 mt-0.5">Fila de trabalho desta etapa</p>
              </div>
              <span className="text-[11px] font-mono-hbs text-mute-2">{trabalhosFiltrados.filter(t => (t.etapa || 'Elaboração') === selectedEtapa).length} itens</span>
            </div>
            <div className="divide-y divide-border">
              {trabalhosFiltrados.filter(t => (t.etapa || 'Elaboração') === selectedEtapa).map(t => {
                const pi = prazoInfo(t.prazo, selectedEtapa);
                const proximo = proximoPagamentoPorTrabalho.get(t.id);
                return (
                  <button key={t.id} onClick={() => navigate(`/trabalhos/${t.id}`)} className="w-full text-left px-4 py-3 hover:bg-surface-3 transition-colors flex items-center gap-3">
                    <span className={cn('w-2 h-2 rounded-full flex-none', pi.tone === 'destructive' ? 'bg-destructive' : pi.tone === 'warning' ? 'bg-warning' : pi.tone === 'success' ? 'bg-success' : 'bg-accent')} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-medium truncate">{t.objeto}</span>
                      <span className="block text-[11px] text-mute-2 truncate">{clienteNome(t.clienteId)}{t.tipoTrabalho ? ` · ${t.tipoTrabalho}` : ''}</span>
                    </span>
                    <span className={cn('hidden sm:block text-[11px] font-mono-hbs flex-none', TONE_TEXT_CLASS[pi.tone])}>{pi.label}</span>
                    {proximo && <span className="hidden md:block text-[11px] font-mono-hbs text-accent flex-none">Próx. {new Date(proximo.data + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>}
                    {typeof t.valorContrato === 'number' && <span className="text-[11px] font-mono-hbs text-mute-2 flex-none">{fmt(t.valorContrato)}</span>}
                  </button>
                );
              })}
              {trabalhosFiltrados.filter(t => (t.etapa || 'Elaboração') === selectedEtapa).length === 0 && <div className="py-12 text-center text-[12px] text-mute-2">Nenhum trabalho nesta etapa.</div>}
            </div>
          </section>
        </div>
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3 items-start">
          {COLUNAS.map(col => {
            const items = trabalhosFiltrados.filter(t => (t.etapa || 'Elaboração') === col);
            return (
              <div
                key={col}
                onDragOver={e => e.preventDefault()}
                onDrop={() => dragId && moverEtapa(dragId, col)}
                className={cn(
                  'bg-kanban border border-border rounded-xl p-3 flex flex-col min-h-[160px] transition-colors',
                  dragId && 'border-accent/60 bg-accent-soft/30'
                )}
              >
                <div className="flex items-center justify-between px-1 pb-2.5 flex-none">
                  <Tooltip delayDuration={200}>
                    <TooltipTrigger asChild>
                      <span className="text-[12px] font-semibold cursor-help decoration-dotted underline-offset-2 hover:underline">{col}</span>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[220px] text-[11.5px]">{ETAPA_DESCRICAO[col]}</TooltipContent>
                  </Tooltip>
                  <span className="text-[10.5px] font-mono-hbs text-mute-2">{items.length}</span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {items.map(t => {
                    const pi = prazoInfo(t.prazo, col);
                    const proximo = proximoPagamentoPorTrabalho.get(t.id);
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={() => setDragId(t.id)}
                        onDragEnd={() => setDragId(null)}
                        onClick={() => navigate(`/trabalhos/${t.id}`)}
                        aria-label={`Abrir trabalho ${t.objeto}`}
                        className="bg-card border border-border rounded-[9px] p-3 cursor-grab active:cursor-grabbing hover:shadow-card-hover hover:-translate-y-px transition-all"
                      >
                        {t.tipoTrabalho && <div className="text-[10px] uppercase tracking-[.06em] text-mute-2 mb-1">{t.tipoTrabalho}</div>}
                        <div className="text-[12.5px] font-medium leading-[1.35] line-clamp-2">{t.objeto}</div>
                        <div className="text-[11px] text-mute-2 mt-1 truncate">{clienteNome(t.clienteId)}</div>
                        <div className="flex items-center justify-between mt-2.5">
                          <StatusBadge tone={pi.tone}>{pi.label}</StatusBadge>
                          {typeof t.valorContrato === 'number' && <span className="text-[11px] font-mono-hbs text-mute-2">{fmt(t.valorContrato)}</span>}
                        </div>
                        {proximo && (
                          <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border/60">
                            <span className="text-[9.5px] uppercase tracking-[.04em] text-mute-2">Próx. recebimento</span>
                            <span className="text-[10.5px] font-mono-hbs text-accent">
                              {new Date(proximo.data + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · {fmt(proximo.valor)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="border border-dash border-2 rounded-[9px] py-4 px-3 text-center text-[11.5px] text-mute-2 leading-[1.4]">Nenhum trabalho nesta etapa.</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="hidden sm:flex gap-3.5 px-[18px] py-[11px] border-b border-border bg-surface-2 text-[10.5px] tracking-[.07em] uppercase text-mute-2">
            <span className="flex-[2.4] min-w-0">Trabalho</span>
            <span className="flex-[1.3] min-w-0">Cliente</span>
            <span className="w-[112px] flex-none">Etapa</span>
            <span className="w-[84px] flex-none">Prazo</span>
            <span className="w-[92px] flex-none text-right">Valor</span>
          </div>
          {trabalhosFiltrados.map(t => {
              const etapa = t.etapa || 'Elaboração';
              const pi = prazoInfo(t.prazo, etapa);
              return (
                <div key={t.id} onClick={() => navigate(`/trabalhos/${t.id}`)} className="flex flex-col sm:flex-row gap-1.5 sm:gap-3.5 sm:items-center px-[18px] py-3 border-b border-3 last:border-b-0 cursor-pointer hover:bg-surface-3 transition-colors">
                  <div className="flex-[2.4] min-w-0">
                    <div className="text-[12.5px] font-medium sm:truncate">{t.objeto}</div>
                    {t.tipoTrabalho && <div className="text-[10.5px] uppercase tracking-[.05em] text-mute-2">{t.tipoTrabalho}</div>}
                  </div>
                  <span className="hidden sm:block flex-[1.3] min-w-0 text-[12.5px] text-muted-foreground truncate">{clienteNome(t.clienteId)}</span>

                  {/* Mobile: cliente + etapa + prazo + valor numa linha só, com legenda embutida */}
                  <div className="flex sm:hidden flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px]">
                    <span className="text-muted-foreground">{clienteNome(t.clienteId)}</span>
                    <StatusBadge tone={ETAPA_TONE[etapa]} info={ETAPA_DESCRICAO[etapa]}>{etapa}</StatusBadge>
                    <span className={cn('font-mono-hbs', TONE_TEXT_CLASS[pi.tone])}>{pi.label}</span>
                    {typeof t.valorContrato === 'number' && <span className="font-mono-hbs text-mute-2">{fmt(t.valorContrato)}</span>}
                  </div>

                  <span className="hidden sm:block w-[112px] flex-none"><StatusBadge tone={ETAPA_TONE[etapa]} info={ETAPA_DESCRICAO[etapa]}>{etapa}</StatusBadge></span>
                  <span className={cn('hidden sm:block w-[84px] flex-none text-[11px] font-mono-hbs', TONE_TEXT_CLASS[pi.tone])}>{pi.label}</span>
                  <span className="hidden sm:block w-[92px] flex-none text-right text-[12px] font-mono-hbs text-mute-2">{typeof t.valorContrato === 'number' ? fmt(t.valorContrato) : '—'}</span>
                </div>
              );
            })}
        </div>
      )}

      <NovoTrabalhoDiretoDialog open={novoOpen} onClose={() => setNovoOpen(false)} onCreated={(id) => { setKey(k => k + 1); navigate(`/trabalhos/${id}`); }} />
    </div>
  );
}
