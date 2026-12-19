import type { Proposta } from '@/lib/types';

const DIA = 86400000;

export interface Conversao {
  /** Percentual inteiro, ou null quando nenhuma proposta teve desfecho. */
  pct: number | null;
  aprovadas: number;
  /** Propostas com desfecho: aprovadas, perdidas e as enviadas que passaram da validade sem resposta. */
  base: number;
  /** Enviadas que venceram sem resposta (contam como não fechadas). */
  vencidasSemResposta: number;
}

/** Taxa de conversão honesta: aprovadas sobre todas as que tiveram desfecho. Proposta enviada que
 *  passou da validade sem resposta conta como não fechada; antes ela ficava de fora e a taxa subia
 *  sozinha. Rascunho e proposta ainda no prazo não entram na conta. */
export function taxaConversao(propostas: Proposta[], agora: number, validadeDias = 30): Conversao {
  const aprovadas = propostas.filter(p => p.status === 'Aprovada').length;
  const perdidas = propostas.filter(p => p.status === 'Perdida').length;
  const vencidasSemResposta = propostas.filter(p =>
    (p.status === 'Enviada' || p.status === 'Em aprovação') && !!p.enviadaEm && agora - p.enviadaEm > validadeDias * DIA).length;
  const base = aprovadas + perdidas + vencidasSemResposta;
  return { pct: base > 0 ? Math.round((aprovadas / base) * 100) : null, aprovadas, base, vencidasSemResposta };
}
