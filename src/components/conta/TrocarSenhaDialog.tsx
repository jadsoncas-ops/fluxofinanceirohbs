import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Botao } from '@/components/hbs/Botao';
import { Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { problemaNaSenhaNova, trocarSenha } from '@/lib/auth';

/** Trocar a senha estando logado: pede a atual (para ninguém trocar no seu computador aberto) e a nova duas vezes. */
export function TrocarSenhaDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAtual(''); setNova(''); setConfirmacao(''); setMostrar(false); setErro(null);
  }, [open]);

  async function salvar() {
    if (!atual) { setErro('Digite a senha atual.'); return; }
    const problema = problemaNaSenhaNova(atual, nova, confirmacao);
    if (problema) { setErro(problema); return; }
    setSalvando(true);
    setErro(null);
    try {
      await trocarSenha(atual, nova);
      toast.success('Senha trocada. Use a nova da próxima vez que entrar.');
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível trocar a senha.');
    } finally {
      setSalvando(false);
    }
  }

  const tipo = mostrar ? 'text' : 'password';
  return (
    <Dialog open={open} onOpenChange={v => !v && !salvando && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Trocar senha</DialogTitle>
          <DialogDescription>Pelo menos 8 caracteres. Uma frase curta que só você conhece é mais segura que um nome com números.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={e => { e.preventDefault(); void salvar(); }}>
          <Campo rotulo="Senha atual">
            <input className={CAMPO} type={tipo} autoComplete="current-password" value={atual} onChange={e => setAtual(e.target.value)} autoFocus />
          </Campo>
          <Campo rotulo="Senha nova">
            <input className={CAMPO} type={tipo} autoComplete="new-password" value={nova} onChange={e => setNova(e.target.value)} />
          </Campo>
          <Campo rotulo="Repita a senha nova">
            <input className={CAMPO} type={tipo} autoComplete="new-password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} />
          </Campo>
          <button type="button" onClick={() => setMostrar(m => !m)} className="self-start flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
            {mostrar ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} {mostrar ? 'Esconder senhas' : 'Mostrar senhas'}
          </button>
          {erro && <p role="alert" className="text-[13px] text-tone-red-fg">{erro}</p>}
          <DialogFooter className="gap-2">
            <Botao onClick={onClose} disabled={salvando}>Cancelar</Botao>
            <Botao variante="primario" type="submit" disabled={salvando}>{salvando ? 'Trocando…' : 'Trocar senha'}</Botao>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
