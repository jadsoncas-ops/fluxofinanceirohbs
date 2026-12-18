import { Link, useLocation } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { NAV_GROUPS, findNavItem, type NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';

/** Telas que ficam dentro de "Mais" no celular: a aba acende nelas. */
const ROTAS_DO_MAIS = ['/mais', '/agenda', '/tarefas', '/configuracoes', '/plataforma'];

function Aba({ item, ativo }: { item: Pick<NavItem, 'to' | 'label' | 'icon'>; ativo: boolean }) {
  return (
    <Link
      to={item.to}
      aria-current={ativo ? 'page' : undefined}
      className={cn('flex-1 min-h-[56px] flex flex-col items-center justify-center gap-1 text-[12.5px] font-medium', ativo ? 'text-action font-semibold' : 'text-muted-foreground')}
    >
      <item.icon className="w-5 h-5" strokeWidth={1.8} />
      {item.label}
    </Link>
  );
}

/** Barra inferior do celular (< 768 px), no padrão dos apps: os 4 módulos + "Mais" (agenda,
 *  relatórios, configurações, sair). Busca, Agenda e "+ Novo" ficam no topo. */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const noMais = ROTAS_DO_MAIS.some(r => pathname === r || pathname.startsWith(r + '/'));
  const ativo = noMais ? undefined : findNavItem(pathname);

  return (
    <nav
      aria-label="Menu principal"
      className="app-mobile-nav md:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t border-border flex items-end px-1 shadow-[0_-6px_20px_hsl(var(--navy-950)/.08)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {NAV_GROUPS[0].items.map(item => <Aba key={item.to} item={item} ativo={ativo === item} />)}
      <Aba item={{ to: '/mais', label: 'Mais', icon: MoreHorizontal }} ativo={noMais} />
    </nav>
  );
}
