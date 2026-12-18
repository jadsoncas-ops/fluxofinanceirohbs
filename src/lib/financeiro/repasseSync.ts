import { addTransactions, aoMudarParcelas, deleteTransaction, getPartners, getProcesses, getTransactions, updateProcess, updateTransaction } from '@/lib/storage';
import { converterAvulsosEmRegra, planejarRepasses } from './repasseRegra';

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

/** Repasses lançados à mão viram regra do trabalho (mesmo total por parceiro). Antes disso o trabalho
 *  não pode ganhar regra nova: a regra apagaria os repasses antigos presos às parcelas. */
export function converterRepassesAvulsos(trabalhoId: string): void {
  const trabalho = getProcesses().find(p => p.id === trabalhoId);
  if (!trabalho) return;
  const { regras, remover } = converterAvulsosEmRegra(trabalho, getTransactions());
  for (const id of remover) deleteTransaction(id);
  updateProcess({ ...trabalho, repasses: regras, updatedAt: Date.now() });
  sincronizarRepasses(trabalhoId);
}

aoMudarParcelas(ids => ids.forEach(sincronizarRepasses));
