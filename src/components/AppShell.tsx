import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TransactionForm } from '@/components/TransactionForm';
import { PartialPaymentModal } from '@/components/PartialPaymentModal';
import { NovoRecebimentoDialog, type SentidoDinheiro } from '@/components/NovoRecebimentoDialog';
import { NovoTrabalhoDiretoDialog } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import { ClientMigrationModal } from '@/components/ClientMigrationModal';
import { ClientForm } from '@/components/ClientForm';
import { NovoCompromissoDialog } from '@/components/dashboard/NovoCompromissoDialog';
import { CommandPalette } from '@/components/CommandPalette';
import { getTransactions, getTasks, getClients, getProcesses, getPropostas, getDocuments, onStorageChange } from '@/lib/storage';
import { onRestauracao } from '@/lib/lixeira';
import { computeAttentionItems } from '@/lib/attention';
import { Transaction, Task, TransactionType } from '@/lib/types';
import { Search, X, Info, CalendarDays } from 'lucide-react';
import { AgendaPainel } from '@/components/AgendaPainel';
import { NovoServicoWizard, type InicialNovoTrabalho } from '@/components/trabalhos/NovoServicoWizard';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useValoresOcultos, toggleValoresOcultos } from '@/lib/privacidade';
import { Sidebar } from '@/components/shell/Sidebar';
import { MobileTabBar } from '@/components/shell/MobileTabBar';
import { AssistenteHbs } from '@/components/AssistenteHbs';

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
  openNovoRecebimento: (seed?: { clienteId?: string; valor?: number; descricao?: string; tipo?: SentidoDinheiro; categoria?: string; data?: string; jaAconteceu?: boolean }) => void;
  openNovoTrabalho: (seed?: { clienteId?: string; objeto?: string; tipoTrabalho?: string; prazo?: string }) => void;
  openNovoCliente: (inicial?: { nome?: string; documento?: string; telefone?: { ddd: string; numero: string }; bairro?: string }, aposCriar?: (clienteId: string) => void) => void;
  pendingNewTask: Partial<Task> | null;
  consumePendingNewTask: () => void;
  requestNewTask: (seed?: Partial<Task>) => void;
  /** Assistente "Novo trabalho" em 3 passos. */
  openNovoServico: () => void;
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
  if (pathname.startsWith('/mais')) return { title: 'Mais', meta: BRAND_NAME };
  if (pathname.startsWith('/cartorio')) return { title: 'Cartório', meta: 'Trabalhos' };
  if (pathname.startsWith('/configuracoes')) return { title: 'Configurações', meta: nomeDaEmpresa() };
  return { title: BRAND_NAME, meta: null };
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
  const [recebimentoSeed, setRecebimentoSeed] = useState<{ clienteId?: string; valor?: number; descricao?: string; tipo?: SentidoDinheiro; categoria?: string; data?: string; jaAconteceu?: boolean }>({});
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
  // HBS v2: todo "Novo trabalho" abre o painel em 3 passos; o diálogo antigo fica só para editar.
  const [novoServicoInicial, setNovoServicoInicial] = useState<InicialNovoTrabalho | undefined>(undefined);
  const abrirNovoTrabalho = (inicial?: InicialNovoTrabalho) => { setNovoServicoInicial(inicial); setNovoServicoOpen(true); };
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [pendingNewTask, setPendingNewTask] = useState<Partial<Task> | null>(null);

  const refresh = useCallback(() => setTxKey(k => k + 1), []);

  useEffect(() => {
    if (location.pathname === '/comando') { setCommandOpen(true); navigate('/', { replace: true }); }
  }, [location.pathname, navigate]);

  useEffect(() => onStorageChange(refresh), [refresh]);
  // Depois de um "Desfazer" ou de restaurar da lixeira, redesenha a tela aberta: várias telas
  // guardam a própria lista e não percebem o item que voltou.
  const [restauracoes, setRestauracoes] = useState(0);
  useEffect(() => onRestauracao(() => setRestauracoes(n => n + 1)), []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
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
    // Valor novo sempre pela porta única (NovoRecebimentoDialog); o TransactionForm fica só para editar.
    const tipo = opts?.tipo || 'Saída';
    setRecebimentoSeed({ tipo: tipo === 'Entrada' || tipo === 'A Receber' ? 'receber' : 'pagar', valor: opts?.valor, descricao: opts?.descricao, categoria: opts?.categoria, data: opts?.data, clienteId: opts?.clienteId });
    setRecebimentoOpen(true);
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
  // O Início antigo era uma tela fixa sem rolagem; o Início do HBS v2 rola como as demais.
  const isDashboard = false;
  // Gerador de documento: formulário e documento lado a lado pedem mais largura em telas grandes.
  const isGerador = /^\/producao\/[^/]+\/[^/]+/.test(location.pathname);

  const ctx: ShellContext = {
    month, year, setMonth, setYear,
    allTransactions, monthTransactions,
    refreshKey: txKey, refresh,
    openNewTransaction, openEditTransaction,
    openCompleteTransaction: setCompleteItem,
    openNovoRecebimento: (seed) => { setRecebimentoSeed(seed || {}); setRecebimentoOpen(true); },
    openNovoTrabalho: (seed) => abrirNovoTrabalho(seed),
    openNovoCliente: (inicial, aposCriar) => { setClientFormInicial(inicial); clienteFormAposCriarRef.current = aposCriar ?? null; setClientFormOpen(true); },
    pendingNewTask,
    consumePendingNewTask: () => setPendingNewTask(null),
    requestNewTask: (seed) => setPendingNewTask(seed || {}),
    openNovoServico: () => abrirNovoTrabalho(),
  };

  // O mesmo "+ Novo" no menu lateral (computador) e no topo (celular).
  const acoesNovo: NovoDropdownProps = {
    onNewServico: () => abrirNovoTrabalho(),
    onNewClient: () => setClientFormOpen(true),
    onNewProposta: () => navigate('/comercial'),
    onNewReceita: () => { setRecebimentoSeed({ tipo: 'receber' }); setRecebimentoOpen(true); },
    onNewDespesa: () => { setRecebimentoSeed({ tipo: 'pagar' }); setRecebimentoOpen(true); },
    onNewCompromisso: () => setCompromissoOpen(true),
    onNewTask: () => { setPendingNewTask({}); navigate('/tarefas'); },
  };

  return (
    <div className="app-shell-root h-screen bg-background flex overflow-hidden">
      <Sidebar
        badges={sidebarBadges}
        onComando={() => setCommandOpen(true)}
        valoresOcultos={valoresOcultos}
        onAlternarValores={toggleValoresOcultos}
        novo={
          <div className="flex gap-2">
            <NovoDropdown {...acoesNovo} />
            <button
              onClick={() => setAgendaOpen(true)}
              aria-label="Agenda: atrasado, hoje e próximos 7 dias"
              title="Agenda: atrasado, hoje e próximos 7 dias"
              className="w-11 h-11 flex-none grid place-items-center rounded-[10px] bg-white/[.08] text-menu-text hover:bg-white/[.14] hover:text-white transition-colors"
            >
              <CalendarDays className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
          </div>
        }
      />
      {/* O assistente atual continua montado (abre por evento, a partir do painel do Ctrl+K e do
          Início); o botão dele não aparece mais — a entrada da IA é o item "Comando HBS". */}
      <div className="hidden no-print"><AssistenteHbs shell={ctx} /></div>
      <div className="app-shell-column flex-1 min-w-0 flex flex-col overflow-hidden">
      {showInstallBanner && (
        <div className="no-print bg-primary p-2 text-primary-foreground flex justify-between items-center px-4">
          <span className="text-[10px] font-semibold uppercase tracking-widest">Instale o Croquio no seu celular</span>
          <div className="flex gap-2">
            <button onClick={handleInstallClick} className="h-7 px-2.5 rounded-md bg-white/15 text-[11px] font-medium">Instalar</button>
            <button onClick={() => setShowInstallBanner(false)} className="h-7 w-7 grid place-items-center"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      <header className="app-topbar md:hidden border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-30">
        <div className="px-4 py-3 flex items-center gap-3">
          <img src="/brand/croquio-favicon.svg" alt={BRAND_NAME} className="h-7 w-7" />
          <span className="text-[13px] font-semibold flex-1 truncate">{title}</span>
          <button onClick={() => setCommandOpen(true)} aria-label="Buscar ou pedir ao assistente" className="w-9 h-9 grid place-items-center rounded-lg border-2 text-mute-2"><Search className="w-4 h-4" /></button>
          <button onClick={() => setAgendaOpen(true)} aria-label="Agenda: atrasado, hoje e próximos 7 dias" className="w-9 h-9 grid place-items-center rounded-lg border-2 text-mute-2"><CalendarDays className="w-4 h-4" /></button>
          <NovoDropdown {...acoesNovo} compacto />
        </div>
      </header>

      {unlinkedCount > 0 && (
        <div className="no-print bg-accent-soft border-b border-border px-5 py-2.5 flex justify-between items-center gap-3 flex-none">
          <p className="text-xs text-foreground">
            <strong className="font-semibold">{unlinkedCount} lançamento{unlinkedCount > 1 ? 's' : ''}</strong> sem cliente vinculado.
          </p>
          <button onClick={() => setMigrationOpen(true)} className="text-xs font-medium text-accent hover:text-accent-hover whitespace-nowrap">Organizar agora →</button>
        </div>
      )}

      {showMonthFilter && (
        <div className="no-print w-full px-4 lg:px-8 2xl:px-10 pt-4 pb-1 flex items-center gap-2 flex-none">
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
            <TooltipContent className="max-w-[260px] text-[11.5px]">Esta tela organiza por data de vencimento. A Visão geral e o Início usam a data em que o valor foi efetivamente recebido/pago — por isso os totais dos dois lugares podem não bater no mesmo mês.</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Início (Dashboard) é um cockpit de tela única em telas `lg+` — zero rolagem vertical,
          tudo cabe na altura exata da janela (ver DashboardPage.tsx). As demais páginas continuam
          com rolagem normal. Em telas menores que `lg`, todas as rotas rolam normalmente. */}
      <main className={cn(
        'app-shell-main flex-1 w-full px-4 lg:px-8 2xl:px-10 pt-3 lg:pt-4',
        isDashboard
          ? 'pb-24 md:pb-6 overflow-y-auto lg:pb-2 lg:overflow-hidden lg:flex lg:flex-col lg:min-h-0'
          : 'pb-24 md:pb-10 overflow-y-auto'
      )}>
        <div key={`${location.pathname}#${restauracoes}`} className={cn('animate-hbs-route min-h-full', isDashboard && 'lg:flex-1 lg:flex lg:flex-col lg:min-h-0')}><AvisoPlano /><Outlet context={ctx} /></div>
      </main>
      </div>

      <MobileTabBar />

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
          if (client) abrirNovoTrabalho({ clienteId: client.id });
        }}
      />
      <NovoRecebimentoDialog
        open={recebimentoOpen}
        onClose={() => { setRecebimentoOpen(false); setRecebimentoSeed({}); }}
        onCreated={refresh}
        clienteIdInicial={recebimentoSeed.clienteId}
        valorInicial={recebimentoSeed.valor}
        descricaoInicial={recebimentoSeed.descricao}
        tipoInicial={recebimentoSeed.tipo}
        categoriaInicial={recebimentoSeed.categoria}
        dataInicial={recebimentoSeed.data}
        jaAconteceuInicial={recebimentoSeed.jaAconteceu}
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
        onNewTransaction={(tipo) => openNewTransaction({ tipo })}
        onNewClient={() => setClientFormOpen(true)}
        onNewServico={() => abrirNovoTrabalho()}
      />

      <NovoServicoWizard
        open={novoServicoOpen}
        inicial={novoServicoInicial}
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

import { Layers, UserPlus, Handshake, ArrowUpCircle, ArrowDownCircle, ChevronDown, CalendarPlus, ListPlus } from 'lucide-react';
import { nomeDaEmpresa } from '@/lib/empresa';
import { AvisoPlano } from '@/components/plano/AvisoPlano';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { BRAND_NAME } from '@/lib/marca';

interface NovoDropdownProps {
  /** Botão menor, para o topo do celular. */
  compacto?: boolean;
  onNewServico: () => void;
  onNewClient: () => void;
  onNewProposta: () => void;
  onNewReceita: () => void;
  onNewDespesa: () => void;
  onNewCompromisso: () => void;
  onNewTask: () => void;
}

/** "+ Novo": o caminho completo (Novo trabalho) em destaque; embaixo, os atalhos do dia a dia. */
function NovoDropdown({ compacto, onNewServico, onNewClient, onNewProposta, onNewReceita, onNewDespesa, onNewCompromisso, onNewTask }: NovoDropdownProps) {
  // HBS v2: os mesmos atalhos de antes, com os nomes das telas novas.
  const items = [
    { label: 'Novo cliente', icon: UserPlus, onClick: onNewClient },
    { label: 'Nova cobrança', icon: ArrowUpCircle, onClick: onNewReceita },
    { label: 'Nova tarefa', icon: ListPlus, onClick: onNewTask },
    { label: 'Novo compromisso', icon: CalendarPlus, onClick: onNewCompromisso },
    { label: 'Nova proposta', icon: Handshake, onClick: onNewProposta },
    { label: 'Conta a pagar', icon: ArrowDownCircle, onClick: onNewDespesa },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compacto ? (
          <button className="h-9 px-3 bg-blue text-white rounded-lg text-[13px] font-semibold whitespace-nowrap">+ Novo</button>
        ) : (
          <button className="flex-1 h-11 px-3.5 bg-blue text-white rounded-[10px] text-[14px] font-semibold whitespace-nowrap transition-colors hover:bg-blue-hover flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
            + Novo <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compacto ? 'end' : 'start'} className="w-[260px] p-1.5 rounded-[12px] border-border shadow-[0_12px_32px_rgba(15,27,45,.18)]">
        <DropdownMenuItem onClick={onNewServico} className="gap-3 min-h-12 px-3 rounded-[9px] bg-tone-blue-bg focus:bg-tone-blue-bg/80 items-center">
          <span className="w-8 h-8 rounded-[8px] bg-blue text-white grid place-items-center flex-none"><Layers className="w-[18px] h-[18px]" strokeWidth={1.8} /></span>
          <span className="flex flex-col leading-tight">
            <span className="text-[14px] font-semibold text-foreground">Novo trabalho</span>
            <span className="text-[12.5px] text-muted-foreground mt-0.5">Cliente, trabalho e cobranças em 3 passos</span>
          </span>
        </DropdownMenuItem>
        <div className="h-px bg-divider my-1.5" />
        {items.map(item => (
          <DropdownMenuItem key={item.label} onClick={item.onClick} className="gap-3 min-h-10 px-3 rounded-[9px] text-[14px] font-medium text-foreground">
            <item.icon className="w-[18px] h-[18px] text-muted-foreground" strokeWidth={1.8} />
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
