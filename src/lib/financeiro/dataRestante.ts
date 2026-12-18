/** Para quando fica o restante de um pagamento parcial (item 12 da auditoria). */
export type EscolhaRestante = 'mesma' | 'mes' | 'outra';

/** Mesmo dia no mês seguinte, contando de hoje ou do vencimento (o que vier depois).
 *  Dia 31 em mês de 30 dias vira o último dia do mês. */
export function umMesDepois(vencimento: string, hoje: string): string {
  const base = vencimento > hoje ? vencimento : hoje;
  const [a, m] = base.split('-').map(Number);
  const dia = Number(vencimento.split('-')[2]);
  const ano = m === 12 ? a + 1 : a;
  const mes = m === 12 ? 1 : m + 1;
  const ultimo = new Date(ano, mes, 0).getDate();
  return `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
}

export function dataDoRestante(escolha: EscolhaRestante, vencimento: string, outra: string, hoje: string): string {
  if (escolha === 'mesma') return vencimento;
  if (escolha === 'mes') return umMesDepois(vencimento, hoje);
  return outra;
}

/** "2026-12-30" -> "30/12/2026" */
export const dataBr = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '');
