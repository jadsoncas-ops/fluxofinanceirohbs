import type { Client, Compromisso, DocumentRecord, HistoricoEvent, Process, Proposta, Task, Transaction } from '@/lib/types';
import { montarChecklist } from '@/lib/producao/checklist';
import { toneDe, type StatusTone } from '@/lib/statusTone';
import { diasSemMovimento, DIAS_PARADO } from '@/lib/trabalhos/fluxo';

/**
 * HBS v2 — Início (molde docs/design/Main.dc.html, mapeamento docs/HBS-v2-mapeamento-inicio.md).
 * Só o que pede ação, cada linha com a ação que resolve. Tudo sai de dados que já existem.
 */

export type AcaoInicio =
  | { tipo: 'trabalho'; id: string; secao?: string }
  | { tipo: 'tarefas' }
  | { tipo: 'cliente'; id: string }
  | { tipo: 'documento'; trabalhoId: string; slug: string }
  | { tipo: 'registrar_contato'; propostaId: string; clienteId?: string }
  | { tipo: 'cobrar_cliente'; trabalhoId: string }
  | { tipo: 'lembrete_cobranca'; transacaoId: string }
  | { tipo: 'registrar_pagamento'; transacaoId: string };

export interface Chip { tone: StatusTone; texto: string }

export interface LinhaInicio {
  id: string;
  /** Coluna da esquerda: hora, "Atraso", "Hoje" ou dia ("Ter 15"). */
  marca?: string;
  marcaAlerta?: boolean;
  titulo: string;
  meta?: string;
  chip?: Chip;
  rotulo: string;
  acao: AcaoInicio;
  /** Link do título (o item em si), quando diferente da ação. */
  abrir?: AcaoInicio;
}

export interface ComecePorAqui { frase: string; detalhe?: string; acao: AcaoInicio }

export interface Inicio {
  comece: ComecePorAqui | null;
  pendencias: LinhaInicio[];
  trabalhos: LinhaInicio[];
  documentos: LinhaInicio[];
  proximas: LinhaInicio[];
  cobrancas: LinhaInicio[];
  cobrancasVencidas: number;
}

export interface DadosInicio {
  hoje: string;
  processes: Process[];
  clients: Client[];
  tasks: Task[];
  compromissos: Compromisso[];
  propostas: Proposta[];
  documentos: DocumentRecord[];
  transacoes: Transaction[];
  eventos: HistoricoEvent[];
  /** "Agora" em ms — só para propostas sem resposta (enviada_em é timestamp). */
  agora?: number;
}

const DIA = 86400000;
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const dataBR = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const somarDias = (iso: string, n: number) => new Date(new Date(iso + 'T12:00:00').getTime() + n * DIA).toISOString().slice(0, 10);
const diasEntre = (de: string, ate: string) => Math.round((new Date(ate + 'T12:00:00').getTime() - new Date(de + 'T12:00:00').getTime()) / DIA);
const plural = (n: number, s: string, p = s + 's') => `${n} ${n === 1 ? s : p}`;
const diaCurto = (iso: string) => { const d = new Date(iso + 'T12:00:00'); return `${DIAS_SEMANA[d.getDay()]} ${d.getDate()}`; };

const ativo = (p: Process) => !p.isArchived && (p.etapa || 'Elaboração') !== 'Concluído';
const aReceberAberto = (t: Transaction) => (t.tipo === 'A Receber' || t.tipo === 'Entrada') && t.status !== 'Concluído' && !t.isRepasse;

export function montarInicio(d: DadosInicio): Inicio {
  const { hoje } = d;
  const agora = d.agora ?? Date.now();
  const cliente = (id?: string | null) => d.clients.find(c => c.id === id);
  const trabalho = (id?: string | null) => d.processes.find(p => p.id === id);
  const nomeTrabalho = (p: Process) => p.tipoTrabalho || p.objeto;
  const metaTrabalho = (p?: Process) => p ? [nomeTrabalho(p), cliente(p.clienteId)?.nome].filter(Boolean).join(' · ') : undefined;
  const parcelaQueSegura = (processId: string) => d.transacoes
    .filter(t => t.processId === processId && aReceberAberto(t))
    .sort((a, b) => a.data.localeCompare(b.data))[0];
  const ativos = d.processes.filter(ativo);

  // ---------- Pendências de hoje
  const compromissosHoje: LinhaInicio[] = d.compromissos
    .filter(c => c.data === hoje)
    .sort((a, b) => (a.horaInicio || '99').localeCompare(b.horaInicio || '99'))
    .map(c => {
      const p = trabalho(c.processId);
      const abrir: AcaoInicio = p ? { tipo: 'trabalho', id: p.id } : c.clienteId ? { tipo: 'cliente', id: c.clienteId } : { tipo: 'tarefas' };
      return {
        id: `comp-${c.id}`, marca: c.horaInicio || 'Hoje', titulo: c.titulo,
        meta: [c.comQuem, metaTrabalho(p) || cliente(c.clienteId)?.nome].filter(Boolean).join(' · ') || undefined,
        rotulo: 'Abrir', acao: abrir,
      };
    });
  const tarefasAbertas = d.tasks.filter(t => t.status !== 'Concluída' && t.prazo);
  const linhaTarefa = (t: Task, marca: string, alerta = false): LinhaInicio => {
    const p = trabalho(t.processId);
    return {
      id: `task-${t.id}`, marca, marcaAlerta: alerta, titulo: t.titulo,
      meta: metaTrabalho(p) || cliente(t.clienteId)?.nome || (alerta ? `Prazo era ${dataBR(t.prazo!)}` : undefined),
      rotulo: 'Abrir', acao: p ? { tipo: 'trabalho', id: p.id, secao: 'tarefas' } : { tipo: 'tarefas' },
    };
  };
  const exigenciasVencidas: LinhaInicio[] = [];
  ativos.forEach(p => (p.registro?.exigencias || [])
    .filter(e => e.status === 'Aberta' && e.prazo && e.prazo < hoje)
    .forEach(e => exigenciasVencidas.push({
      id: `exig-${p.id}-${e.id}`, marca: 'Atraso', marcaAlerta: true, titulo: `Responder exigência do cartório: ${e.descricao}`,
      meta: metaTrabalho(p), rotulo: 'Resolver', acao: { tipo: 'trabalho', id: p.id, secao: 'cartorio' },
    })));
  const tarefasAtrasadas = tarefasAbertas.filter(t => t.prazo! < hoje).sort((a, b) => a.prazo!.localeCompare(b.prazo!)).map(t => linhaTarefa(t, 'Atraso', true));
  const tarefasHoje = tarefasAbertas.filter(t => t.prazo === hoje).map(t => linhaTarefa(t, 'Hoje'));
  const propostasSemResposta: LinhaInicio[] = d.propostas
    .filter(p => p.status === 'Enviada' && p.enviadaEm && agora - p.enviadaEm > 7 * DIA)
    .filter(p => !d.eventos.some(e => e.propostaId === p.id && agora - e.createdAt < 7 * DIA))
    .map(p => {
      const nome = cliente(p.clienteId)?.nome || p.prospect?.nome || 'cliente';
      return {
        id: `prop-${p.id}`, marca: 'Hoje', titulo: `Retornar ${nome} sobre a proposta`,
        meta: `${p.titulo} · enviada há ${plural(Math.floor((agora - p.enviadaEm!) / DIA), 'dia')}, sem resposta`,
        rotulo: 'Registrar contato', acao: { tipo: 'registrar_contato', propostaId: p.id, clienteId: p.clienteId || undefined },
        abrir: p.clienteId ? { tipo: 'cliente', id: p.clienteId } : undefined,
      };
    });
  const pendencias = [...compromissosHoje, ...exigenciasVencidas, ...tarefasAtrasadas, ...tarefasHoje, ...propostasSemResposta];

  // ---------- Trabalhos atrasados ou parados
  const linhasTrabalho = ativos.flatMap(p => {
    const atraso = p.prazo && p.prazo < hoje ? diasEntre(p.prazo, hoje) : 0;
    const parado = atraso ? 0 : diasSemMovimento(p, d.eventos, hoje);
    if (!atraso && parado < DIAS_PARADO) return [];
    const exig = (p.registro?.exigencias || []).find(e => e.status === 'Aberta');
    const motivo = exig ? `Exigência do cartório: ${exig.descricao}` : p.etapa === 'Aguardando cliente' ? 'Aguardando o cliente' : (p.etapa || 'Elaboração');
    const doCliente = p.etapa === 'Aguardando cliente';
    const linha: LinhaInicio = {
      id: `trab-${p.id}`, titulo: [nomeTrabalho(p), cliente(p.clienteId)?.nome].filter(Boolean).join(' · '),
      chip: atraso ? { tone: 'red', texto: `Atrasado ${plural(atraso, 'dia')}` } : { tone: 'yellow', texto: `Parado há ${plural(parado, 'dia')}` },
      meta: motivo,
      rotulo: doCliente ? 'Cobrar cliente' : 'Abrir',
      acao: doCliente ? { tipo: 'cobrar_cliente', trabalhoId: p.id } : { tipo: 'trabalho', id: p.id },
      abrir: { tipo: 'trabalho', id: p.id },
    };
    return [{ linha, peso: atraso ? 100000 + atraso : parado }];
  }).sort((a, b) => b.peso - a.peso).map(x => x.linha);

  // ---------- Documentos aguardando (dos trabalhos ativos, pelo prazo do trabalho)
  const docs = ativos
    .slice().sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'))
    .flatMap(p => montarChecklist(p, d.documentos).filter(i => i.situacao !== 'pronto').map(i => {
      const sit = i.documento?.situacao;
      const revisar = sit === 'Em revisão';
      return {
        id: `doc-${p.id}-${i.template.slug}`,
        titulo: `${i.template.label} · ${p.objeto}`,
        chip: sit ? { tone: toneDe('documento', sit), texto: sit } : { tone: 'gray' as StatusTone, texto: 'A gerar' },
        meta: p.prazo ? `Prazo do trabalho: ${dataBR(p.prazo)}` : undefined,
        rotulo: revisar ? 'Revisar' : sit ? 'Continuar' : 'Gerar',
        acao: { tipo: 'documento', trabalhoId: p.id, slug: i.template.slug } as AcaoInicio,
      };
    }));

  // ---------- Próximas tarefas (próximos 7 dias)
  const limite = somarDias(hoje, 7);
  const proximas: (LinhaInicio & { ordem: string })[] = [];
  tarefasAbertas.filter(t => t.prazo! > hoje && t.prazo! <= limite).forEach(t => proximas.push({ ...linhaTarefa(t, diaCurto(t.prazo!)), ordem: t.prazo! + ' 99' }));
  d.compromissos.filter(c => c.data > hoje && c.data <= limite).forEach(c => {
    const p = trabalho(c.processId);
    proximas.push({
      id: `comp-${c.id}`, marca: diaCurto(c.data), titulo: c.titulo,
      meta: [c.horaInicio, c.comQuem, metaTrabalho(p) || cliente(c.clienteId)?.nome].filter(Boolean).join(' · ') || undefined,
      rotulo: 'Abrir', acao: p ? { tipo: 'trabalho', id: p.id } : c.clienteId ? { tipo: 'cliente', id: c.clienteId } : { tipo: 'tarefas' },
      ordem: `${c.data} ${c.horaInicio || '98'}`,
    });
  });
  proximas.sort((a, b) => a.ordem.localeCompare(b.ordem));

  // ---------- Cobranças (vencidas e dos próximos 7 dias)
  const abertas = d.transacoes.filter(t => aReceberAberto(t) && t.data <= limite).sort((a, b) => a.data.localeCompare(b.data));
  const cobrancas: LinhaInicio[] = abertas.map(t => {
    const p = trabalho(t.processId);
    const vencida = t.data < hoje;
    const dias = diasEntre(t.data, hoje);
    const chip: Chip = vencida ? { tone: 'red', texto: `Vencida há ${plural(dias, 'dia')}` }
      : t.data <= somarDias(hoje, 1) ? { tone: 'yellow', texto: t.data === hoje ? 'Vence hoje' : 'Vence amanhã' }
      : { tone: 'blue', texto: `Vence ${dataBR(t.data)}` };
    return {
      id: `tx-${t.id}`, titulo: `${fmt(t.valor)} · ${cliente(t.clienteId || p?.clienteId)?.nome || 'Sem cliente'}`, chip,
      meta: [p && nomeTrabalho(p), t.descricao].filter(Boolean).join(' · ') || undefined,
      rotulo: vencida ? 'Enviar lembrete' : 'Registrar pagamento',
      acao: vencida ? { tipo: 'lembrete_cobranca', transacaoId: t.id } : { tipo: 'registrar_pagamento', transacaoId: t.id },
    };
  });
  const cobrancasVencidas = abertas.filter(t => t.data < hoje).length;

  // ---------- Comece por aqui: o mais urgente (exigência vencida → trabalho atrasado → cobrança vencida → tarefa atrasada)
  const segura = (processId: string) => { const t = parcelaQueSegura(processId); return t ? ` e segura a parcela de ${fmt(t.valor)}` : ''; };
  let comece: ComecePorAqui | null = null;
  const exigMaisAntiga = ativos.flatMap(p => (p.registro?.exigencias || []).filter(e => e.status === 'Aberta' && e.prazo && e.prazo < hoje).map(e => ({ p, e })))
    .sort((a, b) => a.e.prazo!.localeCompare(b.e.prazo!))[0];
  const trabMaisAtrasado = ativos.filter(p => p.prazo && p.prazo < hoje).sort((a, b) => a.prazo!.localeCompare(b.prazo!))[0];
  const cobMaisAntiga = abertas.find(t => t.data < hoje);
  const tarefaMaisAntiga = tarefasAbertas.filter(t => t.prazo! < hoje).sort((a, b) => a.prazo!.localeCompare(b.prazo!))[0];
  if (exigMaisAntiga) {
    const { p, e } = exigMaisAntiga;
    comece = { frase: `Responder a exigência do cartório em ${nomeTrabalho(p)}${cliente(p.clienteId) ? ` de ${cliente(p.clienteId)!.nome}` : ''}.`, detalhe: `O prazo venceu há ${plural(diasEntre(e.prazo!, hoje), 'dia')}${segura(p.id)}.`, acao: { tipo: 'trabalho', id: p.id, secao: 'cartorio' } };
  } else if (trabMaisAtrasado) {
    const p = trabMaisAtrasado;
    comece = { frase: `Destravar ${nomeTrabalho(p)}${cliente(p.clienteId) ? ` de ${cliente(p.clienteId)!.nome}` : ''}.`, detalhe: `Está ${plural(diasEntre(p.prazo!, hoje), 'dia')} atrasado${segura(p.id)}.`, acao: { tipo: 'trabalho', id: p.id } };
  } else if (cobMaisAntiga) {
    const c = cobrancas.find(x => x.id === `tx-${cobMaisAntiga.id}`)!;
    comece = { frase: `Cobrar ${c.titulo}.`, detalhe: [c.chip?.texto, c.meta].filter(Boolean).join(' · '), acao: { tipo: 'lembrete_cobranca', transacaoId: cobMaisAntiga.id } };
  } else if (tarefaMaisAntiga) {
    const l = linhaTarefa(tarefaMaisAntiga, 'Atraso', true);
    comece = { frase: `${tarefaMaisAntiga.titulo}.`, detalhe: `Tarefa atrasada desde ${dataBR(tarefaMaisAntiga.prazo!)}${l.meta ? ` · ${l.meta}` : ''}.`, acao: l.acao };
  }

  return { comece, pendencias, trabalhos: linhasTrabalho, documentos: docs, proximas, cobrancas, cobrancasVencidas };
}
