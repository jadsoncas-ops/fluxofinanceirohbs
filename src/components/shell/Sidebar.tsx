import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, LogOut, Sparkles, Trash2 } from 'lucide-react';
import { TrocarSenhaDialog } from '@/components/conta/TrocarSenhaDialog';
import { LixeiraDialog } from '@/components/conta/LixeiraDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { NAV_GROUPS, NAV_BOTTOM, findNavItem, type NavItem } from '@/lib/navigation';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { nomeDoPapel, PERMISSOES } from '@/lib/permissoes';
import { cn } from '@/lib/utils';
import { BRAND_NAME, LOGO_FUNDO_ESCURO } from '@/lib/marca';

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || 'U';
}

/** Item do menu. Ativo: fundo --navy-800, texto branco e barrinha de 3 px em verde-água à esquerda.
 *  `discreto` = itens do rodapé (Relatórios, Configurações), num tom mais apagado. */
function ItemMenu({ item, ativo, badge, discreto }: { item: NavItem; ativo: boolean; badge?: number; discreto?: boolean }) {
  return (
    <Link
      to={item.to}
      aria-current={ativo ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 h-11 px-3 rounded-[10px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70',
        ativo
          ? 'bg-navy-800 text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-[3px] before:rounded-r-[2px] before:bg-brand'
          : cn(discreto ? 'text-on-dark-3' : 'text-menu-text', 'hover:bg-navy-900 hover:text-white'),
      )}
    >
      <item.icon className="w-[18px] h-[18px] flex-none" strokeWidth={1.8} />
      <span className="flex-1">{item.label}</span>
      {typeof badge === 'number' && badge > 0 && (
        <span className="min-w-[20px] h-5 px-1.5 rounded-[6px] bg-late text-white text-[12.5px] font-semibold grid place-items-center font-mono-hbs">{badge}</span>
      )}
    </Link>
  );
}

/** Menu lateral (identidade visual, docs/design/identidade): azul-marinho, 232 px,
 *  5 itens fixos (o 5º, o Comando, abre o painel da IA) e, no rodapé, Relatórios,
 *  Configurações e o usuário logado. */
export function Sidebar({ badges, onComando, novo, valoresOcultos, onAlternarValores }: {
  badges: Partial<Record<string, number>>;
  onComando: () => void;
  /** Botão "+ Novo" (Novo trabalho e atalhos) — fica aqui até o Início ganhar os atalhos (Fase 6). */
  novo: ReactNode;
  valoresOcultos: boolean;
  onAlternarValores: () => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const ativo = findNavItem(pathname);
  const nome = profile?.nome || session?.user.email || 'Usuário';
  const [trocarSenhaOpen, setTrocarSenhaOpen] = useState(false);
  const [lixeiraOpen, setLixeiraOpen] = useState(false);
  const rodape = NAV_BOTTOM.filter(i => i.to !== '/configuracoes' || PERMISSOES.configuracoes(profile?.role));

  return (
    <aside className="app-sidebar hidden md:flex w-[232px] flex-none flex-col bg-navy text-menu-text h-full">
      <div className="px-5 pt-5 pb-5"><img src={LOGO_FUNDO_ESCURO} alt={BRAND_NAME} className="h-7 w-auto" /></div>
      <div className="px-3 pb-3">{novo}</div>

      <nav aria-label="Menu principal" className="px-3 flex flex-col gap-1">
        {NAV_GROUPS[0].items.map(item => (
          <ItemMenu key={item.to} item={item} ativo={item === ativo} badge={item.badgeKey ? badges[item.badgeKey] : undefined} />
        ))}
        <button
          onClick={onComando}
          title="Atalho: Ctrl K"
          className="flex items-center gap-3 h-11 px-3 rounded-[10px] text-[14px] font-medium text-menu-text hover:bg-navy-900 hover:text-white transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
        >
          <Sparkles className="w-[18px] h-[18px] flex-none" strokeWidth={1.8} />
          <span className="flex-1 whitespace-nowrap">Comando {BRAND_NAME}</span>
        </button>
      </nav>

      <div className="mt-auto px-3 pb-3 flex flex-col gap-1">
        {rodape.map(item => <ItemMenu key={item.to} item={item} ativo={item === ativo} discreto />)}
        <button
          type="button"
          onClick={() => setLixeiraOpen(true)}
          className="flex items-center gap-3 h-11 px-3 rounded-[10px] text-[14px] font-medium text-on-dark-3 hover:bg-navy-900 hover:text-white transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
        >
          <Trash2 className="w-[18px] h-[18px] flex-none" strokeWidth={1.8} />
          <span className="flex-1">Lixeira</span>
        </button>

        <div className="h-px bg-navy-line my-2" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-3 px-2 py-2 rounded-[10px] hover:bg-navy-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
              <span className="w-9 h-9 rounded-[10px] bg-navy-900 border border-navy-line text-brand grid place-items-center text-[12px] font-semibold font-mono-hbs flex-none">{iniciais(nome)}</span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[13.5px] font-medium text-white truncate">{nome}</span>
                <span className="block text-[12px] text-on-dark-3 truncate">{nomeDoPapel(profile?.role)}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-[216px]">
            <DropdownMenuItem onClick={onAlternarValores} className="gap-2">
              {valoresOcultos ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {valoresOcultos ? 'Mostrar valores' : 'Esconder valores'}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTrocarSenhaOpen(true)} className="gap-2">
              <KeyRound className="w-3.5 h-3.5" /> Trocar senha
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut().then(() => navigate('/login', { replace: true }))} className="gap-2 text-destructive focus:text-destructive">
              <LogOut className="w-3.5 h-3.5" /> Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <TrocarSenhaDialog open={trocarSenhaOpen} onClose={() => setTrocarSenhaOpen(false)} />
        <LixeiraDialog open={lixeiraOpen} onClose={() => setLixeiraOpen(false)} />
      </div>
    </aside>
  );
}
