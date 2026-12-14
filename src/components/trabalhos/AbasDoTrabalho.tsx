import { ArrowRight, CheckCircle2, LayoutList, FileText, ScrollText, ListTodo, Wallet, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AbaTrabalho = 'resumo' | 'documentos' | 'cartorio' | 'tarefas' | 'financeiro';

export const ABAS_TRABALHO: { id: AbaTrabalho; label: string; icon: LucideIcon }[] = [
  { id: 'resumo', label: 'Resumo', icon: LayoutList },
  { id: 'documentos', label: 'Documentos', icon: FileText },
  { id: 'cartorio', label: 'Cartório', icon: ScrollText },
  { id: 'tarefas', label: 'Tarefas', icon: ListTodo },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet },
];

/** Número ao lado do nome da aba; `alerta` pinta de vermelho (algo vencido ou cobrando ação). */
export type ContagemAbas = Partial<Record<AbaTrabalho, { texto: string; alerta?: boolean }>>;

/** As abas da tela do trabalho — a aba fica no endereço (?aba=…), então voltar/atualizar mantém. */
export function AbasDoTrabalho({ aba, onChange, contagem }: { aba: AbaTrabalho; onChange: (a: AbaTrabalho) => void; contagem: ContagemAbas }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-border overflow-x-auto -mb-1">
      {ABAS_TRABALHO.map(a => {
        const ativa = a.id === aba;
        const c = contagem[a.id];
        return (
          <button
            key={a.id}
            role="tab"
            aria-selected={ativa}
            onClick={() => onChange(a.id)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-[9px] text-[13px] font-medium -mb-px border-b-2 whitespace-nowrap transition-colors',
              ativa ? 'text-foreground border-foreground' : 'text-muted-foreground border-transparent hover:text-foreground',
            )}
          >
            <a.icon className="w-3.5 h-3.5 opacity-80" strokeWidth={1.75} />
            {a.label}
            {c && (
              <span className={cn('text-[10.5px] font-mono-hbs px-1.5 py-px rounded', c.alerta ? 'bg-destructive/10 text-destructive' : 'bg-surface-2 text-mute-2')}>
                {c.texto}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface PassoTrabalho {
  texto: string;
  detalhe?: string;
  urgente?: boolean;
  acao: { rotulo: string; onClick: () => void };
}

/** "O que fazer agora" neste trabalho — junta o que está pendente nas outras abas. */
export function ProximosPassos({ itens }: { itens: PassoTrabalho[] }) {
  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-[18px] py-[14px] border-b border-3 text-[13.5px] font-semibold">Próximos passos</div>
      {itens.length === 0 ? (
        <div className="px-[18px] py-5 flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
          <CheckCircle2 className="w-4 h-4 text-success" /> Nada pendente neste trabalho.
        </div>
      ) : (
        <ul>
          {itens.map((p, i) => (
            <li key={i} className="flex items-center gap-3 px-[18px] py-3 border-t border-3 first:border-t-0">
              <span className={cn('w-2 h-2 rounded-full flex-none', p.urgente ? 'bg-destructive' : 'bg-warning')} />
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium leading-tight">{p.texto}</div>
                {p.detalhe && <div className={cn('text-[11px] mt-0.5', p.urgente ? 'text-destructive' : 'text-mute-2')}>{p.detalhe}</div>}
              </div>
              <button onClick={p.acao.onClick} className="flex-none h-8 px-3 rounded-lg border-2 text-[12px] font-medium flex items-center gap-1.5 hover:border-hover">
                {p.acao.rotulo} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
