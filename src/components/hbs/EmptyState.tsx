import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Estado vazio do HBS v2: uma frase do que é a lista e um botão para criar (seção 4). */
export function EmptyState({ texto, acao, className }: { texto: ReactNode; acao?: ReactNode; className?: string }) {
  return (
    <div className={cn('px-5 py-8 text-center flex flex-col items-center gap-3', className)}>
      <p className="text-[14px] text-muted-foreground max-w-[420px]">{texto}</p>
      {acao}
    </div>
  );
}
