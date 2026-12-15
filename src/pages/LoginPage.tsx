import { useState, FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { TelaAcesso, CAMPO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Button } from '@/components/ui/button';
import { signIn } from '@/lib/auth';
import { toast } from 'sonner';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const session = await signIn(email.trim(), password);
      if (!session) throw new Error('Sessão não foi criada.');
      await new Promise(resolve => setTimeout(resolve, 150));
      navigate(from, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg.includes('Invalid login credentials') ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <TelaAcesso>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Entrar</h2>
          <p className="text-[15px] text-muted-foreground">Use o e-mail da sua conta na empresa.</p>
        </div>
        <label className={CAMPO_ACESSO}>
          E-mail
          <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="voce@suaempresa.com.br" />
        </label>
        <label className={CAMPO_ACESSO}>
          <span className="flex items-center justify-between">Senha<Link to="/esqueci-senha" className="font-semibold text-blue hover:text-blue-hover">Esqueci a senha</Link></span>
          <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Sua senha" />
        </label>
        <Button type="submit" className="w-full min-h-11" disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}</Button>
        <div className="p-4 rounded-[12px] bg-[#F4F6F9] flex flex-wrap items-center justify-between gap-2.5 text-[14px]">
          <span>Ainda não tem conta?</span>
          <Link to="/cadastro" className="font-bold text-blue hover:text-blue-hover">Criar conta →</Link>
        </div>
        <p className="text-[13px] text-muted-foreground text-center"><Link to="/termos" className="hover:text-foreground">Termos de uso</Link> · <Link to="/privacidade" className="hover:text-foreground">Privacidade</Link></p>
      </form>
    </TelaAcesso>
  );
}
