import type { Client, DocumentRecord, HistoricoEvent, Process, Task, Transaction } from '@/lib/types';
import type { StatusTone } from '@/lib/statusTone';
import { diasSemMovimento, DIAS_PARADO, resumoTrabalho, type AcaoFluxo, type ResumoTrabalho } from './fluxo';

/**
 * HBS v2 — situação do trabalho (chip da lista e da página) e as linhas da lista de Trabalhos
 * (molde docs/design/Trabalhos.dc.html, mapeamento docs/HBS-v2-mapeamento-trabalhos.md, seção C).
 */

export type ChaveSituacao = 'concluido' | 'atrasado' | 'exigencia' | 'parado' | 'prazo' | 'aguardando' | 'revisao' | 'andamento';

export interface SituacaoTrabalho { chave: ChaveSituacao; tone: StatusTone; texto: string; dias?: number }

const DIA = 86400000;
const plural = (n: number, s: string, p = s + 's') => `${n} ${n === 1 ? s : p}`;
const diasEntre = (de: string, ate: string) => Math.round((new Date(ate + 'T12:00:00').getTime() - new Date(de + 'T12:00:00').getTime()) / DIA);
const somarDias = (iso: string, n: number) => new Date(new Date(iso + 'T12:00:00').getTime() + n * DIA).toISOString().slice(0, 10);

export const estaConcluido = (p: Process) => (p.etapa || 'Elaboração') === 'Concluído';

/** A primeira situação que se aplica, na ordem da tabela C do mapeamento. */
export function situacaoTrabalho(p: Process, d: { hoje: string; eventos: HistoricoEvent[]; documentos: DocumentRecord[] }): SituacaoTrabalho {
  const { hoje } = d;
  if (estaConcluido(p)) return { chave: 'concluido', tone: 'green', texto: 'Concluído' };
  if (p.prazo && p.prazo < hoje) {
    const dias = diasEntre(p.prazo, hoje);
    return { chave: 'atrasado', tone: 'red', texto: `Atrasado ${plural(dias, 'dia')}`, dias };
  }
  if ((p.registro?.exigencias || []).some(e => e.status === 'Aberta')) return { chave: 'exigencia', tone: 'red', texto: 'Exigência do cartório' };
  const parado = diasSemMovimento(p, d.eventos, hoje);
  if (parado >= DIAS_PARADO) return { chave: 'parado', tone: 'yellow', texto: `Parado há ${plural(parado, 'dia')}`, dias: parado };
  if (p.prazo === hoje) return { chave: 'prazo', tone: 'yellow', texto: 'Prazo hoje' };
  if (p.prazo === somarDias(hoje, 1)) return { chave: 'prazo', tone: 'yellow', texto: 'Prazo amanhã' };
  if (p.etapa === 'Aguardando cliente') return { chave: 'aguardando', tone: 'yellow', texto: 'Aguardando cliente' };
  if (d.documentos.some(x => x.processId === p.id && x.situacao === 'Em revisão')) return { chave: 'revisao', tone: 'yellow', texto: 'Documento em revisão' };
  return { chave: 'andamento', tone: 'blue', texto: 'Em andamento' };
}

/** Chip de prazo da página do trabalho. Escondido (null) quando a situação já fala do prazo. */
export function chipPrazo(p: Process, hoje: string, situacao: SituacaoTrabalho): { tone: StatusTone; texto: string } | null {
  if (!p.prazo || situacao.chave === 'concluido' || situacao.chave === 'atrasado' || situacao.chave === 'prazo') return null;
  const dias = diasEntre(hoje, p.prazo);
  if (dias <= 1) return { tone: 'yellow', texto: dias === 0 ? 'Prazo hoje' : 'Prazo amanhã' };
  return { tone: 'blue', texto: `Prazo em ${plural(dias, 'dia')}` };
}

export type AcaoLista =
  | { tipo: 'abrir'; secao?: string }
  | { tipo: 'lembrete'; assunto: string }
  | { tipo: 'documento'; slug: string };

export interface ProximoDaLista { rotulo: string; acao: AcaoLista }

const primeiraMinuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** O botão "Próximo passo" da linha: o mesmo próximo passo da página do trabalho. */
export function proximoDaLista(p: Process, resumo: ResumoTrabalho): ProximoDaLista {
  if (estaConcluido(p)) return { rotulo: 'Abrir', acao: { tipo: 'abrir' } };
  if ((p.registro?.exigencias || []).some(e => e.status === 'Aberta')) return { rotulo: 'Responder exigência', acao: { tipo: 'abrir', secao: 'cartorio' } };
  const prox = resumo.proximo;
  const a: AcaoFluxo | undefined = prox?.acao;
  if (!prox || !a) return { rotulo: 'Abrir', acao: { tipo: 'abrir' } };
  switch (a.tipo) {
    case 'lembrete': return { rotulo: 'Cobrar cliente', acao: { tipo: 'lembrete', assunto: a.assunto } };
    case 'documento': return { rotulo: `Gerar ${primeiraMinuscula(prox.texto)}`, acao: { tipo: 'documento', slug: a.slug } };
    case 'protocolo_prefeitura': return { rotulo: 'Registrar protocolo', acao: { tipo: 'abrir', secao: 'checklist' } };
    case 'cartorio': return { rotulo: 'Abrir cartório', acao: { tipo: 'abrir', secao: 'cartorio' } };
    case 'avancar': return { rotulo: 'Avançar etapa', acao: { tipo: 'abrir', secao: 'checklist' } };
    default: return { rotulo: 'Abrir', acao: { tipo: 'abrir' } };
  }
}

export type FiltroLista = 'ativos' | 'atrasados' | 'parados' | 'semana' | 'concluidos';

export interface LinhaTrabalho {
  trabalho: Process;
  cliente?: Client;
  situacao: SituacaoTrabalho;
  /** "2 de 5 · Levantamento" ou "Concluído". */
  etapaTexto: string;
  /** 0 a 1, para a barrinha. */
  progresso: number;
  proximo: ProximoDaLista;
  filtros: Set<FiltroLista>;
}

export interface DadosLista {
  hoje: string;
  processes: Process[];
  clients: Client[];
  documentos: DocumentRecord[];
  transacoes: Transaction[];
  tarefas: Task[];
  eventos: HistoricoEvent[];
}

/** Linhas da lista (trabalhos não arquivados), já na ordem: atrasados, parados, depois pelo prazo. */
export function linhasTrabalhos(d: DadosLista): LinhaTrabalho[] {
  const { hoje } = d;
  const semana = somarDias(hoje, 7);
  const linhas = d.processes.filter(p => !p.isArchived).map(p => {
    const resumo = resumoTrabalho({ trabalho: p, documentos: d.documentos, transacoes: d.transacoes, tarefas: d.tarefas.filter(t => t.processId === p.id), hoje });
    const situacao = situacaoTrabalho(p, { hoje, eventos: d.eventos, documentos: d.documentos });
    const total = resumo.etapas.length;
    const fim = estaConcluido(p) || resumo.indiceAtual >= total;
    const filtros = new Set<FiltroLista>();
    if (estaConcluido(p)) filtros.add('concluidos');
    else {
      filtros.add('ativos');
      if (p.prazo && p.prazo < hoje) filtros.add('atrasados');
      if (diasSemMovimento(p, d.eventos, hoje) >= DIAS_PARADO) filtros.add('parados');
      if (p.prazo && p.prazo >= hoje && p.prazo <= semana) filtros.add('semana');
    }
    return {
      trabalho: p,
      cliente: d.clients.find(c => c.id === p.clienteId),
      situacao,
      etapaTexto: fim ? 'Concluído' : `${resumo.indiceAtual + 1} de ${total} · ${resumo.etapaAtual!.nome}`,
      progresso: fim ? 1 : total ? (resumo.indiceAtual + 0.5) / total : 0,
      proximo: proximoDaLista(p, resumo),
      filtros,
    } satisfies LinhaTrabalho;
  });
  const peso = (l: LinhaTrabalho) => l.situacao.chave === 'atrasado' ? 0 : l.situacao.chave === 'parado' ? 1 : 2;
  return linhas.sort((a, b) =>
    peso(a) - peso(b)
    || (peso(a) < 2 ? (b.situacao.dias || 0) - (a.situacao.dias || 0) : 0)
    || (a.trabalho.prazo || '9999').localeCompare(b.trabalho.prazo || '9999'));
}
