import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TransactionForm } from '@/components/TransactionForm';
import { PartialPaymentModal } from '@/components/PartialPaymentModal';
import { NovoRecebimentoDialog } from '@/components/NovoRecebimentoDialog';
import { NovoTrabalhoDiretoDialog } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import { ClientMigrationModal } from '@/components/ClientMigrationModal';
import { ClientForm } from '@/components/ClientForm';
import { NovoCompromissoDialog } from '@/components/dashboard/NovoCompromissoDialog';
import { CommandPalette } from '@/components/CommandPalette';
import { NotificationsDropdown } from '@/components/NotificationsDropdown';
import { getTransactions, getTasks, getClients, getProcesses, getPropostas, getDocuments, onStorageChange } from '@/lib/storage';
import { computeAttentionItems } from '@/lib/attention';
import { Transaction, Task, TransactionType } from '@/lib/types';
import { Search, X, LogOut, Eye, EyeOff, Info, CalendarDays, Settings as SettingsIcon } from 'lucide-react';
import { AgendaPainel } from '@/components/AgendaPainel';
import { NovoServicoWizard } from '@/components/trabalhos/NovoServicoWizard';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { signOut } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { useValoresOcultos, toggleValoresOcultos } from '@/lib/privacidade';
import hbsLogo from '@/assets/hbs-logo.png';
import { AssistenteHbs } from '@/components/AssistenteHbs';
import { useAuth } from '@/hooks/useAuth';
import { NAV_GROUPS, findNavItem } from '@/lib/navigation';
import { nomeDoPapel, PERMISSOES } from '@/lib/permissoes';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export interface ShellContext {
  month: number;
  year: number;
  setMonth: (m: number) => void;
  setYear: (y: number) => void;
  allTransactions: Transaction[];
  monthTransactions: Transaction[];
  refreshKey: number;
  refresh: () => void;
  openNewTransaction: (opts?: { tipo?: TransactionType; valor?: number; descricao?: string; categoria?: string; data?: string; clienteId?: string }) => void;
  openEditTransaction: (tx: Transaction) => void;
  openCompleteTransaction: (tx: Transaction) => void;
  openNovoRecebimento: (seed?: { clienteId?: string; valor?: number; descricao?: string }) => void;
  openNovoTrabalho: (seed?: { clienteId?: string; objeto?: string; tipoTrabalho?: string; prazo?: string }) => void;
  openNovoCliente: (inicial?: { nome?: string; documento?: string; telefone?: { ddd: string; numero: string }; bairro?: string }, aposCriar?: (clienteId: string) => void) => void;
  pendingNewTask: Partial<Task> | null;
  consumePendingNewTask: () => void;
  requestNewTask: (seed?: Partial<Task>) => void;
}

function useRouteMeta(pathname: string, clientCount: number, trabalhosAtivos: number) {
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  if (pathname === '/') return { title: 'Início', meta: hoje };
  if (pathname.match(/^\/clientes\/[^/]+/)) return { title: 'Clientes', meta: null };
  if (pathname.startsWith('/clientes')) return { title: 'Clientes', meta: `${clientCount} ativo${clientCount !== 1 ? 's' : ''}` };
  if (pathname.match(/^\/trabalhos\/[^/]+/)) return { title: 'Trabalhos', meta: null };
  if (pathname.startsWith('/trabalhos')) return { title: 'Trabalhos', meta: `${trabalhosAtivos} ativo${trabalhosAtivos !== 1 ? 's' : ''}` };
  if (pathname.startsWith('/producao')) return { title: 'Documentos', meta: 'Trabalhos' };
  if (pathname.startsWith('/comercial')) return { title: 'Propostas e contratos', meta: 'Clientes' };
  // A sidebar agora tem um único item "Financeiro" (/caixa) — as 6 sub-telas viraram abas dentro
  // da página (FinanceiroLayout), então o título do header continua precisando saber qual delas
  // é a atual, independente da sidebar.
  if (pathname.startsWith('/caixa')) {
    const CAIXA_TITLES: Record<string, string> = {
      '/caixa/visao-geral': 'Visão geral',
      '/caixa/receitas': 'Movimentações',
      '/caixa/cobranca': 'A receber',
      '/caixa/apagar': 'A pagar',
      '/caixa/contas': 'Contas',
      '/caixa/parceiros': 'Parceiros',
      '/caixa/relatorios': 'Relatórios',
    };
    return { title: CAIXA_TITLES[pathname] || 'Financeiro', meta: 'Financeiro' };
  }
  if (pathname.startsWith('/relatorios')) return { title: 'Relatórios', meta: 'Financeiro' };
  if (pathname.match(/^\/avaliacoes\/[^/]+/)) return { title: 'Avaliações', meta: null };
  if (pathname.startsWith('/avaliacoes')) return { title: 'Avaliações', meta: 'Trabalhos' };
  if (pathname.startsWith('/agenda')) return { title: 'Calendário', meta: 'Agenda' };
  if (pathname.startsWith('/tarefas')) return { title: 'Tarefas', meta: 'Agenda' };
  if (pathname.startsWith('/cartorio')) return { title: 'Cartório', meta: 'Trabalhos' };
  if (pathname.startsWith('/configuracoes')) return { title: 'Configurações', meta: 'HBS Engenharia' };
  return { title: 'HBS Engineering', meta: null };
}

export function AppShell() {
  const now = new Date();
  const location = useLocation();
  const navigate = useNavigate();
  const today = now.toISOString().slice(0, 10);
  const valoresOcultos = useValoresOcultos();

  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [txKey, setTxKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editItem, setEditItem] = useState<Transaction | null>(null);
  const [completeItem, setCompleteItem] = useState<Transaction | null>(null);
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [clientFormOpen, setClientFormOpen] = useState(false);
  const [clientFormInicial, setClientFormInicial] = useState<{ nome?: string; documento?: string; telefone?: { ddd: string; numero: string }; bairro?: string } | undefined>(undefined);
  // Guiado pelo Cérebro (AssistenteHbs): quando um cliente novo nasce no meio de um fluxo de IA
  // (ex.: proposta), este callback decide o que acontece depois em vez do padrão "abre Novo Trabalho".
  const clienteFormAposCriarRef = useRef<((clienteId: string) => void) | null>(null);
  const [recebimentoOpen, setRecebimentoOpen] = useState(false);
  const [recebimentoSeed, setRecebimentoSeed] = useState<{ clienteId?: string; valor?: number; descricao?: string }>({});
  const [novoTrabalhoOpen, setNovoTrabalhoOpen] = useState(false);
  const [novoTrabalhoClienteId, setNovoTrabalhoClienteId] = useState<string | undefined>(undefined);
  // Rascunho guiado pelo Cérebro (AssistenteHbs) pro Novo Trabalho — objeto/tipo/prazo já extraídos
  // do pedido em texto livre, igual ao clienteId que já existia antes disso.
  const [novoTrabalhoSeed, setNovoTrabalhoSeed] = useState<{ objeto?: string; tipoTrabalho?: string; prazo?: string }>({});
  // NovoTrabalhoDiretoDialog chama onCreated() e depois onClose() na mesma sequência síncrona ao
  // salvar — como setState não atualiza a closure na hora, o onClose subsequente pegaria o
  // clienteId ainda "velho" e navegaria de volta pro cliente, sobrescrevendo a navegação pro
  // trabalho recém-criado. Uma ref muda na hora, então o onClose sabe que já foi tratado.
  const trabalhoRecemCriadoRef = useRef(false);
  const [compromissoOpen, setCompromissoOpen] = useState(false);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [novoServicoOpen, setNovoServicoOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingNewTask, setPendingNewTask] = useState<Partial<Task> | null>(null);

  const refresh = useCallback(() => setTxKey(k => k + 1), []);

  useEffect(() => onStorageChange(refresh), [refresh]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setNotifOpen(false);
        setCommandOpen(o => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    const handlePrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBanner(true);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    return () => window.removeEventListener('beforeinstallprompt', handlePrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowInstallBanner(false);
    }
  };

  const allTransactions = useMemo(() => {
    void txKey;
    return getTransactions();
  }, [txKey]);

  const monthTransactions = useMemo(() => {
    if (month === 12 || year === 0) return allTransactions || [];
    const viewDate = new Date(year, month + 1, 0);
    return (allTransactions || []).filter(t => {
      const d = new Date(t.data + 'T12:00:00');
      const txMonth = d.getMonth();
      const txYear = d.getFullYear();
      if (txMonth === month && txYear === year) return true;
      if (
        (t.tipo === 'A Receber') &&
        (t.status === 'Pendente' || t.status === 'Parcial') &&
        d < viewDate &&
        (year > txYear || (year === txYear && month > txMonth))
      ) {
        return true;
      }
      return false;
    });
  }, [allTransactions, month, year]);

  const years = useMemo(() => {
    const set = new Set((allTransactions || []).map(t => new Date(t.data + 'T12:00:00').getFullYear()));
    set.add(now.getFullYear());
    return Array.from(set).sort();
  }, [allTransactions]);

  const unlinkedCount = useMemo(() => {
    return (allTransactions || []).filter(t => !t.isRepasse && t.clienteId === undefined).length;
  }, [allTransactions]);

  const { clientCount, trabalhosAtivos, attentionItems, documentosEmProducao } = useMemo(() => {
    void txKey;
    const clients = getClients();
    const processes = getProcesses();
    const tasks = getTasks();
    const propostas = getPropostas();
    return {
      clientCount: clients.length,
      trabalhosAtivos: processes.filter(p => !p.isArchived).length,
      attentionItems: computeAttentionItems(allTransactions, clients, tasks, processes, propostas),
      documentosEmProducao: getDocuments().filter(d => d.situacao === 'Em produção').length,
    };
  }, [txKey, allTransactions]);

  // Badges da sidebar — trabalhosAtencao/producaoEmAndamento/caixaAtrasado
  // eram declarados em AppSidebar.tsx mas nunca populados aqui (só
  // "financeiroAtrasado" existia, e nenhum item de nav usava essa chave —
  // os 3 badges nunca apareciam). Cada um usa a fonte mais precisa pro que
  // representa: trabalhosAtencao e caixaAtrasado continuam vindo do prefixo
  // de id (mais específico que a nova taxonomia de 4 categorias),
  // producaoEmAndamento vem direto da situação real dos documentos.
  const sidebarBadges = useMemo(() => {
    const trabalhosAtencao = attentionItems.filter(i => i.id.startsWith('trabalho-parado-')).length;
    const caixaAtrasado = attentionItems.filter(i => i.id.startsWith('receber-') || i.id === 'pagar-atrasado').length;
    const cartorioAtencao = attentionItems.filter(i => i.tipo === 'Cartorio').length;
    return {
      trabalhosAtencao: trabalhosAtencao > 0 ? trabalhosAtencao : undefined,
      producaoEmAndamento: documentosEmProducao > 0 ? documentosEmProducao : undefined,
      caixaAtrasado: caixaAtrasado > 0 ? caixaAtrasado : undefined,
      cartorioAtencao: cartorioAtencao > 0 ? cartorioAtencao : undefined,
      // "Projetos e Serviços" consolidou Trabalhos + Cartório num único item de menu (HBS 2.2) —
      // o badge soma os dois, já que o item não distingue mais de qual dos dois vem o alerta.
      projetosAtencao: (trabalhosAtencao + cartorioAtencao) > 0 ? trabalhosAtencao + cartorioAtencao : undefined,
    };
  }, [attentionItems, documentosEmProducao]);

  function openNewTransaction(opts?: { tipo?: TransactionType; valor?: number; descricao?: string; categoria?: string; data?: string; clienteId?: string }) {
    setEditItem(opts ? ({ tipo: opts.tipo || 'Saída', valor: opts.valor, descricao: opts.descricao, categoria: opts.categoria, data: opts.data, clienteId: opts.clienteId } as any) : null);
    setFormOpen(true);
  }

  function openEditTransaction(tx: Transaction) {
    setEditItem(tx);
    setFormOpen(true);
  }

  // Movimentações e Parceiros filtram de fato por esse seletor (via monthTransactions).
  // Visão geral, Cobrança e Contas calculam em cima do mês atual/saldo real e sempre
  // ignoraram esse filtro — mostrar o seletor lá sugeria um filtro que não existia.
  const showMonthFilter = location.pathname.startsWith('/caixa/receitas') || location.pathname.startsWith('/caixa/despesas') || location.pathname.startsWith('/caixa/parceiros');
  const { title, meta } = useRouteMeta(location.pathname, clientCount, trabalhosAtivos);
  const isDashboard = location.pathname === '/';
  // Gerador de documento: formulário e documento lado a lado pedem mais largura em telas grandes.
  const isGerador = /^\/producao\/[^/]+\/[^/]+/.test(location.pathname);

  const ctx: ShellContext = {
    month, year, setMonth, setYear,
    allTransactions, monthTransactions,
    refreshKey: txKey, refresh,
    openNewTransaction, openEditTransaction,
    openCompleteTransaction: setCompleteItem,
    openNovoRecebimento: (seed) => { setRecebimentoSeed(seed || {}); setRecebimentoOpen(true); },
    openNovoTrabalho: (seed) => { setNovoTrabalhoClienteId(seed?.clienteId); setNovoTrabalhoSeed({ objeto: seed?.objeto, tipoTrabalho: seed?.tipoTrabalho, prazo: seed?.prazo }); setNovoTrabalhoOpen(true); },
    openNovoCliente: (inicial, aposCriar) => { setClientFormInicial(inicial); clienteFormAposCriarRef.current = aposCriar ?? null; setClientFormOpen(true); },
    pendingNewTask,
    consumePendingNewTask: () => setPendingNewTask(null),
    requestNewTask: (seed) => setPendingNewTask(seed || {}),
  };

  return (
    <div className="app-shell-root h-screen bg-background flex flex-col overflow-hidden">
      {showInstallBanner && (
        <div className="bg-primary p-2 text-primary-foreground flex justify-between items-center px-4">
          <span className="text-[10px] font-semibold uppercase tracking-widest">Instale o app HBS no seu celular</span>
          <div className="flex gap-2">
            <button onClick={handleInstallClick} className="h-7 px-2.5 rounded-md bg-white/15 text-[11px] font-medium">Instalar</button>
            <button onClick={() => setShowInstallBanner(false)} className="h-7 w-7 grid place-items-center"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      <header className="lg:hidden border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-30">
        <div className="px-4 py-3 flex items-center gap-3">
          <img src={hbsLogo} alt="HBS Engenharia" className="h-7 w-auto dark:invert dark:brightness-200" />
          <span className="text-[13px] font-semibold flex-1 truncate">{title}</span>
          <button onClick={() => setCommandOpen(true)} className="w-8 h-8 grid place-items-center rounded-lg border-2 text-mute-2"><Search className="w-3.5 h-3.5" /></button>
          <button onClick={() => signOut().then(() => navigate('/login', { replace: true }))} className="w-8 h-8 grid place-items-center rounded-lg border-2 text-mute-2"><LogOut className="w-3.5 h-3.5" /></button>
        </div>
      </header>

      {/* Navegação unificada no topo (substitui a antiga sidebar lateral) — logo, os links
          principais (TopNav) e as ações do header na mesma faixa horizontal. */}
      <header className="hidden lg:flex items-center gap-3 px-5 h-[60px] flex-none sticky top-0 z-40 bg-background/[.88] backdrop-blur-md border-b border-border">
        <img src={hbsLogo} alt="HBS Engenharia" className="h-7 w-auto flex-none dark:invert dark:brightness-200" />

        <TopNav badges={sidebarBadges} />

        <button
          onClick={() => setCommandOpen(true)}
          className="ml-auto flex items-center gap-2.5 min-w-0 w-[220px] xl:w-[300px] h-[34px] px-[11px] bg-card border-2 rounded-lg text-mute-2 text-left transition-colors hover:border-hover flex-none"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="text-[12.5px] flex-1 whitespace-nowrap overflow-hidden">Buscar ou pedir algo…</span>
          <span className="text-[10px] font-mono-hbs border-2 rounded px-[5px] py-px bg-background">⌘K</span>
        </button>

        <AssistenteHbs shell={ctx} />

        <button
          onClick={() => setAgendaOpen(true)}
          className={cn(
            'flex-none flex items-center gap-1.5 h-8 px-2.5 rounded-lg border-2 text-[12px] font-medium text-muted-foreground hover:border-hover hover:text-foreground transition-colors',
            (agendaOpen || /^\/(agenda|tarefas)/.test(location.pathname)) && 'border-primary/40 text-primary',
          )}
          title="Agenda: atrasado, hoje e próximos 7 dias"
        >
          <CalendarDays className="w-3.5 h-3.5" /> Agenda
        </button>

        <button
          onClick={toggleValoresOcultos}
          className="w-8 h-8 grid place-items-center rounded-lg border-2 text-mute-2 hover:border-hover transition-colors flex-none"
          title={valoresOcultos ? 'Mostrar valores' : 'Esconder valores'}
        >
          {valoresOcultos ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>

        <NotificationsDropdown open={notifOpen} onOpenChange={o => { setNotifOpen(o); if (o) setCommandOpen(false); }} items={attentionItems} />

        <NovoDropdown
          onNewServico={() => setNovoServicoOpen(true)}
          onNewClient={() => setClientFormOpen(true)}
          onNewProposta={() => navigate('/comercial')}
          onNewReceita={() => setRecebimentoOpen(true)}
          onNewDespesa={() => openNewTransaction({ tipo: 'Saída' })}
          onNewCompromisso={() => setCompromissoOpen(true)}
          onNewTask={() => { setPendingNewTask({}); navigate('/tarefas'); }}
        />

        <UserMenu />
      </header>

      {unlinkedCount > 0 && (
        <div className="bg-accent-soft border-b border-border px-5 py-2.5 flex justify-between items-center gap-3 flex-none">
          <p className="text-xs text-foreground">
            <strong className="font-semibold">{unlinkedCount} lançamento{unlinkedCount > 1 ? 's' : ''}</strong> sem cliente vinculado.
          </p>
          <button onClick={() => setMigrationOpen(true)} className="text-xs font-medium text-accent hover:text-accent-hover whitespace-nowrap">Organizar agora →</button>
        </div>
      )}

      {showMonthFilter && (
        <div className="max-w-[1360px] mx-auto w-full px-4 lg:px-[26px] pt-4 pb-1 flex items-center gap-2 flex-none">
          <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
            <SelectTrigger className="h-8 text-xs w-36 border-2"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => <SelectItem key={i} value={String(i)}>{m}</SelectItem>)}
              <SelectItem value="12">Visão geral (tudo)</SelectItem>
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="h-8 text-xs w-20 border-2"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y: number) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Info className="w-3.5 h-3.5 text-mute-3 cursor-help" />
            </TooltipTrigger>
            <TooltipContent className="max-w-[260px] text-[11.5px]">Esta tela organiza por data de vencimento do lançamento. A Visão geral e o Início usam a data em que o valor foi efetivamente recebido/pago — por isso os totais dos dois lugares podem não bater no mesmo mês.</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Início (Dashboard) é um cockpit de tela única em telas `lg+` — zero rolagem vertical,
          tudo cabe na altura exata da janela (ver DashboardPage.tsx). As demais páginas continuam
          com rolagem normal. Em telas menores que `lg`, todas as rotas rolam normalmente. */}
      <main className={cn(
        'app-shell-main flex-1 mx-auto w-full px-4 lg:px-[26px] mt-3 lg:mt-4',
        isGerador ? 'max-w-[1760px]' : 'max-w-[1360px]',
        isDashboard
          ? 'pb-24 overflow-y-auto lg:pb-2 lg:overflow-hidden lg:flex lg:flex-col lg:min-h-0'
          : 'pb-24 lg:pb-10 overflow-y-auto'
      )}>
        <div key={location.pathname} className={cn('animate-hbs-route min-h-full', isDashboard && 'lg:flex-1 lg:flex lg:flex-col lg:min-h-0')}><Outlet context={ctx} /></div>
      </main>

      <MobileBottomNav />

      <TransactionForm
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditItem(null); }}
        onSave={refresh}
        editItem={editItem}
      />
      <PartialPaymentModal
        open={!!completeItem}
        onClose={() => setCompleteItem(null)}
        onSave={refresh}
        transaction={completeItem}
      />
      <ClientForm
        open={clientFormOpen}
        onClose={() => setClientFormOpen(false)}
        inicial={clientFormInicial}
        onSave={(client) => {
          setClientFormOpen(false);
          refresh();
          if (client && clienteFormAposCriarRef.current) {
            const aposCriar = clienteFormAposCriarRef.current;
            clienteFormAposCriarRef.current = null;
            aposCriar(client.id);
            return;
          }
          // Cliente novo: continua direto pro Trabalho dele em vez de largar na ficha vazia —
          // cancelar o Trabalho ainda leva pra ficha do cliente, então não é um beco sem saída.
          if (client) { setNovoTrabalhoClienteId(client.id); setNovoTrabalhoSeed({}); setNovoTrabalhoOpen(true); }
        }}
      />
      <NovoRecebimentoDialog
        open={recebimentoOpen}
        onClose={() => { setRecebimentoOpen(false); setRecebimentoSeed({}); }}
        onCreated={refresh}
        clienteIdInicial={recebimentoSeed.clienteId}
        valorInicial={recebimentoSeed.valor}
        descricaoInicial={recebimentoSeed.descricao}
      />
      <NovoTrabalhoDiretoDialog
        open={novoTrabalhoOpen}
        clienteIdInicial={novoTrabalhoClienteId}
        objetoInicial={novoTrabalhoSeed.objeto}
        tipoTrabalhoInicial={novoTrabalhoSeed.tipoTrabalho}
        prazoInicial={novoTrabalhoSeed.prazo}
        onClose={() => {
          setNovoTrabalhoOpen(false);
          if (!trabalhoRecemCriadoRef.current && novoTrabalhoClienteId) navigate(`/clientes/${novoTrabalhoClienteId}`);
          trabalhoRecemCriadoRef.current = false;
          setNovoTrabalhoClienteId(undefined);
          setNovoTrabalhoSeed({});
        }}
        onCreated={(id) => {
          trabalhoRecemCriadoRef.current = true;
          setNovoTrabalhoOpen(false);
          refresh();
          navigate(`/trabalhos/${id}`);
        }}
      />

      {migrationOpen && (
        <ClientMigrationModal
          open={migrationOpen}
          onClose={() => setMigrationOpen(false)}
          transactions={allTransactions || []}
          onComplete={refresh}
        />
      )}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onNavigate={(path) => navigate(path)}
        onNewTask={() => { setPendingNewTask({}); navigate('/tarefas'); }}
        onNewTransaction={(tipo) => { if (tipo === 'Entrada') setRecebimentoOpen(true); else openNewTransaction({ tipo }); }}
        onNewClient={() => setClientFormOpen(true)}
        onNewServico={() => setNovoServicoOpen(true)}
      />

      <NovoServicoWizard
        open={novoServicoOpen}
        onClose={() => setNovoServicoOpen(false)}
        onCreated={(id) => { refresh(); navigate(`/trabalhos/${id}`); }}
      />

      <NovoCompromissoDialog open={compromissoOpen} onClose={() => setCompromissoOpen(false)} />
      <AgendaPainel
        open={agendaOpen}
        onOpenChange={setAgendaOpen}
        refreshKey={txKey}
        onNovaTarefa={() => { setPendingNewTask({}); navigate('/tarefas'); }}
        onNovoCompromisso={() => setCompromissoOpen(true)}
      />
    </div>
  );
}

import { Home, Wallet, Layers, Users, FileStack, UserPlus, Handshake, ArrowUpCircle, ArrowDownCircle, ChevronDown, CalendarPlus, ListPlus } from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface NovoDropdownProps {
  onNewServico: () => void;
  onNewClient: () => void;
  onNewProposta: () => void;
  onNewReceita: () => void;
  onNewDespesa: () => void;
  onNewCompromisso: () => void;
  onNewTask: () => void;
}

/** "+ Criar": o caminho completo (Novo serviço) em destaque; embaixo, os atalhos do dia a dia. */
function NovoDropdown({ onNewServico, onNewClient, onNewProposta, onNewReceita, onNewDespesa, onNewCompromisso, onNewTask }: NovoDropdownProps) {
  const items = [
    { label: 'Receber', icon: ArrowUpCircle, onClick: onNewReceita },
    { label: 'Pagar', icon: ArrowDownCircle, onClick: onNewDespesa },
    { label: 'Tarefa', icon: ListPlus, onClick: onNewTask },
    { label: 'Compromisso', icon: CalendarPlus, onClick: onNewCompromisso },
    { label: 'Só o cliente', icon: UserPlus, onClick: onNewClient },
    { label: 'Proposta (orçamento)', icon: Handshake, onClick: onNewProposta },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex-none h-[34px] px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium whitespace-nowrap transition-colors hover:bg-primary-hover flex items-center gap-1.5">
          + Criar <ChevronDown className="w-3 h-3 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[268px] p-1.5">
        <DropdownMenuItem onClick={onNewServico} className="gap-3 py-2.5 px-2.5 rounded-lg bg-primary/[.06] focus:bg-primary/10 items-start">
          <span className="w-[30px] h-[30px] rounded-lg bg-primary text-primary-foreground grid place-items-center flex-none">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[13px] font-semibold">Novo serviço</span>
            <span className="text-[11px] text-mute-2 mt-0.5">Cliente, serviço e parcelas em 3 passos</span>
          </span>
        </DropdownMenuItem>
        <div className="text-[10px] uppercase tracking-[.1em] text-mute-3 font-semibold px-2.5 pt-2.5 pb-1">Atalhos</div>
        {items.map(item => (
          <DropdownMenuItem key={item.label} onClick={item.onClick} className="gap-2.5 py-2">
            <span className="w-[22px] h-[22px] rounded-[5px] bg-neutral-soft grid place-items-center flex-none">
              <item.icon className="w-3.5 h-3.5 text-mute-2" strokeWidth={1.75} />
            </span>
            <span className="text-[13px]">{item.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Navegação principal, unificada no topo (substitui a antiga AppSidebar lateral) — mesma fonte
 *  de dados (NAV_GROUPS/NAV_BOTTOM/findNavItem) e mesma lógica de "item ativo" de antes (prefixo
 *  mais específico, pra Financeiro/Parceiros e Projetos/Cartório/Avaliações não colidirem). */
function TopNav({ badges }: { badges: Partial<Record<string, number>> }) {
  const location = useLocation();
  const activeItem = findNavItem(location.pathname);

  return (
    <nav className="flex items-center gap-1 overflow-x-auto min-w-0">
      {NAV_GROUPS[0].items.map(item => {
        const badge = item.badgeKey ? badges[item.badgeKey] : undefined;
        const active = item === activeItem;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            title={item.label}
            className={cn(
              'flex-none flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-[13px] font-medium text-muted-foreground transition-colors whitespace-nowrap hover:bg-surface-2 hover:text-foreground',
              active && '!bg-primary/10 !text-primary',
            )}
          >
            <item.icon className="w-[15px] h-[15px] shrink-0 opacity-90" strokeWidth={1.75} />
            {item.label}
            {typeof badge === 'number' && badge > 0 && (
              <span className="text-[10px] font-mono-hbs bg-primary-hover text-white px-[5px] py-px rounded">{badge}</span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function initials(nome: string) {
  const parts = nome.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
}

/** Avatar + nome + sair — morava no rodapé da antiga sidebar, agora fica no canto do header. */
function UserMenu() {
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const nome = profile?.nome || session?.user.email || 'Usuário';

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex-none w-8 h-8 rounded-full bg-primary/10 text-primary grid place-items-center text-[10.5px] font-semibold font-mono-hbs" title={nome}>
          {initials(nome)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[200px]">
        <div className="px-2.5 py-2 leading-[1.25]">
          <div className="text-[12.5px] font-medium whitespace-nowrap overflow-hidden text-ellipsis">{nome}</div>
          <div className="text-[10.5px] text-mute-2">{nomeDoPapel(profile?.role)} · HBS Engenharia</div>
        </div>
        {PERMISSOES.configuracoes(profile?.role) && (
          <DropdownMenuItem onClick={() => navigate('/configuracoes')} className="gap-2">
            <SettingsIcon className="w-3.5 h-3.5" /> Configurações
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={handleSignOut} className="gap-2 text-destructive focus:text-destructive">
          <LogOut className="w-3.5 h-3.5" /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileBottomNav() {
  const items = [
    { to: '/', label: 'Início', icon: Home, exact: true },
    { to: '/clientes', label: 'Clientes', icon: Users },
    { to: '/trabalhos', label: 'Trabalhos', icon: Layers },
    { to: '/caixa', label: 'Financeiro', icon: Wallet },
    { to: '/tarefas', label: 'Agenda', icon: CalendarDays },
  ];
  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-card/95 backdrop-blur-xl border-t border-border flex px-1 pt-1.5 shadow-[0_-8px_24px_rgba(16,24,32,.08)]" style={{ paddingBottom: 'calc(6px + env(safe-area-inset-bottom))' }}>
      {items.map(t => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.exact}
          className="flex-1 flex flex-col items-center gap-[3px] py-[7px] px-0.5 text-muted-foreground"
          activeClassName="!text-primary"
        >
          <t.icon className="w-[15px] h-[15px]" strokeWidth={1.75} />
          <span className="text-[10px] font-medium">{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
