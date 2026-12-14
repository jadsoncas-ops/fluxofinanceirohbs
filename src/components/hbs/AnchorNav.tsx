import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface Ancora { id: string; label: string; contador?: string | number; alerta?: boolean }

/** Barra de atalhos que rola até as seções da mesma página (substitui as abas). Fica presa no
 *  topo ao rolar e marca a seção que está na tela. */
export function AnchorNav({ itens, className }: { itens: Ancora[]; className?: string }) {
  const [ativa, setAtiva] = useState(itens[0]?.id);

  useEffect(() => {
    const alvos = itens.map(i => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!alvos.length) return;
    const obs = new IntersectionObserver(entradas => {
      const visivel = entradas.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visivel) setAtiva(visivel.target.id);
    }, { rootMargin: '-90px 0px -60% 0px' });
    alvos.forEach(a => obs.observe(a));
    return () => obs.disconnect();
  }, [itens]);

  function ir(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setAtiva(id);
  }

  return (
    <nav aria-label="Seções da página" className={cn('sticky top-0 z-20 py-2 bg-background/95 backdrop-blur', className)}>
      <div className="flex gap-1 p-1 rounded-[10px] bg-[#E9EEF5] overflow-x-auto [scrollbar-width:none] w-fit max-w-full">
        {itens.map(i => (
          <button
            key={i.id}
            onClick={() => ir(i.id)}
            aria-current={ativa === i.id ? 'true' : undefined}
            className={cn(
              'flex-none min-h-9 max-md:min-h-11 px-3 rounded-[8px] text-[14px] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue',
              ativa === i.id ? 'bg-card text-foreground font-semibold shadow-sm' : 'text-foreground font-medium hover:bg-white/60',
            )}
          >
            {i.label}
            {i.contador !== undefined && (
              <span className={cn('text-[12px] font-mono-hbs', i.alerta ? 'text-tone-red-fg' : 'text-muted-foreground')}>{i.contador}</span>
            )}
          </button>
        ))}
      </div>
    </nav>
  );
}
