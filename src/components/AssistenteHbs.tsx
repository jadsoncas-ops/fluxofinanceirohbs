import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, BotMessageSquare, Cpu, Sparkles, Wallet, Handshake, CalendarDays, Layers, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { ShellContext } from '@/components/AppShell';
import { useCerebroChat } from '@/hooks/use-cerebro-chat';
import { CerebroConversationPanel } from '@/components/cerebro/CerebroConversationPanel';

const AGENTES = [
  { nome: 'HBS Financeiro', descricao: 'Entradas, saídas, cobranças e caixa.', icon: Wallet, robo: Bot, cor: 'text-success bg-success-soft', rota: '/caixa' },
  { nome: 'HBS Comercial', descricao: 'Propostas, retornos e oportunidades.', icon: Handshake, robo: BotMessageSquare, cor: 'text-accent bg-accent-soft', rota: '/comercial' },
  { nome: 'HBS Operacional', descricao: 'Trabalhos parados e próximas etapas.', icon: Layers, robo: Cpu, cor: 'text-warning bg-warning-soft', rota: '/trabalhos' },
  { nome: 'HBS Agenda', descricao: 'O que precisa ser feito hoje.', icon: CalendarDays, robo: Sparkles, cor: 'text-primary bg-primary/10', rota: '/tarefas' },
];

export function AssistenteHbs({ shell }: { shell: ShellContext }) {
  const [open, setOpen] = useState(false);
  const [mostrarGuia, setMostrarGuia] = useState(false);
  const navigate = useNavigate();
  const chat = useCerebroChat(shell);

  useEffect(() => {
    function abrirComPedido(event: Event) {
      const pedidoInicial = (event as CustomEvent<string>).detail;
      if (!pedidoInicial) return;
      chat.resetConversa();
      setOpen(true);
      void chat.enviarPedido(pedidoInicial, { reiniciar: true });
    }
    window.addEventListener('hbs:assistente', abrirComPedido);
    return () => window.removeEventListener('hbs:assistente', abrirComPedido);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog open={open} onOpenChange={v => { if (v) chat.resetConversa(); setOpen(v); }}>
      <DialogTrigger asChild>
        <button className="h-[34px] px-3 rounded-lg border-2 bg-card text-[12px] font-medium text-muted-foreground hover:border-accent hover:text-accent transition-colors flex items-center gap-1.5" title="Abrir Assistente HBS">
          <Sparkles className="w-3.5 h-3.5" /> Assistente HBS
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 rounded-2xl bg-accent-soft border border-accent/20 p-4">
            <span className="w-11 h-11 rounded-xl bg-accent text-accent-foreground grid place-items-center"><Bot className="w-6 h-6" /></span>
            <div><DialogTitle className="text-lg">Assistente HBS</DialogTitle><p className="text-[12px] text-muted-foreground mt-1">Escolha uma área para organizar a empresa com você.</p></div>
          </div>
        </DialogHeader>
        <div className="space-y-3">
          <CerebroConversationPanel chat={chat} onAntesDeAbrir={() => setOpen(false)} compact />
          <div className="text-[10.5px] uppercase tracking-[.08em] font-semibold text-mute-2">Ou escolha um funcionário</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {AGENTES.map(({ nome, descricao, icon: Icon, robo: Robo, cor, rota }) => (
              <button key={nome} onClick={() => { setOpen(false); navigate(rota); }} className="text-left p-3.5 rounded-xl border-2 border-border bg-card hover:border-accent/50 hover:shadow-card-hover transition-all group">
                <div className="flex items-center justify-between"><span className={`hbs-agent-float w-10 h-10 rounded-xl grid place-items-center ${cor}`}><Robo className="w-5 h-5" /></span><span className="w-7 h-7 rounded-lg bg-surface-2 grid place-items-center"><Icon className="w-3.5 h-3.5 text-mute-2" /></span><ArrowRight className="w-3.5 h-3.5 text-mute-3 group-hover:text-accent transition-colors" /></div>
                <div className="text-[13px] font-semibold mt-3">{nome}</div><div className="text-[11.5px] text-muted-foreground mt-1 leading-[1.4]">{descricao}</div>
              </button>
            ))}
          </div>
          <button onClick={() => setMostrarGuia(value => !value)} className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-[11.5px] font-medium text-muted-foreground hover:border-accent hover:text-accent transition-colors">
            {mostrarGuia ? 'Ocultar guia rápido' : 'Como usar o HBS em 4 passos?'}
          </button>
          {mostrarGuia && <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3">
            {[
              ['1', 'Cadastre o cliente', 'Comece pelo nome e adicione proprietários ou responsáveis.'],
              ['2', 'Abra o trabalho', 'Vincule o serviço ao cliente e acompanhe o fluxo.'],
              ['3', 'Gere documentos', 'Escolha um modelo na Biblioteca HBS e revise antes de gerar.'],
              ['4', 'Controle o caixa', 'Registre o que entrou, o que saiu e veja os próximos vencimentos.'],
            ].map(([numero, titulo, descricao]) => <div key={numero} className="flex gap-2.5 rounded-lg bg-card p-2.5 border border-border">
              <span className="w-5 h-5 shrink-0 rounded-full bg-accent text-accent-foreground grid place-items-center text-[10px] font-bold">{numero}</span>
              <div><div className="text-[11.5px] font-semibold">{titulo}</div><div className="text-[10.5px] text-muted-foreground mt-0.5 leading-[1.35]">{descricao}</div></div>
            </div>)}
          </div>}
        </div>
        <div className="rounded-xl bg-surface-2 p-3 text-[11.5px] text-mute-2 flex items-start gap-2"><Sparkles className="w-4 h-4 text-accent flex-none" /> Para proposta, entrada, saída, trabalho ou tarefa, o Cérebro já cruza com os clientes reais, guia o cadastro se for alguém novo e te entrega um rascunho pronto pra revisar. Nada é gravado sem a sua confirmação final no formulário.</div>
      </DialogContent>
    </Dialog>
  );
}
