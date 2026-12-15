import type { Client, Proposta, Transaction } from '@/lib/types';
import type { StatusTone } from '@/lib/statusTone';
import type { LinhaTrabalho } from '@/lib/trabalhos/situacao';

/** Lista de Clientes do HBS v2 (molde docs/design/Clientes.dc.html). Tudo calculado a partir de
 *  trabalhos, propostas e lançamentos reais: nenhum campo novo no banco. */

export type FiltroClientes = 'todos' | 'acao' | 'ativos' | 'inativos';

export type AcaoCliente =
  | { tipo: 'trabalho'; linha: LinhaTrabalho }
  | { tipo: 'proposta'; propostaId: string }
  | { tipo: 'novo_trabalho' }
  | { tipo: 'cadastro' };

export interface LinhaCliente {
  cliente: Client;
  /** Trabalho mais urgente do cliente (a lista de trabalhos já vem ordenada por urgência). */
  trabalho?: LinhaTrabalho;
  trabalhosAtivos: number;
  /** Texto da coluna "Trabalho atual" quando não há trabalho ativo. */
  semTrabalhoTexto?: string;
  status?: { tone: StatusTone; texto: string };
  proximaAcao: { rotulo: string; acao: AcaoCliente };
  financeiro: { tone: StatusTone; texto: string };
  precisaAcao: boolean;
  filtros: Set<FiltroClientes>;
}

export interface DadosClientes {
  hoje: string;
  clientes: Client[];
  /** Saída de linhasTrabalhos (todas, já ordenadas). */
  trabalhos: LinhaTrabalho[];
  propostas: Proposta[];
  transacoes: Transaction[];
  /** Último movimento do cliente (ms). Sem movimento há 90 dias e sem trabalho ativo = inativo. */
  ultimaAtividade: Map<string, number>;
  agora?: number;
}

const PROPOSTA_ABERTA = new Set(['Enviada', 'Em aprovação']);
const DIAS_INATIVO = 90;

export const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
const ehReceber = (t: Transaction) => t.tipo === 'Entrada' || t.tipo === 'A Receber';

function financeiroDo(clienteId: string, txs: Transaction[], hoje: string): { tone: StatusTone; texto: string } {
  const doCliente = txs.filter(t => t.clienteId === clienteId && ehReceber(t) && !t.isRepasse);
  if (doCliente.length === 0) return { tone: 'gray', texto: 'Sem cobrança' };
  const abertas = doCliente.filter(t => t.status !== 'Concluído');
  const atraso = abertas.filter(t => t.data < hoje).reduce((s, t) => s + t.valor, 0);
  if (atraso > 0) return { tone: 'red', texto: `${reais(atraso)} em atraso` };
  if (abertas.length > 0) {
    const prox = [...abertas].sort((a, b) => a.data.localeCompare(b.data))[0];
    return { tone: 'blue', texto: `${reais(prox.valor)} vence ${dataCurta(prox.data)}` };
  }
  return { tone: 'green', texto: 'Quitado' };
}

export function linhasClientes(d: DadosClientes): LinhaCliente[] {
  const agora = d.agora ?? Date.now();
  const linhas = d.clientes.map((cliente): LinhaCliente => {
    const dele = d.trabalhos.filter(l => l.trabalho.clienteId === cliente.id);
    const ativos = dele.filter(l => l.situacao.chave !== 'concluido');
    const trabalho = ativos[0];
    const financeiro = financeiroDo(cliente.id, d.transacoes, d.hoje);
    const proposta = d.propostas
      .filter(p => p.clienteId === cliente.id && PROPOSTA_ABERTA.has(p.status))
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    let status: LinhaCliente['status'];
    let proximaAcao: LinhaCliente['proximaAcao'];
    let semTrabalhoTexto: string | undefined;
    if (trabalho) {
      status = { tone: trabalho.situacao.tone, texto: trabalho.situacao.texto };
      proximaAcao = { rotulo: trabalho.proximo.rotulo, acao: { tipo: 'trabalho', linha: trabalho } };
    } else if (proposta) {
      semTrabalhoTexto = `Proposta ${proposta.status === 'Enviada' ? 'enviada' : 'em aprovação'}`;
      status = { tone: 'blue', texto: 'Aguardando cliente' };
      proximaAcao = { rotulo: 'Ver proposta', acao: { tipo: 'proposta', propostaId: proposta.id } };
    } else {
      semTrabalhoTexto = 'Nenhum ativo';
      if (dele.length > 0) status = { tone: 'green', texto: 'Concluído' };
      proximaAcao = { rotulo: 'Novo trabalho', acao: { tipo: 'novo_trabalho' } };
    }

    const precisaAcao = (trabalho?.situacao.tone === 'red') || financeiro.tone === 'red';
    const ultima = Math.max(d.ultimaAtividade.get(cliente.id) || 0, cliente.createdAt || 0);
    const inativo = !trabalho && !proposta && agora - ultima > DIAS_INATIVO * 86400000;
    const filtros = new Set<FiltroClientes>(['todos']);
    if (precisaAcao) filtros.add('acao');
    if (trabalho) filtros.add('ativos');
    if (inativo) filtros.add('inativos');

    return { cliente, trabalho, trabalhosAtivos: ativos.length, semTrabalhoTexto, status, proximaAcao, financeiro, precisaAcao, filtros };
  });

  const peso = (l: LinhaCliente) => (l.precisaAcao ? 0 : l.trabalho ? 1 : l.semTrabalhoTexto?.startsWith('Proposta') ? 2 : 3);
  return linhas.sort((a, b) => peso(a) - peso(b) || a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'));
}
