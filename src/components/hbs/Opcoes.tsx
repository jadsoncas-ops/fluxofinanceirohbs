import { cn } from '@/lib/utils';

/** Escolha entre poucas opções, todas à vista (em vez de uma lista que precisa abrir). */
export function Opcoes<T extends string>({ valor, opcoes, onChange, rotulo }: {
  valor: T;
  opcoes: readonly { valor: T; texto: string }[];
  onChange: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex flex-wrap gap-1 p-1 rounded-[10px] bg-muted">
      {opcoes.map(o => {
        const on = o.valor === valor;
        return (
          <button key={o.valor} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.valor)}
            className={cn('flex-1 min-w-[90px] min-h-9 max-md:min-h-11 px-3 rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue',
              on ? 'bg-card text-foreground font-semibold shadow-sm' : 'text-muted-foreground font-medium hover:bg-white/60')}>
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
