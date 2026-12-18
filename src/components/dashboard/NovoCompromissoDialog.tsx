import { useState, useEffect } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { SideDrawer, BlocoPainel, Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getClients, addCompromisso, updateCompromisso, deleteCompromisso } from '@/lib/storage';
import { Compromisso, CORES_COMPROMISSO } from '@/lib/types';
import { cn } from '@/lib/utils';
import { excluirComDesfazer } from '@/lib/lixeira';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Quando informado, o diálogo edita esse compromisso em vez de criar um novo. */
  compromisso?: Compromisso;
  /** Data pré-selecionada ao criar (ex.: dia clicado no widget da semana). */
  dataInicial?: string;
}

export function NovoCompromissoDialog({ open, onClose, compromisso, dataInicial }: Props) {
  const clients = getClients().sort((a, b) => a.nome.localeCompare(b.nome));
  const editando = !!compromisso;
  const [titulo, setTitulo] = useState('');
  const [data, setData] = useState('');
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFim, setHoraFim] = useState('');
  const [comQuem, setComQuem] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [cor, setCor] = useState('roxo');
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (compromisso) {
      setTitulo(compromisso.titulo);
      setData(compromisso.data);
      setHoraInicio(compromisso.horaInicio || '');
      setHoraFim(compromisso.horaFim || '');
      setComQuem(compromisso.comQuem || '');
      setClienteId(compromisso.clienteId || '');
      setCor(compromisso.cor);
    } else {
      setTitulo(''); setData(dataInicial || new Date().toISOString().slice(0, 10));
      setHoraInicio(''); setHoraFim(''); setComQuem(''); setClienteId(''); setCor('roxo');
    }
  }, [open, compromisso, dataInicial]);

  function handleSave() {
    if (!titulo.trim()) { toast.error('Descreva o compromisso.'); return; }
    if (!data) { toast.error('Selecione a data.'); return; }
    const now = Date.now();
    const salvo: Compromisso = {
      ...(compromisso ?? { id: crypto.randomUUID(), createdAt: now }),
      titulo: titulo.trim(),
      data,
      horaInicio: horaInicio || undefined,
      horaFim: horaFim || undefined,
      comQuem: comQuem.trim() || undefined,
      clienteId: clienteId || null,
      cor,
      updatedAt: now,
    };
    if (editando) updateCompromisso(salvo);
    else addCompromisso(salvo);
    toast.success(editando ? 'Compromisso atualizado.' : 'Compromisso criado.');
    onClose();
  }

  function handleDelete() {
    setConfirmarExclusao(true);
  }

  function confirmarExclusaoCompromisso() {
    if (!compromisso) return;
    const c = compromisso;
    excluirComDesfazer('Compromisso', c.titulo, l => deleteCompromisso(c.id, l));
    setConfirmarExclusao(false);
    onClose();
  }

  return (
    <>
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Agenda"
      titulo={editando ? 'Editar compromisso' : 'Novo compromisso'}
      descricao="Reunião, visita ou vistoria com dia e hora marcados."
      largura={640}
      rodape={
        <>
          {editando
            ? <Botao onClick={handleDelete} className="text-destructive"><Trash2 className="w-4 h-4" /> Excluir</Botao>
            : <span />}
          <div className="flex flex-wrap gap-2">
            <Botao onClick={onClose}>Cancelar</Botao>
            <Botao variante="primario" onClick={handleSave}>{editando ? 'Salvar' : 'Criar compromisso'}</Botao>
          </div>
        </>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); handleSave(); }}>
        <BlocoPainel>
          <div className="flex flex-col gap-4">
            <Campo rotulo="O que é" obrigatorio>
              <input autoFocus value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Vistoria no imóvel da Rua X" className={CAMPO} />
            </Campo>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Campo rotulo="Dia" obrigatorio>
                <input type="date" value={data} onChange={e => setData(e.target.value)} className={CAMPO} />
              </Campo>
              <Campo rotulo="Começa">
                <input type="time" value={horaInicio} onChange={e => setHoraInicio(e.target.value)} className={CAMPO} />
              </Campo>
              <Campo rotulo="Termina">
                <input type="time" value={horaFim} onChange={e => setHoraFim(e.target.value)} className={CAMPO} />
              </Campo>
            </div>
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Quem participa" descricao="Opcional.">
          <div className="flex flex-col gap-4">
            <Campo rotulo="Cliente">
              <select className={CAMPO} value={clienteId} onChange={e => setClienteId(e.target.value)}>
                <option value="">Nenhum</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Com quem mais">
              <input value={comQuem} onChange={e => setComQuem(e.target.value)} placeholder="Ex.: corretor, síndico, fiscal da prefeitura" className={CAMPO} />
            </Campo>
          </div>
        </BlocoPainel>

        <Campo rotulo="Cor na agenda">
          <div role="radiogroup" aria-label="Cor na agenda" className="flex flex-wrap items-center gap-2.5">
            {Object.entries(CORES_COMPROMISSO).map(([nome, hsl]) => (
              <button
                key={nome}
                type="button"
                role="radio"
                aria-checked={cor === nome}
                aria-label={nome}
                onClick={() => setCor(nome)}
                title={nome}
                className={cn('w-10 h-10 rounded-full flex-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue', cor === nome && 'ring-[3px] ring-offset-2 ring-foreground')}
                style={{ backgroundColor: `hsl(${hsl})` }}
              />
            ))}
          </div>
        </Campo>
        <button type="submit" className="hidden" />
      </form>
    </SideDrawer>

    <AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir compromisso</AlertDialogTitle>
          <AlertDialogDescription>Excluir "{compromisso?.titulo}"? Fica 30 dias na lixeira, de onde dá para trazer de volta.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={confirmarExclusaoCompromisso} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
