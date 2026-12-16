import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Variante = 'primario' | 'secundario' | 'claro';

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-action text-action-foreground hover:bg-action-hover border border-action',
  secundario: 'bg-card text-foreground border border-input-border hover:border-text-2/50 hover:bg-bg-header',
  /** Principal sobre azul-marinho (faixas "Comece por aqui" e "Próximo passo"): verde-água da marca. */
  claro: 'bg-brand text-brand-ink hover:bg-brand/90 border border-brand',
};

/** Botão do HBS v2. O texto é sempre um verbo; no máximo um primário por bloco (seção 3). */
export const Botao = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; pequeno?: boolean }>(
  function Botao({ variante = 'secundario', pequeno, className, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        {...props}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-[10px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2',
          pequeno ? 'min-h-[34px] px-3 text-[13px] max-md:min-h-11' : 'min-h-10 px-4 text-[14px] max-md:min-h-12',
          VARIANTES[variante],
          className,
        )}
      />
    );
  },
);
