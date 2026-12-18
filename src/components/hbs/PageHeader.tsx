import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface Trilha { label: string; to?: string }

/** Faixa do cabeçalho de página (identidade visual): fundo --bg-header com grade de planta clara e
 *  borda inferior, encostada nas bordas da área de conteúdo do AppShell. */
export const FAIXA_CABECALHO = 'faixa-cabecalho pt-6 pb-6 lg:pt-8 lg:pb-7 bg-bg-header grade-clara border-b border-border';

/** Rótulo acima do título (seção / trilha), em mono na cor de ação. */
export const ROTULO_CABECALHO = 'font-mono-hbs text-[12px] uppercase tracking-[.12em] text-action';
/** Título de página em Plus Jakarta. */
export const TITULO_CABECALHO = 'font-display text-[24px] sm:text-[28px] md:text-[32px] leading-[1.15] font-extrabold -tracking-[.025em] text-foreground';

/** Data do cabeçalho em mono: "TER · 15 DEZ 2026". */
export function dataCabecalho(d = new Date()): string {
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').slice(0, 3);
  const mes = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').slice(0, 3);
  return `${sem} · ${String(d.getDate()).padStart(2, '0')} ${mes} ${d.getFullYear()}`.toUpperCase();
}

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

/** Topo de página padrão (o mesmo do Financeiro e do Início): faixa com grade clara, rótulo pequeno,
 *  título grande, uma frase de contexto e as ações à direita. Use este em toda página de lista. */
export function CabecalhoPagina({ rotulo, titulo, contexto, acoes, children }: {
  rotulo?: ReactNode;
  titulo: ReactNode;
  contexto?: ReactNode;
  acoes?: ReactNode;
  /** Linha extra abaixo do contexto (resumo em números, por exemplo). */
  children?: ReactNode;
}) {
  return (
    <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
      <div className="flex flex-col gap-1.5 min-w-0">
        {rotulo && <span className={ROTULO_CABECALHO}>{rotulo}</span>}
        <h1 className={TITULO_CABECALHO}>{titulo}</h1>
        {contexto && <p className="text-[15px] text-muted-foreground">{contexto}</p>}
        {children}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}
