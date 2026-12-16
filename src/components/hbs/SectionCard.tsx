import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Cartão de seção do HBS v2: cabeçalho com título, contador e "Ver todos" (ou ações). */
export function SectionCard({ id, titulo, contador, verTodos, acoes, children, className, semPadding }: {
  id?: string;
  titulo: ReactNode;
  contador?: ReactNode;
  verTodos?: { to: string; label?: string };
  acoes?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Conteúdo encosta nas bordas (listas com divisórias próprias). */
  semPadding?: boolean;
}) {
  return (
    <section id={id} className={cn('bg-card border border-border rounded-[12px] scroll-mt-24', className)}>
      <div className="flex items-center gap-2.5 px-5 pt-4 pb-3">
        <h2 className="font-display text-[18px] font-bold text-foreground">{titulo}</h2>
        {contador !== undefined && contador !== null && (
          <span className="text-[12.5px] font-semibold text-muted-foreground bg-tone-gray-bg rounded-[6px] px-2 h-6 inline-flex items-center font-mono-hbs">{contador}</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {acoes}
          {verTodos && <Link to={verTodos.to} className="text-[13.5px] font-semibold text-action hover:underline">{verTodos.label || 'Ver todos'}</Link>}
        </div>
      </div>
      <div className={cn(!semPadding && 'px-5 pb-5')}>{children}</div>
    </section>
  );
}
