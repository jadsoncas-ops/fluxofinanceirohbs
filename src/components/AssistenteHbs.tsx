import { useEffect, useState } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { ShellContext } from '@/components/AppShell';
import { useCerebroChat } from '@/hooks/use-cerebro-chat';
import { CerebroConversationPanel } from '@/components/cerebro/CerebroConversationPanel';

export function AssistenteHbs({ shell }: { shell: ShellContext }) {
  const [open, setOpen] = useState(false);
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
        <button className="h-[34px] px-3 rounded-lg border-2 bg-card text-[12px] font-medium text-muted-foreground hover:border-accent hover:text-accent transition-colors flex items-center gap-1.5" title="Abrir o Assistente">
          <Sparkles className="w-3.5 h-3.5" /> Assistente
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 rounded-2xl bg-accent-soft border border-accent/20 p-4">
            <span className="w-11 h-11 rounded-xl bg-accent text-accent-foreground grid place-items-center"><Bot className="w-6 h-6" /></span>
            <div><DialogTitle className="text-lg">O que você precisa resolver?</DialogTitle><p className="text-[12px] text-muted-foreground mt-1">Digite uma solicitação. O Assistente identifica a área e conduz o próximo passo.</p></div>
          </div>
        </DialogHeader>
        <div className="space-y-3">
          <CerebroConversationPanel chat={chat} onAntesDeAbrir={() => setOpen(false)} compact />
          <div className="text-[10.5px] uppercase tracking-[.08em] font-semibold text-mute-2">Sugestões rápidas</div>
          <div className="flex flex-wrap gap-2">
            {['O que está atrasado?', 'Gerar cobranças vencidas', 'Criar uma proposta', 'Priorizar minha semana'].map(sugestao => (
              <button key={sugestao} onClick={() => { chat.resetConversa(); void chat.enviarPedido(sugestao, { reiniciar: true }); }} className="rounded-lg border border-border bg-card px-3 py-2 text-[11.5px] text-muted-foreground hover:border-accent hover:text-accent transition-colors">
                {sugestao}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-surface-2 p-3 text-[11.5px] text-mute-2 flex items-start gap-2"><Sparkles className="w-4 h-4 text-accent flex-none" /> O Assistente cruza clientes, serviços, documentos e financeiro. Nada é gravado sem sua confirmação.</div>
      </DialogContent>
    </Dialog>
  );
}
