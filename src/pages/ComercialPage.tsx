import { CLIENTES_TABS } from '@/lib/navigation';
import { SubTabs } from '@/components/SubTabs';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, ArrowRight, Pencil, Printer, Trash2, Search, LayoutGrid, Rows3, SlidersHorizontal, MoreVertical, AlertTriangle, X, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, CheckCircle2, FileSignature, BriefcaseBusiness, WalletCards, BrainCircuit } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getPropostas, getContratos, getClients } from '@/lib/storage';
import { formatBRL } from '@/lib/comercial/precificacao';
import { nomeDaProposta, moverStatusProposta } from '@/lib/comercial/fluxo';
import { Contrato, Proposta, PropostaStatus, ContratoStatus } from '@/lib/types';
import { NovaPropostaDialog } from '@/components/comercial/NovaPropostaDialog';
import { PropostaDetailDialog } from '@/components/comercial/PropostaDetailDialog';
import { EditarContratoDialog } from '@/components/comercial/EditarContratoDialog';
import { ExcluirContratoDialog } from '@/components/comercial/ExcluirContratoDialog';
import { ValorMonetario } from '@/components/ValorMonetario';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const CONTRATO_TONE: Record<ContratoStatus, BadgeTone> = {
  Ativo: 'accent',
  Concluído: 'success',
  Cancelado: 'destructive',
};

function diasDesde(ts: number) {
  return Math.floor((Date.now() - ts) / 86400000);
}

type ViewMode = 'fluxo' | 'kanban' | 'tabela';
type Periodo = 'todos' | 'mes' | '3m' | '6m';
type SortKey = 'cliente' | 'valor' | 'data';

interface Coluna { status: PropostaStatus; label: string; tone: BadgeTone }

// Mapeamento direto dos status reais de Proposta (src/lib/types.ts) — nenhum estágio novo foi
// inventado. "Oportunidades" e "Proposta em elaboração" (sugeridos na referência) caíram na mesma
// coluna porque os dois mapeiam pro mesmo status real (Rascunho); duas colunas idênticas não
// ajudariam ninguém a entender o quadro mais rápido.
const COLUNAS: Coluna[] = [
  { status: 'Rascunho', label: 'Oportunidades', tone: 'neutral' },
  { status: 'Enviada', label: 'Proposta enviada', tone: 'accent' },
  { status: 'Em aprovação', label: 'Em aprovação', tone: 'warning' },
  { status: 'Aprovada', label: 'Contrato fechado', tone: 'success' },
  { status: 'Perdida', label: 'Negociação perdida', tone: 'destructive' },
];
const PERIODO_LABEL: Record<Periodo, string> = { todos: 'Todos', mes: 'Este mês', '3m': 'Últimos 3 meses', '6m': 'Últimos 6 meses' };
const PERIODO_DIAS: Record<Exclude<Periodo, 'todos'>, number> = { mes: 30, '3m': 90, '6m': 180 };
const PAGE_SIZE = 20;

export default function ComercialPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [key, setKey] = useState(0);
  const [novaPropostaOpen, setNovaPropostaOpen] = useState(false);
  const [rascunhoProposta, setRascunhoProposta] = useState<{ clienteId?: string | null; tipoProcesso?: string; prazoDias?: number } | null>(null);
  const [propostaAberta, setPropostaAberta] = useState<string | null>(null);
  const [autoAction, setAutoAction] = useState<'aprovar' | 'perder' | null>(null);
  const [contratoEditando, setContratoEditando] = useState<Contrato | null>(null);
  const [contratoExcluindo, setContratoExcluindo] = useState<Contrato | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('fluxo');
  const [selectedStatus, setSelectedStatus] = useState<PropostaStatus>('Rascunho');
  const [search, setSearch] = useState('');
  const [periodo, setPeriodo] = useState<Periodo>('todos');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | PropostaStatus>('todos');
  const [valorMin, setValorMin] = useState('');
  const [valorMax, setValorMax] = useState('');
  const [somenteAtrasadas, setSomenteAtrasadas] = useState(false);
  const [somenteAguardando, setSomenteAguardando] = useState(false);
  const [somenteCerebro, setSomenteCerebro] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('data');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const state = location.state as { abrirCriacao?: boolean; rascunhoProposta?: { clienteId?: string | null; tipoProcesso?: string; prazoDias?: number }; abrirPropostaId?: string } | null;
    if (state?.abrirCriacao) {
      setRascunhoProposta(state.rascunhoProposta ?? null);
      setNovaPropostaOpen(true);
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    // Proposta criada direto pelo Cérebro HBS (sem passar pelo formulário) — abre aqui mesmo a
    // tela de revisão de verdade (confere, edita se precisar, aprova) em vez de só uma mensagem.
    if (state?.abrirPropostaId) {
      setPropostaAberta(state.abrirPropostaId);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const { propostas, contratos, clients } = useMemo(() => {
    void key;
    return { propostas: getPropostas(), contratos: getContratos(), clients: getClients() };
  }, [key]);

  function clienteNome(id: string) { return clients.find(c => c.id === id)?.nome || 'Cliente'; }
  function nomeProposta(p: Proposta) { return nomeDaProposta(p, clients); }

  function abrirProposta(p: Proposta) { setAutoAction(null); setPropostaAberta(p.id); }

  // Filtros combinados — todos sobre os mesmos dados reais (getPropostas/getContratos), nenhuma
  // base paralela criada. Período olha createdAt; "aguardando retorno" e "atrasadas" reaproveitam
  // o mesmo critério que o resto do Comercial já usa (enviadaEm + prazoDias).
  const filtradas = useMemo(() => {
    let list = propostas;
    if (periodo !== 'todos') {
      const cutoff = Date.now() - PERIODO_DIAS[periodo] * 86400000;
      list = list.filter(p => p.createdAt >= cutoff);
    }
    if (filtroStatus !== 'todos') list = list.filter(p => p.status === filtroStatus);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(p => p.codigo.toLowerCase().includes(q) || p.titulo.toLowerCase().includes(q) || nomeProposta(p).toLowerCase().includes(q));
    }
    const min = parseFloat(valorMin.replace(',', '.'));
    const max = parseFloat(valorMax.replace(',', '.'));
    if (!isNaN(min)) list = list.filter(p => p.resultado.precoVenda >= min);
    if (!isNaN(max)) list = list.filter(p => p.resultado.precoVenda <= max);
    if (somenteAguardando) list = list.filter(p => p.status === 'Enviada');
    if (somenteAtrasadas) list = list.filter(p => p.status === 'Enviada' && !!p.enviadaEm && !!p.prazoDias && (Date.now() - p.enviadaEm) > p.prazoDias * 86400000);
    if (somenteCerebro) list = list.filter(p => p.origem === 'cerebro');
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propostas, periodo, filtroStatus, search, valorMin, valorMax, somenteAguardando, somenteAtrasadas, somenteCerebro, clients]);

  const filtrosAtivos = periodo !== 'todos' || filtroStatus !== 'todos' || !!search.trim() || !!valorMin || !!valorMax || somenteAguardando || somenteAtrasadas || somenteCerebro;
  function limparFiltros() {
    setPeriodo('todos'); setFiltroStatus('todos'); setSearch(''); setValorMin(''); setValorMax(''); setSomenteAguardando(false); setSomenteAtrasadas(false); setSomenteCerebro(false);
  }

  // Indicadores — todos derivados do conjunto já filtrado (respeitam período/status/busca/valor
  // junto com o quadro), nenhum número inventado.
  const indicadores = useMemo(() => {
    const abertas = filtradas.filter(p => p.status === 'Rascunho' || p.status === 'Enviada' || p.status === 'Em aprovação');
    const valorNegociacao = abertas.reduce((s, p) => s + p.resultado.precoVenda, 0);
    const aguardandoAprovacao = filtradas.filter(p => p.status === 'Em aprovação').length;
    const contratosFechados = filtradas.filter(p => p.status === 'Aprovada').length;
    const perdidas = filtradas.filter(p => p.status === 'Perdida').length;
    const decididas = filtradas.filter(p => p.status === 'Aprovada' || p.status === 'Perdida');
    const conversao = decididas.length > 0 ? Math.round((contratosFechados / decididas.length) * 100) : null;
    return [
      { label: 'Propostas abertas', value: String(abertas.length) },
      { label: 'Valor em negociação', value: formatBRL(valorNegociacao) },
      { label: 'Aguardando aprovação', value: String(aguardandoAprovacao) },
      { label: 'Contratos fechados', value: String(contratosFechados), tone: 'success' as const },
      { label: 'Taxa de conversão', value: conversao === null ? '—' : `${conversao}%` },
      { label: 'Propostas perdidas', value: String(perdidas), tone: perdidas > 0 ? 'destructive' as const : undefined },
    ];
  }, [filtradas]);
  const INDICADOR_TEXT: Record<BadgeTone, string> = { success: 'text-success', accent: 'text-accent', destructive: 'text-destructive', warning: 'text-warning', neutral: 'text-foreground' };

  const colunasData = useMemo(() => COLUNAS.map(col => {
    const items = filtradas.filter(p => p.status === col.status);
    return { ...col, items, valor: items.reduce((s, p) => s + p.resultado.precoVenda, 0) };
  }), [filtradas]);

  const ordenadas = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtradas].sort((a, b) => {
      if (sortKey === 'cliente') return nomeProposta(a).localeCompare(nomeProposta(b)) * dir;
      if (sortKey === 'valor') return (a.resultado.precoVenda - b.resultado.precoVenda) * dir;
      return (a.createdAt - b.createdAt) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtradas, sortKey, sortDir]);
  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / PAGE_SIZE));
  const paginaAtual = Math.min(page, totalPaginas);
  const visiveis = ordenadas.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE);
  function toggleSort(k: SortKey) {
    if (sortKey === k) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(k); setSortDir('asc'); }
  }

  // Mover uma proposta — pra "Contrato fechado"/"Negociação perdida" nunca é um status direto: abre
  // o PropostaDetailDialog já no passo de confirmação certo (autoAction), reaproveitando a mesma
  // aprovarPropostaEGerarContrato/fluxo de sempre. Pros status "simples", moverStatusProposta direto.
  function moverPara(p: Proposta, status: PropostaStatus) {
    if (p.status === status) return;
    if (status === 'Aprovada' || status === 'Perdida') {
      setAutoAction(status === 'Aprovada' ? 'aprovar' : 'perder');
      setPropostaAberta(p.id);
      return;
    }
    moverStatusProposta(p, status);
    toast.success(`Movida para ${COLUNAS.find(c => c.status === status)?.label}.`);
    setKey(k => k + 1);
  }
  function onDropColuna(status: PropostaStatus) {
    const id = dragId;
    setDragId(null);
    if (!id) return;
    const p = propostas.find(x => x.id === id);
    if (p) moverPara(p, status);
  }

  return (
    <div className="space-y-4 pb-10 animate-hbs-in">
      <SubTabs items={CLIENTES_TABS} />
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold -tracking-[.02em]">Propostas e contratos</h1>
          <p className="text-[12.5px] text-muted-foreground mt-0.5">Acompanhe suas propostas e oportunidades de negócio.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-mute-3 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar proposta ou cliente" className="h-9 text-[13px] border-2 pl-8 w-[230px]" />
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <button className={cn('h-9 px-3 rounded-lg text-[12.5px] font-medium flex items-center gap-1.5 border-2 transition-colors', filtrosAtivos ? 'border-accent text-accent' : 'hover:border-hover')}>
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filtros{filtrosAtivos && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[300px] space-y-3">
              <div className="space-y-1.5">
                <label className="text-[10.5px] font-semibold text-mute-2 uppercase tracking-wide">Período</label>
                <Select value={periodo} onValueChange={v => setPeriodo(v as Periodo)}>
                  <SelectTrigger className="h-8 text-[12.5px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{(Object.keys(PERIODO_LABEL) as Periodo[]).map(p => <SelectItem key={p} value={p}>{PERIODO_LABEL[p]}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10.5px] font-semibold text-mute-2 uppercase tracking-wide">Status</label>
                <Select value={filtroStatus} onValueChange={v => setFiltroStatus(v as 'todos' | PropostaStatus)}>
                  <SelectTrigger className="h-8 text-[12.5px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    {COLUNAS.map(c => <SelectItem key={c.status} value={c.status}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-semibold text-mute-2 uppercase tracking-wide">Valor mín.</label>
                  <Input value={valorMin} onChange={e => setValorMin(e.target.value)} placeholder="0" className="h-8 text-[12.5px]" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-semibold text-mute-2 uppercase tracking-wide">Valor máx.</label>
                  <Input value={valorMax} onChange={e => setValorMax(e.target.value)} placeholder="Sem limite" className="h-8 text-[12.5px]" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                <input type="checkbox" checked={somenteAguardando} onChange={e => setSomenteAguardando(e.target.checked)} className="w-3.5 h-3.5 accent-primary" /> Aguardando retorno
              </label>
              <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                <input type="checkbox" checked={somenteAtrasadas} onChange={e => setSomenteAtrasadas(e.target.checked)} className="w-3.5 h-3.5 accent-primary" /> Só atrasadas
              </label>
              <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                <input type="checkbox" checked={somenteCerebro} onChange={e => setSomenteCerebro(e.target.checked)} className="w-3.5 h-3.5 accent-primary" /> Só geradas via Cérebro
              </label>
              {filtrosAtivos && <button onClick={limparFiltros} className="text-[11.5px] font-medium text-accent flex items-center gap-1"><X className="w-3 h-3" /> Limpar filtros</button>}
            </PopoverContent>
          </Popover>
          {/* Filtro rápido — quem veio do Cérebro HBS costuma precisar de revisão antes de enviar,
              então fica visível direto na barra, sem precisar abrir o popover de filtros. */}
          <button
            onClick={() => setSomenteCerebro(v => !v)}
            className={cn('h-9 px-3 rounded-lg text-[12.5px] font-medium flex items-center gap-1.5 border-2 transition-colors flex-none', somenteCerebro ? 'border-accent bg-accent-soft text-accent' : 'hover:border-hover text-muted-foreground')}
          >
            <BrainCircuit className="w-3.5 h-3.5" /> Via Cérebro
          </button>
          <div className="flex gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-3 flex-none">
            <button onClick={() => setViewMode('fluxo')} className={cn('h-8 px-2.5 rounded-md text-[11.5px] font-medium transition-colors', viewMode === 'fluxo' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Fluxo</button>
            <button onClick={() => setViewMode('kanban')} className={cn('h-8 px-2.5 rounded-md text-[11.5px] font-medium transition-colors', viewMode === 'kanban' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Kanban</button>
            <button onClick={() => setViewMode('tabela')} className={cn('h-8 px-2.5 rounded-md text-[11.5px] font-medium transition-colors', viewMode === 'tabela' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>Lista</button>
          </div>
          <button onClick={() => setNovaPropostaOpen(true)} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5 whitespace-nowrap">
            <Plus className="w-3.5 h-3.5" /> Nova proposta
          </button>
        </div>
      </div>

      {/* A proposta não termina no Comercial: este trilho deixa explícito o próximo passo do negócio. */}
      <section className="rounded-2xl border border-border bg-card p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <div className="text-[10px] uppercase tracking-[.12em] text-accent font-semibold">Trilho do negócio</div>
            <h2 className="text-[14px] font-semibold mt-0.5">Do primeiro contato ao recebimento</h2>
          </div>
          <span className="text-[11px] text-mute-2">Cada etapa mantém o cliente e os dados conectados</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {[
            { label: 'Cliente', desc: 'Pessoa e proprietários', icon: CheckCircle2, tone: 'text-success bg-success-soft' },
            { label: 'Proposta', desc: `${indicadores[0].value} em andamento`, icon: FileSignature, tone: 'text-accent bg-accent-soft' },
            { label: 'Contrato', desc: `${indicadores[3].value} formalizados`, icon: BriefcaseBusiness, tone: 'text-warning bg-warning-soft' },
            { label: 'Trabalho', desc: 'Execução do serviço', icon: ArrowRight, tone: 'text-primary bg-primary/10' },
            { label: 'Financeiro', desc: 'Parcelas e recebimentos', icon: WalletCards, tone: 'text-success bg-success-soft' },
          ].map((step, index) => <div key={step.label} className="relative flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-2.5 py-2">
            <span className={cn('w-8 h-8 rounded-lg grid place-items-center flex-none', step.tone)}><step.icon className="w-4 h-4" /></span>
            <span className="min-w-0"><span className="block text-[11.5px] font-semibold truncate">{index + 1}. {step.label}</span><span className="block text-[9.5px] text-mute-2 truncate mt-0.5">{step.desc}</span></span>
          </div>)}
        </div>
      </section>

      {/* Indicadores */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {indicadores.map(i => (
          <div key={i.label} className="bg-card px-3.5 py-3">
            <div className="text-[10px] uppercase tracking-[.06em] text-mute-2 truncate">{i.label}</div>
            <div className={cn('font-mono-hbs text-[18px] mt-1 truncate', i.tone ? INDICADOR_TEXT[i.tone] : 'text-foreground')}>{i.value}</div>
          </div>
        ))}
      </div>

      {/* Kanban ou Tabela */}
      {viewMode === 'fluxo' ? (
        <div className="space-y-3">
          <div className="bg-card border border-border rounded-xl p-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {colunasData.map(col => {
              const active = selectedStatus === col.status;
              return (
                <button key={col.status} onClick={() => setSelectedStatus(col.status)} className={cn('text-left rounded-lg px-3 py-2.5 border transition-all min-w-0', active ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-surface-2 border-transparent hover:border-border-hover')}>
                  <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-semibold truncate">{col.label}</span><span className={cn('text-[11px] font-mono-hbs', active ? 'text-primary-foreground/75' : 'text-mute-2')}>{col.items.length}</span></div>
                  <div className={cn('h-1 rounded-full mt-2', active ? 'bg-white/25' : 'bg-border')}><div className={cn('h-full rounded-full', active ? 'bg-white/80' : 'bg-accent')} style={{ width: `${col.items.length ? Math.max(12, Math.min(100, col.items.length * 12)) : 0}%` }} /></div>
                </button>
              );
            })}
          </div>
          <section className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
              <div><h2 className="text-[13px] font-semibold">{COLUNAS.find(c => c.status === selectedStatus)?.label}</h2><p className="text-[11px] text-mute-2 mt-0.5">Fila comercial desta etapa</p></div>
              <span className="text-[11px] font-mono-hbs text-mute-2">{colunasData.find(c => c.status === selectedStatus)?.items.length || 0} propostas</span>
            </div>
            <div className="divide-y divide-border">
              {(colunasData.find(c => c.status === selectedStatus)?.items || []).map(p => (
                <button key={p.id} onClick={() => abrirProposta(p)} className="w-full text-left px-4 py-3 hover:bg-surface-3 transition-colors flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-accent flex-none" />
                  <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{nomeProposta(p)}</span><span className="block text-[11px] text-mute-2 truncate">{p.codigo} · {p.titulo}</span></span>
                  <span className="hidden sm:block text-[11px] text-mute-2 flex-none">{p.enviadaEm ? `${diasDesde(p.enviadaEm)}d` : 'Rascunho'}</span>
                  <span className="text-[12px] font-mono-hbs text-mute-2 flex-none">{formatBRL(p.resultado.precoVenda)}</span>
                </button>
              ))}
              {(colunasData.find(c => c.status === selectedStatus)?.items.length || 0) === 0 && <div className="py-12 text-center text-[12px] text-mute-2">Nenhuma proposta nesta etapa.</div>}
            </div>
          </section>
        </div>
      ) : viewMode === 'kanban' ? (
        filtradas.length === 0 ? (
          <EmptyState onLimpar={filtrosAtivos ? limparFiltros : undefined} onNova={() => setNovaPropostaOpen(true)} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3 items-start">
            {colunasData.map(col => (
              <div
                key={col.status}
                onDragOver={e => e.preventDefault()}
                onDrop={() => onDropColuna(col.status)}
                className={cn(
                  'bg-kanban border border-border rounded-xl p-3 flex flex-col min-h-[220px] transition-colors',
                  dragId && 'border-accent/60 bg-accent-soft/30'
                )}
              >
                <div className="flex items-center justify-between px-1 flex-none">
                  <span className="text-[12px] font-semibold">{col.label}</span>
                  <span className="text-[10.5px] font-mono-hbs text-mute-2">{col.items.length}</span>
                </div>
                <div className="px-1 pb-2.5 pt-0.5 text-[11px] font-mono-hbs text-mute-2 flex-none">{formatBRL(col.valor)}</div>
                <div className="flex flex-col gap-2">
                  {col.items.map(p => {
                    const semResposta = p.status === 'Enviada' && p.enviadaEm ? diasDesde(p.enviadaEm) : null;
                    const atrasada = p.status === 'Enviada' && !!p.enviadaEm && !!p.prazoDias && (Date.now() - p.enviadaEm) > p.prazoDias * 86400000;
                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={() => setDragId(p.id)}
                        onDragEnd={() => setDragId(null)}
                        onClick={() => abrirProposta(p)}
                        className="bg-card border border-border rounded-[9px] p-3 cursor-grab active:cursor-grabbing hover:shadow-card-hover hover:-translate-y-px transition-all"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold line-clamp-2">{nomeProposta(p)}</div>
                            <div className="text-[10.5px] text-mute-2 truncate mt-0.5">{p.codigo} · {p.titulo}</div>
                            {p.origem === 'cerebro' && <div className="flex flex-wrap items-center gap-1 mt-1"><OrigemBadges item={p} /></div>}
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button onClick={e => e.stopPropagation()} className="flex-none text-mute-3 hover:text-foreground p-0.5 -mr-1 -mt-0.5"><MoreVertical className="w-3.5 h-3.5" /></button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" onClick={e => e.stopPropagation()}>
                              {COLUNAS.filter(c => c.status !== p.status).map(c => (
                                <DropdownMenuItem key={c.status} onClick={() => moverPara(p, c.status)}>Mover para {c.label}</DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <span className="font-mono-hbs text-[11.5px]">{formatBRL(p.resultado.precoVenda)}</span>
                          <span className="text-[10px] text-mute-2 font-mono-hbs">{new Date(p.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                        </div>
                        {semResposta !== null && (
                          <div className={cn('flex items-center gap-1 mt-1.5 text-[10px]', atrasada ? 'text-destructive font-medium' : 'text-mute-2')}>
                            {atrasada && <AlertTriangle className="w-3 h-3 flex-none" />}
                            {atrasada ? `Prazo vencido · sem resposta há ${semResposta}d` : `Sem resposta há ${semResposta}d`}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {col.items.length === 0 && (
                    <div className="border border-dash border-2 rounded-[9px] py-4 px-3 text-center text-[11px] text-mute-2 leading-[1.4]">Nenhuma proposta aqui.</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : filtradas.length === 0 ? (
        <EmptyState onLimpar={filtrosAtivos ? limparFiltros : undefined} onNova={() => setNovaPropostaOpen(true)} />
      ) : (
        <>
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="hidden sm:flex gap-3.5 px-[18px] py-[11px] border-b border-border bg-surface-2 text-[10.5px] tracking-[.07em] uppercase text-mute-2">
              <button onClick={() => toggleSort('cliente')} className="flex-[1.6] min-w-0 flex items-center gap-1 hover:text-foreground">Cliente <SortIcon active={sortKey === 'cliente'} dir={sortDir} /></button>
              <span className="flex-[1.6] min-w-0">Proposta</span>
              <span className="w-[130px] flex-none">Status</span>
              <button onClick={() => toggleSort('valor')} className="w-[100px] flex-none flex items-center justify-end gap-1 hover:text-foreground">Valor <SortIcon active={sortKey === 'valor'} dir={sortDir} /></button>
              <button onClick={() => toggleSort('data')} className="w-[84px] flex-none flex items-center justify-end gap-1 hover:text-foreground">Criada <SortIcon active={sortKey === 'data'} dir={sortDir} /></button>
            </div>
            {visiveis.map(p => (
              <div key={p.id} onClick={() => abrirProposta(p)} className="flex flex-col sm:flex-row gap-1.5 sm:gap-3.5 sm:items-center px-[18px] py-3 border-b border-3 last:border-b-0 cursor-pointer hover:bg-surface-3 transition-colors">
                <span className="flex-[1.6] min-w-0 text-[12.5px] font-medium sm:truncate">{nomeProposta(p)}</span>
                <span className="flex-[1.6] min-w-0 text-[12px] text-muted-foreground sm:truncate">{p.codigo} · {p.titulo}</span>
                <span className="sm:w-[130px] flex-none flex flex-wrap items-center gap-1">
                  <StatusBadge tone={COLUNAS.find(c => c.status === p.status)?.tone || 'neutral'}>{p.status}</StatusBadge>
                  <OrigemBadges item={p} />
                </span>
                <span className="sm:w-[100px] flex-none text-left sm:text-right font-mono-hbs text-[12.5px]">{formatBRL(p.resultado.precoVenda)}</span>
                <span className="sm:w-[84px] flex-none text-left sm:text-right text-[11px] font-mono-hbs text-mute-2">{new Date(p.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
              </div>
            ))}
          </div>
          {totalPaginas > 1 && (
            <div className="flex items-center justify-between text-[12px] text-muted-foreground">
              <span>Mostrando {visiveis.length} de {ordenadas.length} propostas</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={paginaAtual <= 1} className="h-7 w-7 grid place-items-center rounded-md border-2 disabled:opacity-40 hover:border-hover"><ChevronLeft className="w-3.5 h-3.5" /></button>
                <span className="font-mono-hbs">{paginaAtual} / {totalPaginas}</span>
                <button onClick={() => setPage(p => Math.min(totalPaginas, p + 1))} disabled={paginaAtual >= totalPaginas} className="h-7 w-7 grid place-items-center rounded-md border-2 disabled:opacity-40 hover:border-hover"><ChevronRight className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Contratos — mesma lista de sempre, só reposicionada abaixo do quadro */}
      <section className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-[18px] py-[15px] border-b border-3 text-[13.5px] font-semibold">Contratos</div>
        {contratos.length === 0 ? (
          <div className="px-[18px] py-8 text-center text-xs text-muted-foreground">Nenhum contrato ainda. Aprove uma proposta para gerar o primeiro.</div>
        ) : (
          contratos.map(c => {
            const extras = c.contratantesAdicionais?.length || 0;
            return (
              <div key={c.id} className="flex items-center gap-x-3 gap-y-2 flex-wrap px-[18px] py-[12px] border-b border-3 last:border-b-0">
                <div className="flex-1 min-w-[200px]">
                  <div className="text-[12.5px] font-medium truncate">{c.codigo} · {clienteNome(c.clienteId)}{extras > 0 && <span className="text-mute-2 font-normal"> +{extras} contratante{extras > 1 ? 's' : ''}</span>}</div>
                  <div className="text-[11px] text-mute-2 mt-0.5 font-mono-hbs"><ValorMonetario value={formatBRL(c.valor)} /> · {new Date(c.createdAt).toLocaleDateString('pt-BR')}</div>
                </div>
                <span className="flex items-center gap-1 flex-none">
                  <StatusBadge tone={CONTRATO_TONE[c.status]} className="flex-none">{c.status}</StatusBadge>
                  <OrigemBadges item={c} />
                </span>
                <div className="flex items-center gap-3 flex-none">
                  <button onClick={() => navigate(`/comercial/contratos/${c.id}/imprimir`)} className="text-[11.5px] font-medium text-muted-foreground hover:text-accent transition-colors flex items-center gap-1">
                    <Printer className="w-3 h-3" /> Imprimir
                  </button>
                  <button onClick={() => setContratoEditando(c)} className="text-[11.5px] font-medium text-muted-foreground hover:text-accent transition-colors flex items-center gap-1" title="Valor, parcelas e contratantes">
                    <Pencil className="w-3 h-3" /> Editar
                  </button>
                  {c.trabalhoId ? (
                    <button onClick={() => navigate(`/trabalhos/${c.trabalhoId}`)} className="text-[11.5px] font-medium text-accent flex items-center gap-1">Ver trabalho <ArrowRight className="w-3 h-3" /></button>
                  ) : (
                    <button onClick={() => setPropostaAberta(c.propostaId)} className="text-[11.5px] font-medium text-accent">Criar trabalho</button>
                  )}
                  <button onClick={() => setContratoExcluindo(c)} className="text-mute-3 hover:text-destructive transition-colors" title="Excluir contrato">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <NovaPropostaDialog open={novaPropostaOpen} onClose={() => { setNovaPropostaOpen(false); setRascunhoProposta(null); }} onSaved={() => setKey(k => k + 1)} rascunhoInicial={rascunhoProposta ?? undefined} />
      <PropostaDetailDialog propostaId={propostaAberta} autoAction={autoAction} onClose={() => { setPropostaAberta(null); setAutoAction(null); }} onChanged={() => setKey(k => k + 1)} />
      <EditarContratoDialog open={!!contratoEditando} onClose={() => setContratoEditando(null)} onSaved={() => setKey(k => k + 1)} contrato={contratoEditando} />
      <ExcluirContratoDialog contrato={contratoExcluindo} onClose={() => setContratoExcluindo(null)} onDeleted={() => setKey(k => k + 1)} />
    </div>
  );
}

// Badges de origem — só aparecem pra quem nasceu do Cérebro HBS (ver Proposta.origem/Contrato.origem
// em src/lib/types.ts); "Pendente de revisão" é derivado (não um status novo gravado): é só pra
// proposta que o Cérebro já montou mas que ainda está no "Rascunho" de sempre, sem ter sido revisada
// e enviada pelo usuário.
function OrigemBadges({ item }: { item: { origem?: 'manual' | 'cerebro'; status?: string } }) {
  if (item.origem !== 'cerebro') return null;
  return (
    <>
      <StatusBadge tone="accent" icon={BrainCircuit} className="flex-none">Via Cérebro</StatusBadge>
      {item.status === 'Rascunho' && <StatusBadge tone="warning" className="flex-none">Pendente de revisão</StatusBadge>}
    </>
  );
}

function SortIcon({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return null;
  return dir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
}

function EmptyState({ onLimpar, onNova }: { onLimpar?: () => void; onNova: () => void }) {
  return (
    <div className="bg-card border border-dash border-2 rounded-xl py-16 text-center px-6">
      <p className="text-sm font-semibold">{onLimpar ? 'Nenhuma proposta com esses filtros' : 'Nenhuma proposta ainda'}</p>
      <p className="text-xs text-muted-foreground mt-1.5 max-w-[360px] mx-auto">
        {onLimpar ? 'Ajuste ou limpe os filtros pra ver mais propostas.' : 'Crie o primeiro orçamento — para um cliente cadastrado ou só com o nome de quem pediu.'}
      </p>
      {onLimpar ? (
        <button onClick={onLimpar} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-[12.5px] font-medium hover:border-hover transition-colors inline-flex items-center gap-1.5">
          <X className="w-3.5 h-3.5" /> Limpar filtros
        </button>
      ) : (
        <button onClick={onNova} className="mt-4 h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors inline-flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Nova proposta
        </button>
      )}
    </div>
  );
}
