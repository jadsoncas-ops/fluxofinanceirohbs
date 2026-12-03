import { NavLink } from '@/components/NavLink';
import type { NavItem } from '@/lib/navigation';

/** Faixa de abas horizontais reaproveitada por páginas que a consolidação do menu (HBS 2.2) uniu
 *  numa única entrada da sidebar — Financeiro, Projetos e Serviços, Tarefas e Equipe. Cada aba
 *  continua sendo uma rota/página própria; isto é só a navegação entre elas. */
export function SubTabs({ items }: { items: NavItem[] }) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-border overflow-x-auto -mt-1 mb-1">
      {items.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          className="border-0 bg-transparent px-3 py-[9px] text-[13px] font-medium text-muted-foreground -mb-px border-b-2 border-transparent whitespace-nowrap transition-colors hover:text-foreground"
          activeClassName="!text-foreground !border-foreground"
        >
          {item.label}
        </NavLink>
      ))}
    </div>
  );
}
