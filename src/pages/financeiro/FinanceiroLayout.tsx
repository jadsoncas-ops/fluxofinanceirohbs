import { Outlet, useLocation } from 'react-router-dom';
import { SubTabs, Segmentos } from '@/components/SubTabs';
import { useShell } from '@/hooks/use-shell';
import { FINANCEIRO_TABS, FINANCEIRO_SEGMENTOS } from '@/lib/navigation';

/** A sidebar agora tem um único item "Financeiro" (/caixa) — as 6 sub-telas viraram abas aqui
 *  dentro, visíveis em qualquer tamanho de tela (antes só apareciam no mobile, porque a sidebar
 *  desktop listava as 6 direto). */
export default function FinanceiroLayout() {
  const shell = useShell();
  const { pathname } = useLocation();
  // A tela principal do Financeiro (molde v2) não mostra as abas antigas: elas ficam em Relatórios.
  if (pathname === '/caixa' || pathname === '/caixa/') return <Outlet context={shell} />;

  return (
    <div className="flex flex-col gap-[18px] animate-hbs-in pb-10">
      <SubTabs items={FINANCEIRO_TABS} />
      <Segmentos grupos={FINANCEIRO_SEGMENTOS} />
      <Outlet context={shell} />
    </div>
  );
}
