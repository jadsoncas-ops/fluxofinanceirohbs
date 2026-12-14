import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Variante = 'primario' | 'secundario' | 'claro';

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-blue text-white hover:bg-blue-hover border border-blue',
  secundario: 'bg-card text-foreground border border-[#CDD5E0] hover:border-[#9AA8BC] hover:bg-[#F8FAFC]',
  /** Sobre fundo azul-marinho (faixa de Próximo passo). */
  claro: 'bg-white text-navy hover:bg-white/90 border border-white',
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
          'inline-flex items-center justify-center gap-1.5 rounded-[9px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2',
          pequeno ? 'min-h-[34px] px-3 text-[13px] max-md:min-h-11' : 'min-h-10 px-4 text-[14px] max-md:min-h-11',
          VARIANTES[variante],
          className,
        )}
      />
    );
  },
);
