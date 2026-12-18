import { addTransactions, aoMudarParcelas, deleteTransaction, getPartners, getProcesses, getTransactions, updateTransaction } from '@/lib/storage';
import { planejarRepasses } from './repasseRegra';

/** Deixa os repasses pendentes do trabalho iguais ao que a regra dele manda. Só age em trabalhos
 *  que já tiveram regra (repasses definido): os antigos, com repasse lançado à mão, ficam como estão. */
export function sincronizarRepasses(trabalhoId: string): void {
  const trabalho = getProcesses().find(p => p.id === trabalhoId);
  if (!trabalho || trabalho.repasses === undefined) return;
  const plano = planejarRepasses(trabalho, getTransactions(), getPartners());
  for (const id of plano.remover) deleteTransaction(id);
  for (const t of plano.atualizar) updateTransaction(t);
  if (plano.criar.length) addTransactions(plano.criar);
}

aoMudarParcelas(ids => ids.forEach(sincronizarRepasses));
