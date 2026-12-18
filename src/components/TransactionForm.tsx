import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Transaction, TransactionType, TransactionStatus } from '@/lib/types';
import { CampoCategoria } from '@/components/financeiro/CampoCategoria';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';

import { updateTransaction, addTransaction, deleteTransaction, getClients, getProcesses } from '@/lib/storage';
import { toast } from 'sonner';
import { Trash2, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { excluirComDesfazer } from '@/lib/lixeira';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: () => void;
  editItem?: Transaction | null;
}

/** Lançamento avulso — sem cliente, sem trabalho, sem parcelamento e sem repasse: é só pra despesas gerais
 *  do escritório (aluguel, internet, etc). Qualquer coisa ligada a um cliente ou trabalho nasce lá, não aqui. */
export function TransactionForm({ open, onClose, onSave, editItem }: Props) {
  const [tipo, setTipo] = useState<TransactionType>('Saída');
  const [categoria, setCategoria] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<TransactionStatus>('Concluído');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [clienteId, setClienteId] = useState('');
  const [processId, setProcessId] = useState('');
  const [contaId, setContaId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editItem?.id) {
      setTipo(editItem.tipo);
      setCategoria(editItem.categoria);
      setDescricao(editItem.descricao);
      setValor(String(editItem.valor));
      setData(editItem.data);
      setStatus(editItem.status);
      setClienteId(editItem.clienteId || '');
      setProcessId(editItem.processId || '');
      setContaId(editItem.contaId || (editItem.status === 'Concluído' ? '' : contaInicial()));
    } else {
      // Sem editItem.id: pode ser um rascunho do Cérebro (AssistenteHbs) com valor/descrição/categoria
      // já extraídos do pedido em texto livre — o usuário ainda revisa e confirma tudo antes de salvar.
      const seed = editItem as Partial<Transaction> | null;
      setTipo(seed?.tipo || 'Saída');
      setCategoria(seed?.categoria || '');
      setDescricao(seed?.descricao || '');
      setValor(seed?.valor != null ? String(seed.valor) : '');
      setData(seed?.data || new Date().toISOString().slice(0, 10));
      setStatus('Concluído');
      setClienteId(seed?.clienteId || '');
      setProcessId('');
      setContaId(contaInicial());
    }
  }, [editItem, open]);

  const numValor = parseFloat(valor) || 0;
  const clientes = getClients();
  const trabalhosDoCliente = clienteId ? getProcesses().filter(p => p.clienteId === clienteId && !p.isArchived) : [];

  function statusParaTipo(t: TransactionType, s: TransactionStatus): TransactionType {
    const isPago = s === 'Concluído';
    if (t === 'Entrada' || t === 'A Receber') return isPago ? 'Entrada' : 'A Receber';
    return isPago ? 'Saída' : 'A Pagar';
  }

  function handleSave() {
    if (!categoria || !descricao || !valor || !data) {
      toast.error('Preencha todos os campos obrigatórios.');
      return;
    }
    if (numValor <= 0) {
      toast.error('Valor inválido.');
      return;
    }

    const tipoFinal = statusParaTipo(tipo, status);
    // Este form não tem um passo de confirmação separado (diferente do PartialPaymentModal) —
    // se já nasce/vira Concluído aqui, a data digitada É a data real, então vira a dataConclusao.
    const dataConclusaoFinal = status === 'Concluído' ? (editItem?.dataConclusao || data) : undefined;

    // Só o que já aconteceu fica numa conta. Vazio numa edição limpa a conta que havia.
    const contaFinal = status === 'Concluído' && contaId ? contaId : (editItem?.contaId ? '' : undefined);
    if (status === 'Concluído') lembrarConta(contaId);
    if (editItem?.id) {
      updateTransaction({ ...editItem, tipo: tipoFinal, categoria, descricao, valor: numValor, data, status, dataConclusao: dataConclusaoFinal, clienteId: clienteId || undefined, processId: processId || undefined, contaId: contaFinal, updatedAt: Date.now() });
      toast.success('Alterações salvas.');
    } else {
      addTransaction({
        id: crypto.randomUUID(),
        data,
        tipo: tipoFinal,
        categoria,
        descricao,
        valor: numValor,
        status,
        dataConclusao: dataConclusaoFinal,
        contaId: contaFinal,
        isRepasse: false,
        clienteId: clienteId || undefined,
        processId: processId || undefined,
      });
      toast.success('Registrado.');
    }

    onSave();
    onClose();
  }

  function handleDelete() {
    if (!editItem?.id) return;
    const t = editItem;
    excluirComDesfazer('Movimentação', t.descricao || 'Movimentação', l => deleteTransaction(t.id!, l));
    setShowDeleteConfirm(false);
    onSave();
    onClose();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={v => !v && onClose()}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div><DialogTitle className="text-lg font-semibold">{editItem?.id ? 'Editar movimentação' : 'Nova movimentação'}</DialogTitle><p className="text-[12px] text-muted-foreground mt-1">Registre o essencial agora. Os detalhes podem ser ajustados depois.</p></div>
              {editItem?.id && (
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/70 hover:text-destructive" onClick={() => setShowDeleteConfirm(true)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            <div>
              <div className="text-[12.5px] uppercase tracking-[.08em] font-semibold text-mute-2 mb-2">O que aconteceu?</div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setTipo('Entrada'); setCategoria(''); }} className={`rounded-xl border-2 p-3 text-left transition-all ${tipo === 'Entrada' || tipo === 'A Receber' ? 'border-success bg-success-soft' : 'border-border bg-card hover:border-success/50'}`}>
                  <ArrowDownCircle className="w-5 h-5 text-success mb-2" /><div className="text-[13px] font-semibold">Entrou dinheiro</div><div className="text-[12.5px] text-muted-foreground mt-0.5">Receita ou recebimento</div>
                </button>
                <button type="button" onClick={() => { setTipo('Saída'); setCategoria(''); }} className={`rounded-xl border-2 p-3 text-left transition-all ${tipo === 'Saída' || tipo === 'A Pagar' ? 'border-destructive bg-destructive-soft' : 'border-border bg-card hover:border-destructive/50'}`}>
                  <ArrowUpCircle className="w-5 h-5 text-destructive mb-2" /><div className="text-[13px] font-semibold">Saiu dinheiro</div><div className="text-[12.5px] text-muted-foreground mt-0.5">Despesa ou pagamento</div>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-surface-2 border border-border p-3.5">
              <Label className="text-[12.5px] uppercase tracking-[.08em] text-mute-2">Quanto?</Label>
              <div className="flex items-center gap-2 mt-1"><span className="text-xl font-semibold text-mute-2">R$</span><CampoDinheiro semPrefixo value={valor} onChange={v => setValor(v)} className="h-12 border-0 bg-transparent p-0 text-[28px] font-semibold focus-visible:ring-0" autoFocus /></div>
            </div>

            <div className="text-[12.5px] uppercase tracking-[.08em] font-semibold text-mute-2 -mb-2">Informações básicas</div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Cliente (opcional)</Label>
                <Select value={clienteId || '__none__'} onValueChange={v => { setClienteId(v === '__none__' ? '' : v); setProcessId(''); }}>
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhum</SelectItem>
                    {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Trabalho (opcional)</Label>
                <Select value={processId || '__none__'} onValueChange={v => {
                  setProcessId(v === '__none__' ? '' : v);
                  // Entrada ligada a um trabalho: categoria = serviço do trabalho, se ainda não escolheu.
                  const proc = getProcesses().find(p => p.id === v);
                  if (proc && !categoria && (tipo === 'Entrada' || tipo === 'A Receber')) setCategoria(categoriaDoTrabalho(proc.tipoTrabalho));
                }} disabled={!clienteId || trabalhosDoCliente.length === 0}>
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhum</SelectItem>
                    {trabalhosDoCliente.map(p => <SelectItem key={p.id} value={p.id}>{p.objeto || 'Trabalho'}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={status} onValueChange={v => setStatus(v as TransactionStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Concluído">{tipo === 'Entrada' || tipo === 'A Receber' ? 'Já recebi' : 'Já paguei'}</SelectItem>
                    <SelectItem value="Pendente">{tipo === 'Entrada' || tipo === 'A Receber' ? 'A receber' : 'A pagar'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {status === 'Concluído' && temContas() && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{tipo === 'Entrada' || tipo === 'A Receber' ? 'Entrou em qual conta' : 'Saiu de qual conta'}</Label>
                  <CampoConta entrada={tipo === 'Entrada' || tipo === 'A Receber'} value={contaId} onChange={setContaId} className="h-10 w-full px-3 rounded-md border border-input bg-background text-sm" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Categoria</Label>
                <CampoCategoria key={tipo} tipo={tipo} value={categoria} onChange={setCategoria}
                  className="h-10 px-3 rounded-md border border-input bg-background text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Data</Label>
                <Input type="date" value={data} onChange={e => setData(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Descrição</Label>
              <Input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex: Internet do escritório" />
            </div>

            <Button onClick={handleSave} className="w-full h-11 rounded-xl text-[13px]">{editItem?.id ? 'Salvar movimentação' : 'Registrar movimentação'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este valor</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir este valor? Fica 30 dias na lixeira, de onde dá para trazer de volta.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
