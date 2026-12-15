import { useEffect, useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { TelaAcesso, CAMPO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Button } from '@/components/ui/button';
import { signUp, countProfiles } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export default function CadastroPage() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [fechado, setFechado] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    countProfiles().then(n => setFechado(n >= 2)).catch(() => setFechado(false));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signUp(email.trim(), password, nome.trim(), inviteCode.trim());
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        toast.success('Conta criada.');
        navigate('/', { replace: true });
      } else {
        toast.success('Conta criada. Verifique seu e-mail para confirmar antes de entrar.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      console.error('Falha no cadastro:', err);
      const msg = err instanceof Error ? err.message : 'Não foi possível criar a conta.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <TelaAcesso>
      {fechado ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Cadastro encerrado</h2>
          <p className="text-[15px] text-muted-foreground">As contas do escritório já foram criadas. Se precisar de acesso, fale com um administrador.</p>
          <Link to="/login" className="font-bold text-blue hover:text-blue-hover text-[14px]">Ir para Entrar →</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Criar conta</h2>
          <p className="text-[15px] text-muted-foreground">Crie a conta administradora da sua empresa para começar a configurar o HBS.</p>
          </div>
          <label className={CAMPO_ACESSO}>Seu nome<Input value={nome} onChange={e => setNome(e.target.value)} required autoFocus autoComplete="name" /></label>
          <label className={CAMPO_ACESSO}>E-mail<Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="voce@suaempresa.com.br" /></label>
          <label className={CAMPO_ACESSO}>Senha<Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" /></label>
          {!fechado && <label className={CAMPO_ACESSO}>Código de convite <span className="font-normal text-muted-foreground">(necessário para usuários adicionais)</span><Input value={inviteCode} onChange={e => setInviteCode(e.target.value)} /></label>}
          <Button type="submit" className="w-full min-h-11" disabled={loading}>{loading ? 'Criando…' : 'Criar conta'}</Button>
          <div className="p-4 rounded-[12px] bg-[#F4F6F9] flex flex-wrap items-center justify-between gap-2.5 text-[14px]">
            <span>Já tem conta?</span>
            <Link to="/login" className="font-bold text-blue hover:text-blue-hover">Entrar →</Link>
          </div>
        </form>
      )}
    </TelaAcesso>
  );
}
