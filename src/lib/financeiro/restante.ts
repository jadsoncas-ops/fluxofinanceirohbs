import type { Transaction } from '@/lib/types';

/**
 * O que falta de uma parcela (ou de um repasse) depois de um pagamento parcial.
 * Parte de uma cópia da original, para herdar todos os vínculos (cliente, trabalho, parceiro,
 * categoria, repasse); só troca o que é próprio do restante. Antes, o restante era montado campo a
 * campo e perdia o cliente: sumia da ficha e da lista de clientes.
 */
export function restanteDe(
  origem: Transaction,
  { id, valor, data, parentId }: { id: string; valor: number; data: string; parentId?: string },
): Transaction {
  return {
    ...origem,
    id,
    data,
    valor,
    status: 'Parcial',
    descricao: origem.descricao.includes('(Restante') ? origem.descricao : `${origem.descricao} (Restante)`,
    parentId,
    originalTotal: origem.originalTotal || origem.valor,
    dataConclusao: undefined,
    contaId: undefined,
    updatedAt: undefined,
  };
}
