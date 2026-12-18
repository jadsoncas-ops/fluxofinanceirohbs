import { ArrowRight, Mic, MicOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { CerebroChat } from '@/hooks/use-cerebro-chat';

const TITULO_RASCUNHO: Record<string, string> = {
  proposta: 'Pronto pra criar a proposta', entrada: 'Pronto pra registrar a entrada', saida: 'Pronto pra registrar a saída', trabalho: 'Pronto pra criar o trabalho', tarefa: 'Pronto pra criar a tarefa', compromisso: 'Pronto pra marcar o compromisso',
};

interface Props {
  chat: CerebroChat;
  /** Fecha um diálogo/overlay do host (quando houver) antes de navegar para o módulo certo. */
  onAntesDeAbrir?: () => void;
  placeholder?: string;
  /** Hero da Início usa uma versão maior/mais chamativa; o diálogo do header usa a compacta. */
  compact?: boolean;
}

export function CerebroConversationPanel({ chat, onAntesDeAbrir, placeholder = 'Digite ou fale: preciso gerar uma proposta', compact = true }: Props) {
  const { pedido, setPedido, resposta, perguntaGuia, proximaAcao, rascunhoPronto, carregandoIa, gravandoVoz, enviarPedido, confirmarRascunho, executarProximaAcao, alternarVoz } = chat;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={pedido}
          onChange={e => setPedido(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && void enviarPedido()}
          placeholder={placeholder}
          className={cn(compact ? 'h-10 text-[12.5px]' : 'h-14 text-[15px] rounded-2xl px-5')}
          aria-label="Pedido para o Assistente"
        />
        <button
          onClick={alternarVoz}
          className={cn('shrink-0 rounded-lg border-2 grid place-items-center transition-colors', compact ? 'h-10 w-10' : 'h-14 w-14 rounded-2xl', gravandoVoz ? 'border-destructive bg-destructive-soft text-destructive' : 'border-border text-muted-foreground hover:border-accent hover:text-accent')}
          title={gravandoVoz ? 'Parar gravação' : 'Falar com o Assistente'}
          aria-label={gravandoVoz ? 'Parar gravação' : 'Falar com o Assistente'}
        >
          {gravandoVoz ? <MicOff className={compact ? 'w-4 h-4' : 'w-5 h-5'} /> : <Mic className={compact ? 'w-4 h-4' : 'w-5 h-5'} />}
        </button>
        <button
          onClick={() => void enviarPedido()}
          disabled={carregandoIa}
          className={cn('shrink-0 rounded-lg bg-primary text-primary-foreground font-medium disabled:opacity-60', compact ? 'h-10 px-3 text-[12px]' : 'h-14 px-5 rounded-2xl text-[14px]')}
        >
          {carregandoIa ? 'Consultando…' : 'Enviar'}
        </button>
      </div>

      {resposta && (
        <div className={cn('rounded-xl bg-accent-soft border border-accent/25 leading-[1.45]', compact ? 'p-3 text-[12px]' : 'p-4 text-[13.5px]')}>
          <strong className="font-semibold">Assistente:</strong> {resposta}
          {perguntaGuia && <div className="mt-3 rounded-lg bg-card border border-border p-2.5 text-[12px] font-medium">{perguntaGuia}</div>}
          {rascunhoPronto && (
            <div className="mt-3 rounded-lg bg-card border border-accent/30 p-3 space-y-1">
              <div className="text-[12px] uppercase tracking-wide font-semibold text-accent">{TITULO_RASCUNHO[rascunhoPronto.tipo]}</div>
              {rascunhoPronto.tipo === 'proposta' && <>
                <div className="text-[12px]"><strong>Cliente:</strong> {rascunhoPronto.clienteNome}{!rascunhoPronto.clienteExistente && ' (cadastro novo)'}</div>
                <div className="text-[12px]"><strong>Serviço:</strong> {rascunhoPronto.tipoProcessoLabel}</div>
                {!!rascunhoPronto.prazoDias && <div className="text-[12px]"><strong>Prazo:</strong> {rascunhoPronto.prazoDias} dias</div>}
              </>}
              {rascunhoPronto.tipo === 'entrada' && <>
                <div className="text-[12px]"><strong>Cliente:</strong> {rascunhoPronto.clienteExistente.nome}</div>
                <div className="text-[12px]"><strong>Descrição:</strong> {rascunhoPronto.descricao}</div>
                <div className="text-[12px]"><strong>Valor:</strong> R$ {rascunhoPronto.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
              </>}
              {rascunhoPronto.tipo === 'saida' && <>
                <div className="text-[12px]"><strong>Descrição:</strong> {rascunhoPronto.descricao}</div>
                <div className="text-[12px]"><strong>Valor:</strong> R$ {rascunhoPronto.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
              </>}
              {rascunhoPronto.tipo === 'trabalho' && <>
                <div className="text-[12px]"><strong>Cliente:</strong> {rascunhoPronto.clienteNome}{!rascunhoPronto.clienteExistente && ' (cadastro novo)'}</div>
                <div className="text-[12px]"><strong>Trabalho:</strong> {rascunhoPronto.objeto}</div>
                {!!rascunhoPronto.prazoDias && <div className="text-[12px]"><strong>Prazo:</strong> {rascunhoPronto.prazoDias} dias</div>}
              </>}
              {rascunhoPronto.tipo === 'tarefa' && <>
                <div className="text-[12px]"><strong>Tarefa:</strong> {rascunhoPronto.titulo}</div>
                {rascunhoPronto.clienteExistente && <div className="text-[12px]"><strong>Cliente:</strong> {rascunhoPronto.clienteExistente.nome}</div>}
                {!!rascunhoPronto.prazoDias && <div className="text-[12px]"><strong>Prazo:</strong> {rascunhoPronto.prazoDias} dias</div>}
              </>}
              {rascunhoPronto.tipo === 'compromisso' && <>
                <div className="text-[12px]"><strong>Compromisso:</strong> {rascunhoPronto.titulo}</div>
                <div className="text-[12px]"><strong>Quando:</strong> {rascunhoPronto.data}{rascunhoPronto.horaInicio ? ` às ${rascunhoPronto.horaInicio}` : ''}</div>
                {rascunhoPronto.clienteExistente && <div className="text-[12px]"><strong>Cliente:</strong> {rascunhoPronto.clienteExistente.nome}</div>}
              </>}
              <button onClick={() => confirmarRascunho(onAntesDeAbrir)} className="block mt-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12.5px] font-medium">
                Criar agora <ArrowRight className="inline w-3 h-3 ml-1" />
              </button>
            </div>
          )}
          {!rascunhoPronto && proximaAcao && (
            <button onClick={() => executarProximaAcao(onAntesDeAbrir)} className="block mt-3 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12.5px] font-medium">
              {proximaAcao.label} <ArrowRight className="inline w-3 h-3 ml-1" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
