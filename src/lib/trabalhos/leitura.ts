import type { Transaction } from '@/lib/types';
import { DIAS_PARADO, type AcaoFluxo, type ResumoTrabalho } from '@/lib/trabalhos/fluxo';

/** Uma ação da leitura: o rótulo do botão e o que ele faz. `pedirTudo` junta tudo o que depende do
 *  cliente num pedido só. */
export type AcaoLeitura =
  | { rotulo: string; tipo: 'fluxo'; acao: AcaoFluxo; texto: string }
  | { rotulo: string; tipo: 'pedirTudo' };

export interface LeituraTrabalho {
  /** Uma ou duas frases com a situação: etapa e há quanto tempo, o que falta do cliente, se está
   *  parado e a parcela que vence ou venceu. */
  frase: string;
  /** Até 3 botões, o mais importante primeiro, sem repetir o mesmo tipo de ação. */
  acoes: AcaoLeitura[];
}

const DIA = 86400000;
const dias = (de: string, ate: string) => Math.round((new Date(ate + 'T12:00:00').getTime() - new Date(de + 'T12:00:00').getTime()) / DIA);
const plural = (n: number, s: string, p = s + 's') => `${n} ${n === 1 ? s : p}`;
const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Primeira letra minúscula, menos em siglas (RG, CPF, ART). */
const minuscula = (t: string) => /^[A-ZÀ-Ú]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
const juntar = (l: string[]) => l.length <= 1 ? (l[0] || '') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;

/** A leitura do trabalho em linguagem de gente: "Na etapa Prefeitura há 12 dias, sem movimento.
 *  Falta do cliente: RG do proprietário. A parcela de R$ 1.000,00 vence em 4 dias." Tudo vem do
 *  resumo que a tela já calcula; não há cálculo novo de etapa nem de checklist. */
export function lerTrabalho(d: {
  resumo: ResumoTrabalho;
  /** Lançamentos do trabalho. */
  transacoes: Transaction[];
  hoje: string;
  /** Dias sem nenhuma alteração ou evento no trabalho. */
  diasParado: number;
  /** Prazo final do trabalho (AAAA-MM-DD). */
  prazo?: string;
  /** Documentos já começados mostram "Continuar documento" em vez de "Gerar documento". */
  documentoComecado?: (slug: string) => boolean;
}): LeituraTrabalho {
  const { resumo, hoje } = d;
  const partes: string[] = [];
  const acoes: AcaoLeitura[] = [];
  const concluido = resumo.indiceAtual >= resumo.etapas.length;

  // 1. Onde está
  if (concluido) partes.push('Todas as etapas foram feitas.');
  else {
    const atual = resumo.etapas[resumo.indiceAtual];
    const ha = atual.data ? dias(atual.data, hoje) : null;
    const parado = d.diasParado < DIAS_PARADO ? '' : ha !== null && d.diasParado >= ha ? ', sem movimento' : `, sem movimento há ${plural(d.diasParado, 'dia')}`;
    partes.push(`Na etapa ${atual.etapa.nome}${ha !== null && ha > 0 ? ` há ${plural(ha, 'dia')}` : ''}${parado}.`);
    if (d.prazo && d.prazo < hoje) partes.push(`O prazo final venceu há ${plural(dias(d.prazo, hoje), 'dia')}.`);
  }

  // 2. O que trava: cartório e cliente
  const exig = resumo.pendentes.find(p => p.acao.tipo === 'cartorio');
  if (exig) partes.push(`${exig.texto}${exig.detalhe ? ` (${exig.detalhe.toLowerCase()})` : ''}.`);
  const doCliente = resumo.pendentes.flatMap(p => p.acao.tipo === 'lembrete' ? [p.acao.assunto] : []);
  if (doCliente.length) partes.push(`Falta do cliente: ${juntar(doCliente.map(minuscula))}.`);

  // 3. Dinheiro: a parcela vencida mais antiga ou a próxima que vence em até 7 dias
  const abertas = d.transacoes
    .filter(t => !t.isRepasse && (t.tipo === 'A Receber' || t.tipo === 'Entrada') && t.status !== 'Concluído')
    .sort((a, b) => a.data.localeCompare(b.data));
  const vencida = abertas.find(t => t.data < hoje);
  const proxima = !vencida ? abertas.find(t => t.data >= hoje && dias(hoje, t.data) <= 7) : undefined;
  if (vencida) partes.push(`A parcela de ${reais(vencida.valor)} venceu há ${plural(dias(vencida.data, hoje), 'dia')}.`);
  else if (proxima) {
    const n = dias(hoje, proxima.data);
    partes.push(`A parcela de ${reais(proxima.valor)} vence ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`}.`);
  }

  // Botões: o próximo passo primeiro; depois pedir ao cliente e lembrar da parcela, se ainda não
  // estiverem cobertos.
  const p = resumo.proximo;
  if (p) {
    if (p.acao.tipo === 'lembrete') acoes.push(doCliente.length > 1 ? { rotulo: 'Pedir tudo ao cliente', tipo: 'pedirTudo' } : { rotulo: 'Pedir ao cliente', tipo: 'fluxo', acao: p.acao, texto: p.texto });
    else acoes.push({ rotulo: p.acao.tipo === 'documento' && d.documentoComecado?.(p.acao.slug) ? 'Continuar documento' : rotuloDe(p.acao), tipo: 'fluxo', acao: p.acao, texto: p.texto });
  }
  if (exig && !acoes.some(a => a.tipo === 'fluxo' && a.acao.tipo === 'cartorio')) acoes.push({ rotulo: 'Responder exigência', tipo: 'fluxo', acao: exig.acao, texto: exig.texto });
  if (doCliente.length && !acoes.some(a => a.tipo === 'pedirTudo' || (a.tipo === 'fluxo' && a.acao.tipo === 'lembrete')))
    acoes.push({ rotulo: doCliente.length > 1 ? 'Pedir tudo ao cliente' : 'Pedir ao cliente', tipo: 'pedirTudo' });
  const parcela = vencida || proxima;
  if (parcela && !acoes.some(a => a.tipo === 'fluxo' && a.acao.tipo === 'cobrar'))
    acoes.push({ rotulo: vencida ? 'Cobrar a parcela' : 'Lembrar da parcela', tipo: 'fluxo', acao: { tipo: 'cobrar', transacaoId: parcela.id }, texto: `parcela de ${reais(parcela.valor)}` });

  return { frase: partes.join(' '), acoes: acoes.slice(0, 3) };
}

function rotuloDe(a: AcaoFluxo): string {
  switch (a.tipo) {
    case 'documento': return 'Gerar documento';
    case 'protocolo_prefeitura': return 'Registrar protocolo';
    case 'cartorio': return 'Abrir cartório';
    case 'cobrar': return 'Cobrar a parcela';
    case 'tarefa': return 'Ver tarefa';
    case 'avancar': return 'Avançar etapa';
    case 'marcar': return 'Marcar como feito';
    default: return 'Resolver';
  }
}
