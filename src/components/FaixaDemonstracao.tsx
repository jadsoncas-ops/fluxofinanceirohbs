import { emDemonstracao, sairDaDemonstracao } from '@/lib/demo/modo';

/** Aviso fixo no topo enquanto a demonstração está aberta: dados fictícios e nada é salvo. */
export function FaixaDemonstracao() {
  if (!emDemonstracao()) return null;
  return (
    <div className="no-print bg-gold text-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-1.5 text-[13px]">
      <span><strong className="font-semibold">Demonstração</strong> · escritório e clientes fictícios. Pode mexer à vontade: nada é salvo e tudo volta ao recarregar.</span>
      <button onClick={sairDaDemonstracao} className="font-semibold underline underline-offset-2 hover:no-underline">Sair da demonstração</button>
    </div>
  );
}
