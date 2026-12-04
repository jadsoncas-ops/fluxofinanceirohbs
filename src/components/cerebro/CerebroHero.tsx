import { BrainCircuit, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ShellContext } from '@/components/AppShell';
import { useCerebroChat } from '@/hooks/use-cerebro-chat';
import { CerebroConversationPanel } from '@/components/cerebro/CerebroConversationPanel';

export type CerebroAgente = {
  nome: string;
  cor: 'success' | 'accent' | 'warning' | 'primary';
  icon: LucideIcon;
  pedido: string;
  atividade: string;
  progresso: number;
};

const TONE: Record<CerebroAgente['cor'], string> = {
  success: 'bg-success', accent: 'bg-accent', warning: 'bg-warning', primary: 'bg-primary',
};

interface Props {
  shell: ShellContext;
  agentes: CerebroAgente[];
  saudacaoTexto: string;
  dataTexto: string;
  statusTitulo: string;
  statusTom: 'critical' | 'warning' | 'success';
  proximaAtencaoLabel: string;
}

/** O Cérebro HBS em destaque na Início — núcleo visual central, os 4 setores conectados com
 *  status ao vivo (mesmos dados já calculados em DashboardPage) e um chat embutido aqui mesmo:
 *  pedir algo não abre mais nenhum diálogo, a conversa já acontece na própria tela inicial. */
export function CerebroHero({ shell, agentes, saudacaoTexto, dataTexto, statusTitulo, statusTom, proximaAtencaoLabel }: Props) {
  const chat = useCerebroChat(shell);

  function pedirDoCard(pedido: string) {
    chat.resetConversa();
    void chat.enviarPedido(pedido, { reiniciar: true });
  }

  return (
    <div className="hbs-dashboard-card relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,hsl(var(--primary-hover)),hsl(var(--primary))_55%,hsl(var(--accent)))] text-primary-foreground px-4 py-4 sm:px-5 sm:py-5 shadow-lg shadow-primary/20 h-full flex flex-col lg:min-h-0">
      <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-black/10 blur-3xl pointer-events-none" />

      {/* Faixa compacta de status — "Atenção imediata" / "Próxima atenção" */}
      <div className="relative flex items-center gap-2 flex-none">
        <span className="flex items-center gap-1.5 text-[9.5px] uppercase tracking-[.1em] text-primary-foreground/65 font-semibold flex-none">
          <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> {saudacaoTexto}, Jádson
        </span>
        <div className="flex-1" />
        <div className="rounded-lg bg-black/15 border border-white/10 px-2.5 py-1 flex items-center gap-1.5 min-w-0">
          <span className={cn('w-1.5 h-1.5 rounded-full flex-none', statusTom === 'critical' ? 'bg-destructive' : statusTom === 'warning' ? 'bg-warning' : 'bg-success')} />
          <span className="text-[11px] font-semibold truncate">{statusTitulo}</span>
        </div>
        <div className="hidden sm:flex rounded-lg bg-white/10 px-2.5 py-1 items-center gap-1.5 min-w-0 max-w-[180px]">
          <span className="text-[9px] text-primary-foreground/65 uppercase tracking-wide flex-none">Próx.:</span>
          <span className="text-[11px] font-medium truncate">{proximaAtencaoLabel}</span>
        </div>
      </div>

      {/* Núcleo + 4 setores conectados */}
      <div className="relative mt-3 flex flex-col items-center flex-none">
        <div className="relative w-[60px] h-[60px] grid place-items-center">
          <div className="hbs-core-ring absolute inset-0 rounded-full border-2 border-dashed border-white/30" />
          <div className="hbs-core-halo absolute inset-[4px] rounded-full" />
          <div className="relative w-10 h-10 rounded-full bg-white text-primary grid place-items-center shadow-lg">
            <BrainCircuit className="w-5 h-5" />
          </div>
        </div>
        <span className="text-[9.5px] font-semibold text-primary-foreground/85 mt-1 tracking-wide uppercase">O Cérebro</span>

        <div className="flex justify-center mt-0.5">
          <div className="hbs-connector-line w-px h-2.5 bg-white/40" />
        </div>
        <div className="hbs-connector-line w-full max-w-md h-px bg-white/30" />
        <div className="grid grid-cols-2 w-full max-w-md h-2.5">
          {agentes.map((a) => <div key={a.nome} className="relative"><div className="hbs-connector-line absolute left-1/2 top-0 bottom-0 w-px bg-white/30 -translate-x-1/2" /></div>)}
        </div>

        <div className="grid grid-cols-2 gap-2 w-full max-w-md mt-0.5">
          {agentes.map(a => (
            <button
              key={a.nome}
              onClick={() => pedirDoCard(a.pedido)}
              className="rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm px-2.5 py-2 text-left hover:bg-white/15 hover:border-white/25 transition-all group"
            >
              <div className="flex items-center gap-1.5">
                <span className="hbs-agent-float w-7 h-7 rounded-lg grid place-items-center flex-none bg-white/20 group-hover:scale-105 transition-transform">
                  <a.icon className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="text-[10.5px] font-semibold truncate max-w-full">HBS {a.nome}</span>
                    <span className="flex items-center gap-1 text-[8px] font-semibold text-primary-foreground/80 flex-none">
                      <span className="w-1 h-1 rounded-full bg-success animate-pulse" /> Ativo
                    </span>
                  </span>
                  <span className="block text-[9px] text-primary-foreground/70 mt-0.5 truncate">{a.atividade}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 pt-1 border-t border-white/15">
                <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
                  <div className={cn('h-full rounded-full transition-all duration-700', TONE[a.cor])} style={{ width: `${a.progresso}%` }} />
                </div>
                <span className="font-mono-hbs text-[9px] text-primary-foreground/70 flex-none w-6 text-right">{a.progresso}%</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat embutido — pedir algo aqui mesmo, sem abrir diálogo nenhum. Rola internamente se a
          conversa crescer, sem empurrar o resto do hero (núcleo/status ficam sempre visíveis). */}
      <div className="relative mt-3 w-full flex-1 min-h-0 rounded-2xl bg-white dark:bg-card p-3 text-foreground shadow-xl overflow-y-auto">
        <CerebroConversationPanel chat={chat} placeholder="Peça algo ao Cérebro: preciso gerar uma proposta..." compact />
      </div>
    </div>
  );
}
