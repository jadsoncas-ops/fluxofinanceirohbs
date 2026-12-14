import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Painel lateral do HBS v2 (especificação, seção 4): 840 px sobre a página com fundo escurecido;
 * no celular ocupa a tela inteira. Cabeçalho com rótulo, título, frase e passos clicáveis;
 * corpo com rolagem; rodapé fixo com as ações.
 */
export function SideDrawer({ open, onClose, rotulo, titulo, descricao, passos, passoAtual, onPasso, rodape, largura = 840, children }: {
  open: boolean;
  onClose: () => void;
  rotulo?: string;
  titulo: ReactNode;
  descricao?: ReactNode;
  passos?: readonly string[];
  passoAtual?: number;
  /** Clique num passo já visitado. */
  onPasso?: (i: number) => void;
  rodape?: ReactNode;
  largura?: number;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={v => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0F1B2D]/45 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          style={{ maxWidth: largura }}
          className="fixed inset-y-0 right-0 z-50 w-full bg-background shadow-[0_0_40px_rgba(15,27,45,.25)] flex flex-col outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right duration-200"
        >
          <header className="bg-card border-b border-border px-6 md:px-8 pt-5 pb-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                {rotulo && <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">{rotulo}</span>}
                <DialogPrimitive.Title className="text-[24px] leading-tight font-bold -tracking-[.01em] text-foreground">{titulo}</DialogPrimitive.Title>
                {descricao
                  ? <DialogPrimitive.Description className="text-[14.5px] text-muted-foreground">{descricao}</DialogPrimitive.Description>
                  : <DialogPrimitive.Description className="sr-only">{typeof titulo === 'string' ? titulo : 'Painel'}</DialogPrimitive.Description>}
              </div>
              <DialogPrimitive.Close className="w-10 h-10 grid place-items-center rounded-[9px] text-muted-foreground hover:bg-[#E9EEF5] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue flex-none" aria-label="Fechar">
                <X className="w-5 h-5" />
              </DialogPrimitive.Close>
            </div>
            {passos && passos.length > 0 && (
              <ol className="flex flex-wrap gap-1 p-1 rounded-[10px] bg-[#E9EEF5]" aria-label="Passos">
                {passos.map((p, i) => {
                  const atual = i === passoAtual;
                  const feito = passoAtual !== undefined && i < passoAtual;
                  return (
                    <li key={p} className="flex-1 min-w-[110px]">
                      <button
                        type="button"
                        disabled={!feito || !onPasso}
                        onClick={() => onPasso?.(i)}
                        aria-current={atual ? 'step' : undefined}
                        className={cn('w-full min-h-9 px-3 rounded-[8px] text-[14px] inline-flex items-center gap-2 transition-colors',
                          atual ? 'bg-card text-foreground font-semibold shadow-sm' : feito ? 'text-foreground font-medium hover:bg-white/60' : 'text-muted-foreground font-medium')}
                      >
                        <span className={cn('w-[22px] h-[22px] rounded-full grid place-items-center text-[12px] font-bold flex-none',
                          feito ? 'bg-[#12B76A] text-white' : atual ? 'bg-blue text-white' : 'bg-white text-muted-foreground border border-[#CDD5E0]')}>
                          {feito ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : i + 1}
                        </span>
                        {p}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </header>
          <div className="flex-1 overflow-y-auto px-6 md:px-8 py-6">{children}</div>
          {rodape && <footer className="bg-card border-t border-border px-6 md:px-8 py-4 flex flex-wrap items-center justify-between gap-3">{rodape}</footer>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Campo de formulário do HBS v2: rótulo, dica e o controle. */
export function Campo({ rotulo, dica, obrigatorio, children, className }: { rotulo: string; dica?: ReactNode; obrigatorio?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5 min-w-0', className)}>
      <span className="text-[14px] font-semibold text-foreground">{rotulo}{obrigatorio && <span className="text-tone-red-fg"> *</span>}</span>
      {children}
      {dica && <span className="text-[13px] text-muted-foreground">{dica}</span>}
    </label>
  );
}

/** Classe dos campos de texto/data/seleção no padrão dos moldes. */
export const CAMPO = 'w-full min-h-11 px-3.5 rounded-[10px] border border-[#CDD5E0] bg-card text-[15px] text-foreground placeholder:text-[#9AA8BC] outline-none focus:border-blue focus:ring-2 focus:ring-blue/25 disabled:opacity-60';

/** Bloco de seção dentro do painel. */
export function BlocoPainel({ titulo, descricao, children, className }: { titulo?: string; descricao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('bg-card border border-border rounded-[14px] p-5 flex flex-col gap-4', className)}>
      {(titulo || descricao) && (
        <div className="flex flex-col gap-0.5">
          {titulo && <h3 className="text-[17px] font-bold text-foreground">{titulo}</h3>}
          {descricao && <p className="text-[14px] text-muted-foreground">{descricao}</p>}
        </div>
      )}
      {children}
    </section>
  );
}
