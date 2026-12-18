import { getProcesses, getTransactions, registrarEvento, updateProcess, updateTransaction } from '@/lib/storage';
import type { Transaction } from '@/lib/types';

const reais = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Baixa integral de uma parcela, igual ao "Receber" com o valor cheio (PartialPaymentModal):
 * a parcela vira Entrada concluída na data em que o dinheiro entrou, os repasses pendentes dela
 * são pagos pelo valor cheio, e a baixa vai para o histórico do trabalho e do cliente.
 */
export function darBaixaIntegral(tx: Transaction, dataConclusao: string, origem: string, contaId?: string): void {
  updateTransaction({ ...tx, status: 'Concluído', tipo: tx.tipo === 'A Receber' ? 'Entrada' : tx.tipo, dataConclusao, ...(contaId ? { contaId } : {}), updatedAt: Date.now() });

  const repasses = getTransactions().filter(t => t.parentId === tx.id && t.isRepasse && t.status === 'Pendente');
  for (const r of repasses) {
    updateTransaction({ ...r, status: 'Concluído', tipo: r.tipo === 'A Pagar' ? 'Saída' : r.tipo, data: tx.data, dataConclusao, ...(contaId ? { contaId } : {}), parentId: tx.id, updatedAt: Date.now() });
  }

  if (tx.processId) {
    const proc = getProcesses().find(p => p.id === tx.processId);
    if (proc) {
      const nota = { id: crypto.randomUUID(), data: Date.now(), texto: `✅ Pagamento integral de R$ ${reais(tx.valor)} efetuado em "${tx.descricao}" (${origem}).` };
      updateProcess({ ...proc, notas: [nota, ...(proc.notas || [])], updatedAt: Date.now() });
    }
  }

  registrarEvento({
    modulo: 'Financeiro',
    texto: `Pagamento recebido — R$ ${reais(tx.valor)} em "${tx.descricao}" (${origem})`,
    clienteId: tx.clienteId,
    trabalhoId: tx.processId || null,
  });
}
