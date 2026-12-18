import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Botao } from '@/components/hbs/Botao';
import { apagarDaLixeira, listarLixeira, type ItemLixeira } from '@/lib/storage';
import { DIAS_NA_LIXEIRA, restaurar } from '@/lib/lixeira';

const DIA = 24 * 60 * 60 * 1000;

/** "hoje", "ontem", "há 3 dias" e quantos dias faltam para sumir. */
export function quandoNaLixeira(excluidoEm: string, agora = Date.now()): { quando: string; restam: number } {
  const dias = Math.max(0, Math.floor((agora - new Date(excluidoEm).getTime()) / DIA));
  const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  return { quando, restam: Math.max(0, DIAS_NA_LIXEIRA - dias) };
}

/** Lixeira: o que foi excluído nos últimos 30 dias, com "Restaurar" e "Apagar de vez". */
export function LixeiraDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [itens, setItens] = useState<ItemLixeira[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [apagarDeVez, setApagarDeVez] = useState<ItemLixeira | null>(null);

  const carregar = useCallback(async () => {
    try { setItens(await listarLixeira()); }
    catch (e) { console.error(e); setItens([]); toast.error('Não foi possível abrir a lixeira.'); }
  }, []);

  useEffect(() => { if (open) { setItens(null); void carregar(); } }, [open, carregar]);

  async function trazerDeVolta(item: ItemLixeira) {
    setOcupado(item.id);
    if (await restaurar(item.id)) setItens(v => (v ?? []).filter(i => i.id !== item.id));
    setOcupado(null);
  }

  async function confirmarApagarDeVez() {
    const item = apagarDeVez;
    setApagarDeVez(null);
    if (!item) return;
    setOcupado(item.id);
    try {
      await apagarDaLixeira(item.id);
      setItens(v => (v ?? []).filter(i => i.id !== item.id));
      toast.success('Apagado de vez.');
    } catch (e) {
      console.error(e);
      toast.error('Não foi possível apagar.');
    }
    setOcupado(null);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={v => !v && onClose()}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Lixeira</DialogTitle>
            <DialogDescription>O que foi excluído fica aqui por {DIAS_NA_LIXEIRA} dias. Depois some sozinho.</DialogDescription>
          </DialogHeader>
          {itens === null && <p className="text-[14px] text-muted-foreground py-6 text-center">Abrindo…</p>}
          {itens?.length === 0 && (
            <div className="py-8 text-center">
              <Trash2 className="w-6 h-6 text-muted-foreground mx-auto mb-2" strokeWidth={1.6} />
              <p className="text-[14px] text-muted-foreground">A lixeira está vazia.</p>
            </div>
          )}
          {!!itens?.length && (
            <ul className="-mx-1 max-h-[60vh] overflow-y-auto divide-y divide-divider">
              {itens.map(item => {
                const { quando, restam } = quandoNaLixeira(item.excluidoEm);
                return (
                  <li key={item.id} className="flex items-center gap-3 px-1 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-medium truncate">{item.rotulo}</p>
                      <p className="text-[12.5px] text-muted-foreground">{item.tipo === 'Lançamento' ? 'Movimentação' : item.tipo} · excluído {quando} · some em {restam} {restam === 1 ? 'dia' : 'dias'}</p>
                    </div>
                    <Botao pequeno disabled={ocupado === item.id} onClick={() => trazerDeVolta(item)}>
                      <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                    </Botao>
                    <button
                      type="button"
                      title="Apagar de vez"
                      aria-label={`Apagar ${item.rotulo} de vez`}
                      disabled={ocupado === item.id}
                      onClick={() => setApagarDeVez(item)}
                      className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!apagarDeVez} onOpenChange={v => !v && setApagarDeVez(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar de vez?</AlertDialogTitle>
            <AlertDialogDescription>
              "{apagarDeVez?.rotulo}" sai da lixeira e não dá mais para trazer de volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarApagarDeVez} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar de vez</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
