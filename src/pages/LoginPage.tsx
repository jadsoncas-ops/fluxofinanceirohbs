import { useState, FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { TelaAcesso, CAMPO_ACESSO, BOTAO_ACESSO, TITULO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Botao } from '@/components/hbs/Botao';
import { signIn } from '@/lib/auth';
import { toast } from 'sonner';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const location = useLocation();
  const auth = useAuth();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const session = await signIn(email.trim(), password);
      if (!session) throw new Error('Sessão não foi criada.');
      // Não navega daqui: quando o perfil carregar, o <Navigate> abaixo leva para a tela certa.
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg.includes('Invalid login credentials') ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente novamente.');
      setLoading(false);
    }
  }

  // Já logado (acabou de entrar ou abriu /login com a sessão guardada): segue direto. Conta sem
  // empresa também segue: a guarda das telas mostra o aviso "ainda não tem acesso".
  if (auth.session && !auth.loading) return <Navigate to={from} replace />;

  return (
    <TelaAcesso>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className={TITULO_ACESSO}>Entrar</h2>
          <p className="text-[15px] text-muted-foreground">Use o e-mail do seu escritório.</p>
        </div>
        <label className={CAMPO_ACESSO}>
          E-mail
          <input className={CAMPO} type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="voce@seuescritorio.com.br" />
        </label>
        <label className={CAMPO_ACESSO}>
          <span className="flex items-center justify-between">Senha<Link to="/esqueci-senha" className="font-semibold text-action hover:text-action-hover">Esqueci a senha</Link></span>
          <input className={CAMPO} type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Sua senha" />
        </label>
        <Botao type="submit" variante="primario" className={BOTAO_ACESSO} disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}</Botao>
        <p className="text-[14px] text-muted-foreground text-center">Ainda não usa? <Link to="/cadastro" className="font-bold text-action hover:text-action-hover">Criar conta do escritório</Link></p>
        <p className="text-[14px] text-muted-foreground text-center">Quer conhecer antes? <a href="/demo" className="font-bold text-action hover:text-action-hover">Ver demonstração</a></p>
        <p className="text-[13px] text-muted-foreground text-center"><Link to="/termos" className="hover:text-foreground">Termos de uso</Link> · <Link to="/privacidade" className="hover:text-foreground">Privacidade</Link></p>
      </form>
    </TelaAcesso>
  );
}
