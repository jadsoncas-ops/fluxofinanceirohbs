import { AlertTriangle, ShieldCheck, XCircle } from 'lucide-react';
import { Botao } from '@/components/hbs/Botao';
import type { ItemConferencia, OndeCorrigir } from '@/lib/producao/conferencia';
import { cn } from '@/lib/utils';

const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/** Conferência do que falta antes de gerar: uma lista só (erros primeiro), cada item com o atalho
 *  para onde se corrige. `rotuloDe` devolve o texto do botão de cada lugar, ou nada quando o
 *  conserto já está na própria tela. */
export function ConferenciaDocumento({ itens, rotuloDe, onCorrigir, className }: {
  itens: ItemConferencia[];
  rotuloDe: (onde: OndeCorrigir) => string | null;
  onCorrigir: (onde: OndeCorrigir) => void;
  className?: string;
}) {
  if (itens.length === 0) {
    return (
      <div className={cn('no-print rounded-[10px] px-4 py-3 text-[14px] bg-tone-green-bg text-tone-green-fg flex items-center gap-2 font-semibold', className)}>
        <ShieldCheck className="w-4 h-4" /> Conferência: nada falta para gerar este documento.
      </div>
    );
  }
  const erros = itens.filter(i => i.nivel === 'erro').length;
  const avisos = itens.length - erros;
  const titulo = [erros && plural(erros, 'erro a corrigir', 'erros a corrigir'), avisos && plural(avisos, 'ponto a conferir', 'pontos a conferir')].filter(Boolean).join(' e ');

  return (
    <section aria-label="Conferência do documento"
      className={cn('no-print rounded-[10px] border px-4 py-3 text-[14px] flex flex-col gap-2', erros ? 'bg-tone-red-bg border-tone-red-fg/20' : 'bg-tone-yellow-bg border-tone-yellow-fg/20', className)}>
      <div className={cn('flex items-center gap-2 font-semibold', erros ? 'text-tone-red-fg' : 'text-tone-yellow-fg')}>
        {erros ? <XCircle className="w-4 h-4 flex-none" /> : <AlertTriangle className="w-4 h-4 flex-none" />}
        Antes de gerar: {titulo}
      </div>
      <ul className="flex flex-col gap-1.5">
        {itens.map((i, n) => {
          // Um botão por lugar: só no primeiro item de cada um.
          const rotulo = itens.findIndex(x => x.onde === i.onde) === n ? rotuloDe(i.onde) : null;
          return (
            <li key={n} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pl-6 relative">
              <span className={cn('absolute left-2 top-[9px] w-1.5 h-1.5 rounded-full', i.nivel === 'erro' ? 'bg-tone-red-fg' : 'bg-tone-yellow-fg')} />
              <span className={cn('flex-[1_1_320px] min-w-0', i.nivel === 'erro' ? 'font-semibold text-foreground' : 'text-foreground/85')}>{i.texto}</span>
              {rotulo && <Botao pequeno onClick={() => onCorrigir(i.onde)}>{rotulo}</Botao>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
