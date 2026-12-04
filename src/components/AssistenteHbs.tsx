import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, BotMessageSquare, Cpu, Sparkles, Wallet, Handshake, CalendarDays, Layers, ArrowRight, Mic, MicOff } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ShellContext } from '@/components/AppShell';
import { interpretarPedido, type FluxoAssistente } from '@/lib/assistenteFluxos';
import { consultarAssistenteIa } from '@/lib/assistenteIa';
import { getClients } from '@/lib/storage';
import { TIPOS_PROCESSO } from '@/lib/comercial/precificacao';
import { TIPOS_TRABALHO } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import type { Client } from '@/lib/types';
import { cn } from '@/lib/utils';

function parseTelefone(raw?: unknown): { ddd: string; numero: string } | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const digitos = raw.replace(/\D/g, '');
  if (!digitos) return undefined;
  return digitos.length > 9 ? { ddd: digitos.slice(0, 2), numero: digitos.slice(2) } : { ddd: '', numero: digitos };
}

function todayPlusDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

function numeroDados(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : undefined;
}

function textoDados(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : undefined;
}

function mesclarDados(atual: Record<string, unknown>, novos: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!novos) return atual;
  const mesclado = { ...atual };
  for (const [chave, valor] of Object.entries(novos)) {
    if (valor !== undefined && valor !== null && valor !== '') mesclado[chave] = valor;
  }
  return mesclado;
}

// Mesma técnica de busca do Hub de Clientes (normalização simples por "contém"), só que aqui
// decide se o Cérebro já conhece a pessoa ou precisa guiar um cadastro novo.
function buscarClientePorNome(nome: string, clients: Client[]): Client | null {
  const alvo = nome.trim().toLowerCase();
  if (!alvo) return null;
  const exato = clients.find(c => c.nome.trim().toLowerCase() === alvo);
  if (exato) return exato;
  const parciais = clients.filter(c => c.nome.toLowerCase().includes(alvo) || alvo.includes(c.nome.toLowerCase()));
  return parciais.length === 1 ? parciais[0] : null;
}

// Fatos verificados no banco de dados da empresa, enviados antes do histórico da conversa — é o
// que dá ao Cérebro contexto real (em vez de confiar só no que ele mesmo "lembra" da conversa).
function linhasContextoReal(rascunho: Record<string, unknown>, clients: Client[]): string[] {
  const linhas = [
    '[DADOS REAIS] Tipos de processo de proposta válidos: licenca-construcao (Licença de Construção, só Prefeitura), averbacao-construcao (Averbação de Construção no Cartório), desmembramento (Desmembramento/Instituição de Condomínio), regularizacao-total (Prefeitura + Cartório).',
  ];
  const nomeBuscado = textoDados(rascunho.clienteNome) || textoDados(rascunho.nome);
  if (nomeBuscado) {
    const match = buscarClientePorNome(nomeBuscado, clients);
    if (match) linhas.push(`[DADOS REAIS] Cliente "${nomeBuscado}" já está cadastrado como "${match.nome}". Não pergunte telefone nem bairro dele.`);
    else {
      const faltam = [!textoDados(rascunho.clienteTelefone) && !textoDados(rascunho.telefone) ? 'telefone' : '', !textoDados(rascunho.clienteBairro) && !textoDados(rascunho.bairro) ? 'bairro' : ''].filter(Boolean).join(' e ');
      linhas.push(`[DADOS REAIS] Cliente "${nomeBuscado}" não encontrado no cadastro.${faltam ? ` Ainda falta: ${faltam}.` : ' Já tenho os dados pra cadastrar.'}`);
    }
  }
  return linhas;
}

// Cada ação guiada vira um rascunho pronto só quando tem o essencial — o usuário sempre revisa e
// confirma no formulário real antes de qualquer coisa ser gravada (igual à proposta: a IA nunca
// salva nada sozinha, só pré-preenche).
type RascunhoCard =
  | { tipo: 'proposta'; clienteNome: string; clienteExistente: Client | null; tipoProcessoId: string; tipoProcessoLabel: string; prazoDias?: number; clienteTelefone?: string; clienteBairro?: string }
  | { tipo: 'entrada'; clienteExistente: Client; descricao: string; valor: number }
  | { tipo: 'saida'; descricao: string; valor: number }
  | { tipo: 'trabalho'; clienteNome: string; clienteExistente: Client | null; objeto: string; tipoTrabalho?: string; prazoDias?: number }
  | { tipo: 'tarefa'; titulo: string; prazoDias?: number; clienteExistente: Client | null };

function analisarProposta(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const clienteNome = textoDados(rascunho.clienteNome) || '';
  const tipoProcessoId = textoDados(rascunho.tipoProcesso) || '';
  const tipo = TIPOS_PROCESSO.find(t => t.id === tipoProcessoId);
  const clienteTelefone = textoDados(rascunho.clienteTelefone);
  const clienteBairro = textoDados(rascunho.clienteBairro);
  const prazoDias = typeof rascunho.prazoDias === 'number' ? rascunho.prazoDias : undefined;
  if (!clienteNome || !tipo) return null;
  const clienteExistente = buscarClientePorNome(clienteNome, clients);
  const pronto = !!clienteExistente || (!!clienteTelefone && !!clienteBairro);
  if (!pronto) return null;
  return { tipo: 'proposta', clienteNome, clienteExistente, tipoProcessoId, tipoProcessoLabel: tipo.label, prazoDias, clienteTelefone, clienteBairro };
}

function analisarEntrada(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const clienteNome = textoDados(rascunho.clienteNome) || textoDados(rascunho.nome);
  const descricao = textoDados(rascunho.descricao);
  const valor = numeroDados(rascunho.valorMencionado);
  if (!clienteNome || !descricao || !valor) return null;
  const clienteExistente = buscarClientePorNome(clienteNome, clients);
  if (!clienteExistente) return null;
  return { tipo: 'entrada', clienteExistente, descricao, valor };
}

function analisarSaida(rascunho: Record<string, unknown>): RascunhoCard | null {
  const descricao = textoDados(rascunho.descricao);
  const valor = numeroDados(rascunho.valorMencionado);
  if (!descricao || !valor) return null;
  return { tipo: 'saida', descricao, valor };
}

function analisarTrabalho(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const clienteNome = textoDados(rascunho.clienteNome) || textoDados(rascunho.nome);
  const objeto = textoDados(rascunho.objeto) || textoDados(rascunho.descricao);
  if (!clienteNome || !objeto) return null;
  const clienteExistente = buscarClientePorNome(clienteNome, clients);
  const tipoTrabalho = textoDados(rascunho.tipoTrabalho);
  const prazoDias = typeof rascunho.prazoDias === 'number' ? rascunho.prazoDias : undefined;
  return { tipo: 'trabalho', clienteNome, clienteExistente, objeto, tipoTrabalho, prazoDias };
}

function analisarTarefa(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const titulo = textoDados(rascunho.titulo);
  if (!titulo) return null;
  const clienteNome = textoDados(rascunho.clienteNome) || textoDados(rascunho.nome);
  const clienteExistente = clienteNome ? buscarClientePorNome(clienteNome, clients) : null;
  const prazoDias = typeof rascunho.prazoDias === 'number' ? rascunho.prazoDias : undefined;
  return { tipo: 'tarefa', titulo, prazoDias, clienteExistente };
}

const ANALISADORES: Record<string, (rascunho: Record<string, unknown>, clients: Client[]) => RascunhoCard | null> = {
  proposta: analisarProposta, entrada: analisarEntrada, saida: analisarSaida, trabalho: analisarTrabalho, tarefa: analisarTarefa,
};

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
  // Memória do Cérebro nesta conversa: a ação em andamento, os dados já extraídos (acumulados a
  // cada resposta da IA) e o histórico de texto enviado — é o que permite perguntar só o que
  // ainda falta, em vez de repetir pergunta genérica a cada turno.
  const [acaoAtual, setAcaoAtual] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, unknown>>({});
  const [historicoIa, setHistoricoIa] = useState<string[]>([]);
  const [rascunhoPronto, setRascunhoPronto] = useState<RascunhoCard | null>(null);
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
      setAcaoAtual(null);
      setRascunho({});
      setHistoricoIa([]);
      setRascunhoPronto(null);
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
    const historicoAtual = [...historicoIa, textoPedido];
    setHistoricoIa(historicoAtual);
    setCarregandoIa(true);
    const clients = getClients();
    const contexto = [...linhasContextoReal(rascunho, clients), ...historicoAtual];
    const respostaIa = await consultarAssistenteIa(textoPedido, contexto);
    setCarregandoIa(false);
    if (respostaIa) {
      const rotas: Record<string, { rota: string; label: string }> = {
        cliente: { rota: '/clientes', label: 'Abrir cadastro de cliente' }, proposta: { rota: '/comercial', label: 'Abrir criação de proposta' }, entrada: { rota: '/caixa', label: 'Abrir recebimento' }, saida: { rota: '/caixa', label: 'Abrir Financeiro' }, tarefa: { rota: '/tarefas', label: 'Abrir agenda do dia' }, trabalho: { rota: '/trabalhos', label: 'Abrir fluxo de trabalhos' },
      };
      // A ação fica "grudada" entre turnos (a IA às vezes não repete "acao" numa resposta de
      // acompanhamento) — só muda quando a resposta nova realmente classificar outra coisa.
      const acao = respostaIa.acao ?? acaoAtual;
      const novoRascunho = mesclarDados(acao === acaoAtual || !acaoAtual ? rascunho : {}, respostaIa.dados);
      setAcaoAtual(acao);
      setRascunho(novoRascunho);

      const analisador = acao ? ANALISADORES[acao] : undefined;
      if (analisador) {
        const card = analisador(novoRascunho, clients);
        setRascunhoPronto(card);
        setResposta(card ? 'Já tenho o essencial — dá uma olhada no rascunho antes de eu abrir pra você revisar.' : respostaIa.mensagem);
        setPerguntaGuia(card ? '' : (respostaIa.pergunta || ''));
        setProximaAcao(rotas[acao!]);
        setPedido('');
        return;
      }
      setRascunhoPronto(null);
      setResposta(respostaIa.mensagem);
      setPerguntaGuia(respostaIa.pergunta || '');
      setProximaAcao(acao ? rotas[acao] || null : null);
      setPedido('');
      return;
    }
    const resultado = interpretarPedido(textoPedido);
    setResposta(resultado.texto);
    setPerguntaGuia(resultado.pergunta);
    setProximaAcao(resultado.acao);
    setFluxo(resultado.fluxo);
    setRespostasFluxo([]);
    setAcaoAtual(null);
    setRascunho({});
    setHistoricoIa([]);
    setRascunhoPronto(null);
    setPedido('');
  }
  function confirmarRascunho() {
    const card = rascunhoPronto;
    if (!card) return;
    setOpen(false);
    if (card.tipo === 'proposta') {
      const base = { tipoProcesso: card.tipoProcessoId, prazoDias: card.prazoDias };
      if (card.clienteExistente) {
        navigate('/comercial', { state: { abrirCriacao: true, rascunhoProposta: { clienteId: card.clienteExistente.id, ...base } } });
        return;
      }
      shell.openNovoCliente(
        { nome: card.clienteNome, telefone: parseTelefone(card.clienteTelefone), bairro: card.clienteBairro },
        (clienteId) => navigate('/comercial', { state: { abrirCriacao: true, rascunhoProposta: { clienteId, ...base } } }),
      );
      return;
    }
    if (card.tipo === 'entrada') {
      shell.openNovoRecebimento({ clienteId: card.clienteExistente.id, valor: card.valor, descricao: card.descricao });
      return;
    }
    if (card.tipo === 'saida') {
      shell.openNewTransaction({ tipo: 'Saída', valor: card.valor, descricao: card.descricao });
      return;
    }
    if (card.tipo === 'trabalho') {
      const prazo = card.prazoDias ? todayPlusDias(card.prazoDias) : undefined;
      if (card.clienteExistente) {
        shell.openNovoTrabalho({ clienteId: card.clienteExistente.id, objeto: card.objeto, tipoTrabalho: card.tipoTrabalho, prazo });
        return;
      }
      shell.openNovoCliente(
        { nome: card.clienteNome },
        (clienteId) => shell.openNovoTrabalho({ clienteId, objeto: card.objeto, tipoTrabalho: card.tipoTrabalho, prazo }),
      );
      return;
    }
    if (card.tipo === 'tarefa') {
      shell.requestNewTask({ titulo: card.titulo, prazo: card.prazoDias ? todayPlusDias(card.prazoDias) : undefined, clienteId: card.clienteExistente?.id || undefined });
      navigate('/tarefas');
    }
  }
  return (
    <Dialog open={open} onOpenChange={v => { if (v) { setAcaoAtual(null); setRascunho({}); setHistoricoIa([]); setRascunhoPronto(null); } setOpen(v); }}>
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
          {resposta && <div className="rounded-xl bg-accent-soft border border-accent/25 p-3 text-[12px] leading-[1.45]">
            <strong className="font-semibold">Assistente HBS:</strong> {resposta}
            {perguntaGuia && <div className="mt-3 rounded-lg bg-card border border-border p-2.5 text-[12px] font-medium">{perguntaGuia}</div>}
            {rascunhoPronto && (
              <div className="mt-3 rounded-lg bg-card border border-accent/30 p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wide font-semibold text-accent">
                  {{ proposta: 'Rascunho da proposta', entrada: 'Rascunho de entrada', saida: 'Rascunho de saída', trabalho: 'Rascunho de trabalho', tarefa: 'Rascunho de tarefa' }[rascunhoPronto.tipo]}
                </div>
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
                <button onClick={confirmarRascunho} className="block mt-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[11.5px] font-medium">Abrir pra revisar <ArrowRight className="inline w-3 h-3 ml-1" /></button>
              </div>
            )}
            {!rascunhoPronto && proximaAcao && <button onClick={() => {
            setOpen(false);
            if (proximaAcao.rota === '/clientes') {
              shell.openNovoCliente({
                nome: textoDados(rascunho.nome) || textoDados(rascunho.clienteNome),
                documento: textoDados(rascunho.documento),
                telefone: parseTelefone(rascunho.telefone),
                bairro: textoDados(rascunho.bairro),
              });
              return;
            }
            if (proximaAcao.rota === '/caixa') { if (proximaAcao.label.includes('recebimento')) shell.openNovoRecebimento(); else shell.openNewTransaction({ tipo: 'Saída' }); return; }
            if (proximaAcao.rota === '/tarefas') { shell.requestNewTask(); navigate('/tarefas'); return; }
            navigate(proximaAcao.rota, { state: { abrirCriacao: true, respostas: respostasFluxo } });
          }} className="block mt-3 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[11.5px] font-medium">{proximaAcao.label} <ArrowRight className="inline w-3 h-3 ml-1" /></button>}
          </div>}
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
