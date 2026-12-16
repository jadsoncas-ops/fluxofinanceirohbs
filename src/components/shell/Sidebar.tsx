import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogOut, Sparkles } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { NAV_GROUPS, NAV_BOTTOM, findNavItem, type NavItem } from '@/lib/navigation';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { nomeDoPapel, PERMISSOES } from '@/lib/permissoes';
import { cn } from '@/lib/utils';
import hbsLogo from '@/assets/hbs-logo.png';
import { BRAND_NAME, LOGO_FUNDO_ESCURO } from '@/lib/marca';
import { getCompanyConfig } from '@/lib/storage';
import { usaMarcaPadraoHbs } from '@/lib/empresa';

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || 'U';
}

function ItemMenu({ item, ativo, badge }: { item: NavItem; ativo: boolean; badge?: number }) {
  return (
    <Link
      to={item.to}
      aria-current={ativo ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 h-11 px-3 rounded-[10px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
        ativo ? 'bg-navy-2 text-white' : 'text-menu-text hover:bg-white/[.06] hover:text-white',
      )}
    >
      <item.icon className="w-[18px] h-[18px] flex-none" strokeWidth={1.8} />
      <span className="flex-1">{item.label}</span>
      {typeof badge === 'number' && badge > 0 && (
        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-tone-red-fg text-white text-[11px] font-semibold grid place-items-center font-mono-hbs">{badge}</span>
      )}
    </Link>
  );
}

/** Menu lateral do HBS v2 (docs/HBS-v2-especificacao.md, seções 2 e 4): azul-marinho, 240 px,
 *  5 itens fixos (o 5º, Comando HBS, abre o painel da IA) e, no rodapé, Relatórios,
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
  // Marca da empresa logada; a HBS continua com a marca de sempre.
  const ehHbs = usaMarcaPadraoHbs(profile?.empresa_id);
  const config = getCompanyConfig();
  const nomeEmpresa = ehHbs ? 'HBS Engineering' : (config.nomeFantasia || config.razaoSocial || 'Sua empresa');
  const nome = profile?.nome || session?.user.email || 'Usuário';
  const rodape = NAV_BOTTOM.filter(i => i.to !== '/configuracoes' || PERMISSOES.configuracoes(profile?.role));

  return (
    <aside className="hidden md:flex w-[240px] flex-none flex-col bg-navy text-menu-text h-full">
      <div className="px-5 pt-5"><img src={LOGO_FUNDO_ESCURO} alt={BRAND_NAME} className="h-7 w-auto" /></div>
      <div className="mx-3 mt-4 mb-3 px-2 py-2 rounded-[10px] border border-white/10 flex items-center gap-3">
        {ehHbs ? (
          <img src={hbsLogo} alt="" className="h-6 w-auto invert brightness-200" />
        ) : config.logoUrl ? (
          <span className="w-8 h-8 flex-none rounded-lg bg-white p-1 grid place-items-center"><img src={config.logoUrl} alt="" className="max-w-full max-h-full object-contain" /></span>
        ) : (
          <span className="w-8 h-8 flex-none rounded-lg bg-white/10 grid place-items-center text-white font-bold">{nomeEmpresa.slice(0, 1).toUpperCase()}</span>
        )}
        <div className="leading-tight min-w-0">
          <div className="text-[13px] font-semibold text-white truncate">{nomeEmpresa}</div>
        </div>
      </div>

      <div className="px-3 pb-3">{novo}</div>

      <nav aria-label="Menu principal" className="px-3 flex flex-col gap-1">
        {NAV_GROUPS[0].items.map(item => (
          <ItemMenu key={item.to} item={item} ativo={item === ativo} badge={item.badgeKey ? badges[item.badgeKey] : undefined} />
        ))}
        <button
          onClick={onComando}
          title="Atalho: Ctrl K"
          className="flex items-center gap-3 h-11 px-3 rounded-[10px] text-[14px] font-medium text-menu-text hover:bg-white/[.06] hover:text-white transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Sparkles className="w-[18px] h-[18px] flex-none" strokeWidth={1.8} />
          <span className="flex-1 whitespace-nowrap">Comando {BRAND_NAME}</span>
        </button>
      </nav>

      <div className="mt-auto px-3 pb-3 flex flex-col gap-1">
        {rodape.map(item => <ItemMenu key={item.to} item={item} ativo={item === ativo} />)}

        <div className="h-px bg-white/10 my-2" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-3 px-2 py-2 rounded-[10px] hover:bg-white/[.06] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
              <span className="w-9 h-9 rounded-full bg-navy-2 text-white grid place-items-center text-[12px] font-semibold flex-none">{iniciais(nome)}</span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[13.5px] font-medium text-white truncate">{nome}</span>
                <span className="block text-[12px] text-menu-muted truncate">{nomeDoPapel(profile?.role)}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-[216px]">
            <DropdownMenuItem onClick={onAlternarValores} className="gap-2">
              {valoresOcultos ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {valoresOcultos ? 'Mostrar valores' : 'Esconder valores'}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut().then(() => navigate('/login', { replace: true }))} className="gap-2 text-destructive focus:text-destructive">
              <LogOut className="w-3.5 h-3.5" /> Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
