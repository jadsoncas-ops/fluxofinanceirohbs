import { toast } from 'sonner';
import type { Process } from '@/lib/types';
import { getPartners, getTransactions, registrarEvento } from '@/lib/storage';
import { repassesSemRegra, ehParcelaDoTrabalho } from '@/lib/financeiro/repasseRegra';
import { converterRepassesAvulsos } from '@/lib/financeiro/repasseSync';
import { Botao } from '@/components/hbs/Botao';

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Trabalho antigo, com repasse lançado à mão: mostra quem recebe e oferece virar regra do trabalho. */
export function RepassesAvulsos({ trabalho, onConvertido }: { trabalho: Process; onConvertido: () => void }) {
  const transacoes = getTransactions();
  const avulsos = repassesSemRegra(trabalho, transacoes);
  if (avulsos.length === 0) return null;
  const nome = (id: string) => getPartners().find(p => p.id === id)?.nome ?? 'Parceiro';
  const faltaPagar = avulsos.some(a => a.pago < a.total);
  const temParcelaAReceber = faltaPagar && transacoes.some(t => ehParcelaDoTrabalho(t, trabalho.id) && t.tipo === 'A Receber' && t.status !== 'Concluído');

  function converter() {
    converterRepassesAvulsos(trabalho.id);
    avulsos.forEach(a => registrarEvento({ modulo: 'Financeiro', texto: `Repasse de ${nome(a.partnerId)} virou regra: ${fmt(a.total)} no total`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id }));
    toast.success(avulsos.length === 1 ? 'O repasse virou regra do trabalho.' : 'Os repasses viraram regra do trabalho.');
    onConvertido();
  }

  return (
    <div className="flex flex-col gap-2 rounded-[10px] bg-muted px-3.5 py-3 text-[14px]">
      {avulsos.map(a => (
        <span key={a.partnerId}>
          <span className="text-muted-foreground">Parceiro:</span> <strong className="font-semibold">{nome(a.partnerId)}</strong> recebe {fmt(a.total)}
          <span className="text-muted-foreground"> · lançado à mão{a.pago > 0 ? `, ${fmt(a.pago)} já pago` : ''}</span>
        </span>
      ))}
      <span className="text-[13px] text-muted-foreground">
        {temParcelaAReceber
          ? 'Como regra, o total não muda e o que falta pagar sai junto com cada parcela que o cliente pagar.'
          : faltaPagar ? 'Como regra, fica registrado o combinado. O que já foi lançado continua como está.' : 'Já está tudo pago. Como regra, fica registrado o combinado e você pode adicionar ou mudar parceiros.'}
      </span>
      <div><Botao pequeno onClick={converter}>Transformar em regra</Botao></div>
    </div>
  );
}
