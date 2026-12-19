import { useState } from 'react';
import { Check } from 'lucide-react';
import { Botao } from '@/components/hbs/Botao';
import type { IdPasso, Passo } from '@/lib/primeirosPassos';
import { cn } from '@/lib/utils';

export const CHAVE_PASSOS_OCULTO = 'croquio:primeiros-passos-oculto';

/** Primeiros passos no Início: conduz o escritório novo até o primeiro documento gerado e a
 *  primeira cobrança. Cada passo se marca sozinho; some quando tudo está feito (ou se a pessoa
 *  esconder). Não abre tela nova: cada botão leva à tela que já resolve aquilo. */
export function PrimeirosPassos({ passos, onPasso, onEsconder, principal }: {
  passos: Passo[]; onPasso: (id: IdPasso) => void; onEsconder: () => void; principal: boolean;
}) {
  const feitos = passos.filter(p => p.feito).length;
  const proximo = passos.find(p => !p.feito);
  if (!proximo) return null;
  const numero = passos.indexOf(proximo) + 1;

  return (
    <section className="bg-card border border-border rounded-[14px] overflow-hidden" aria-label="Primeiros passos">
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-[18px] font-bold">Primeiros passos</h2>
          <p className="text-[14px] text-muted-foreground">Em uns 10 minutos você gera o primeiro documento com os dados do seu escritório.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[14px] font-semibold font-mono-hbs">{feitos} de {passos.length}</span>
          <button onClick={onEsconder} className="min-h-8 text-[13px] text-muted-foreground hover:text-foreground">Esconder</button>
        </div>
      </div>

      <div className="mx-6 mt-4 h-1.5 rounded-full bg-bar-track overflow-hidden" role="progressbar" aria-valuenow={feitos} aria-valuemin={0} aria-valuemax={passos.length} aria-label="Passos concluídos">
        <div className="h-full bg-action rounded-full transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} />
      </div>

      <ol className="flex flex-wrap gap-2 px-6 py-4">
        {passos.map((p, i) => {
          const atual = p.id === proximo.id;
          return (
            <li key={p.id}>
              <button onClick={() => onPasso(p.id)} aria-current={atual ? 'step' : undefined}
                className={cn('min-h-11 flex items-center gap-2 rounded-[10px] border pl-2.5 pr-3.5 py-2 text-left text-[14px] transition-colors',
                  atual ? 'border-action bg-accent-soft font-semibold' : 'border-border hover:bg-bg-header',
                  p.feito && 'text-muted-foreground')}>
                <span className={cn('flex-none w-6 h-6 rounded-full grid place-items-center text-[12px] font-bold font-mono-hbs',
                  p.feito ? 'bg-tone-green-bg text-tone-green-fg' : atual ? 'bg-action text-white' : 'bg-bg-header text-muted-foreground')}>
                  {p.feito ? <Check className="w-3.5 h-3.5" aria-label="feito" /> : i + 1}
                </span>
                <span className="whitespace-nowrap" title={p.titulo}>{p.curto}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-divider bg-bg-header">
        <div className="flex flex-col gap-0.5 min-w-0 flex-[1_1_320px]">
          <span className="text-[13px] font-semibold text-action">Próximo passo · {numero} de {passos.length}</span>
          <span className="text-[15px] font-semibold">{proximo.titulo}</span>
          <span className="text-[14px] text-muted-foreground">{proximo.porque}</span>
        </div>
        <Botao variante={principal ? 'primario' : 'secundario'} onClick={() => onPasso(proximo.id)}>{proximo.botao}</Botao>
      </div>
    </section>
  );
}
