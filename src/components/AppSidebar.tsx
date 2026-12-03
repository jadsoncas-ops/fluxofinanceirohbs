import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Command, LogOut, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { NAV_GROUPS, NAV_BOTTOM, findNavItem, type NavItem } from '@/lib/navigation';
import { nomeDoPapel, PERMISSOES } from '@/lib/permissoes';

function initials(nome: string) {
  const parts = nome.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
}

interface Props {
  onOpenCommand: () => void;
  badges?: Partial<Record<string, number>>;
}

export function AppSidebar({ onOpenCommand, badges = {} }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const nome = profile?.nome || session?.user.email || 'Usuário';
  const itensDeApoio = NAV_BOTTOM.filter(item => item.to !== '/configuracoes' || PERMISSOES.configuracoes(profile?.role));
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('hbs_sidebar_collapsed') === '1');

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  function toggle() {
    setCollapsed(c => {
      localStorage.setItem('hbs_sidebar_collapsed', !c ? '1' : '0');
      return !c;
    });
  }

  // "Financeiro" (/caixa) e "Parceiros" (/caixa/parceiros) têm prefixos que se sobrepõem — em vez
  // de cada item checar a si mesmo isoladamente (o que marcaria os dois como ativos ao mesmo
  // tempo), usa o mesmo critério de "prefixo mais específico" do breadcrumb do header
  // (findNavItem), garantindo só um item ativo por vez.
  const activeItem = findNavItem(location.pathname);
  function isActive(item: NavItem) {
    return item === activeItem;
  }

  const NavItemLink = ({ item }: { item: NavItem }) => {
    const badge = item.badgeKey ? badges[item.badgeKey] : undefined;
    const link = (
      <NavLink
        to={item.to}
        title={collapsed ? undefined : item.label}
        className={cn(
          'flex items-center gap-[11px] w-full h-10 px-3 rounded-xl text-muted-foreground transition-colors duration-[140ms] hover:bg-surface-2 hover:text-foreground',
          isActive(item) && '!bg-primary/10 !text-primary shadow-sm'
        )}
      >
        <item.icon className="w-[17px] h-[17px] shrink-0 opacity-90" strokeWidth={1.6} />
        {!collapsed && <span className="text-[13.5px] font-medium flex-1 text-left truncate">{item.label}</span>}
        {!collapsed && typeof badge === 'number' && badge > 0 && (
          <span className="ml-auto text-[10.5px] font-mono-hbs bg-primary-hover text-white px-[5px] py-[1px] rounded">{badge}</span>
        )}
      </NavLink>
    );
    if (!collapsed) return link;
    return (
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <TooltipProvider>
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 bg-card text-foreground border-r border-border sticky top-0 h-screen transition-[width] duration-[180ms] ease-out',
          collapsed ? 'w-[66px]' : 'w-[236px]'
        )}
      >
        <div className="h-[70px] flex-none flex items-center gap-2.5 px-[18px] border-b border-border">
          <div className="w-[31px] h-[31px] flex-none rounded-[10px] bg-primary grid place-items-center text-[10px] font-bold text-primary-foreground -tracking-[.02em] shadow-sm">HBS</div>
          {!collapsed && (
            <div className="leading-[1.15] min-w-0">
              <div className="text-[12.5px] font-semibold tracking-[.04em]">HBS ENGINEERING</div>
              <div className="text-[9.5px] tracking-[.16em] text-mute-2 font-mono-hbs">PORTAL DE GESTÃO</div>
            </div>
          )}
        </div>

        <div className="p-2.5">
          <button
            onClick={onOpenCommand}
            className={cn(
              'w-full flex items-center gap-2 h-10 px-3 rounded-xl border border-border bg-surface-2 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground',
              collapsed && 'justify-center px-0'
            )}
            title="Buscar (⌘K)"
          >
            <Command className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span className="text-xs flex-1 text-left">Buscar…</span>}
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-1 flex flex-col gap-3 overflow-y-auto">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label || gi}>
              {group.label && !collapsed && (
                <div className="text-[10px] font-semibold tracking-[.1em] text-mute-2 px-2.5 pb-1">{group.label}</div>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map(item => <NavItemLink key={item.to} item={item} />)}
              </div>
            </div>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn(
                'flex items-center gap-[11px] w-full h-10 px-3 rounded-xl text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground',
                itensDeApoio.some(isActive) && '!bg-primary/10 !text-primary',
                collapsed && 'justify-center'
              )} title={collapsed ? 'Mais' : undefined}>
                <MoreHorizontal className="w-[17px] h-[17px] shrink-0 opacity-90" strokeWidth={1.6} />
                {!collapsed && <span className="text-[13.5px] font-medium flex-1 text-left">Mais</span>}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end" className="w-[210px]">
              {itensDeApoio.map(item => <DropdownMenuItem key={item.to} onClick={() => navigate(item.to)} className="gap-2.5 py-2.5"><item.icon className="w-3.5 h-3.5 text-mute-2" /><span>{item.label}</span></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="flex-none p-2.5 border-t border-border flex flex-col gap-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn('flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl transition-colors hover:bg-surface-2 text-left', collapsed && 'justify-center px-0')}>
                <div className="w-[29px] h-[29px] flex-none rounded-full bg-primary/10 text-primary grid place-items-center text-[10.5px] font-semibold font-mono-hbs">{initials(nome)}</div>
                {!collapsed && (
                  <div className="leading-[1.25] min-w-0">
                    <div className="text-[12.5px] font-medium whitespace-nowrap overflow-hidden text-ellipsis">{nome}</div>
                    <div className="text-[10.5px] text-mute-2">{nomeDoPapel(profile?.role)} · HBS Engenharia</div>
                  </div>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-[180px]">
              <DropdownMenuItem onClick={handleSignOut} className="gap-2 text-destructive focus:text-destructive">
                <LogOut className="w-3.5 h-3.5" /> Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            onClick={toggle}
            className="flex items-center gap-1.5 text-mute-2 hover:text-foreground transition-colors text-[11px] font-mono-hbs px-2.5 py-1.5 text-left"
          >
            {collapsed ? <ChevronRight className="w-3 h-3" /> : <><ChevronLeft className="w-3 h-3" /> recolher menu</>}
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
