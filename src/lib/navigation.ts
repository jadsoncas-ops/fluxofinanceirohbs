import {
  Home, Users, Layers, FileStack, Handshake, ScrollText, CalendarDays, ListTodo,
  LayoutDashboard, ArrowLeftRight, ArrowDownCircle, ArrowUpCircle, Wallet, UserCog,
  BarChart3, Scale, Settings as SettingsIcon, List, Columns3, Sun, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Só o item de "Início" usa match exato — todos os outros usam prefixo (pathname.startsWith). */
  exact?: boolean;
  /** Chave em ShellContext/sidebarBadges cujo número (se > 0) aparece como badge neste item. */
  badgeKey?: string;
  /** Prefixos de rota extras que também marcam este item como ativo — usado quando um item do
   *  menu representa mais de uma página real (ex.: "Projetos e Serviços" cobre /trabalhos,
   *  /cartorio e /avaliacoes, que continuam rotas/páginas próprias; só a entrada no menu foi
   *  consolidada numa única linha). */
  activePrefixes?: string[];
}

export interface NavGroup {
  /** null = grupo sem cabeçalho. */
  label: string | null;
  items: NavItem[];
}

/** Menu em 4 módulos (dez/2026) — cada coisa tem um nome só e um lugar só:
 *  - Início: o que precisa de você hoje.
 *  - Clientes: clientes + propostas e contratos (o funil de vendas).
 *  - Trabalhos: trabalhos + documentos + cartório + avaliações.
 *  - Financeiro: as telas do caixa + parceiros + relatórios.
 *  A Agenda saiu do menu e virou botão no topo (painel lateral); Configurações foi pro menu da foto.
 *  Nenhuma rota mudou — só o caminho até elas. */
export const NAV_GROUPS: NavGroup[] = [
  { label: null, items: [
    { to: '/', label: 'Início', icon: Home, exact: true },
    { to: '/clientes', label: 'Clientes', icon: Users, activePrefixes: ['/comercial'] },
    { to: '/trabalhos', label: 'Trabalhos', icon: Layers, badgeKey: 'projetosAtencao', activePrefixes: ['/producao', '/cartorio', '/avaliacoes'] },
    { to: '/financeiro', label: 'Financeiro', icon: Wallet, badgeKey: 'caixaAtrasado', activePrefixes: ['/caixa'] },
  ] },
];

/** Rodapé do menu lateral (HBS v2, seção 2): Relatórios e Configurações. A Agenda saiu do menu e
 *  abre pelo botão ao lado do "+ Novo" e pelo Ctrl+K (rotas /tarefas e /agenda continuam). */
export const NAV_BOTTOM: NavItem[] = [
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3, activePrefixes: ['/caixa/relatorios'] },
  { to: '/configuracoes', label: 'Configurações', icon: SettingsIcon },
];

/** Todos os itens navegáveis, grupo+rodapé, numa lista só — usada pelo breadcrumb do header pra
 *  achar o título da rota atual sem manter uma segunda lista de labels. */
export const ALL_NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap(g => g.items),
  ...NAV_BOTTOM,
];

/** Acha o item de navegação cujo `to` (ou algum `activePrefixes`) é o prefixo mais específico
 *  (mais longo) que bate com `pathname` — usado pelo breadcrumb pra derivar o título a partir da
 *  mesma fonte da sidebar. */
export function findNavItem(pathname: string): NavItem | null {
  let best: NavItem | null = null;
  let bestLen = -1;
  for (const item of ALL_NAV_ITEMS) {
    const prefixes = [item.to, ...(item.activePrefixes || [])];
    for (const p of prefixes) {
      const matches = item.exact ? pathname === p : pathname.startsWith(p);
      if (matches && p.length > bestLen) { best = item; bestLen = p.length; }
    }
  }
  return best;
}

/** Abas do módulo Clientes. */
export const CLIENTES_TABS: NavItem[] = [
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/comercial', label: 'Propostas e contratos', icon: Handshake },
];

/** Duas formas de ver os mesmos clientes (seletor Lista | Painel no topo da lista). */
export const CLIENTES_VISOES: NavItem[] = [
  { to: '/clientes', label: 'Lista', icon: List, exact: true },
  { to: '/clientes/painel', label: 'Painel', icon: LayoutDashboard, exact: true },
];

/** Abas do módulo Trabalhos — cada uma continua sendo rota própria. */
export const TRABALHOS_TABS: NavItem[] = [
  { to: '/trabalhos', label: 'Trabalhos', icon: Layers },
  { to: '/producao', label: 'Documentos', icon: FileStack },
  { to: '/cartorio', label: 'Cartório', icon: ScrollText },
  { to: '/avaliacoes', label: 'Avaliações', icon: Scale },
];
/** Duas formas de ver os mesmos trabalhos (seletor Lista | Quadro no topo da lista). */
export const TRABALHOS_VISOES: NavItem[] = [
  { to: '/trabalhos', label: 'Lista', icon: List, exact: true },
  { to: '/trabalhos/quadro', label: 'Quadro', icon: Columns3, exact: true },
];
/** Nome antigo, mantido pra quem ainda importa. */
export const PROJETOS_TABS = TRABALHOS_TABS;

/** Abas do Financeiro: 4 lugares em vez de 7. Telas irmãs ficam juntas numa aba e trocam por um
 *  seletor logo abaixo (FINANCEIRO_SEGMENTOS) — cada uma continua com o próprio endereço. */
export const FINANCEIRO_TABS: NavItem[] = [
  { to: '/caixa', label: 'Hoje', icon: Sun, exact: true },
  { to: '/caixa/visao-geral', label: 'Visão geral', icon: LayoutDashboard, activePrefixes: ['/caixa/relatorios'] },
  { to: '/caixa/cobranca', label: 'A receber e a pagar', icon: ArrowDownCircle, activePrefixes: ['/caixa/apagar'] },
  { to: '/caixa/receitas', label: 'Movimentações', icon: ArrowLeftRight },
  { to: '/caixa/contas', label: 'Contas e parceiros', icon: Wallet, activePrefixes: ['/caixa/parceiros'] },
];

/** Seletor dentro de cada aba do Financeiro que junta duas telas. */
export const FINANCEIRO_SEGMENTOS: NavItem[][] = [
  [
    { to: '/caixa/visao-geral', label: 'Resumo', icon: LayoutDashboard },
    { to: '/caixa/relatorios', label: 'Relatórios', icon: BarChart3 },
  ],
  [
    { to: '/caixa/cobranca', label: 'A receber', icon: ArrowDownCircle },
    { to: '/caixa/apagar', label: 'A pagar', icon: ArrowUpCircle },
  ],
  [
    { to: '/caixa/contas', label: 'Contas', icon: Wallet },
    { to: '/caixa/parceiros', label: 'Parceiros', icon: UserCog },
  ],
];

/** Abas da Agenda (tela cheia) — Tarefas e Calendário continuam rotas próprias. */
export const EQUIPE_TABS: NavItem[] = [
  { to: '/tarefas', label: 'Tarefas', icon: ListTodo },
  { to: '/agenda', label: 'Calendário', icon: CalendarDays },
];
