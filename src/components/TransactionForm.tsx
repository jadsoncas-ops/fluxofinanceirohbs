import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Botao } from '@/components/hbs/Botao';
import { SideDrawer, Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Opcoes } from '@/components/hbs/Opcoes';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Transaction, TransactionType, TransactionStatus } from '@/lib/types';
import { CampoCategoria } from '@/components/financeiro/CampoCategoria';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';

import { updateTransaction, addTransaction, deleteTransaction, getClients, getProcesses } from '@/lib/storage';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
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
  const entrada = tipo === 'Entrada' || tipo === 'A Receber';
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
      <SideDrawer open={open} onClose={onClose} rotulo="Financeiro" titulo={editItem?.id ? 'Editar movimentação' : 'Nova movimentação'} descricao="Registre o essencial agora. Os detalhes podem ser ajustados depois." largura={640}
        rodape={<>
          {editItem?.id ? <Botao variante="claro" onClick={() => setShowDeleteConfirm(true)} className="text-destructive"><Trash2 className="w-4 h-4" /> Excluir</Botao> : <Botao onClick={onClose}>Cancelar</Botao>}
          <Botao variante="primario" onClick={handleSave}>{editItem?.id ? 'Salvar movimentação' : 'Registrar movimentação'}</Botao>
        </>}>
        <form className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); handleSave(); }}>
          <Campo rotulo="O que aconteceu?">
            <Opcoes rotulo="O que aconteceu?" valor={entrada ? 'entrada' : 'saida'} opcoes={[{ valor: 'entrada', texto: 'Entrou dinheiro' }, { valor: 'saida', texto: 'Saiu dinheiro' }]}
              onChange={v => { setTipo(v === 'entrada' ? 'Entrada' : 'Saída'); setCategoria(''); }} />
          </Campo>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo rotulo="Valor" obrigatorio><CampoDinheiro nativo value={valor} onChange={v => setValor(v)} className={cn(CAMPO, 'font-mono-hbs')} autoFocus /></Campo>
            <Campo rotulo="Data" obrigatorio><input type="date" value={data} onChange={e => setData(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <Campo rotulo="Descrição" obrigatorio><input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: Internet do escritório" className={CAMPO} /></Campo>
          <Campo rotulo="Situação">
            {/* "Parcial" (pago em parte) aparece como em aberto e continua Parcial se não mudar. */}
            <Opcoes rotulo="Situação" valor={status === 'Concluído' ? 'Concluído' : 'Pendente'} opcoes={[{ valor: 'Concluído', texto: entrada ? 'Já recebi' : 'Já paguei' }, { valor: 'Pendente', texto: entrada ? 'A receber' : 'A pagar' }]}
              onChange={v => setStatus(v === 'Concluído' ? 'Concluído' : editItem?.status === 'Parcial' ? 'Parcial' : 'Pendente')} />
          </Campo>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo rotulo="Categoria" obrigatorio><CampoCategoria key={tipo} tipo={tipo} value={categoria} onChange={setCategoria} className={CAMPO} /></Campo>
            {status === 'Concluído' && temContas() && (
              <Campo rotulo={entrada ? 'Entrou em qual conta' : 'Saiu de qual conta'}>
                <CampoConta entrada={entrada} value={contaId} onChange={setContaId} className={CAMPO} />
              </Campo>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo rotulo="Cliente" dica="Opcional.">
              <select value={clienteId} onChange={e => { setClienteId(e.target.value); setProcessId(''); }} className={CAMPO}>
                <option value="">Nenhum</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Trabalho" dica="Opcional.">
              <select value={processId} disabled={!clienteId || trabalhosDoCliente.length === 0} onChange={e => {
                const v = e.target.value;
                setProcessId(v);
                // Entrada ligada a um trabalho: categoria = serviço do trabalho, se ainda não escolheu.
                const proc = getProcesses().find(p => p.id === v);
                if (proc && !categoria && entrada) setCategoria(categoriaDoTrabalho(proc.tipoTrabalho));
              }} className={CAMPO}>
                <option value="">Nenhum</option>
                {trabalhosDoCliente.map(p => <option key={p.id} value={p.id}>{p.objeto || 'Trabalho'}</option>)}
              </select>
            </Campo>
          </div>
          <button type="submit" className="hidden" />
        </form>
      </SideDrawer>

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
