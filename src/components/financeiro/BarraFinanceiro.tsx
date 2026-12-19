import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Landmark, Users } from 'lucide-react';
import { SubTabs } from '@/components/SubTabs';
import { ValorMonetario } from '@/components/ValorMonetario';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useShell } from '@/hooks/use-shell';
import { FINANCEIRO_TABS } from '@/lib/navigation';
import { entradasNoMes, saidasNoMes } from '@/lib/financials';
import { saldoAtual } from '@/lib/financeiro/saldo';
import { cn } from '@/lib/utils';

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Topo do Financeiro: as 3 abas do dia a dia (A receber, A pagar, Extrato), a linha do saldo do
 *  mês (entrou − saiu = sobrou, pela data em que o dinheiro entrou ou saiu) e, no canto, Contas e Parceiros, que são cadastro e se mexe pouco. */
export function BarraFinanceiro() {
  const { allTransactions } = useShell();
  const { pathname } = useLocation();
  const hoje = new Date();
  const saldo = saldoAtual(allTransactions);
  const entrou = entradasNoMes(allTransactions, hoje.getFullYear(), hoje.getMonth());
  const saiu = saidasNoMes(allTransactions, hoje.getFullYear(), hoje.getMonth());
  const sobrou = Math.round((entrou - saiu) * 100) / 100;
  const mes = hoje.toLocaleDateString('pt-BR', { month: 'long' });
  const emCadastro = pathname.startsWith('/caixa/contas') || pathname.startsWith('/caixa/parceiros');

  return (
    <div className="flex flex-col gap-2">
      <SubTabs items={FINANCEIRO_TABS} direita={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn('min-h-11 px-3 flex items-center gap-1.5 text-[14px] font-medium -mb-px border-b-2 whitespace-nowrap transition-colors hover:text-foreground',
              emCadastro ? 'text-foreground border-foreground' : 'text-muted-foreground border-transparent')}>
              Contas e parceiros <ChevronDown className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem asChild className="min-h-11 gap-2.5 text-[14px]"><Link to="/caixa/contas"><Landmark className="w-4 h-4" /> Contas e saldos</Link></DropdownMenuItem>
            <DropdownMenuItem asChild className="min-h-11 gap-2.5 text-[14px]"><Link to="/caixa/parceiros"><Users className="w-4 h-4" /> Parceiros</Link></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      } />
      <p className="text-[14px] text-muted-foreground px-1">
        Saldo <ValorMonetario className="font-mono-hbs font-semibold text-foreground" value={reais(saldo)} />
        <span className="mx-2 text-border">·</span>
        Entrou em {mes} <ValorMonetario className="font-mono-hbs font-semibold text-tone-green-fg" value={reais(entrou)} />
        <span className="mx-2 text-border">·</span>
        Saiu <ValorMonetario className="font-mono-hbs font-semibold text-tone-red-fg" value={reais(saiu)} />
        <span className="mx-2 text-border">·</span>
        {sobrou >= 0 ? 'Sobrou' : 'Faltou'} <ValorMonetario className={cn('font-mono-hbs font-semibold', sobrou >= 0 ? 'text-foreground' : 'text-tone-red-fg')} value={reais(Math.abs(sobrou))} />
      </p>
    </div>
  );
}
