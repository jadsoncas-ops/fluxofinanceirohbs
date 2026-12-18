import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ShellContext } from '@/components/AppShell';
import { interpretarPedido, type FluxoAssistente } from '@/lib/assistenteFluxos';
import { consultarAssistenteIa } from '@/lib/assistenteIa';
import { getClients } from '@/lib/storage';
import { encontrarTipoProcesso } from '@/lib/comercial/precificacao';
import type { TipoProcesso } from '@/lib/comercial/precificacao';
import type { Client } from '@/lib/types';
import {
  criarPropostaDireta, criarEntradaDireta, criarSaidaDireta,
  criarTrabalhoDireto, criarTarefaDireta, criarCompromissoDireto,
} from '@/lib/cerebro/criarRegistro';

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
// confirma no formulário real antes de qualquer coisa ser gravada (a IA nunca salva nada sozinha,
// só pré-preenche).
export type RascunhoCard =
  | { tipo: 'proposta'; clienteNome: string; clienteExistente: Client | null; tipoProcesso: TipoProcesso; tipoProcessoId: string; tipoProcessoLabel: string; prazoDias?: number; numeroParcelas?: number; clienteTelefone?: string; clienteBairro?: string }
  | { tipo: 'entrada'; clienteExistente: Client; descricao: string; valor: number }
  | { tipo: 'saida'; descricao: string; valor: number }
  | { tipo: 'trabalho'; clienteNome: string; clienteExistente: Client | null; objeto: string; tipoTrabalho?: string; prazoDias?: number }
  | { tipo: 'tarefa'; titulo: string; prazoDias?: number; clienteExistente: Client | null }
  | { tipo: 'compromisso'; titulo: string; data: string; horaInicio?: string; clienteExistente: Client | null };

function analisarProposta(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const clienteNome = textoDados(rascunho.clienteNome) || '';
  const tipo = encontrarTipoProcesso(textoDados(rascunho.tipoProcesso));
  const clienteTelefone = textoDados(rascunho.clienteTelefone);
  const clienteBairro = textoDados(rascunho.clienteBairro);
  const prazoDias = typeof rascunho.prazoDias === 'number' ? rascunho.prazoDias : undefined;
  const numeroParcelas = numeroDados(rascunho.numeroParcelas);
  if (!clienteNome || !tipo) return null;
  // Telefone/bairro são só um extra pro cadastro do cliente, nunca obrigatórios pra criar a
  // proposta (nome é o único campo obrigatório de Client) — exigi-los aqui travava o fluxo
  // automático pra cliente novo sem motivo real, caindo de volta pro cadastro manual avulso.
  const clienteExistente = buscarClientePorNome(clienteNome, clients);
  return { tipo: 'proposta', clienteNome, clienteExistente, tipoProcesso: tipo, tipoProcessoId: tipo.id, tipoProcessoLabel: tipo.label, prazoDias, numeroParcelas, clienteTelefone, clienteBairro };
}

function analisarCompromisso(rascunho: Record<string, unknown>, clients: Client[]): RascunhoCard | null {
  const titulo = textoDados(rascunho.titulo);
  const data = textoDados(rascunho.data);
  if (!titulo || !data) return null;
  const horaInicio = textoDados(rascunho.horaInicio);
  const clienteNome = textoDados(rascunho.clienteNome) || textoDados(rascunho.nome);
  const clienteExistente = clienteNome ? buscarClientePorNome(clienteNome, clients) : null;
  return { tipo: 'compromisso', titulo, data, horaInicio, clienteExistente };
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
  proposta: analisarProposta, entrada: analisarEntrada, saida: analisarSaida, trabalho: analisarTrabalho, tarefa: analisarTarefa, compromisso: analisarCompromisso,
};

interface ReconhecimentoVoz {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}
type JanelaComVoz = Window & { SpeechRecognition?: new () => ReconhecimentoVoz; webkitSpeechRecognition?: new () => ReconhecimentoVoz };

export type ProximaAcao = { rota: string; label: string } | null;

/** A engine de conversa do Cérebro HBS: entende o pedido em texto livre, cruza com clientes reais e
 *  monta um rascunho pronto pra revisar — reaproveitada tanto pelo diálogo do header (`AssistenteHbs`)
 *  quanto pelo hero da Início (`CerebroHero`), cada um com sua própria instância/estado. */
export function useCerebroChat(shell: ShellContext) {
  const [pedido, setPedido] = useState('');
  const [resposta, setResposta] = useState('');
  const [proximaAcao, setProximaAcao] = useState<ProximaAcao>(null);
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
  const [carregandoIa, setCarregandoIa] = useState(false);
  const [gravandoVoz, setGravandoVoz] = useState(false);
  const reconhecimentoRef = useRef<ReconhecimentoVoz | null>(null);
  const navigate = useNavigate();

  function resetConversa() {
    setFluxo(null);
    setRespostasFluxo([]);
    setAcaoAtual(null);
    setRascunho({});
    setHistoricoIa([]);
    setRascunhoPronto(null);
    setResposta('');
    setPerguntaGuia('');
    setProximaAcao(null);
    setPedido('');
  }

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
    // Sem isso, negar/bloquear o microfone deixava o botão preso no estado "gravando" (vermelho)
    // pra sempre — alguns navegadores não disparam onend depois de um erro, só onerror.
    reconhecimento.onerror = event => {
      setGravandoVoz(false);
      const mensagens: Record<string, string> = {
        'not-allowed': 'Permissão de microfone negada. Permita o acesso ao microfone nas configurações do navegador pra usar por voz.',
        'service-not-allowed': 'Permissão de microfone negada. Permita o acesso ao microfone nas configurações do navegador pra usar por voz.',
        'no-speech': 'Não ouvi nada. Pode tentar de novo ou digitar o pedido.',
        'audio-capture': 'Não encontrei um microfone disponível. Você ainda pode digitar o pedido.',
      };
      setResposta(mensagens[event.error] || 'Não consegui usar o microfone agora. Você ainda pode digitar o pedido.');
    };
    reconhecimentoRef.current = reconhecimento;
    setGravandoVoz(true);
    try {
      reconhecimento.start();
    } catch {
      // start() pode lançar na hora (ex. já tem uma gravação pendente, ou o navegador recusa de
      // cara) — sem isso, nenhum onerror/onend dispara e o botão fica preso em "gravando".
      setGravandoVoz(false);
      setResposta('Não consegui iniciar o microfone agora. Você ainda pode digitar o pedido.');
    }
  }

  // `reiniciar` existe porque resetConversa() + enviarPedido() chamados em sequência (abrir com
  // um pedido pronto, ou trocar de card de agente sem fechar nada) caem num closure obsoleto: os
  // setState do reset ainda não foram aplicados quando esta função lê fluxo/rascunho/histórico do
  // state. Passar `reiniciar: true` ignora esses valores obsoletos em vez de reler o state antigo.
  async function enviarPedido(textoInicial?: string, opcoes?: { reiniciar?: boolean }) {
    const texto = (textoInicial ?? pedido).trim();
    if (!texto) return;
    const reiniciar = !!opcoes?.reiniciar;
    const fluxoEfetivo = reiniciar ? null : fluxo;
    const respostaAtual = texto;
    if (fluxoEfetivo) {
      const respostas = [...(reiniciar ? [] : respostasFluxo), respostaAtual];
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
      const proxima = perguntas[fluxoEfetivo][indice];
      if (proxima) {
        setResposta(`Anotado: "${respostaAtual}". Vamos continuar.`);
        setPerguntaGuia(proxima);
      } else {
        setResposta(`Perfeito. Já tenho as informações iniciais. Revise tudo na tela do módulo antes de salvar.`);
        setPerguntaGuia('');
      }
      setPedido('');
      return;
    }
    const textoPedido = texto;
    const historicoBase = reiniciar ? [] : historicoIa;
    const rascunhoBase = reiniciar ? {} : rascunho;
    const acaoAtualEfetivo = reiniciar ? null : acaoAtual;
    const historicoAtual = [...historicoBase, textoPedido];
    setHistoricoIa(historicoAtual);
    setCarregandoIa(true);
    const clients = getClients();
    const contexto = [...linhasContextoReal(rascunhoBase, clients), ...historicoAtual];
    const respostaIa = await consultarAssistenteIa(textoPedido, contexto);
    setCarregandoIa(false);
    if (respostaIa) {
      const rotas: Record<string, { rota: string; label: string }> = {
        cliente: { rota: '/clientes', label: 'Abrir cadastro de cliente' }, proposta: { rota: '/comercial', label: 'Abrir criação de proposta' }, entrada: { rota: '/caixa', label: 'Abrir recebimento' }, saida: { rota: '/caixa', label: 'Abrir Financeiro' }, tarefa: { rota: '/tarefas', label: 'Abrir agenda do dia' }, trabalho: { rota: '/trabalhos', label: 'Abrir fluxo de trabalhos' }, compromisso: { rota: '/agenda', label: 'Abrir agenda' },
      };
      // A ação fica "grudada" entre turnos (a IA às vezes não repete "acao" numa resposta de
      // acompanhamento) — só muda quando a resposta nova realmente classificar outra coisa.
      const acao = respostaIa.acao ?? acaoAtualEfetivo;
      const novoRascunho = mesclarDados(acao === acaoAtualEfetivo || !acaoAtualEfetivo ? rascunhoBase : {}, respostaIa.dados);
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

  /** Cria o registro de verdade direto (sem abrir nenhum diálogo pra marcar caixinha) — é o
   *  "funcionário de IA que entrega pronto": a pessoa só confere e assina na tela do módulo, onde
   *  o item já aparece com o badge "Via Cérebro"/"Pendente de revisão". `antes` deixa o host
   *  fechar um diálogo próprio antes de navegar. */
  function confirmarRascunho(antes?: () => void) {
    const card = rascunhoPronto;
    if (!card) return;
    antes?.();

    // Limpa o rascunho acumulado depois de criar — sem isso, o clique em "Ver X" (que reusa
    // executarProximaAcao) acharia dados "pendentes" e reabriria um diálogo de criação pré-preenchido
    // com a mesma proposta/trabalho que acabou de ser criado.
    function concluir(mensagem: string, rota: string, label: string) {
      setRascunhoPronto(null);
      setResposta(mensagem);
      setProximaAcao({ rota, label });
      setAcaoAtual(null);
      setRascunho({});
    }

    if (card.tipo === 'proposta') {
      const criar = (clienteId: string) => {
        const proposta = criarPropostaDireta({ clienteId, tipo: card.tipoProcesso, prazoDias: card.prazoDias, numeroParcelas: card.numeroParcelas });
        setRascunhoPronto(null);
        setResposta(`Proposta ${proposta.codigo} criada e já calculada. Confere os dados, edita o que precisar e aprova quando quiser.`);
        setAcaoAtual(null);
        setRascunho({});
        navigate('/comercial', { state: { abrirPropostaId: proposta.id } });
      };
      if (card.clienteExistente) { criar(card.clienteExistente.id); return; }
      shell.openNovoCliente({ nome: card.clienteNome, telefone: parseTelefone(card.clienteTelefone), bairro: card.clienteBairro }, criar);
      return;
    }
    if (card.tipo === 'entrada') {
      const tx = criarEntradaDireta({ clienteId: card.clienteExistente.id, descricao: card.descricao, valor: card.valor });
      setRascunhoPronto(null);
      setResposta(`Cobrança "${card.descricao}" criada no Financeiro, como "A Receber". Confere e edita se precisar.`);
      setAcaoAtual(null);
      setRascunho({});
      shell.openEditTransaction(tx);
      return;
    }
    if (card.tipo === 'saida') {
      const tx = criarSaidaDireta({ descricao: card.descricao, valor: card.valor });
      setRascunhoPronto(null);
      setResposta(`Saída "${card.descricao}" registrada em Caixa. Confere e edita se precisar.`);
      setAcaoAtual(null);
      setRascunho({});
      shell.openEditTransaction(tx);
      return;
    }
    if (card.tipo === 'trabalho') {
      const prazo = card.prazoDias ? todayPlusDias(card.prazoDias) : undefined;
      const criar = (clienteId: string) => {
        const trabalho = criarTrabalhoDireto({ clienteId, objeto: card.objeto, tipoTrabalho: card.tipoTrabalho, prazo });
        setRascunhoPronto(null);
        setResposta(`Trabalho "${card.objeto}" criado em Trabalhos, já em Levantamento. Confere os dados na tela dele.`);
        setAcaoAtual(null);
        setRascunho({});
        navigate(`/trabalhos/${trabalho.id}`);
      };
      if (card.clienteExistente) { criar(card.clienteExistente.id); return; }
      shell.openNovoCliente({ nome: card.clienteNome }, criar);
      return;
    }
    if (card.tipo === 'tarefa') {
      criarTarefaDireta({ titulo: card.titulo, prazo: card.prazoDias ? todayPlusDias(card.prazoDias) : undefined, clienteId: card.clienteExistente?.id });
      concluir(`Tarefa "${card.titulo}" criada.`, '/tarefas', 'Ver tarefas');
      return;
    }
    if (card.tipo === 'compromisso') {
      criarCompromissoDireto({ titulo: card.titulo, data: card.data, horaInicio: card.horaInicio, clienteId: card.clienteExistente?.id });
      concluir(`Compromisso "${card.titulo}" marcado para ${card.data}${card.horaInicio ? ` às ${card.horaInicio}` : ''}.`, '/agenda', 'Ver agenda');
    }
  }

  /** Ação alternativa quando ainda não há rascunho pronto (ex. falta cadastrar cliente) — mesma
   *  ideia de `confirmarRascunho`: abre o módulo certo já com o que foi extraído até agora. */
  function executarProximaAcao(antes?: () => void) {
    if (!proximaAcao) return;
    antes?.();
    // Sem rascunho pendente (ex.: botão "Ver X" depois de uma criação direta) — só navega, sem
    // reabrir diálogo nenhum pré-preenchido.
    if (Object.keys(rascunho).length === 0) { navigate(proximaAcao.rota); return; }
    if (proximaAcao.rota === '/clientes') {
      shell.openNovoCliente({
        nome: textoDados(rascunho.nome) || textoDados(rascunho.clienteNome),
        documento: textoDados(rascunho.documento),
        telefone: parseTelefone(rascunho.telefone),
        bairro: textoDados(rascunho.bairro),
      });
      return;
    }
    if (proximaAcao.rota === '/caixa') {
      if (proximaAcao.label.includes('recebimento')) shell.openNovoRecebimento();
      else shell.openNewTransaction({ tipo: 'Saída' });
      return;
    }
    if (proximaAcao.rota === '/tarefas') { shell.requestNewTask(); navigate('/tarefas'); return; }
    if (proximaAcao.rota === '/comercial') {
      // Ainda não tem o essencial pra virar rascunho pronto (ex. cliente novo sem telefone/bairro),
      // mas o que já foi extraído (nome, tipo de processo, prazo) não precisa se perder — o diálogo
      // de proposta abre pré-preenchido com o que der, e a pessoa completa o resto.
      const clienteNome = textoDados(rascunho.clienteNome);
      const tipo = encontrarTipoProcesso(textoDados(rascunho.tipoProcesso));
      const prazoDias = typeof rascunho.prazoDias === 'number' ? rascunho.prazoDias : undefined;
      if (clienteNome || tipo) {
        const clienteExistente = clienteNome ? buscarClientePorNome(clienteNome, getClients()) : null;
        navigate('/comercial', { state: { abrirCriacao: true, rascunhoProposta: { clienteId: clienteExistente?.id, tipoProcesso: tipo?.id, prazoDias } } });
        return;
      }
    }
    navigate(proximaAcao.rota, { state: { abrirCriacao: true, respostas: respostasFluxo } });
  }

  return {
    pedido, setPedido,
    resposta, perguntaGuia, proximaAcao, rascunhoPronto, carregandoIa, gravandoVoz,
    enviarPedido, confirmarRascunho, executarProximaAcao, alternarVoz, resetConversa,
  };
}

export type CerebroChat = ReturnType<typeof useCerebroChat>;
