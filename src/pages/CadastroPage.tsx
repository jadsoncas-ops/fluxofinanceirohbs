import { useState, FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { TelaAcesso, CAMPO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Button } from '@/components/ui/button';
import { signUp } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AceiteTermos } from '@/components/hbs/AceiteTermos';
import { cn } from '@/lib/utils';

type Modo = 'empresa' | 'convite';

/** Criar conta: abrir a conta de uma empresa nova (vira administrador e passa pelo Primeiro
 *  acesso) ou entrar numa empresa que já usa o sistema, com o código de convite. */
export default function CadastroPage() {
  const [params] = useSearchParams();
  const [modo, setModo] = useState<Modo>(params.get('convite') ? 'convite' : 'empresa');
  const [empresa, setEmpresa] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(params.get('convite') ?? '');
  const [loading, setLoading] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [aceito, setAceito] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!aceito) { toast.error('Para criar a conta, aceite os Termos de uso e a Política de privacidade.'); return; }
    setLoading(true);
    try {
      await signUp(email.trim(), password, nome.trim(), modo === 'empresa' ? { empresaNome: empresa } : { inviteCode });
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        toast.success('Conta criada.');
        navigate('/', { replace: true });
      } else {
        setConfirmar(true);
      }
    } catch (err) {
      console.error('Falha no cadastro:', err);
      const msg = err instanceof Error ? err.message : '';
      toast.error(/already registered/i.test(msg) ? 'Este e-mail já tem conta. Use Entrar ou Esqueci a senha.' : msg || 'Não foi possível criar a conta.');
    } finally {
      setLoading(false);
    }
  }

  if (confirmar) {
    return (
      <TelaAcesso>
        <div className="flex flex-col gap-3">
          <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Confirme seu e-mail</h2>
          <p className="text-[15px] text-muted-foreground">Enviamos um link para <strong className="text-foreground">{email.trim()}</strong>. Abra o e-mail e toque no link para ativar a conta. Depois é só entrar.</p>
          <Link to="/login" className="font-bold text-blue hover:text-blue-hover text-[14px]">Ir para Entrar →</Link>
        </div>
      </TelaAcesso>
    );
  }

  return (
    <TelaAcesso>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Criar conta</h2>
          <p className="text-[15px] text-muted-foreground">
            {modo === 'empresa' ? 'Abra a conta da sua empresa. Você será o administrador e configura o resto em seguida.' : 'Entre na equipe de uma empresa que já usa o portal.'}
          </p>
        </div>
        <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-[#F4F6F9]">
          {([['empresa', 'Empresa nova'], ['convite', 'Tenho um convite']] as const).map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => setModo(id)}
              className={cn('min-h-10 rounded-lg text-[14px] font-semibold', modo === id ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground')}>
              {rotulo}
            </button>
          ))}
        </div>
        {modo === 'empresa' && (
          <label className={CAMPO_ACESSO}>Nome da empresa<Input value={empresa} onChange={e => setEmpresa(e.target.value)} required maxLength={120} autoComplete="organization" placeholder="Como aparece para os clientes" /></label>
        )}
        <label className={CAMPO_ACESSO}>Seu nome<Input value={nome} onChange={e => setNome(e.target.value)} required autoComplete="name" /></label>
        <label className={CAMPO_ACESSO}>E-mail<Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="voce@suaempresa.com.br" /></label>
        <label className={CAMPO_ACESSO}>Senha<Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Mínimo de 8 caracteres" /></label>
        {modo === 'convite' && (
          <label className={CAMPO_ACESSO}>Código de convite<Input value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} required placeholder="Peça ao administrador da empresa" /></label>
        )}
        <AceiteTermos aceito={aceito} onChange={setAceito} />
        <Button type="submit" className="w-full min-h-11" disabled={loading}>{loading ? 'Criando…' : modo === 'empresa' ? 'Criar conta da empresa' : 'Entrar na equipe'}</Button>
        <div className="p-4 rounded-[12px] bg-[#F4F6F9] flex flex-wrap items-center justify-between gap-2.5 text-[14px]">
          <span>Já tem conta?</span>
          <Link to="/login" className="font-bold text-blue hover:text-blue-hover">Entrar →</Link>
        </div>
      </form>
    </TelaAcesso>
  );
}
