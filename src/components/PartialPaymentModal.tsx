import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Transaction } from '@/lib/types';
import { updateTransaction, addTransaction, getTransactions, getProcesses, getPartners, updateProcess, registrarEvento } from '@/lib/storage';

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
import { toast } from 'sonner';
import { restanteDe } from '@/lib/financeiro/restante';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export function getNext3MonthsOptions(originalDateStr: string) {
  const [, , dStr] = originalDateStr.split('-');
  const origDay = parseInt(dStr, 10);
  
  const options = [];
  const baseDate = new Date();
  const txDate = new Date(originalDateStr + 'T12:00:00');
  const startRef = txDate > baseDate ? txDate : baseDate;
  
  const currentMonth = startRef.getMonth();
  const currentYear = startRef.getFullYear();

  for (let i = 1; i <= 3; i++) {
    const targetMonth = (currentMonth + i) % 12;
    const targetYear = currentYear + Math.floor((currentMonth + i) / 12);
    
    // Calcula ultimo dia valido
    const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const finalDay = Math.min(origDay, lastDayOfMonth);
    
    const mFmt = String(targetMonth + 1).padStart(2, '0');
    const dFmt = String(finalDay).padStart(2, '0');
    const newDateStr = `${targetYear}-${mFmt}-${dFmt}`;
    
    options.push({
      label: `${MONTHS[targetMonth]} ${targetYear}`,
      newDate: newDateStr,
      displayDate: `${dFmt}/${mFmt}/${targetYear}`,
    });
  }
  return options;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: () => void;
  transaction: Transaction | null;
}

export function PartialPaymentModal({ open, onClose, onSave, transaction }: Props) {
  const [valorRecebido, setValorRecebido] = useState('');
  const [dataConclusao, setDataConclusao] = useState('');
  const [restanteDecision, setRestanteDecision] = useState<'manter' | 'adiar'>('manter');
  const [dataRestante, setDataRestante] = useState('');
  
  // Repasses pendentes
  const [pendingRepasses, setPendingRepasses] = useState<Transaction[]>([]);
  // Primeiro a pergunta simples: recebeu tudo? Só quem diz "não" vê valor e restante.
  const [recebeuTudo, setRecebeuTudo] = useState(true);
  const [repasseInputs, setRepasseInputs] = useState<Record<string, string>>({});
  // Repasses que a pessoa desmarcou (vai pagar depois).
  const [pagarDepois, setPagarDepois] = useState<Set<string>>(new Set());
  // Conta em que o dinheiro entrou: o saldo dela se atualiza sozinho.
  const [contaId, setContaId] = useState('');

  useEffect(() => {
    if (transaction) {
      setValorRecebido(String(transaction.valor));
      setRecebeuTudo(true);
      setDataConclusao(new Date().toISOString().slice(0, 10));
      setContaId(transaction.contaId || contaInicial());
      setRestanteDecision('manter');
      setDataRestante(transaction.data);
      
      const reps = getTransactions().filter(t => t.parentId === transaction.id && t.isRepasse && t.status === 'Pendente');
      setPagarDepois(new Set());
      setPendingRepasses(reps);
      
      const initInputs: Record<string, string> = {};
      reps.forEach(r => initInputs[r.id] = String(r.valor));
      setRepasseInputs(initInputs);
    }
  }, [transaction, open]);

  const recebido = transaction ? (parseFloat(valorRecebido) || 0) : 0;
  const diferenca = transaction ? parseFloat((transaction.valor - recebido).toFixed(2)) : 0;
  const isParcial = transaction ? (recebido >= 0 && recebido < transaction.valor) : false;

  const sumRepasses = pendingRepasses.reduce((acc, rep) => {
     return acc + (parseFloat(repasseInputs[rep.id]) || 0);
  }, 0);

  const monthOptions = transaction ? getNext3MonthsOptions(transaction.data) : [];

  // Recebeu só uma parte: o repasse sugerido é a mesma fração da parcela.
  const proporcional = (valorRepasse: number) =>
    transaction && transaction.valor > 0 ? Math.round(valorRepasse * Math.min(1, recebido / transaction.valor) * 100) / 100 : valorRepasse;

  useEffect(() => {
    if (!transaction) return;
    const next: Record<string, string> = {};
    for (const r of pendingRepasses) next[r.id] = pagarDepois.has(r.id) ? '0' : String(recebeuTudo ? r.valor : proporcional(r.valor));
    setRepasseInputs(next);
  }, [recebido, recebeuTudo, pendingRepasses, pagarDepois]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
     if (!transaction) return;
     if (restanteDecision === 'adiar' && monthOptions.length > 0) {
        if (!monthOptions.find(o => o.newDate === dataRestante)) {
           setDataRestante(monthOptions[0].newDate);
        }
     } else if (restanteDecision === 'manter' && transaction) {
        setDataRestante(transaction.data);
     }
  }, [restanteDecision, isParcial, transaction]);

  if (!transaction) return null;

  function handleRepasseChange(id: string, val: string) {
     setRepasseInputs(prev => ({ ...prev, [id]: val }));
  }

  function handleConfirm() {
    if (recebido < 0) {
      toast.error('Informe um valor válido.');
      return;
    }
    if (recebido > transaction!.valor) {
      toast.error('O valor recebido não pode ser maior que o total.');
      return;
    }
    if (isParcial && !dataRestante) {
      toast.error('Verifique a data para o restante.');
      return;
    }
    if (recebido > 0 && !dataConclusao) {
      toast.error('Informe a data em que o valor entrou.');
      return;
    }
    if (sumRepasses > recebido) {
      toast.error('O repasse passa do valor que entrou.');
      return;
    }
    for (const r of pendingRepasses) {
       const v = parseFloat(repasseInputs[r.id]) || 0;
       if (v > r.valor || v < 0) {
          toast.error(`Valor inválido (maior que o maximo) no repasse de: ${r.descricao}`);
          return;
       }
    }

    const tipoConcluido = transaction!.tipo === 'A Receber' ? 'Entrada' : transaction!.tipo === 'A Pagar' ? 'Saída' : transaction!.tipo;
    const tipoRestante = transaction!.tipo === 'A Receber' ? 'A Receber' : transaction!.tipo === 'A Pagar' ? 'A Pagar' : transaction!.tipo;

    let targetPendingId = transaction!.id;

    if (recebido > 0) {
      // 1. Atualizar Pai
      updateTransaction({
        ...transaction!,
        valor: recebido,
        status: 'Concluído',
        tipo: tipoConcluido,
        dataConclusao,
        contaId: contaId || undefined,
        updatedAt: Date.now(),
      });
      
      if (diferenca > 0) {
        targetPendingId = crypto.randomUUID();
        addTransaction({
          ...restanteDe(transaction!, { id: targetPendingId, valor: diferenca, data: dataRestante, parentId: transaction!.parentId }),
          tipo: tipoRestante,
        });
      }
    } else {
      // Recebido 0 puro adiamento global
      updateTransaction({
        ...transaction!,
        data: dataRestante,
        updatedAt: Date.now(),
      });
    }

    // 2. Processar os Repasses
    for (const r of pendingRepasses) {
        const rpPaid = parseFloat(repasseInputs[r.id]) || 0;
        const rpDiff = parseFloat((r.valor - rpPaid).toFixed(2));
        
        if (rpPaid > 0) {
            updateTransaction({
               ...r,
               valor: rpPaid,
               status: 'Concluído',
               tipo: r.tipo === 'A Pagar' ? 'Saída' : r.tipo,
               data: transaction!.data,
               dataConclusao,
               contaId: contaId || undefined,
               parentId: transaction!.id,
               updatedAt: Date.now(),
            });
            
            if (rpDiff > 0) {
               addTransaction(restanteDe(r, { id: crypto.randomUUID(), valor: rpDiff, data: dataRestante, parentId: targetPendingId }));
            }
        } else {
            updateTransaction({
               ...r,
               data: dataRestante,
               parentId: targetPendingId,
               updatedAt: Date.now(),
            });
        }
    }
    
    // 3. Adicionar nota automática no histórico do Processo (se existir)
    if (transaction?.processId) {
      const allP = getProcesses();
      const proc = allP.find(p => p.id === transaction.processId);
      if (proc) {
        const noteText = isParcial
          ? `💰 Pagamento parcial de R$ ${recebido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} efetuado em "${transaction.descricao}". Restante de R$ ${diferenca.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.¹`
          : `✅ Pagamento integral de R$ ${recebido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} efetuado em "${transaction.descricao}".¹`;
        const actionNote = { id: crypto.randomUUID(), data: Date.now(), texto: noteText };
        updateProcess({ ...proc, notas: [actionNote, ...(proc.notas || [])], updatedAt: Date.now() });
      }
    }

    if (recebido > 0 && (transaction!.tipo === 'A Receber' || transaction!.tipo === 'Entrada')) {
      registrarEvento({
        modulo: 'Financeiro',
        texto: `Pagamento recebido — R$ ${recebido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} em "${transaction!.descricao}"`,
        clienteId: transaction!.clienteId,
        trabalhoId: transaction!.processId || null,
      });
    }

    if (recebido > 0) lembrarConta(contaId);

    if (isParcial) {
      toast.success(`Baixa registrada. Restante (R$ ${diferenca.toFixed(2)}) listado.`);
    } else {
      toast.success('Pagamento registrado.');
    }

    onSave();
    onClose();
  }

  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm rounded-[1.25rem] p-5">
        <DialogHeader className="mb-2">
          <DialogTitle className="text-lg font-bold">Registrar recebimento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-1">
          <div className="bg-primary/5 p-3 rounded-lg border border-primary/10">
            <p className="text-xs font-semibold text-primary mb-1">Total Previsto</p>
            <p className="text-sm font-black tabular-nums tracking-tight">R$ {transaction.valor.toFixed(2)}</p>
            <p className="text-[10px] text-muted-foreground font-medium mt-1 uppercase tracking-widest truncate">{transaction.descricao}</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold ml-1 text-foreground/80">Recebeu o valor todo?</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={recebeuTudo ? 'default' : 'outline'} size="sm" className="h-10 text-xs font-semibold"
                onClick={() => { setRecebeuTudo(true); setValorRecebido(String(transaction.valor)); }}>Sim, tudo</Button>
              <Button type="button" variant={!recebeuTudo ? 'default' : 'outline'} size="sm" className="h-10 text-xs font-semibold"
                onClick={() => { setRecebeuTudo(false); setValorRecebido(''); }}>Não, só uma parte</Button>
            </div>
          </div>

          <div className={recebeuTudo ? 'hidden' : 'space-y-1.5 pt-1'}>
             <Label className="text-xs uppercase tracking-wide font-bold ml-1 text-foreground/80">Quanto entrou?</Label>
             <CampoDinheiro
               className="h-12 text-lg font-bold px-4"
               value={valorRecebido}
               onChange={v => setValorRecebido(v)}
             />
          </div>

          {recebido > 0 && (
             <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">{temContas() ? 'Em que dia e em qual conta?' : 'Em que dia o dinheiro entrou?'}</Label>
                <Input
                  type="date"
                  className="h-9 text-sm font-semibold"
                  value={dataConclusao}
                  onChange={e => setDataConclusao(e.target.value)}
                />
                <CampoConta entrada={transaction.tipo === 'A Receber' || transaction.tipo === 'Entrada'} value={contaId} onChange={setContaId} className="h-9 w-full px-3 rounded-md border border-input bg-background text-sm" />
             </div>
          )}

          {isParcial && (
             <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
               <p className="text-[11.5px] text-muted-foreground leading-snug px-0.5">
                 Este pagamento é parcial: o valor recebido acima fica registrado agora, e o restante continua em aberto como um novo lançamento — nenhum pagamento duplicado, é o mesmo valor original dividido em duas partes.
               </p>
               <div className="flex justify-between items-center bg-muted/40 p-3 rounded-xl border border-border/60">
                 <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Valor Restante:</span>
                 <span className="text-base font-black tabular-nums text-foreground/80">R$ {diferenca.toFixed(2)}</span>
               </div>
               
               <div className="p-1 space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">O Restante Será Pago Em:</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      type="button" 
                      variant={restanteDecision === 'manter' ? 'default' : 'outline'} 
                      size="sm" 
                      className={`h-9 text-xs font-semibold tracking-wide ${restanteDecision === 'manter' ? 'shadow-sm text-foreground bg-primary/10 hover:bg-primary/20 hover:text-foreground text-primary' : 'text-muted-foreground'}`} 
                      onClick={() => setRestanteDecision('manter')}
                    >
                      Neste Mês
                    </Button>
                    <Button 
                      type="button" 
                      variant={restanteDecision === 'adiar' ? 'secondary' : 'outline'} 
                      size="sm" 
                      className={`h-9 text-xs font-semibold tracking-wide ${restanteDecision === 'adiar' ? 'shadow-sm text-warning/90 bg-warning/20 hover:bg-warning/30 hover:text-warning' : 'text-muted-foreground'}`} 
                      onClick={() => setRestanteDecision('adiar')}
                    >
                      Mês que Vem
                    </Button>
                  </div>

                  {restanteDecision === 'adiar' && (
                    <div className="space-y-1.5 pt-2 animate-in slide-in-from-top-1 duration-200">
                      <Select value={dataRestante} onValueChange={setDataRestante}>
                        <SelectTrigger className="h-10 text-xs font-bold bg-muted/20">
                           <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                           {monthOptions.map(opt => (
                             <SelectItem key={opt.newDate} value={opt.newDate} className="py-2.5">
                               {opt.label} <span className="opacity-60 font-medium ml-1.5 tabular-nums">({opt.displayDate})</span>
                             </SelectItem>
                           ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
               </div>
             </div>
          )}

          {pendingRepasses.length > 0 && (
            <div className="rounded-xl border border-border p-3.5 space-y-3 bg-background">
              <div>
                <p className="text-[13px] font-semibold">Repasse desta parcela</p>
                <p className="text-[11.5px] text-muted-foreground">Desmarque se vai pagar depois: fica nas contas a pagar.</p>
              </div>
              {pendingRepasses.map(rep => {
                const nome = getPartners().find(p => p.id === rep.partnerId)?.nome ?? rep.descricao.replace(/^Repasse — /, '').split(' — ')[0];
                const pagando = !pagarDepois.has(rep.id);
                return (
                  <div key={rep.id} className="flex flex-col gap-2">
                    <label className="flex items-center gap-2.5 text-[13.5px] cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 accent-action" checked={pagando}
                        onChange={e => setPagarDepois(prev => { const n = new Set(prev); if (e.target.checked) n.delete(rep.id); else n.add(rep.id); return n; })} />
                      <span>Paguei <strong className="font-semibold">{nome}</strong>{recebeuTudo ? <> · <span className="font-mono-hbs">{reais(rep.valor)}</span></> : null}</span>
                    </label>
                    {pagando && !recebeuTudo && (
                      <div className="flex items-center gap-2 pl-6">
                        <span className="text-[12px] text-muted-foreground">Quanto:</span>
                        <CampoDinheiro className="h-9 text-sm font-semibold w-40" value={repasseInputs[rep.id] ?? ''} onChange={v => handleRepasseChange(rep.id, v)} />
                        <span className="text-[11.5px] text-muted-foreground">de {reais(rep.valor)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Button onClick={handleConfirm} size="lg" className="w-full mt-2 font-bold tracking-wide shadow-md">
            Confirmar Recebimento
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
