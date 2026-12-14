import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Lista de ações do HBS v2: linhas com divisória fina, cada uma com uma ação à direita. */
export function ActionList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('divide-y divide-divider', className)}>{children}</ul>;
}

/** Linha: título, linha de meta, chip e botão de ação à direita. */
export function ActionRow({ titulo, meta, chip, acao, icone, onClick, className }: {
  titulo: ReactNode;
  meta?: ReactNode;
  chip?: ReactNode;
  acao?: ReactNode;
  icone?: ReactNode;
  /** Clique na linha inteira (ex.: abrir o item). A ação à direita continua independente. */
  onClick?: () => void;
  className?: string;
}) {
  return (
    <li className={cn('flex items-center gap-3 px-5 py-3.5', onClick && 'cursor-pointer hover:bg-[#F8FAFC]', className)} onClick={onClick}>
      {icone && <span className="flex-none">{icone}</span>}
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-semibold text-foreground truncate">{titulo}</div>
        {meta && <div className="text-[13px] text-muted-foreground mt-0.5 truncate">{meta}</div>}
      </div>
      {chip && <span className="flex-none max-md:hidden">{chip}</span>}
      {acao && <span className="flex-none" onClick={e => e.stopPropagation()}>{acao}</span>}
    </li>
  );
}
