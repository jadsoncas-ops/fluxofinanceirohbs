import { Client, Proposta, PropostaStatus, Contrato, ContratoParcela, Process, Transaction, TrabalhoEtapa } from '@/lib/types';
import { comecarNaPrimeiraEtapa } from '@/lib/trabalhos/fluxo';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';
import { hojeIso } from '@/lib/novoServico';
import { cobrancasDoTrabalho, parcelasParaContrato } from './propostaDoTrabalho';
import {
  updateProposta, addContrato, getNextContratoCodigo, getContrato, updateContrato, deleteContrato,
  updateProcess, getProcesses, addTransaction, registrarEvento, getContratos, getTransactions, addTransactions,
} from '@/lib/storage';

/** Nome de quem recebe a proposta: o cliente cadastrado ou, se ainda não existe cadastro, o interessado. */
export function nomeDaProposta(proposta: Pick<Proposta, 'clienteId' | 'prospect'>, clientes: Client[]): string {
  const cliente = proposta.clienteId ? clientes.find(c => c.id === proposta.clienteId) : undefined;
  return cliente?.nome || proposta.prospect?.nome || 'Cliente';
}

/**
 * Aprova uma proposta e gera o contrato correspondente — nunca duplica cliente/dados,
 * só referencia o que já existe. Se a proposta partiu de um trabalho, o contrato já nasce ligado a ele;
 * senão nasce sem trabalho, e isso acontece em criarTrabalhoDoContrato, quando as parcelas são definidas.
 */
export function aprovarPropostaEGerarContrato(proposta: Proposta): Contrato {
  // Contrato, trabalho e financeiro são sempre de um cliente cadastrado — proposta só com o nome do interessado
  // precisa ganhar o cadastro antes (a tela de proposta abre o cadastro já preenchido).
  const clienteId = proposta.clienteId;
  if (!clienteId) throw new Error('Cadastre o cliente antes de aprovar a proposta.');

  if (proposta.trabalhoId) {
    // Clique repetido ou outra aba aberta: a proposta que já virou contrato não gera um segundo.
    const existente = getContratos().find(c => c.propostaId === proposta.id);
    if (existente) return existente;
  }
  const trabalho = proposta.trabalhoId ? getProcesses().find(p => p.id === proposta.trabalhoId && !p.contratoId) : undefined;

  const propostaAtualizada: Proposta = { ...proposta, status: 'Aprovada', updatedAt: Date.now() };
  updateProposta(propostaAtualizada);

  const contrato: Contrato = {
    id: crypto.randomUUID(),
    codigo: getNextContratoCodigo(),
    propostaId: proposta.id,
    clienteId,
    trabalhoId: trabalho?.id ?? null,
    valor: proposta.resultado.precoVenda,
    parcelas: trabalho ? parcelasDoTrabalhoExistente(proposta, trabalho) : [],
    status: 'Ativo',
    assinadoEm: Date.now(),
    origem: proposta.origem,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  addContrato(contrato);
  if (trabalho) updateProcess({ ...trabalho, contratoId: contrato.id, valorContrato: contrato.valor });

  registrarEvento({
    modulo: 'Comercial',
    texto: `Proposta ${proposta.codigo} aprovada`,
    clienteId,
    propostaId: proposta.id,
    ...(trabalho ? { trabalhoId: trabalho.id } : {}),
  });
  registrarEvento({
    modulo: 'Comercial',
    texto: `Contrato ${contrato.codigo} criado — R$ ${contrato.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    clienteId,
    propostaId: proposta.id,
    contratoId: contrato.id,
    ...(trabalho ? { trabalhoId: trabalho.id } : {}),
  });

  return contrato;
}

/** Parcelas do contrato de um trabalho que já existe. As cobranças já lançadas nunca são alteradas nem repetidas:
 *  só quando o trabalho ainda não tem nenhuma é que as parcelas aprovadas viram lançamentos a receber. */
function parcelasDoTrabalhoExistente(proposta: Proposta, trabalho: Process): ContratoParcela[] {
  const parcelas = proposta.parcelasPagamento?.length
    ? proposta.parcelasPagamento
    : [{ descricao: 'Pagamento único', valor: proposta.resultado.precoVenda }];
  const novoId = () => crypto.randomUUID();
  const existentes = cobrancasDoTrabalho(getTransactions(), trabalho.id);
  if (existentes.length > 0) return parcelasParaContrato(parcelas, existentes, novoId);

  const comData = parcelas.map(p => ({ ...p, vencimento: p.vencimento || hojeIso() }));
  const novas: Transaction[] = comData.map(p => ({
    id: novoId(),
    data: p.vencimento,
    tipo: 'A Receber',
    categoria: categoriaDoTrabalho(trabalho.tipoTrabalho),
    descricao: `${p.descricao} — ${trabalho.objeto}`,
    valor: p.valor,
    status: 'Pendente',
    isRepasse: false,
    clienteId: trabalho.clienteId,
    processId: trabalho.id,
  }));
  addTransactions(novas);
  return parcelasParaContrato(comData, novas, novoId);
}

export interface ParcelaInput {
  descricao: string;
  valor: number;
  vencimento: string; // YYYY-MM-DD
}

export interface NovoTrabalhoInput {
  tipoTrabalho: string;
  endereco?: string;
  prazo?: string; // YYYY-MM-DD
  parcelas: ParcelaInput[];
}

/**
 * Transforma um contrato aprovado em Trabalho real. O Trabalho herda cliente, título
 * (da proposta) e valor contratado — nada é recadastrado. Cada parcela vira um
 * lançamento financeiro (A Receber, Pendente) já vinculado a cliente + trabalho,
 * então o Fluxo de Caixa passa a enxergá-las como previstas automaticamente.
 */
export function criarTrabalhoDoContrato(contratoId: string, proposta: Proposta, input: NovoTrabalhoInput): Process {
  const contrato = getContrato(contratoId);
  if (!contrato) throw new Error('Contrato não encontrado.');

  const now = Date.now();
  const trabalho: Process = comecarNaPrimeiraEtapa({
    id: crypto.randomUUID(),
    clienteId: contrato.clienteId,
    objeto: proposta.titulo,
    status: 'Levantamento',
    etapa: 'Elaboração' as TrabalhoEtapa,
    tipoTrabalho: input.tipoTrabalho,
    endereco: input.endereco,
    prazo: input.prazo,
    valorContrato: contrato.valor,
    notas: [],
    contratoId: contrato.id,
    createdAt: now,
    updatedAt: now,
  }, new Date(now).toISOString().slice(0, 10));
  updateProcess(trabalho); // updateProcess faz upsert por id — como o id é novo, isso insere

  const parcelasComTransacao: ContratoParcela[] = input.parcelas.map(p => {
    const tx: Transaction = {
      id: crypto.randomUUID(),
      data: p.vencimento,
      tipo: 'A Receber',
      categoria: categoriaDoTrabalho(input.tipoTrabalho),
      descricao: `${p.descricao} — ${trabalho.objeto}`,
      valor: p.valor,
      status: 'Pendente',
      isRepasse: false,
      clienteId: trabalho.clienteId,
      processId: trabalho.id,
    };
    addTransaction(tx);
    return { id: crypto.randomUUID(), descricao: p.descricao, valor: p.valor, vencimento: p.vencimento, transactionId: tx.id };
  });

  const contratoAtualizado: Contrato = { ...contrato, trabalhoId: trabalho.id, parcelas: parcelasComTransacao, updatedAt: now };
  updateContrato(contratoAtualizado);

  const propostaAtualizada: Proposta = { ...proposta, trabalhoId: trabalho.id, updatedAt: now };
  updateProposta(propostaAtualizada);

  registrarEvento({
    modulo: 'Trabalhos',
    texto: `Trabalho "${trabalho.objeto}" criado a partir do contrato ${contrato.codigo}`,
    clienteId: trabalho.clienteId,
    trabalhoId: trabalho.id,
    contratoId: contrato.id,
  });
  if (parcelasComTransacao.length > 0) {
    registrarEvento({
      modulo: 'Financeiro',
      texto: `${parcelasComTransacao.length} parcela${parcelasComTransacao.length > 1 ? 's' : ''} prevista${parcelasComTransacao.length > 1 ? 's' : ''} — total de R$ ${contrato.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
      contratoId: contrato.id,
    });
  }

  return trabalho;
}

/**
 * Exclui o contrato. O trabalho e os lançamentos financeiros já criados a partir dele NÃO são apagados — o trabalho só
 * deixa de apontar para o contrato (os lançamentos são independentes). A proposta que estava "Aprovada" volta para
 * "Em aprovação", e então dá para gerar outro contrato (ou marcá-la como perdida).
 */
export function excluirContrato(contrato: Contrato, proposta?: Proposta): void {
  deleteContrato(contrato.id);

  if (contrato.trabalhoId) {
    const trabalho = getProcesses().find(p => p.id === contrato.trabalhoId);
    if (trabalho && trabalho.contratoId === contrato.id) updateProcess({ ...trabalho, contratoId: undefined });
  }

  if (proposta && proposta.status === 'Aprovada') {
    updateProposta({ ...proposta, status: 'Em aprovação', updatedAt: Date.now() });
  }

  // Sem contratoId no evento: o contrato acabou de ser apagado e o histórico tem FK para ele.
  registrarEvento({
    modulo: 'Comercial',
    texto: `Contrato ${contrato.codigo} excluído`,
    clienteId: contrato.clienteId,
    propostaId: contrato.propostaId,
    trabalhoId: contrato.trabalhoId || undefined,
  });
}

/** Trabalhos que ainda não existem — usado pra saber se um contrato já pode oferecer "Criar Trabalho". */
export function contratoPodeGerarTrabalho(contrato: Contrato): boolean {
  return !contrato.trabalhoId;
}

/** Muda o status de uma proposta pra um dos "simples" (Rascunho/Enviada/Em aprovação/Perdida) — nunca
 *  pra Aprovada, que tem regra própria (ver aprovarPropostaEGerarContrato acima). Extraído do que já era
 *  `PropostaDetailDialog.setStatus` (Fase 2 do Kanban Comercial) pra o diálogo e o Kanban chamarem a
 *  mesma função, em vez de duas cópias da mesma regra. */
export function moverStatusProposta(proposta: Proposta, status: Exclude<PropostaStatus, 'Aprovada'>): void {
  updateProposta({ ...proposta, status, enviadaEm: status === 'Enviada' ? Date.now() : proposta.enviadaEm, updatedAt: Date.now() });
  registrarEvento({ modulo: 'Comercial', texto: `Proposta ${proposta.codigo} marcada como ${status.toLowerCase()}`, clienteId: proposta.clienteId, propostaId: proposta.id });
}
