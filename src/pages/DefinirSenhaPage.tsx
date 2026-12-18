import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { TelaAcesso, CAMPO_ACESSO, BOTAO_ACESSO, TITULO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Botao } from '@/components/hbs/Botao';
import { definirSenha, precisaAceitarTermos } from '@/lib/auth';
import { AceiteTermos } from '@/components/hbs/AceiteTermos';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

/** Destino dos links de "Esqueci a senha" e do convite por e-mail. O Supabase já abre a sessão
 *  a partir do link; aqui a pessoa só escolhe a senha. */
export default function DefinirSenhaPage() {
  const { session, loading: carregando } = useAuth();
  const [password, setPassword] = useState('');
  const [repetir, setRepetir] = useState('');
  const [loading, setLoading] = useState(false);
  const [aceito, setAceito] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== repetir) { toast.error('As duas senhas não são iguais.'); return; }
    const pedeAceite = precisaAceitarTermos(session?.user.user_metadata);
    if (pedeAceite && !aceito) { toast.error('Aceite os Termos de uso e a Política de privacidade para continuar.'); return; }
    setLoading(true);
    try {
      await definirSenha(password, pedeAceite);
      toast.success('Senha criada.');
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(/different from the old/i.test(msg) ? 'Use uma senha diferente da anterior.' : /weak|at least/i.test(msg) ? 'Senha fraca. Use pelo menos 8 caracteres.' : 'Não foi possível salvar a senha.');
    } finally {
      setLoading(false);
    }
  }

  if (carregando) {
    return <TelaAcesso><p className="text-[15px] text-muted-foreground">Abrindo o link…</p></TelaAcesso>;
  }

  if (!session) {
    return (
      <TelaAcesso>
        <div className="flex flex-col gap-3">
          <h2 className={TITULO_ACESSO}>Link vencido</h2>
          <p className="text-[15px] text-muted-foreground">Este link já foi usado ou passou da validade. Peça outro e use o mais recente.</p>
          <Link to="/esqueci-senha" className="font-bold text-action hover:text-action-hover text-[14px]">Pedir outro link →</Link>
        </div>
      </TelaAcesso>
    );
  }

  return (
    <TelaAcesso>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className={TITULO_ACESSO}>Criar senha</h2>
          <p className="text-[15px] text-muted-foreground">Para a conta <strong className="text-foreground">{session.user.email}</strong>.</p>
        </div>
        <label className={CAMPO_ACESSO}>
          Senha nova
          <input className={CAMPO} type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoFocus autoComplete="new-password" placeholder="Mínimo de 8 caracteres" />
        </label>
        <label className={CAMPO_ACESSO}>
          Repita a senha
          <input className={CAMPO} type="password" value={repetir} onChange={e => setRepetir(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        {precisaAceitarTermos(session.user.user_metadata) && <AceiteTermos aceito={aceito} onChange={setAceito} />}
        <Botao type="submit" variante="primario" className={BOTAO_ACESSO} disabled={loading}>{loading ? 'Salvando…' : 'Salvar e entrar'}</Botao>
      </form>
    </TelaAcesso>
  );
}
