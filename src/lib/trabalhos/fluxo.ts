import type { DocumentRecord, FluxoTrabalho, HistoricoEvent, Process, Task, Transaction } from '@/lib/types';
import { dataEfetiva } from '@/lib/financials';
import { tipoDoTrabalho, type EtapaServico, type ItemChecklistEtapa, type TipoServico } from './tiposServico';

/**
 * HBS v2 — andamento do trabalho nas etapas do tipo de serviço e o resumo "Feito / Pendente /
 * Próximo passo" da página do trabalho (docs/HBS-v2-especificacao.md, seção 7). Funções puras:
 * recebem os dados já carregados e devolvem o que a tela mostra, ou o trabalho atualizado.
 */

export const CONCLUIDO = 'concluido';
const SITUACOES_PRONTAS = new Set(['Concluído', 'Vigente', 'Entregue', 'aprovado', 'enviado', 'Aprovado', 'Enviado', 'Arquivado']);
/** Dias sem nenhum evento para o trabalho contar como parado (seção 5). */
export const DIAS_PARADO = 10;

export type EstadoEtapa = 'feita' | 'atual' | 'futura';

export interface EtapaNoTrabalho {
  etapa: EtapaServico;
  estado: EstadoEtapa;
  /** Concluída em (feita) ou iniciada em (atual). */
  data?: string;
}

export interface ItemNoTrabalho {
  item: ItemChecklistEtapa;
  chave: string;
  feito: boolean;
  /** true = marcado pelo sistema a partir de outro dado (documento pronto, protocolo…). */
  automatico: boolean;
  data?: string;
}

export type AcaoFluxo =
  | { tipo: 'lembrete'; assunto: string }
  | { tipo: 'documento'; slug: string }
  | { tipo: 'marcar'; chave: string }
  | { tipo: 'protocolo_prefeitura' }
  | { tipo: 'cartorio' }
  | { tipo: 'cobrar'; transacaoId: string }
  | { tipo: 'tarefa'; tarefaId: string }
  | { tipo: 'avancar' };

export interface Marco { texto: string; data?: string }

export interface Pendencia {
  id: string;
  texto: string;
  detalhe?: string;
  tom: 'red' | 'yellow';
  acao: AcaoFluxo;
}

export interface ProximoPasso {
  texto: string;
  quando?: string;
  libera?: string;
  acao: AcaoFluxo;
}

export interface ResumoTrabalho {
  tipo: TipoServico;
  etapas: EtapaNoTrabalho[];
  /** Índice da etapa atual; igual a etapas.length quando o trabalho terminou. */
  indiceAtual: number;
  etapaAtual?: EtapaServico;
  checklist: ItemNoTrabalho[];
  obrigatoriosFeitos: number;
  obrigatoriosTotal: number;
  podeAvancar: boolean;
  feito: Marco[];
  pendentes: Pendencia[];
  proximo: ProximoPasso | null;
}

export interface DadosFluxo {
  trabalho: Process;
  documentos: DocumentRecord[];
  transacoes: Transaction[];
  tarefas: Task[];
  hoje: string;
}

const isoDe = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dataBR = (iso: string) => iso.split('-').reverse().join('/');
const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function fluxoDe(trabalho: Process): FluxoTrabalho {
  return trabalho.tecnico?.fluxo || {};
}

/** Etapa atual: a gravada no trabalho ou, nos trabalhos de antes do v2, a que corresponde à etapa do
 *  quadro. Quando várias etapas têm a mesma etapa do quadro (ex.: Levantamento e Documentos são
 *  "Elaboração"), com os dados à mão escolhe a primeira que ainda tem item automático por fazer. */
export function indiceEtapaAtual(trabalho: Process, tipo: TipoServico = tipoDoTrabalho(trabalho.tipoTrabalho), d?: DadosFluxo): number {
  const gravada = fluxoDe(trabalho).etapaAtual;
  if (gravada === CONCLUIDO) return tipo.etapas.length;
  if (gravada) {
    const i = tipo.etapas.findIndex(e => e.id === gravada);
    if (i >= 0) return i;
  }
  const quadro = trabalho.etapa || 'Elaboração';
  if (quadro === 'Concluído') return tipo.etapas.length;
  if (quadro === 'Pendência/Exigência') {
    const r = trabalho.registro;
    const alvo = r && (r.protocolo || r.dataPrenotacao || r.exigencias?.length) ? 'Tramitando cartório' : 'Tramitando prefeitura';
    const i = tipo.etapas.findIndex(e => e.kanban === alvo);
    if (i >= 0) return i;
  }
  const candidatas = tipo.etapas.map((e, i) => ({ e, i })).filter(x => x.e.kanban === quadro);
  if (candidatas.length > 1 && d) {
    const pendente = candidatas.find(x => itensDaEtapa(x.e, d).some(it => it.item.auto && !it.feito));
    return (pendente || candidatas[candidatas.length - 1]).i;
  }
  if (candidatas.length) return candidatas[0].i;
  const elaboracao = tipo.etapas.findIndex(e => e.kanban === 'Elaboração');
  return elaboracao >= 0 ? elaboracao : 0;
}

function situacaoItem(item: ItemChecklistEtapa, chave: string, d: DadosFluxo): { feito: boolean; automatico: boolean; data?: string } {
  const marcado = fluxoDe(d.trabalho).marcados?.[chave];
  const auto = item.auto;
  if (auto) {
    const t = d.trabalho;
    if (auto.tipo === 'documento') {
      const doc = d.documentos.find(x => x.processId === t.id && x.tipoTecnico === auto.slug && SITUACOES_PRONTAS.has(x.situacao));
      if (doc) return { feito: true, automatico: true, data: isoDe(doc.updatedAt) };
    } else if (auto.tipo === 'protocolo_prefeitura') {
      if (t.protocolo) return { feito: true, automatico: true, data: t.dataProtocolo };
    } else if (auto.tipo === 'protocolo_cartorio') {
      const r = t.registro;
      if (r?.protocolo || r?.dataPrenotacao) return { feito: true, automatico: true, data: r.dataPrenotacao || r.dataProtocolo };
    } else if (auto.tipo === 'matricula') {
      if (t.registro?.matricula) return { feito: true, automatico: true, data: t.registro.matriculaEmitidaEm };
    } else if (auto.tipo === 'pagamento_recebido') {
      const recebidas = d.transacoes
        .filter(x => x.processId === t.id && !x.isRepasse && (x.tipo === 'Entrada' || x.tipo === 'A Receber') && x.status === 'Concluído')
        .map(dataEfetiva).sort();
      if (recebidas.length) return { feito: true, automatico: true, data: recebidas[0] };
    }
  }
  return marcado ? { feito: true, automatico: false, data: marcado } : { feito: false, automatico: !!auto };
}

function itensDaEtapa(etapa: EtapaServico, d: DadosFluxo): ItemNoTrabalho[] {
  return etapa.checklist.map(item => {
    const chave = `${etapa.id}.${item.id}`;
    return { item, chave, ...situacaoItem(item, chave, d) };
  });
}

function acaoDoItem(i: ItemNoTrabalho): AcaoFluxo {
  if (i.item.doCliente) return { tipo: 'lembrete', assunto: i.item.label };
  const auto = i.item.auto;
  if (auto?.tipo === 'documento') return { tipo: 'documento', slug: auto.slug };
  if (auto?.tipo === 'protocolo_prefeitura') return { tipo: 'protocolo_prefeitura' };
  if (auto?.tipo === 'protocolo_cartorio' || auto?.tipo === 'matricula') return { tipo: 'cartorio' };
  return { tipo: 'marcar', chave: i.chave };
}

export function resumoTrabalho(d: DadosFluxo): ResumoTrabalho {
  const { trabalho, hoje } = d;
  const tipo = tipoDoTrabalho(trabalho.tipoTrabalho);
  const fluxo = fluxoDe(trabalho);
  const indiceAtual = indiceEtapaAtual(trabalho, tipo, d);
  const etapaAtual = tipo.etapas[indiceAtual];
  const proximaEtapa = tipo.etapas[indiceAtual + 1];

  const etapas: EtapaNoTrabalho[] = tipo.etapas.map((etapa, i) => ({
    etapa,
    estado: i < indiceAtual ? 'feita' : i === indiceAtual ? 'atual' : 'futura',
    data: i < indiceAtual ? fluxo.concluidas?.[etapa.id] : i === indiceAtual ? fluxo.iniciadas?.[etapa.id] : undefined,
  }));

  const checklist = etapaAtual ? itensDaEtapa(etapaAtual, d) : [];
  const obrigatorios = checklist.filter(i => i.item.obrigatorio !== false);
  const obrigatoriosFeitos = obrigatorios.filter(i => i.feito).length;
  const podeAvancar = !!etapaAtual && obrigatoriosFeitos === obrigatorios.length;

  // Feito: os marcos mais recentes com data — etapas concluídas, itens feitos e recebimentos.
  const marcos: Marco[] = [];
  etapas.filter(e => e.estado === 'feita' && e.data).forEach(e => marcos.push({ texto: `Etapa concluída: ${e.etapa.nome}`, data: e.data }));
  tipo.etapas.slice(0, indiceAtual + 1).forEach(etapa => itensDaEtapa(etapa, d).forEach(i => {
    if (i.feito && i.data && i.item.auto?.tipo !== 'pagamento_recebido') marcos.push({ texto: i.item.label, data: i.data });
  }));
  d.transacoes
    .filter(t => t.processId === trabalho.id && !t.isRepasse && (t.tipo === 'Entrada' || t.tipo === 'A Receber') && t.status === 'Concluído')
    .forEach(t => marcos.push({ texto: `Pagamento recebido: ${fmt(t.valor)}`, data: dataEfetiva(t) }));
  const feito = marcos.sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 4);
  if (feito.length === 0 && indiceAtual > 0) feito.push({ texto: `Etapas concluídas: ${tipo.etapas.slice(0, indiceAtual).map(e => e.nome).join(', ')}` });

  // Pendente: o que trava o andamento — itens que dependem do cliente e tudo que já venceu.
  const pendentes: Pendencia[] = [];
  (trabalho.registro?.exigencias || [])
    .filter(e => e.status === 'Aberta')
    .forEach(e => pendentes.push({
      id: `exig-${e.id}`, texto: `Exigência do cartório: ${e.descricao}`,
      detalhe: e.prazo ? (e.prazo < hoje ? `Prazo vencido em ${dataBR(e.prazo)}` : `Prazo ${dataBR(e.prazo)}`) : undefined,
      tom: e.prazo && e.prazo < hoje ? 'red' : 'yellow', acao: { tipo: 'cartorio' },
    }));
  obrigatorios.filter(i => !i.feito && i.item.doCliente).forEach(i => pendentes.push({
    id: i.chave, texto: i.item.label, detalhe: 'Depende do cliente', tom: 'yellow', acao: acaoDoItem(i),
  }));
  d.transacoes
    .filter(t => t.processId === trabalho.id && !t.isRepasse && t.tipo === 'A Receber' && t.status !== 'Concluído' && t.data < hoje)
    .sort((a, b) => a.data.localeCompare(b.data))
    .forEach(t => pendentes.push({
      id: `tx-${t.id}`, texto: `Parcela vencida: ${fmt(t.valor)}`, detalhe: `Venceu em ${dataBR(t.data)}`, tom: 'red', acao: { tipo: 'cobrar', transacaoId: t.id },
    }));
  const tarefasAbertas = d.tarefas.filter(t => t.status !== 'Concluída').sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
  tarefasAbertas.filter(t => t.prazo && t.prazo < hoje).forEach(t => pendentes.push({
    id: `task-${t.id}`, texto: t.titulo, detalhe: `Tarefa atrasada desde ${dataBR(t.prazo!)}`, tom: 'red', acao: { tipo: 'tarefa', tarefaId: t.id },
  }));

  // Próximo passo: o 1º item da etapa que é nosso; com tudo feito, avançar; senão o que espera o
  // cliente; por fim a tarefa mais próxima.
  const libera = proximaEtapa ? `Libera a etapa ${proximaEtapa.nome}` : etapaAtual ? 'Conclui o trabalho' : undefined;
  const quando = trabalho.prazo ? `Prazo final ${dataBR(trabalho.prazo)}` : undefined;
  let proximo: ProximoPasso | null = null;
  const nosso = obrigatorios.find(i => !i.feito && !i.item.doCliente);
  const doCliente = obrigatorios.find(i => !i.feito && i.item.doCliente);
  if (nosso) proximo = { texto: nosso.item.label, quando, libera, acao: acaoDoItem(nosso) };
  else if (podeAvancar) proximo = { texto: proximaEtapa ? `Avançar para ${proximaEtapa.nome}` : 'Concluir o trabalho', quando, libera, acao: { tipo: 'avancar' } };
  else if (doCliente) proximo = { texto: `Cobrar do cliente: ${doCliente.item.label}`, quando, libera, acao: acaoDoItem(doCliente) };
  else if (tarefasAbertas[0]) proximo = { texto: tarefasAbertas[0].titulo, quando: tarefasAbertas[0].prazo ? `Até ${dataBR(tarefasAbertas[0].prazo)}` : undefined, acao: { tipo: 'tarefa', tarefaId: tarefasAbertas[0].id } };

  return { tipo, etapas, indiceAtual, etapaAtual, checklist, obrigatoriosFeitos, obrigatoriosTotal: obrigatorios.length, podeAvancar, feito, pendentes, proximo };
}

function comFluxo(trabalho: Process, fluxo: FluxoTrabalho, etapaQuadro = trabalho.etapa): Process {
  // `units` sempre existe: os geradores de documento contam com a lista, mesmo vazia.
  return { ...trabalho, etapa: etapaQuadro, tecnico: { units: [], ...(trabalho.tecnico || {}), fluxo } } as Process;
}

/** Conclui a etapa atual e entra na próxima (ou conclui o trabalho). `indiceAtual` é o que a tela
 *  mostrou (resumoTrabalho), para avançar exatamente a etapa que o usuário viu. */
export function avancarEtapa(trabalho: Process, hoje: string, indiceAtual?: number): { trabalho: Process; concluida?: EtapaServico; proxima?: EtapaServico } {
  const tipo = tipoDoTrabalho(trabalho.tipoTrabalho);
  const i = indiceAtual ?? indiceEtapaAtual(trabalho, tipo);
  const atual = tipo.etapas[i];
  if (!atual) return { trabalho };
  const proxima = tipo.etapas[i + 1];
  const f = fluxoDe(trabalho);
  const fluxo: FluxoTrabalho = {
    ...f,
    etapaAtual: proxima ? proxima.id : CONCLUIDO,
    concluidas: { ...f.concluidas, [atual.id]: hoje },
    iniciadas: proxima ? { ...f.iniciadas, [proxima.id]: f.iniciadas?.[proxima.id] || hoje } : f.iniciadas,
  };
  return { trabalho: comFluxo(trabalho, fluxo, proxima ? proxima.kanban ?? trabalho.etapa : 'Concluído'), concluida: atual, proxima };
}

/** Coloca o trabalho numa etapa escolhida à mão (correção de rota, como o seletor antigo fazia). */
export function definirEtapaDoFluxo(trabalho: Process, etapaId: string, hoje: string): Process {
  const tipo = tipoDoTrabalho(trabalho.tipoTrabalho);
  const f = fluxoDe(trabalho);
  if (etapaId === CONCLUIDO) return comFluxo(trabalho, { ...f, etapaAtual: CONCLUIDO }, 'Concluído');
  const etapa = tipo.etapas.find(e => e.id === etapaId);
  if (!etapa) return trabalho;
  const fluxo: FluxoTrabalho = { ...f, etapaAtual: etapa.id, iniciadas: { ...f.iniciadas, [etapa.id]: f.iniciadas?.[etapa.id] || hoje } };
  const quadro = etapa.kanban ?? (trabalho.etapa === 'Concluído' ? 'Elaboração' : trabalho.etapa);
  return comFluxo(trabalho, fluxo, quadro);
}

/** Trabalho novo começa na primeira etapa do serviço. Sem isto a etapa seria inferida do quadro e as
 *  etapas anteriores apareceriam como feitas sem ninguém ter feito. */
export function comecarNaPrimeiraEtapa(trabalho: Process, hoje: string): Process {
  return definirEtapaDoFluxo(trabalho, tipoDoTrabalho(trabalho.tipoTrabalho).etapas[0]?.id ?? '', hoje);
}

/** Marca ou desmarca um item do checklist. Grava também a etapa em que o trabalho está, para que
 *  ela não mude mais por inferência. */
export function marcarItem(trabalho: Process, chave: string, feito: boolean, hoje: string): Process {
  const f = fluxoDe(trabalho);
  const marcados = { ...f.marcados };
  if (feito) marcados[chave] = hoje; else delete marcados[chave];
  return comFluxo(trabalho, { ...f, etapaAtual: f.etapaAtual || chave.split('.')[0], marcados });
}

/** Código curto do trabalho (TRB-0001…), pela ordem de criação. Só exibição: nada é gravado. */
export function codigoTrabalho(id: string, todos: Pick<Process, 'id' | 'createdAt'>[]): string {
  const ordem = [...todos].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const n = ordem.findIndex(p => p.id === id) + 1;
  return `TRB-${String(Math.max(n, 1)).padStart(4, '0')}`;
}

/** Dias desde a última movimentação do trabalho (alteração ou evento no histórico). */
export function diasSemMovimento(trabalho: Process, eventos: HistoricoEvent[], hoje: string): number {
  const ultimoEvento = eventos.reduce((m, e) => (e.trabalhoId === trabalho.id && e.createdAt > m ? e.createdAt : m), 0);
  const ultima = Math.max(trabalho.updatedAt || 0, ultimoEvento, trabalho.createdAt || 0);
  return Math.floor((new Date(hoje + 'T12:00:00').getTime() - ultima) / 86400000);
}
