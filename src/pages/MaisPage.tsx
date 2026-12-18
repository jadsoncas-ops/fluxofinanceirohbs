import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TrocarSenhaDialog } from '@/components/conta/TrocarSenhaDialog';
import { LixeiraDialog } from '@/components/conta/LixeiraDialog';
import { CalendarDays, ListTodo, BarChart3, Settings as SettingsIcon, ChevronRight, LogOut, KeyRound, Trash2, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { PERMISSOES } from '@/lib/permissoes';

interface Item { to: string; label: string; desc: string; icon: LucideIcon }

/** "Mais" do celular: o que no computador fica no menu lateral e no topo. */
export default function MaisPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [trocarSenhaOpen, setTrocarSenhaOpen] = useState(false);
  const [lixeiraOpen, setLixeiraOpen] = useState(false);

  const itens: Item[] = [
    { to: '/agenda', label: 'Calendário', desc: 'Compromissos e prazos do mês', icon: CalendarDays },
    { to: '/tarefas', label: 'Tarefas', desc: 'O que fazer, de todos os trabalhos', icon: ListTodo },
    { to: '/caixa/relatorios', label: 'Relatórios', desc: 'Faturamento, despesas e repasses', icon: BarChart3 },
    ...(PERMISSOES.configuracoes(profile?.role)
      ? [{ to: '/configuracoes', label: 'Configurações', desc: 'Empresa, equipe, modelos e plano', icon: SettingsIcon }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4 pb-10 animate-hbs-in">
      <h1 className="text-[20px] font-semibold">Mais</h1>
      <ul className="bg-card border border-border rounded-[14px] overflow-hidden">
        {itens.map((item, i) => (
          <li key={item.to} className={i > 0 ? 'border-t border-divider' : undefined}>
            <Link to={item.to} className="flex items-center gap-3.5 px-4 min-h-[64px] active:bg-bg-header">
              <span className="w-10 h-10 rounded-[10px] bg-muted grid place-items-center flex-none"><item.icon className="w-5 h-5 text-muted-foreground" strokeWidth={1.8} /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold">{item.label}</span>
                <span className="block text-[13px] text-muted-foreground truncate">{item.desc}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-none" />
            </Link>
          </li>
        ))}
      </ul>
      <button
        onClick={() => setLixeiraOpen(true)}
        className="flex items-center gap-3.5 px-4 min-h-[64px] rounded-[14px] border border-border bg-card text-left"
      >
        <span className="w-10 h-10 rounded-[10px] bg-muted grid place-items-center flex-none"><Trash2 className="w-5 h-5 text-muted-foreground" strokeWidth={1.8} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold">Lixeira</span>
          <span className="block text-[13px] text-muted-foreground truncate">O que foi excluído nos últimos 30 dias</span>
        </span>
        <ChevronRight className="w-4 h-4 text-muted-foreground flex-none" />
      </button>
      <button
        onClick={() => setTrocarSenhaOpen(true)}
        className="flex items-center justify-center gap-2 min-h-12 rounded-[14px] border border-border bg-card text-[15px] font-medium"
      >
        <KeyRound className="w-4 h-4" /> Trocar senha
      </button>
      <button
        onClick={() => signOut().then(() => navigate('/login', { replace: true }))}
        className="flex items-center justify-center gap-2 min-h-12 rounded-[14px] border border-border bg-card text-[15px] font-medium text-tone-red-fg"
      >
        <LogOut className="w-4 h-4" /> Sair
      </button>
      <TrocarSenhaDialog open={trocarSenhaOpen} onClose={() => setTrocarSenhaOpen(false)} />
      <LixeiraDialog open={lixeiraOpen} onClose={() => setLixeiraOpen(false)} />
    </div>
  );
}
