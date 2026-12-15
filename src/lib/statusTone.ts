/**
 * HBS v2 — o ÚNICO lugar que decide a cor de cada status do sistema (docs/HBS-v2-especificacao.md,
 * seção 3). Cada cor tem um significado só:
 *   blue   = em andamento, informação, vence em breve, enviado
 *   green  = concluído, aprovado, recebido, em dia
 *   yellow = atenção: prazo hoje/amanhã, parado, em revisão
 *   red    = atraso, vencido, problema
 *   gray   = rascunho, arquivado, inativo, programado
 * Telas não escolhem cor: chamam `toneDe(dominio, valor)` e passam o resultado pro <StatusChip>.
 */
import type {
  ContratoStatus, DocumentSituacao, PropostaStatus, TaskStatus, TrabalhoEtapa, TransactionStatus,
} from '@/lib/types';

export type StatusTone = 'blue' | 'green' | 'yellow' | 'red' | 'gray';

/** Status do documento técnico no fluxo novo (seção 8). */
export type StatusDocumentoV2 = 'rascunho' | 'em_revisao' | 'aprovado' | 'enviado' | 'arquivado';

const ETAPA_TRABALHO: Record<TrabalhoEtapa, StatusTone> = {
  'Aguardando cliente': 'yellow',
  'Elaboração': 'blue',
  'Tramitando prefeitura': 'blue',
  'Tramitando cartório': 'blue',
  'Pendência/Exigência': 'red',
  'Concluído': 'green',
};

const TAREFA: Record<TaskStatus, StatusTone> = {
  'Pendente': 'gray',
  'Em Andamento': 'blue',
  'Concluída': 'green',
};

const PARCELA: Record<TransactionStatus, StatusTone> = {
  'Pendente': 'blue',
  'Parcial': 'yellow',
  'Concluído': 'green',
};

const PROPOSTA: Record<PropostaStatus, StatusTone> = {
  'Rascunho': 'gray',
  'Enviada': 'blue',
  'Em aprovação': 'yellow',
  'Aprovada': 'green',
  'Perdida': 'gray',
};

const CONTRATO: Record<ContratoStatus, StatusTone> = {
  'Ativo': 'blue',
  'Concluído': 'green',
  'Cancelado': 'gray',
};

/** Documentos antigos usam outros nomes de situação; cada um cai no tom equivalente do fluxo novo. */
const DOCUMENTO: Record<DocumentSituacao | StatusDocumentoV2, StatusTone> = {
  rascunho: 'gray',
  em_revisao: 'yellow',
  aprovado: 'green',
  enviado: 'blue',
  arquivado: 'gray',
  'Rascunho': 'gray',
  'Modelo': 'gray',
  'Em produção': 'gray',
  'Em revisão': 'yellow',
  'Pendente': 'yellow',
  'Desatualizado': 'yellow',
  'Vigente': 'green',
  'Concluído': 'green',
  'Aprovado': 'green',
  'Enviado': 'blue',
  'Arquivado': 'gray',
  'Entregue': 'blue',
};

/** Prazo/vencimento relativo a hoje: atrasado é vermelho, hoje/amanhã é amarelo, em breve é azul. */
export function tonePrazo(diasAteVencer: number | null | undefined, concluido = false): StatusTone {
  if (concluido) return 'green';
  if (diasAteVencer === null || diasAteVencer === undefined) return 'gray';
  if (diasAteVencer < 0) return 'red';
  if (diasAteVencer <= 1) return 'yellow';
  return 'blue';
}

const MAPAS = {
  etapaTrabalho: ETAPA_TRABALHO,
  tarefa: TAREFA,
  parcela: PARCELA,
  proposta: PROPOSTA,
  contrato: CONTRATO,
  documento: DOCUMENTO,
} as const;

export type DominioStatus = keyof typeof MAPAS;

/** Tom do status `valor` no domínio dado; valor desconhecido vira cinza (nunca quebra a tela). */
export function toneDe(dominio: DominioStatus, valor: string | null | undefined): StatusTone {
  if (!valor) return 'gray';
  return (MAPAS[dominio] as Record<string, StatusTone>)[valor] ?? 'gray';
}
