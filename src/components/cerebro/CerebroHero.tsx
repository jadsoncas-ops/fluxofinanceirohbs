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
    <div className="hbs-dashboard-card relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,hsl(var(--primary-hover)),hsl(var(--primary))_55%,hsl(var(--accent)))] text-primary-foreground px-5 py-6 sm:px-8 sm:py-7 shadow-lg shadow-primary/20 flex-none">
      <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-black/10 blur-3xl pointer-events-none" />

      {/* Faixa de status */}
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.14em] text-primary-foreground/65 font-semibold">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" /> Cérebro HBS — ativo 24h
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight mt-1">{saudacaoTexto}, Jádson.</h1>
          <p className="text-[12px] text-primary-foreground/75 mt-1 max-w-[440px]">Peça algo em linguagem natural — o Cérebro entende, cruza com os dados reais e só executa com sua confirmação.</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2.5 sm:justify-end">
          <div className="rounded-xl bg-black/15 border border-white/10 px-3.5 py-2.5 min-w-[145px]">
            <div className="text-[10px] text-primary-foreground/65 uppercase tracking-wide">Status da operação</div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold mt-1">
              <span className={cn('w-2 h-2 rounded-full', statusTom === 'critical' ? 'bg-destructive' : statusTom === 'warning' ? 'bg-warning' : 'bg-success')} />
              {statusTitulo}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5 min-w-[145px] max-w-[220px]">
            <div className="text-[10px] text-primary-foreground/65 uppercase tracking-wide">Próxima atenção</div>
            <div className="text-[11.5px] font-medium mt-1 truncate">{proximaAtencaoLabel}</div>
          </div>
          <span className="hidden xl:block text-[10px] text-primary-foreground/60 font-mono-hbs whitespace-nowrap">{dataTexto}</span>
        </div>
      </div>

      {/* Núcleo + 4 setores conectados */}
      <div className="relative mt-7 flex flex-col items-center">
        <div className="relative w-[84px] h-[84px] grid place-items-center">
          <div className="hbs-core-ring absolute inset-0 rounded-full border-2 border-dashed border-white/30" />
          <div className="hbs-core-halo absolute inset-[6px] rounded-full" />
          <div className="relative w-14 h-14 rounded-full bg-white text-primary grid place-items-center shadow-lg">
            <BrainCircuit className="w-7 h-7" />
          </div>
        </div>
        <span className="text-[10.5px] font-semibold text-primary-foreground/85 mt-2 tracking-wide uppercase">O Cérebro</span>

        <div className="hidden md:flex w-full max-w-3xl justify-center mt-1">
          <div className="hbs-connector-line w-px h-4 bg-white/40" />
        </div>
        <div className="hidden md:block hbs-connector-line w-full max-w-3xl h-px bg-white/30" />
        <div className="hidden md:grid w-full max-w-3xl grid-cols-4 h-3">
          {agentes.map((a) => <div key={a.nome} className="relative"><div className="hbs-connector-line absolute left-1/2 top-0 bottom-0 w-px bg-white/30 -translate-x-1/2" /></div>)}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 w-full max-w-3xl mt-1">
          {agentes.map(a => (
            <button
              key={a.nome}
              onClick={() => pedirDoCard(a.pedido)}
              className="rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm px-3 py-2.5 text-left hover:bg-white/15 hover:border-white/25 transition-all group"
            >
              <div className="flex items-center gap-2">
                <span className="hbs-agent-float w-8 h-8 rounded-lg grid place-items-center flex-none bg-white/20 group-hover:scale-105 transition-transform">
                  <a.icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="text-[11px] font-semibold truncate max-w-full">HBS {a.nome}</span>
                    <span className="flex items-center gap-1 text-[8.5px] font-semibold text-primary-foreground/80 flex-none">
                      <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Ativo
                    </span>
                  </span>
                  <span className="block text-[9.5px] text-primary-foreground/70 mt-0.5 truncate">{a.atividade}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5 pt-1.5 border-t border-white/15">
                <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
                  <div className={cn('h-full rounded-full transition-all duration-700', TONE[a.cor])} style={{ width: `${a.progresso}%` }} />
                </div>
                <span className="font-mono-hbs text-[9.5px] text-primary-foreground/70 flex-none w-6 text-right">{a.progresso}%</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat embutido — pedir algo aqui mesmo, sem abrir diálogo nenhum */}
      <div className="relative mt-5 max-w-3xl mx-auto w-full rounded-2xl bg-white dark:bg-card p-3 sm:p-4 text-foreground shadow-xl">
        <CerebroConversationPanel chat={chat} placeholder="Peça algo ao Cérebro: preciso gerar uma proposta..." compact={false} />
      </div>
    </div>
  );
}
