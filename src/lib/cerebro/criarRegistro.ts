/** Cria o registro de verdade (proposta/transação/trabalho/tarefa/compromisso) direto do rascunho
 *  do Cérebro HBS — sem passar por nenhum formulário. É o motor por trás de "eu só confiro e
 *  assino": o usuário revisa o que já foi criado nas telas de sempre (badge "Via Cérebro" +
 *  "Pendente de revisão"), em vez de marcar campo por campo antes de criar. */
import {
  addProposta, addTransaction, updateProcess, addTask, addCompromisso,
  getNextPropostaCodigo, getPrecificacaoConfig, registrarEvento,
} from '@/lib/storage';
import {
  ETAPAS_PADRAO, TEMPOS_PADRAO_INICIAIS, TipoProcesso,
  calcularCustoOperacionalTotal, calcularHorasProdutivas, calcularCustoHora,
  calcularCustoEtapa, calcularTotalProtocolos, calcularPrecoFinal, EtapaServico,
} from '@/lib/comercial/precificacao';
import { Proposta, PropostaParcela, Transaction, Process, Task, Compromisso, CATEGORIAS_SAIDA } from '@/lib/types';
import { comecarNaPrimeiraEtapa } from '@/lib/trabalhos/fluxo';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';

function hoje(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface CriarPropostaOpts {
  clienteId: string;
  tipo: TipoProcesso;
  prazoDias?: number;
  /** Quando ausente ou com 1 item, vira "Pagamento único" pelo valor total calculado. */
  numeroParcelas?: number;
}

/** Monta a proposta com o escopo padrão sugerido do tipo de processo (mesmas etapas/fórmulas do
 *  formulário manual — `calcularPrecoFinal` decide o valor, a Cérebro nunca inventa preço). */
export function criarPropostaDireta(opts: CriarPropostaOpts): Proposta {
  const config = getPrecificacaoConfig();
  const etapasAtivas: EtapaServico[] = ETAPAS_PADRAO
    .filter(e => opts.tipo.etapasSugeridas.includes(e.id))
    .map(e => ({ ...e, ativa: true, visitas: TEMPOS_PADRAO_INICIAIS[e.id]?.v || 0, horas: TEMPOS_PADRAO_INICIAIS[e.id]?.h || 0 }));

  const custoHora = calcularCustoHora(
    calcularCustoOperacionalTotal(config.custosDiretos, config.custosIndiretos),
    calcularHorasProdutivas(config.horasDisponiveis, config.horasNaoFaturaveis),
  );
  const custoTecnico = etapasAtivas.reduce((s, e) => s + calcularCustoEtapa(e, custoHora), 0);
  const custosProtocolo = { art: false, assinatura: false };
  const custoProtocolos = calcularTotalProtocolos(custosProtocolo, config.custosProtocolo);
  const resultado = calcularPrecoFinal(custoTecnico, custoProtocolos, config.lucroPercentPadrao, config.impostosPercentPadrao, config.comissaoPercentPadrao);

  const n = opts.numeroParcelas && opts.numeroParcelas > 1 ? opts.numeroParcelas : 1;
  const parcelas: PropostaParcela[] = n === 1
    ? [{ descricao: 'Pagamento único', valor: resultado.precoVenda }]
    : Array.from({ length: n }, (_, i) => {
        const cada = Math.round((resultado.precoVenda / n) * 100) / 100;
        const valor = i === n - 1 ? Math.round((resultado.precoVenda - cada * (n - 1)) * 100) / 100 : cada;
        return { descricao: i === 0 ? 'Entrada' : `Parcela ${i + 1}`, valor };
      });

  const proposta: Proposta = {
    id: crypto.randomUUID(),
    codigo: getNextPropostaCodigo(),
    clienteId: opts.clienteId,
    trabalhoId: null,
    titulo: opts.tipo.titulo,
    itens: etapasAtivas.map(e => ({ etapaId: e.id, nome: e.nome, grupo: e.grupo, visitas: e.visitas, horas: e.horas })),
    custoHoraBase: custoHora,
    lucroPercent: config.lucroPercentPadrao, impostosPercent: config.impostosPercentPadrao, comissaoPercent: config.comissaoPercentPadrao,
    custosProtocolo,
    resultado: {
      custoTecnico, custoProtocolos, custoTotal: resultado.custoTotal,
      lucro: resultado.lucro, imposto: resultado.imposto, comissao: resultado.comissao,
      precoVenda: resultado.precoVenda, margem: resultado.margem,
    },
    prazoDias: opts.prazoDias ?? 15,
    parcelasPagamento: parcelas,
    status: 'Rascunho',
    origem: 'cerebro',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  addProposta(proposta);
  registrarEvento({ modulo: 'Comercial', texto: `Proposta ${proposta.codigo} criada pelo Cérebro HBS`, clienteId: opts.clienteId, propostaId: proposta.id });
  return proposta;
}

export interface CriarEntradaOpts { clienteId: string; descricao: string; valor: number; prazoDias?: number }

export function criarEntradaDireta(opts: CriarEntradaOpts): Transaction {
  const tx: Transaction = {
    id: crypto.randomUUID(),
    data: opts.prazoDias ? new Date(Date.now() + opts.prazoDias * 86400000).toISOString().slice(0, 10) : hoje(),
    tipo: 'A Receber',
    categoria: categoriaDoTrabalho(undefined),
    descricao: opts.descricao,
    valor: opts.valor,
    status: 'Pendente',
    isRepasse: false,
    clienteId: opts.clienteId,
  };
  addTransaction(tx);
  registrarEvento({ modulo: 'Financeiro', texto: `${opts.descricao} — R$ ${opts.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} criado pelo Cérebro HBS`, clienteId: opts.clienteId });
  return tx;
}

export interface CriarSaidaOpts { descricao: string; valor: number }

export function criarSaidaDireta(opts: CriarSaidaOpts): Transaction {
  const tx: Transaction = {
    id: crypto.randomUUID(),
    data: hoje(),
    tipo: 'Saída',
    categoria: CATEGORIAS_SAIDA[CATEGORIAS_SAIDA.length - 1], // "Outros" — a IA não classifica categoria específica ainda
    descricao: opts.descricao,
    valor: opts.valor,
    status: 'Concluído',
    dataConclusao: hoje(),
    isRepasse: false,
  };
  addTransaction(tx);
  registrarEvento({ modulo: 'Financeiro', texto: `${opts.descricao} — R$ ${opts.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} registrado pelo Cérebro HBS` });
  return tx;
}

export interface CriarTrabalhoOpts { clienteId: string; objeto: string; tipoTrabalho?: string; prazo?: string; valor?: number }

export function criarTrabalhoDireto(opts: CriarTrabalhoOpts): Process {
  const now = Date.now();
  const trabalho: Process = comecarNaPrimeiraEtapa({
    id: crypto.randomUUID(),
    clienteId: opts.clienteId,
    objeto: opts.objeto,
    status: 'Levantamento',
    etapa: 'Elaboração',
    tipoTrabalho: opts.tipoTrabalho,
    prazo: opts.prazo,
    valorContrato: opts.valor,
    notas: [],
    createdAt: now,
    updatedAt: now,
  }, hoje());
  updateProcess(trabalho);
  registrarEvento({ modulo: 'Trabalhos', texto: `Trabalho "${trabalho.objeto}" criado pelo Cérebro HBS`, clienteId: opts.clienteId, trabalhoId: trabalho.id });
  if (opts.valor && opts.valor > 0) {
    const tx: Transaction = {
      id: crypto.randomUUID(),
      data: opts.prazo || hoje(),
      tipo: 'A Receber',
      categoria: categoriaDoTrabalho(opts.tipoTrabalho),
      descricao: trabalho.objeto,
      valor: opts.valor,
      status: 'Pendente',
      isRepasse: false,
      clienteId: opts.clienteId,
      processId: trabalho.id,
    };
    addTransaction(tx);
  }
  return trabalho;
}

export interface CriarTarefaOpts { titulo: string; prazo?: string; clienteId?: string | null }

export function criarTarefaDireta(opts: CriarTarefaOpts): Task {
  const now = Date.now();
  const task: Task = {
    id: crypto.randomUUID(), titulo: opts.titulo, status: 'Pendente', prioridade: 'Média',
    prazo: opts.prazo, clienteId: opts.clienteId || undefined, createdAt: now, updatedAt: now,
  };
  addTask(task);
  return task;
}

export interface CriarCompromissoOpts { titulo: string; data: string; horaInicio?: string; clienteId?: string | null }

export function criarCompromissoDireto(opts: CriarCompromissoOpts): Compromisso {
  const now = Date.now();
  const compromisso: Compromisso = {
    id: crypto.randomUUID(), titulo: opts.titulo, data: opts.data, horaInicio: opts.horaInicio,
    clienteId: opts.clienteId || undefined, cor: 'azul', createdAt: now, updatedAt: now,
  };
  addCompromisso(compromisso);
  return compromisso;
}
