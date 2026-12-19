import { Outlet, useLocation } from 'react-router-dom';
import { BarraFinanceiro } from '@/components/financeiro/BarraFinanceiro';
import { useShell } from '@/hooks/use-shell';

/** Financeiro: as abas do topo (A receber, A pagar, Extrato) e o conteúdo da aba. A tela de
 *  A receber desenha a própria barra dentro do seu layout. */
export default function FinanceiroLayout() {
  const shell = useShell();
  const { pathname } = useLocation();
  // A tela principal (Hoje) desenha as próprias abas dentro do seu layout.
  if (pathname === '/caixa' || pathname === '/caixa/') return <Outlet context={shell} />;

  return (
    <div className="max-w-[1160px] mx-auto w-full flex flex-col gap-5 animate-hbs-in pb-14">
      <BarraFinanceiro />
      <Outlet context={shell} />
    </div>
  );
}
