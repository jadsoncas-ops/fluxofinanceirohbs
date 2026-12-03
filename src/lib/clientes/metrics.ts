import { Client, Process, Transaction, Proposta, HistoricoEvent } from '@/lib/types';
import { computeClientFinancials, ClientFinancials } from '@/lib/financials';

/** Cliente "sem contato recente" quando a última atividade real (ver `ultimaAtividadeTs`) é mais
 *  antiga que isto — limiar fixo no código, não é um campo configurável ainda. Documentado aqui
 *  porque é a única fonte da verdade sobre o que "inativo" quer dizer no CRM. */
const DIAS_SEM_CONTATO = 60;

export type ClienteSituacao = 'Pendência' | 'Em dia' | 'Sem projeto';

export interface ClienteResumo {
  client: Client;
  financeiro: ClientFinancials;
  trabalhosAtivos: number;
  trabalhosTotal: number;
  oportunidadesAbertas: number;
  temPendencia: boolean;
  situacao: ClienteSituacao;
  /** Melhor timestamp real disponível (histórico, lançamento, lembrete de cobrança ou cadastro) —
   *  rotulado na UI como "última atividade", nunca como "último contato telefônico": não existe
   *  log de contato de verdade no modelo de dados hoje. */
  ultimaAtividadeTs: number;
  semContatoRecente: boolean;
}

export interface ClientesResumoGeral {
  porCliente: ClienteResumo[];
  totalClientes: number;
  clientesAtivos: number;
  clientesComProjeto: number;
  clientesComPendencia: number;
  novasOportunidades: number;
  clientesSemContatoRecente: number;
}

const OPEN_PROPOSTA_STATUS = new Set(['Rascunho', 'Enviada', 'Em aprovação']);

/** Fonte única dos indicadores e dos campos derivados por cliente do Hub de Clientes — usada pelas
 *  visões em cards, em tabela e pelos indicadores do cabeçalho, pra nunca calcular a mesma coisa de
 *  dois jeitos diferentes. Nenhum campo aqui é lido do banco como "status"/"ativo" (não existem no
 *  `Client` hoje) — tudo é calculado a partir de Process/Transaction/Proposta/HistoricoEvent reais. */
export function computeClientesResumo(
  clients: Client[],
  processes: Process[],
  transactions: Transaction[],
  propostas: Proposta[],
  historico: HistoricoEvent[]
): ClientesResumoGeral {
  const now = Date.now();
  const limiarMs = DIAS_SEM_CONTATO * 86400000;

  const porCliente: ClienteResumo[] = clients.map(client => {
    const financeiro = computeClientFinancials(client.id, transactions, processes);
    const clientProcesses = processes.filter(p => p.clienteId === client.id);
    const trabalhosAtivos = clientProcesses.filter(p => !p.isArchived && (p.etapa || 'Elaboração') !== 'Concluído').length;
    const oportunidadesAbertas = propostas.filter(p => p.clienteId === client.id && OPEN_PROPOSTA_STATUS.has(p.status)).length;
    const temPendencia = financeiro.aReceber > 0;

    const situacao: ClienteSituacao = temPendencia ? 'Pendência' : trabalhosAtivos > 0 ? 'Em dia' : 'Sem projeto';

    const historicoTs = historico.filter(h => h.clienteId === client.id).map(h => h.createdAt);
    const txTs = transactions.filter(t => t.clienteId === client.id).map(t => t.updatedAt || 0);
    const lembretesTs = client.lembretesCobranca || [];
    const candidatos = [...historicoTs, ...txTs, ...lembretesTs, client.createdAt || 0].filter(Boolean);
    const ultimaAtividadeTs = candidatos.length > 0 ? Math.max(...candidatos) : 0;
    const semContatoRecente = ultimaAtividadeTs === 0 || (now - ultimaAtividadeTs) > limiarMs;

    return {
      client, financeiro, trabalhosAtivos, trabalhosTotal: clientProcesses.length, oportunidadesAbertas,
      temPendencia, situacao, ultimaAtividadeTs, semContatoRecente,
    };
  });

  return {
    porCliente,
    totalClientes: clients.length,
    clientesAtivos: porCliente.filter(c => c.trabalhosAtivos > 0 || c.temPendencia).length,
    clientesComProjeto: porCliente.filter(c => c.trabalhosAtivos > 0).length,
    clientesComPendencia: porCliente.filter(c => c.temPendencia).length,
    novasOportunidades: propostas.filter(p => OPEN_PROPOSTA_STATUS.has(p.status)).length,
    clientesSemContatoRecente: porCliente.filter(c => c.semContatoRecente).length,
  };
}

export function relativeTime(ts: number): string {
  if (!ts) return '—';
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 14) return `${days} dias`;
  if (days < 60) return `${Math.floor(days / 7)} semanas`;
  return `${Math.floor(days / 30)} meses`;
}
