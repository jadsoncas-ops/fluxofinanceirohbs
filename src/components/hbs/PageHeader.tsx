import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface Trilha { label: string; to?: string }

/** Cabeçalho de página do HBS v2: trilha pequena, título, frase de contexto e ações à direita. */
export function PageHeader({ trilha, titulo, contexto, chips, meta, acoes, className }: {
  trilha?: Trilha[];
  titulo: ReactNode;
  contexto?: ReactNode;
  /** Chips de status ao lado do título. */
  chips?: ReactNode;
  /** Linha de dados abaixo do contexto (cliente, imóvel, prazo…). */
  meta?: ReactNode;
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-start gap-4', className)}>
      <div className="min-w-0 flex-1">
        {trilha && trilha.length > 0 && (
          <nav aria-label="Trilha" className="text-[12px] font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
            {trilha.map((t, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden>/</span>}
                {t.to ? <Link to={t.to} className="hover:text-foreground hover:underline">{t.label}</Link> : <span className="text-foreground">{t.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[26px] md:text-[28px] leading-tight font-bold -tracking-[.02em] text-foreground">{titulo}</h1>
          {chips}
        </div>
        {contexto && <p className="text-[14.5px] text-muted-foreground mt-1">{contexto}</p>}
        {meta && <div className="text-[13.5px] text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{meta}</div>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2 flex-none">{acoes}</div>}
    </header>
  );
}
