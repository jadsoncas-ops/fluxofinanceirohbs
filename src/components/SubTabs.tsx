import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';

function estaAtivo(item: NavItem, pathname: string) {
  if (item.exact) return pathname === item.to || pathname === item.to + '/';
  return [item.to, ...(item.activePrefixes || [])].some(p => pathname === p || pathname.startsWith(p + '/'));
}

/** Abas horizontais dos módulos (Clientes, Trabalhos, Financeiro, Agenda). Cada aba é uma rota
 *  própria; `activePrefixes` deixa uma aba acesa também nas telas irmãs que ela agrupa. */
export function SubTabs({ items, direita }: { items: NavItem[]; direita?: ReactNode }) {
  const { pathname } = useLocation();
  const barra = useRef<HTMLDivElement>(null);
  // No celular as abas rolam de lado: traz a aba atual para dentro da tela.
  useEffect(() => {
    const ativa = barra.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const b = barra.current;
    if (ativa && b) b.scrollLeft += ativa.getBoundingClientRect().left - b.getBoundingClientRect().left - 16;
  }, [pathname]);
  return (
    <div className="flex items-end gap-2 border-b border-border -mt-1 mb-1">
    <div ref={barra} className="flex-1 min-w-0 flex flex-nowrap gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(item => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={estaAtivo(item, pathname) ? 'page' : undefined}
          className={cn(
            'border-0 bg-transparent px-3 py-[9px] min-h-11 flex items-center text-[14px] font-medium -mb-px border-b-2 whitespace-nowrap transition-colors hover:text-foreground',
            estaAtivo(item, pathname) ? 'text-foreground border-foreground' : 'text-muted-foreground border-transparent',
          )}
        >
          {item.label}
        </Link>
      ))}
    </div>
    {direita && <div className="flex-none">{direita}</div>}
    </div>
  );
}

/** Seletor de duas telas dentro de uma aba (ex.: A receber | A pagar). Só aparece se a tela atual
 *  fizer parte de algum dos grupos. */
export function Segmentos({ grupos }: { grupos: NavItem[][] }) {
  const { pathname } = useLocation();
  const grupo = grupos.find(g => g.some(i => estaAtivo(i, pathname)));
  if (!grupo) return null;
  return (
    <div className="inline-flex self-start rounded-lg bg-surface-2 p-1 gap-1">
      {grupo.map(item => {
        const ativo = estaAtivo(item, pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={ativo ? 'page' : undefined}
            className={cn(
              'flex items-center gap-1.5 h-8 px-3.5 rounded-md text-[12.5px] font-medium transition-colors',
              ativo ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <item.icon className="w-3.5 h-3.5" strokeWidth={1.75} />
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
