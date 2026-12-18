import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { Transaction } from '@/lib/types';
import { updateTransaction, addTransaction, getTransactions, getProcesses, getPartners, updateProcess, registrarEvento } from '@/lib/storage';
import { toast } from 'sonner';
import { restanteDe } from '@/lib/financeiro/restante';
import { dataBr, dataDoRestante, umMesDepois, type EscolhaRestante } from '@/lib/financeiro/dataRestante';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';
import { cn } from '@/lib/utils';

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hojeIso = () => new Date().toISOString().slice(0, 10);

/** Botão de escolha (uma entre várias), no tamanho de toque do padrão novo. */
function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={cn('min-h-11 px-3 rounded-[10px] border text-[14px] font-medium text-left transition-colors', ativo ? 'border-action bg-action/10 text-foreground' : 'border-border text-muted-foreground hover:border-foreground/40')}>
      {children}
    </button>
  );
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
  // Para quando fica o restante: a mesma data, daqui a 1 mês ou uma data livre.
  const [escolhaRestante, setEscolhaRestante] = useState<EscolhaRestante>('mesma');
  const [dataOutra, setDataOutra] = useState('');
  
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
      setEscolhaRestante('mesma');
      setDataOutra('');
      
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

  const dataRestante = transaction ? dataDoRestante(escolhaRestante, transaction.data, dataOutra, hojeIso()) : '';
  const entrada = transaction ? (transaction.tipo === 'A Receber' || transaction.tipo === 'Entrada') : true;

  // Recebeu só uma parte: o repasse sugerido é a mesma fração da parcela.
  const proporcional = (valorRepasse: number) =>
    transaction && transaction.valor > 0 ? Math.round(valorRepasse * Math.min(1, recebido / transaction.valor) * 100) / 100 : valorRepasse;

  useEffect(() => {
    if (!transaction) return;
    const next: Record<string, string> = {};
    for (const r of pendingRepasses) next[r.id] = pagarDepois.has(r.id) ? '0' : String(recebeuTudo ? r.valor : proporcional(r.valor));
    setRepasseInputs(next);
  }, [recebido, recebeuTudo, pendingRepasses, pagarDepois]); // eslint-disable-line react-hooks/exhaustive-deps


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
      toast.error('Escolha a data do restante.');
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
      toast.success(`Registrado. Faltam ${reais(diferenca)} para ${dataBr(dataRestante)}.`);
    } else {
      toast.success(entrada ? 'Recebimento registrado.' : 'Pagamento registrado.');
    }

    onSave();
    onClose();
  }

  if (!transaction) return null;

  const mesQueVem = umMesDepois(transaction.data, hojeIso());
  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md rounded-[16px] p-5 max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[19px] font-bold">{entrada ? 'Registrar recebimento' : 'Registrar pagamento'}</DialogTitle>
          <DialogDescription className="text-[14px] break-words">
            {transaction.descricao} · <span className="font-mono-hbs font-semibold text-foreground">{reais(transaction.valor)}</span> · vence {dataBr(transaction.data)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-1">
          <Campo rotulo={entrada ? 'Recebeu o valor todo?' : 'Pagou o valor todo?'}>
            <div className="grid grid-cols-2 gap-2">
              <Opcao ativo={recebeuTudo} onClick={() => { setRecebeuTudo(true); setValorRecebido(String(transaction.valor)); }}>Sim, tudo</Opcao>
              <Opcao ativo={!recebeuTudo} onClick={() => { setRecebeuTudo(false); setValorRecebido(''); }}>Não, só uma parte</Opcao>
            </div>
          </Campo>

          {!recebeuTudo && (
            <Campo rotulo={entrada ? 'Quanto entrou?' : 'Quanto saiu?'} dica="Deixe em branco se não entrou nada e só quer mudar a data">
              <CampoDinheiro autoFocus className={cn(CAMPO, 'font-mono-hbs text-[17px] font-semibold')} value={valorRecebido} onChange={v => setValorRecebido(v)} />
            </Campo>
          )}

          {recebido > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-3">
              <Campo rotulo={entrada ? 'Dia em que entrou' : 'Dia em que saiu'}>
                <input type="date" className={CAMPO} value={dataConclusao} onChange={e => setDataConclusao(e.target.value)} />
              </Campo>
              {temContas() && (
                <Campo rotulo="Conta">
                  <CampoConta entrada={entrada} value={contaId} onChange={setContaId} className={CAMPO} />
                </Campo>
              )}
            </div>
          )}

          {isParcial && (
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <div className="flex justify-between items-baseline gap-3 text-[15px]">
                <span className="font-semibold">Fica faltando</span>
                <span className="font-mono-hbs font-bold">{reais(diferenca)}</span>
              </div>
              <Campo rotulo="Para quando fica o restante?">
                <div className="flex flex-col gap-2">
                  <Opcao ativo={escolhaRestante === 'mesma'} onClick={() => setEscolhaRestante('mesma')}>Mesma data · {dataBr(transaction.data)}</Opcao>
                  <Opcao ativo={escolhaRestante === 'mes'} onClick={() => setEscolhaRestante('mes')}>Daqui a 1 mês · {dataBr(mesQueVem)}</Opcao>
                  <Opcao ativo={escolhaRestante === 'outra'} onClick={() => { setEscolhaRestante('outra'); if (!dataOutra) setDataOutra(mesQueVem); }}>Outra data</Opcao>
                  {escolhaRestante === 'outra' && (
                    <input type="date" aria-label="Data do restante" className={CAMPO} value={dataOutra} onChange={e => setDataOutra(e.target.value)} />
                  )}
                </div>
              </Campo>
            </div>
          )}

          {pendingRepasses.length > 0 && (
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <div>
                <p className="text-[15px] font-semibold">Repasse desta parcela</p>
                <p className="text-[13px] text-muted-foreground">Desmarque se vai pagar depois: fica nas contas a pagar.</p>
              </div>
              {pendingRepasses.map(rep => {
                const nome = getPartners().find(p => p.id === rep.partnerId)?.nome ?? rep.descricao.replace(/^Repasse — /, '').split(' — ')[0];
                const pagando = !pagarDepois.has(rep.id);
                return (
                  <div key={rep.id} className="flex flex-col gap-2">
                    <label className="flex items-center gap-2.5 min-h-11 text-[15px] cursor-pointer">
                      <input type="checkbox" className="w-5 h-5 accent-action flex-none" checked={pagando}
                        onChange={e => setPagarDepois(prev => { const n = new Set(prev); if (e.target.checked) n.delete(rep.id); else n.add(rep.id); return n; })} />
                      <span>Paguei <strong className="font-semibold">{nome}</strong>{recebeuTudo ? <> · <span className="font-mono-hbs">{reais(rep.valor)}</span></> : null}</span>
                    </label>
                    {pagando && !recebeuTudo && (
                      <div className="flex flex-wrap items-center gap-2 pl-7">
                        <CampoDinheiro className={cn(CAMPO, 'w-40 font-mono-hbs')} value={repasseInputs[rep.id] ?? ''} onChange={v => handleRepasseChange(rep.id, v)} />
                        <span className="text-[13px] text-muted-foreground">de {reais(rep.valor)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Botao onClick={onClose}>Cancelar</Botao>
            <Botao variante="primario" onClick={handleConfirm}>{recebido > 0 ? (entrada ? 'Registrar recebimento' : 'Registrar pagamento') : 'Mudar a data'}</Botao>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
