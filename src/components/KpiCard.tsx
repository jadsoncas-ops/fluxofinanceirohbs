import { type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ValorMonetario } from '@/components/ValorMonetario';
import { cn } from '@/lib/utils';

export type KpiTone = 'default' | 'success' | 'destructive' | 'warning' | 'accent';

const TONE_TEXT: Record<KpiTone, string> = {
  default: 'text-foreground',
  success: 'text-tone-green-fg',
  destructive: 'text-tone-red-fg',
  warning: 'text-tone-yellow-fg',
  accent: 'text-action',
};

const SIZE_STYLE = {
  hero: { pad: 'px-5 py-[18px]', label: 'text-[13px]', value: 'text-[30px] mt-1.5' },
  default: { pad: 'px-5 py-[18px]', label: 'text-[13px]', value: 'text-[20px] mt-1.5' },
  // Responsivo: telas que empilham em 1 coluna (grid-cols-1 sm:...) nunca precisariam disso, mas
  // quem usa grid fixo (ex.: grid-cols-3 sem breakpoint) depende do valor encolher em mobile pra
  // não truncar — mesmo ajuste que "default"/"hero" não precisam porque têm mais espaço.
  compact: { pad: 'px-3 sm:px-5 py-3.5', label: 'text-[13px]', value: 'text-[15px] sm:text-[16px] mt-1' },
} as const;

interface Props {
  label: string;
  /** Já formatado (ex. "R$ 1.234,56") — o card cuida de aplicar o modo privacidade. */
  value: string;
  size?: keyof typeof SIZE_STYLE;
  tone?: KpiTone;
  subtext?: ReactNode;
  info?: string;
  onClick?: () => void;
  /** Mantido por compatibilidade; o cartão clicável já mostra o realce ao passar o mouse. */
  active?: boolean;
  className?: string;
  /** Destaque sólido terracota (bg-primary, texto branco) — reproduz o card de maior hierarquia
   *  da referência visual HBS 2.0 (Dashboard, Fase "reabertura visual"). Aditivo: quando ausente
   *  o card renderiza exatamente como antes; `tone`/`active` são ignorados quando true. */
  highlight?: boolean;
}

/** Cartão de número (rótulo + valor): usado no Resumo, A pagar, Movimentações, Contas, Parceiros,
 *  Trabalhos e Avaliações. Segue o padrão novo: rótulo em frase de 13 px, valor em negrito e as
 *  cores de tom da identidade (verde, vermelho, amarelo, azul de ação). */
export function KpiCard({ label, value, size = 'default', tone = 'default', subtext, info, onClick, className, highlight }: Props) {
  const s = SIZE_STYLE[size];
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={cn(
        'min-w-0 text-left',
        highlight ? 'bg-gold' : 'bg-card',
        onClick && (highlight ? 'hover:bg-gold-hover transition-colors' : 'hover:bg-bg-header transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action'),
        s.pad,
        className
      )}
    >
      <div className="flex items-center gap-1 min-w-0">
        <div className={cn('truncate font-semibold', s.label, highlight ? 'text-gold-foreground/75' : 'text-muted-foreground')}>{label}</div>
        {info && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild><Info className={cn('w-4 h-4 flex-none cursor-help', highlight ? 'text-gold-foreground/60' : 'text-mute-3')} /></TooltipTrigger>
            <TooltipContent className="max-w-[260px] text-[12.5px]">{info}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className={cn('font-mono-hbs font-bold truncate', s.value, highlight ? 'text-gold-foreground' : TONE_TEXT[tone])}>
        <ValorMonetario value={value} />
      </div>
      {subtext && <div className={cn('text-[13px] mt-0.5', highlight ? 'text-gold-foreground/70' : 'text-muted-foreground')}>{subtext}</div>}
    </Comp>
  );
}
