import { useMemo } from 'react';
import { getAccounts, getCompanyConfig, saveCompanyConfig } from '@/lib/storage';
import { contaSugerida } from '@/lib/financeiro/saldoConta';

/** Conta que o formulário deve sugerir agora (a última usada, ou a primeira ativa fora da reserva). */
export function contaInicial(): string {
  const config = getCompanyConfig();
  return contaSugerida(getAccounts(), config.contaPadraoId, config.contaReservaId);
}

/** Guarda a conta usada para sugerir de novo na próxima vez. */
export function lembrarConta(contaId: string | undefined): void {
  if (!contaId) return;
  const config = getCompanyConfig();
  if (config.contaPadraoId !== contaId) saveCompanyConfig({ ...config, contaPadraoId: contaId });
}

/**
 * "Em qual conta entrou / saiu?" — some quando a empresa não tem contas cadastradas.
 * Com a conta escolhida, o saldo dela se atualiza sozinho.
 */
export function CampoConta({ value, onChange, className, entrada, id }: {
  value: string;
  onChange: (contaId: string) => void;
  className?: string;
  /** true: "Entrou em qual conta"; false: "Saiu de qual conta". Só muda o texto da opção vazia. */
  entrada?: boolean;
  id?: string;
}) {
  const contas = useMemo(() => getAccounts().filter(c => c.ativo || c.id === value), [value]);
  if (contas.length === 0) return null;
  return (
    <select id={id} className={className} value={value} onChange={e => onChange(e.target.value)} aria-label={entrada ? 'Conta em que entrou' : 'Conta de onde saiu'}>
      <option value="">Não sei / não conta no saldo</option>
      {contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
    </select>
  );
}

/** true quando há conta cadastrada (para mostrar o rótulo do campo). */
export function temContas(): boolean {
  return getAccounts().some(c => c.ativo);
}
