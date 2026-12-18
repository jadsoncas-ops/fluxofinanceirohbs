import { useState, useMemo, useEffect } from 'react';
import { SideDrawer, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { cn } from '@/lib/utils';
import { Client, Transaction } from '@/lib/types';
import { getClients, bulkUpdateTransactions } from '@/lib/storage';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onClose: () => void;
  transactions: Transaction[];
  onComplete: () => void;
}

export function ClientMigrationModal({ open, onClose, transactions, onComplete }: Props) {
  const [clientes, setClientes] = useState<Client[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) setClientes(getClients());
  }, [open]);

  const unlinked = useMemo(() => {
    return transactions
      .filter(t => !t.isRepasse && t.clienteId === undefined)
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [transactions]);

  function handleSave() {
    const updates = unlinked.map(tx => ({
      id: tx.id,
      clienteId: mapping[tx.id] === 'none' || mapping[tx.id] === undefined ? null : mapping[tx.id]
    }));
    
    // clienteId null = "Sem cliente" (o banco grava nulo); o tipo de Transaction só aceita string.
    bulkUpdateTransactions(updates as unknown as (Partial<Transaction> & { id: string })[]);
    
    toast.success('Movimentações organizadas.');
    onComplete();
    onClose();
  }

  return (
    <SideDrawer open={open} onClose={onClose} rotulo="Financeiro" titulo="Ligar movimentações antigas a clientes" largura={640}
      descricao={<>Escolha o cliente de cada movimentação antiga. O que ficar em branco fica como "Sem cliente".</>}
      rodape={<><Botao onClick={onClose}>Agora não</Botao><Botao variante="primario" onClick={handleSave}>Salvar ({unlinked.length})</Botao></>}>
        <div className="flex flex-col gap-2.5">
          {unlinked.map(tx => (
            <div key={tx.id} className="flex flex-wrap justify-between items-center gap-3 border border-border p-3.5 rounded-[12px]">
              <div className="flex-[1_1_220px] min-w-0">
                <p className="text-[15px] font-semibold truncate">{tx.descricao}</p>
                <p className="text-[13px] text-muted-foreground mt-0.5">{tx.tipo} · {new Date(tx.data + 'T12:00:00').toLocaleDateString('pt-BR')} · <span className="font-mono-hbs">{tx.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></p>
              </div>
              <select aria-label={`Cliente de ${tx.descricao}`} className={cn(CAMPO, 'flex-[1_1_200px] w-auto')} value={mapping[tx.id] || 'none'} onChange={e => setMapping(prev => ({ ...prev, [tx.id]: e.target.value }))}>
                <option value="none">Sem cliente</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
          ))}
        </div>
    </SideDrawer>
  );
}
