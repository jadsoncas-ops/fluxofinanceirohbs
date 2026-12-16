import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { NAV_GROUPS, findNavItem, type NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { BRAND_NAME } from '@/lib/marca';

function Aba({ item, ativo }: { item: NavItem; ativo: boolean }) {
  return (
    <Link
      to={item.to}
      aria-current={ativo ? 'page' : undefined}
      className={cn('flex-1 min-h-[52px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium', ativo ? 'text-action font-semibold' : 'text-muted-foreground')}
    >
      <item.icon className="w-5 h-5" strokeWidth={1.8} />
      {item.label}
    </Link>
  );
}

/** Barra inferior do celular (< 768 px): Início, Clientes, Comando (botão redondo central,
 *  elevado), Trabalhos, Financeiro. */
export function MobileTabBar({ onComando }: { onComando: () => void }) {
  const { pathname } = useLocation();
  const ativo = findNavItem(pathname);
  const [inicio, clientes, trabalhos, financeiro] = NAV_GROUPS[0].items;

  return (
    <nav
      aria-label="Menu principal"
      className="app-mobile-nav md:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t border-border flex items-end px-1 shadow-[0_-6px_20px_hsl(var(--navy-950)/.08)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <Aba item={inicio} ativo={ativo === inicio} />
      <Aba item={clientes} ativo={ativo === clientes} />
      <div className="flex-1 flex justify-center">
        <button
          onClick={onComando}
          aria-label={`Abrir o Comando ${BRAND_NAME}`}
          className="-mt-5 mb-1.5 w-14 h-14 rounded-full bg-navy-950 text-brand grid place-items-center shadow-[0_6px_16px_hsl(var(--navy-950)/.35)] ring-4 ring-background"
        >
          <Sparkles className="w-6 h-6" strokeWidth={1.8} />
        </button>
      </div>
      <Aba item={trabalhos} ativo={ativo === trabalhos} />
      <Aba item={financeiro} ativo={ativo === financeiro} />
    </nav>
  );
}
