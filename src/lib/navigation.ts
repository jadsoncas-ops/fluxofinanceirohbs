import {
  BrainCircuit, Users, Layers, FileStack, Handshake, ScrollText, CalendarDays, ListTodo,
  LayoutDashboard, ArrowLeftRight, ArrowDownCircle, ArrowUpCircle, Wallet, UserCog,
  BarChart3, Scale, Settings as SettingsIcon, type LucideIcon,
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

/** Menu simplificado (HBS 2.2) — um item por área, agora navegado pela barra superior unificada
 *  (ver TopNav em AppShell.tsx) em vez de uma sidebar lateral. Cartório e Avaliações viraram abas
 *  dentro de "Projetos" (ver PROJETOS_TABS) e Agenda virou aba dentro de "Minha operação" (ver
 *  EQUIPE_TABS); o Financeiro também passou de 6 itens pra abas dentro da própria página (ver
 *  FINANCEIRO_TABS). Nenhuma rota/página foi removida — só a forma de navegar até elas. Labels
 *  curtos de propósito (cabem numa barra horizontal); "Início" é o hub do Cérebro HBS. */
export const NAV_GROUPS: NavGroup[] = [
  { label: null, items: [
    { to: '/', label: 'Início', icon: BrainCircuit, exact: true },
    { to: '/clientes', label: 'Clientes', icon: Users },
    { to: '/trabalhos', label: 'Projetos', icon: Layers, badgeKey: 'projetosAtencao', activePrefixes: ['/cartorio', '/avaliacoes'] },
    { to: '/comercial', label: 'Comercial', icon: Handshake },
    { to: '/producao', label: 'Documentos', icon: FileStack, badgeKey: 'producaoEmAndamento' },
    { to: '/caixa', label: 'Financeiro', icon: Wallet, badgeKey: 'caixaAtrasado' },
    { to: '/tarefas', label: 'Agenda', icon: ListTodo, activePrefixes: ['/agenda'] },
  ] },
];

/** Áreas de apoio ficam agrupadas em "Mais" para manter o menu principal curto. */
export const NAV_BOTTOM: NavItem[] = [
  { to: '/caixa/parceiros', label: 'Parceiros', icon: UserCog, exact: true },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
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

/** Abas internas do Financeiro — a sidebar agora tem um único item "Financeiro" (/caixa); esta
 *  lista só alimenta a faixa de abas dentro de FinanceiroLayout. "Parceiros" saiu daqui (virou
 *  item próprio na sidebar, ver NAV_GROUPS), por isso são 5 abas agora, não 6. */
export const FINANCEIRO_TABS: NavItem[] = [
  { to: '/caixa/visao-geral', label: 'Visão geral', icon: LayoutDashboard },
  { to: '/caixa/receitas', label: 'Movimentações', icon: ArrowLeftRight },
  { to: '/caixa/cobranca', label: 'A receber', icon: ArrowDownCircle },
  { to: '/caixa/apagar', label: 'A pagar', icon: ArrowUpCircle },
  { to: '/caixa/contas', label: 'Contas', icon: Wallet },
];

/** Abas de "Projetos e Serviços" — Trabalhos, Cartório & Registros e Avaliações continuam rotas
 *  próprias (/trabalhos, /cartorio, /avaliacoes); esta lista só alimenta a faixa de abas
 *  renderizada no topo de cada uma dessas três páginas. */
export const PROJETOS_TABS: NavItem[] = [
  { to: '/trabalhos', label: 'Trabalhos', icon: Layers },
  { to: '/cartorio', label: 'Cartório & Registros', icon: ScrollText },
  { to: '/avaliacoes', label: 'Avaliações', icon: Scale },
];

/** Abas de "Minha operação" — Tarefas e Agenda continuam rotas próprias (/tarefas, /agenda);
 *  esta lista só alimenta a faixa de abas no topo de cada uma. */
export const EQUIPE_TABS: NavItem[] = [
  { to: '/tarefas', label: 'Hoje & tarefas', icon: ListTodo },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
];
