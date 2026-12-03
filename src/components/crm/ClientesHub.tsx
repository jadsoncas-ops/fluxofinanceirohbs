import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Upload, LayoutGrid, Rows3, Search, ChevronUp, ChevronDown, MessageCircle, ExternalLink, Briefcase, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { getClients, getProcesses, getTransactions, getPropostas, getHistorico } from '@/lib/storage';
import { computeClientesResumo, relativeTime, type ClienteResumo, type ClienteSituacao } from '@/lib/clientes/metrics';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { ClienteFicha } from './ClienteFicha';
import { cn } from '@/lib/utils';
import { useShell } from '@/hooks/use-shell';
import { toast } from 'sonner';

interface Props {
  refreshSignal?: number;
}

type Aba = 'geral' | 'todos' | 'oportunidades' | 'pendencias' | 'recentes' | 'inativos';
type ViewMode = 'cards' | 'tabela';

const ABAS: { key: Aba; label: string; defaultView: ViewMode }[] = [
  { key: 'geral', label: 'Visão geral', defaultView: 'cards' },
  { key: 'todos', label: 'Todos os clientes', defaultView: 'tabela' },
  { key: 'oportunidades', label: 'Oportunidades', defaultView: 'cards' },
  { key: 'pendencias', label: 'Pendências financeiras', defaultView: 'tabela' },
  { key: 'recentes', label: 'Recentes', defaultView: 'cards' },
  { key: 'inativos', label: 'Inativos', defaultView: 'tabela' },
];

const SITUACAO_TONE: Record<ClienteSituacao, BadgeTone> = {
  'Pendência': 'destructive', 'Em dia': 'success', 'Sem projeto': 'neutral',
};

type SortKey = 'nome' | 'trabalhos' | 'pendente' | 'atividade';
const PAGE_SIZE = 20;
const RECENTES_DIAS = 30;

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function initials(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase();
}

/** Hub "Clientes e Relacionamento" — substitui a lista única de antes (ClientsList.tsx) por um
 *  centro com indicadores reais, 6 abas (mesma base de clientes, filtros diferentes — nenhuma
 *  duplica registro) e 2 modos de visualização (cards/tabela), todos lendo de
 *  `computeClientesResumo` (src/lib/clientes/metrics.ts), fonte única dos números e dos campos
 *  derivados. Clicar num cliente abre a ficha (`ClienteFicha`) num painel lateral, sem navegar —
 *  a rota /clientes/:id continua existindo à parte pra quem precisar do link direto. */
export function ClientesHub({ refreshSignal = 0 }: Props = {}) {
  const navigate = useNavigate();
  const shell = useShell();
  const [search, setSearch] = useState('');
  const [aba, setAba] = useState<Aba>('geral');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [viewTouched, setViewTouched] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('nome');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [fichaId, setFichaId] = useState<string | null>(null);

  function selecionarAba(k: Aba) {
    setAba(k);
    setPage(1);
    if (!viewTouched) setViewMode(ABAS.find(a => a.key === k)!.defaultView);
  }
  function selecionarView(v: ViewMode) {
    setViewMode(v);
    setViewTouched(true);
  }

  const resumo = useMemo(() => {
    void refreshSignal;
    return computeClientesResumo(getClients(), getProcesses(), getTransactions(), getPropostas(), getHistorico());
  }, [refreshSignal]);

  const filtrados = useMemo(() => {
    let list = resumo.porCliente;
    if (aba === 'oportunidades') list = list.filter(c => c.oportunidadesAbertas > 0);
    else if (aba === 'pendencias') list = list.filter(c => c.temPendencia);
    else if (aba === 'recentes') list = list.filter(c => (c.client.createdAt || 0) > Date.now() - RECENTES_DIAS * 86400000);
    else if (aba === 'inativos') list = list.filter(c => c.semContatoRecente);

    if (search.trim()) {
      const q = search.toLowerCase();
      const qDigits = search.replace(/\D/g, '');
      list = list.filter(c => {
        const nome = c.client.nome.toLowerCase().includes(q);
        const cidade = (c.client.endereco?.cidade || '').toLowerCase().includes(q);
        const doc = qDigits.length >= 3 && (c.client.documento || '').replace(/\D/g, '').includes(qDigits);
        const tel = qDigits.length >= 3 && `${c.client.telefone?.ddd || ''}${c.client.telefone?.numero || ''}`.includes(qDigits);
        return nome || cidade || doc || tel;
      });
    }
    return list;
  }, [resumo, aba, search]);

  const ordenados = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtrados].sort((a, b) => {
      if (sortKey === 'nome') return a.client.nome.localeCompare(b.client.nome) * dir;
      if (sortKey === 'trabalhos') return (a.trabalhosAtivos - b.trabalhosAtivos) * dir;
      if (sortKey === 'pendente') return (a.financeiro.aReceber - b.financeiro.aReceber) * dir;
      return (a.ultimaAtividadeTs - b.ultimaAtividadeTs) * dir;
    });
  }, [filtrados, sortKey, sortDir]);

  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / PAGE_SIZE));
  const paginaAtual = Math.min(page, totalPaginas);
  const visiveis = ordenados.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE);

  function toggleSort(k: SortKey) {
    if (sortKey === k) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(k); setSortDir('asc'); }
  }

  function abrirWhatsapp(c: ClienteResumo, e: React.MouseEvent) {
    e.stopPropagation();
    const tel = c.client.telefone;
    if (!tel?.ddd || !tel?.numero) { toast.error('Este cliente não tem telefone cadastrado.'); return; }
    window.open(`https://wa.me/55${tel.ddd}${tel.numero}`, '_blank', 'noreferrer');
  }

  const indicadores: { label: string; value: number; tone?: BadgeTone }[] = [
    { label: 'Total de clientes', value: resumo.totalClientes },
    { label: 'Clientes ativos', value: resumo.clientesAtivos, tone: 'success' },
    { label: 'Com projetos em andamento', value: resumo.clientesComProjeto, tone: 'accent' },
    { label: 'Com valores pendentes', value: resumo.clientesComPendencia, tone: resumo.clientesComPendencia > 0 ? 'destructive' : 'neutral' },
    { label: 'Novas oportunidades', value: resumo.novasOportunidades, tone: 'accent' },
    { label: 'Sem atividade recente', value: resumo.clientesSemContatoRecente, tone: resumo.clientesSemContatoRecente > 0 ? 'warning' : 'neutral' },
  ];
  const INDICADOR_TEXT: Record<BadgeTone, string> = { success: 'text-success', accent: 'text-accent', destructive: 'text-destructive', warning: 'text-warning', neutral: 'text-foreground' };

  return (
    <div className="flex flex-col gap-4 pb-10">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold -tracking-[.02em]">Clientes e Relacionamento</h1>
          <p className="text-[12.5px] text-muted-foreground mt-0.5">Sua carteira de clientes, oportunidades e pendências — num só lugar.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-mute-3 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, cidade, documento ou telefone"
              className="h-9 text-[13px] border-2 pl-8 w-[260px]"
            />
          </div>
          <button
            onClick={() => toast.info('Importar clientes por planilha chega em breve.')}
            className="h-9 px-3 bg-card border-2 rounded-lg text-[12.5px] font-medium hover:border-hover transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Importar Clientes
          </button>
          <button
            onClick={() => shell.openNovoCliente()}
            className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" /> Novo Cliente
          </button>
        </div>
      </div>

      {/* Indicadores reais */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {indicadores.map(i => (
          <div key={i.label} className="bg-card px-3.5 py-3">
            <div className="text-[10px] uppercase tracking-[.06em] text-mute-2 truncate">{i.label}</div>
            <div className={cn('font-mono-hbs text-[20px] mt-1', i.tone ? INDICADOR_TEXT[i.tone] : 'text-foreground')}>{i.value}</div>
          </div>
        ))}
      </div>

      {/* Abas + modo de visualização */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex gap-1 flex-wrap">
          {ABAS.map(a => (
            <button
              key={a.key}
              onClick={() => selecionarAba(a.key)}
              className={cn('h-8 px-3 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap', aba === a.key ? 'bg-primary text-primary-foreground' : 'bg-card border-2 text-muted-foreground hover:border-hover')}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="flex gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-3 flex-none">
          <button onClick={() => selecionarView('cards')} title="Cards" className={cn('h-7 w-7 grid place-items-center rounded-md transition-colors', viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => selecionarView('tabela')} title="Tabela" className={cn('h-7 w-7 grid place-items-center rounded-md transition-colors', viewMode === 'tabela' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            <Rows3 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Conteúdo */}
      {visiveis.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-[54px] px-5 text-center">
          <div className="text-sm font-semibold">Nenhum cliente nesta visão.</div>
          <div className="text-xs text-muted-foreground mt-1.5">Ajuste a busca, troque de aba ou cadastre um novo cliente.</div>
          <button onClick={() => { setSearch(''); selecionarAba('geral'); }} className="mt-4 h-[34px] px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px]">Ver todos os clientes</button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {visiveis.map(c => (
            <button
              key={c.client.id}
              onClick={() => setFichaId(c.client.id)}
              className="text-left bg-card border border-border rounded-xl p-4 hover:border-hover hover:shadow-card-hover transition-all"
            >
              <div className="flex items-start gap-3">
                {c.client.foto ? (
                  <img src={c.client.foto} alt={c.client.nome} className="w-9 h-9 flex-none rounded-full object-cover" />
                ) : (
                  <span className="w-9 h-9 flex-none rounded-full bg-accent-soft text-accent grid place-items-center text-[12px] font-semibold font-mono-hbs">{initials(c.client.nome)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold truncate">{c.client.nome}</div>
                  <div className="text-[11px] text-mute-2 truncate">{c.client.tipo || 'Pessoa física'}{c.client.endereco?.cidade ? ` · ${c.client.endereco.cidade}` : ''}</div>
                </div>
                <StatusBadge tone={SITUACAO_TONE[c.situacao]} className="flex-none">{c.situacao}</StatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3.5 text-[11.5px]">
                <div className="flex items-center gap-1.5 text-muted-foreground"><Briefcase className="w-3 h-3 flex-none" /> {c.trabalhosTotal > 0 ? `${c.trabalhosTotal} serviço${c.trabalhosTotal > 1 ? 's' : ''}` : 'Sem serviço'}</div>
                <div className="flex items-center gap-1.5 text-muted-foreground justify-end text-right">{relativeTime(c.ultimaAtividadeTs)}</div>
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-3">
                <span className="text-[10.5px] text-mute-2">Pendente</span>
                <span className={cn('font-mono-hbs text-[13px]', c.temPendencia ? 'text-destructive' : 'text-mute-2')}>{c.temPendencia ? `R$ ${fmt(c.financeiro.aReceber)}` : '—'}</span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="hidden sm:flex gap-3.5 px-[18px] py-[11px] border-b border-border bg-surface-2 text-[10.5px] tracking-[.07em] uppercase text-mute-2">
            <button onClick={() => toggleSort('nome')} className="flex-[2] min-w-0 flex items-center gap-1 hover:text-foreground">Cliente <SortIcon active={sortKey === 'nome'} dir={sortDir} /></button>
            <button onClick={() => toggleSort('trabalhos')} className="flex-1 min-w-0 flex items-center gap-1 hover:text-foreground">Trabalhos <SortIcon active={sortKey === 'trabalhos'} dir={sortDir} /></button>
            <span className="flex-1 min-w-0 text-right">Situação</span>
            <button onClick={() => toggleSort('pendente')} className="flex-1 min-w-0 flex items-center justify-end gap-1 hover:text-foreground">Falta receber <SortIcon active={sortKey === 'pendente'} dir={sortDir} /></button>
            <button onClick={() => toggleSort('atividade')} className="flex-[.8] min-w-0 flex items-center justify-end gap-1 hover:text-foreground">Última atividade <SortIcon active={sortKey === 'atividade'} dir={sortDir} /></button>
            <span className="w-[70px] flex-none text-right">Ações</span>
          </div>

          {visiveis.map(c => (
            <div
              key={c.client.id}
              onClick={() => setFichaId(c.client.id)}
              className="flex flex-col sm:flex-row gap-2 sm:gap-3.5 sm:items-center px-[18px] py-[13px] border-b border-3 last:border-b-0 cursor-pointer hover:bg-surface-3 transition-colors"
            >
              <div className="flex-[2] min-w-0 flex items-center gap-[11px]">
                {c.client.foto ? (
                  <img src={c.client.foto} alt={c.client.nome} className="w-[30px] h-[30px] flex-none rounded-full object-cover" />
                ) : (
                  <span className="w-[30px] h-[30px] flex-none rounded-full bg-accent-soft text-accent grid place-items-center text-[11px] font-semibold font-mono-hbs">{initials(c.client.nome)}</span>
                )}
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium sm:truncate">{c.client.nome}</div>
                  <div className="text-[11.5px] text-mute-2">{c.client.tipo || 'Pessoa física'}{c.client.endereco?.cidade ? ` · ${c.client.endereco.cidade}` : ''}</div>
                </div>
              </div>

              <div className="flex sm:hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] pl-[41px]">
                <span className="text-mute-2">{c.trabalhosTotal > 0 ? `${c.trabalhosTotal} projeto${c.trabalhosTotal > 1 ? 's' : ''}` : 'Sem projeto'}</span>
                <StatusBadge tone={SITUACAO_TONE[c.situacao]}>{c.situacao}</StatusBadge>
                {c.temPendencia && <span className="font-mono-hbs text-destructive">Falta receber {fmt(c.financeiro.aReceber)}</span>}
                <span className="text-mute-2">{relativeTime(c.ultimaAtividadeTs)}</span>
              </div>

              <div className="hidden sm:block flex-1 min-w-0 text-[12.5px] text-muted-foreground">
                {c.trabalhosTotal > 0 ? `${c.trabalhosTotal} projeto${c.trabalhosTotal > 1 ? 's' : ''}` : '—'}
              </div>
              <div className="hidden sm:flex flex-1 min-w-0 justify-end"><StatusBadge tone={SITUACAO_TONE[c.situacao]}>{c.situacao}</StatusBadge></div>
              <div className={cn('hidden sm:block flex-1 min-w-0 text-right font-mono-hbs text-[12.5px]', c.temPendencia ? 'text-destructive' : 'text-mute-2')}>{c.temPendencia ? fmt(c.financeiro.aReceber) : '—'}</div>
              <div className="hidden sm:block flex-[.8] min-w-0 text-right text-[11.5px] text-mute-2 font-mono-hbs">{relativeTime(c.ultimaAtividadeTs)}</div>
              <div className="hidden sm:flex w-[70px] flex-none justify-end gap-1">
                <button onClick={e => abrirWhatsapp(c, e)} title="WhatsApp" className="h-7 w-7 grid place-items-center rounded-md hover:bg-surface-2 text-mute-2 hover:text-success"><MessageCircle className="w-3.5 h-3.5" /></button>
                <button onClick={e => { e.stopPropagation(); navigate(`/clientes/${c.client.id}`); }} title="Abrir página completa" className="h-7 w-7 grid place-items-center rounded-md hover:bg-surface-2 text-mute-2 hover:text-foreground"><ExternalLink className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPaginas > 1 && (
        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
          <span>Mostrando {visiveis.length} de {ordenados.length} clientes</span>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={paginaAtual <= 1} className="h-7 w-7 grid place-items-center rounded-md border-2 disabled:opacity-40 hover:border-hover"><ChevronLeft className="w-3.5 h-3.5" /></button>
            <span className="font-mono-hbs">{paginaAtual} / {totalPaginas}</span>
            <button onClick={() => setPage(p => Math.min(totalPaginas, p + 1))} disabled={paginaAtual >= totalPaginas} className="h-7 w-7 grid place-items-center rounded-md border-2 disabled:opacity-40 hover:border-hover"><ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      )}

      {/* Ficha lateral — mesmo conteúdo de /clientes/:id, sem sair desta tela */}
      <Sheet open={!!fichaId} onOpenChange={v => !v && setFichaId(null)}>
        <SheetContent className="w-full sm:max-w-2xl lg:max-w-3xl overflow-y-auto">
          {fichaId && (
            <div className="mt-2">
              <button onClick={() => navigate(`/clientes/${fichaId}`)} className="text-[11.5px] font-medium text-accent flex items-center gap-1 mb-3">
                <ExternalLink className="w-3 h-3" /> Abrir página completa
              </button>
              <ClienteFicha clienteId={fichaId} onLeave={() => setFichaId(null)} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SortIcon({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return null;
  return dir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
}
