import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Faixa azul-marinho do HBS v2: rótulo ("Comece por aqui" / "Próximo passo"), frase, detalhe e
 *  um botão primário. */
export function NextStepBanner({ rotulo = 'Próximo passo', frase, detalhe, acao, className }: {
  rotulo?: string;
  frase: ReactNode;
  detalhe?: ReactNode;
  acao?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grade-escura text-white rounded-[14px] p-5 flex flex-col gap-2', className)}>
      <div className="font-mono-hbs text-[12px] font-semibold uppercase tracking-[.1em] text-brand">{rotulo}</div>
      <div className="font-display text-[19px] font-bold leading-snug">{frase}</div>
      {detalhe && <div className="text-[13.5px] text-menu-text">{detalhe}</div>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
