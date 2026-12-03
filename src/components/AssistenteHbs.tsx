import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, BotMessageSquare, Cpu, Sparkles, Wallet, Handshake, CalendarDays, Layers, ArrowRight, Mic, MicOff } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ShellContext } from '@/components/AppShell';
import { interpretarPedido, type FluxoAssistente } from '@/lib/assistenteFluxos';
import { consultarAssistenteIa } from '@/lib/assistenteIa';
import { cn } from '@/lib/utils';

interface ReconhecimentoVoz {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type JanelaComVoz = Window & { SpeechRecognition?: new () => ReconhecimentoVoz; webkitSpeechRecognition?: new () => ReconhecimentoVoz };

const AGENTES = [
  { nome: 'HBS Financeiro', descricao: 'Entradas, saídas, cobranças e caixa.', icon: Wallet, robo: Bot, cor: 'text-success bg-success-soft', rota: '/caixa' },
  { nome: 'HBS Comercial', descricao: 'Propostas, retornos e oportunidades.', icon: Handshake, robo: BotMessageSquare, cor: 'text-accent bg-accent-soft', rota: '/comercial' },
  { nome: 'HBS Operacional', descricao: 'Trabalhos parados e próximas etapas.', icon: Layers, robo: Cpu, cor: 'text-warning bg-warning-soft', rota: '/trabalhos' },
  { nome: 'HBS Agenda', descricao: 'O que precisa ser feito hoje.', icon: CalendarDays, robo: Sparkles, cor: 'text-primary bg-primary/10', rota: '/tarefas' },
];

export function AssistenteHbs({ shell }: { shell: ShellContext }) {
  const [open, setOpen] = useState(false);
  const [pedido, setPedido] = useState('');
  const [resposta, setResposta] = useState('');
  const [proximaAcao, setProximaAcao] = useState<{ rota: string; label: string } | null>(null);
  const [perguntaGuia, setPerguntaGuia] = useState('');
  const [fluxo, setFluxo] = useState<FluxoAssistente>(null);
  const [respostasFluxo, setRespostasFluxo] = useState<string[]>([]);
  const [mostrarGuia, setMostrarGuia] = useState(false);
  const [carregandoIa, setCarregandoIa] = useState(false);
  const [gravandoVoz, setGravandoVoz] = useState(false);
  const reconhecimentoRef = useRef<ReconhecimentoVoz | null>(null);
  const navigate = useNavigate();
  function alternarVoz() {
    if (gravandoVoz) { reconhecimentoRef.current?.stop(); setGravandoVoz(false); return; }
    const janela = window as JanelaComVoz;
    const Construtor = janela.SpeechRecognition || janela.webkitSpeechRecognition;
    if (!Construtor) { setResposta('Seu navegador não disponibilizou reconhecimento de voz. Você ainda pode digitar o pedido.'); return; }
    const reconhecimento = new Construtor();
    reconhecimento.lang = 'pt-BR'; reconhecimento.continuous = false; reconhecimento.interimResults = false;
    reconhecimento.onresult = event => {
      const texto = Array.from(event.results).map(resultado => resultado[0]?.transcript || '').join(' ').trim();
      if (texto) setPedido(atual => `${atual} ${texto}`.trim());
    };
    reconhecimento.onend = () => setGravandoVoz(false);
    reconhecimentoRef.current = reconhecimento;
    setGravandoVoz(true);
    reconhecimento.start();
  }
  useEffect(() => {
    function abrirComPedido(event: Event) {
      const pedidoInicial = (event as CustomEvent<string>).detail;
      if (!pedidoInicial) return;
      setFluxo(null);
      setRespostasFluxo([]);
      setPedido(pedidoInicial);
      setOpen(true);
      void enviarPedido(pedidoInicial);
    }
    window.addEventListener('hbs:assistente', abrirComPedido);
    return () => window.removeEventListener('hbs:assistente', abrirComPedido);
  }, []);
  async function enviarPedido(textoInicial?: string) {
    const texto = (textoInicial ?? pedido).trim();
    if (!texto) return;
    const respostaAtual = texto;
    if (fluxo) {
      const respostas = [...respostasFluxo, respostaAtual];
      setRespostasFluxo(respostas);
      const perguntas: Record<Exclude<FluxoAssistente, null>, string[]> = {
        proposta: ['Qual serviço ou conjunto de serviços será realizado?', 'Qual valor, prazo e forma de pagamento devo considerar?'],
        cliente: ['Qual telefone e e-mail devo cadastrar?', 'Existe mais de um proprietário, responsável ou assinante?'],
        saida: ['Qual é a categoria dessa saída?', 'Essa saída já foi paga ou ficará pendente?'],
        entrada: ['De qual cliente ou trabalho veio esse valor?', 'Foi pagamento único ou parcelado?'],
        agenda: ['Qual é o assunto e para quando devo organizar?', 'Quem ficará responsável por essa atividade?'],
        trabalho: ['Qual cliente está relacionado?', 'Qual é a próxima etapa ou prazo desse trabalho?'],
      };
      const indice = respostas.length - 1;
      const proxima = perguntas[fluxo][indice];
      if (proxima) {
        setResposta(`Anotado: “${respostaAtual}”. Vamos continuar.`);
        setPerguntaGuia(proxima);
      } else {
        setResposta(`Perfeito. Já tenho as informações iniciais. Revise tudo na tela do módulo antes de salvar.`);
        setPerguntaGuia('');
      }
      setPedido('');
      return;
    }
    const textoPedido = texto;
    setCarregandoIa(true);
    const respostaIa = await consultarAssistenteIa(textoPedido, respostasFluxo);
    setCarregandoIa(false);
    if (respostaIa) {
      const rotas: Record<string, { rota: string; label: string }> = {
        cliente: { rota: '/clientes', label: 'Abrir cadastro de cliente' }, proposta: { rota: '/comercial', label: 'Abrir criação de proposta' }, entrada: { rota: '/caixa', label: 'Abrir recebimento' }, saida: { rota: '/caixa', label: 'Abrir Financeiro' }, tarefa: { rota: '/tarefas', label: 'Abrir agenda do dia' }, trabalho: { rota: '/trabalhos', label: 'Abrir fluxo de trabalhos' },
      };
      const acao = respostaIa.acao ? rotas[respostaIa.acao] || null : null;
      setResposta(respostaIa.mensagem);
      setPerguntaGuia(respostaIa.pergunta || '');
      setProximaAcao(acao);
      setPedido('');
      return;
    }
    const resultado = interpretarPedido(textoPedido);
    setResposta(resultado.texto);
    setPerguntaGuia(resultado.pergunta);
    setProximaAcao(resultado.acao);
    setFluxo(resultado.fluxo);
    setRespostasFluxo([]);
    setPedido('');
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
          <div className="flex gap-2"><Input value={pedido} onChange={e => setPedido(e.target.value)} onKeyDown={e => e.key === 'Enter' && void enviarPedido()} placeholder="Digite ou fale: preciso gerar uma proposta" className="h-10 text-[12.5px]" aria-label="Pedido para o Assistente HBS" /><button onClick={alternarVoz} className={cn('h-10 w-10 rounded-lg border-2 grid place-items-center transition-colors', gravandoVoz ? 'border-destructive bg-destructive-soft text-destructive' : 'border-border text-muted-foreground hover:border-accent hover:text-accent')} title={gravandoVoz ? 'Parar gravação' : 'Falar com o Assistente HBS'} aria-label={gravandoVoz ? 'Parar gravação' : 'Falar com o Assistente HBS'}>{gravandoVoz ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}</button><button onClick={() => void enviarPedido()} disabled={carregandoIa} className="h-10 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium disabled:opacity-60">{carregandoIa ? 'Consultando…' : 'Enviar'}</button></div>
          {resposta && <div className="rounded-xl bg-accent-soft border border-accent/25 p-3 text-[12px] leading-[1.45]"><strong className="font-semibold">Assistente HBS:</strong> {resposta}{perguntaGuia && <div className="mt-3 rounded-lg bg-card border border-border p-2.5 text-[12px] font-medium">{perguntaGuia}</div>}{proximaAcao && <button onClick={() => {
            setOpen(false);
            if (proximaAcao.rota === '/clientes') { shell.openNovoCliente({ nome: respostasFluxo[0] || undefined }); return; }
            if (proximaAcao.rota === '/caixa') { if (proximaAcao.label.includes('recebimento')) shell.openNovoRecebimento(); else shell.openNewTransaction({ tipo: 'Saída' }); return; }
            if (proximaAcao.rota === '/tarefas') { shell.requestNewTask(); navigate('/tarefas'); return; }
            navigate(proximaAcao.rota, { state: { abrirCriacao: true, respostas: respostasFluxo } });
          }} className="block mt-3 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[11.5px] font-medium">{proximaAcao.label} <ArrowRight className="inline w-3 h-3 ml-1" /></button>}</div>}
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
        <div className="rounded-xl bg-surface-2 p-3 text-[11.5px] text-mute-2 flex items-start gap-2"><Sparkles className="w-4 h-4 text-accent flex-none" /> Você já pode pedir cadastro, proposta, entrada, saída, tarefa ou acompanhamento de trabalho — a IA responde de verdade, mas sempre abre o formulário certo pra você revisar e confirmar antes de gravar qualquer dado.</div>
      </DialogContent>
    </Dialog>
  );
}
