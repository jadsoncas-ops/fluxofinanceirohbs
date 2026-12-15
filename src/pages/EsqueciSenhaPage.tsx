import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { TelaAcesso, CAMPO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Button } from '@/components/ui/button';
import { pedirNovaSenha } from '@/lib/auth';
import { toast } from 'sonner';

/** Esqueci a senha: manda o link para /definir-senha. A resposta é a mesma exista ou não a
 *  conta, para a tela não revelar quais e-mails estão cadastrados. */
export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await pedirNovaSenha(email.trim());
      setEnviado(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(/rate|seconds/i.test(msg) ? 'Aguarde um minuto antes de pedir outro link.' : 'Não foi possível enviar o link. Tente de novo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <TelaAcesso>
      {enviado ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Veja seu e-mail</h2>
          <p className="text-[15px] text-muted-foreground">Se <strong className="text-foreground">{email.trim()}</strong> tiver conta, chega em instantes um link para criar uma senha nova. Confira também a caixa de spam.</p>
          <Link to="/login" className="font-bold text-blue hover:text-blue-hover text-[14px]">Voltar para Entrar →</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-[28px] font-bold -tracking-[.01em] text-foreground">Esqueci a senha</h2>
            <p className="text-[15px] text-muted-foreground">Informe o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
          </div>
          <label className={CAMPO_ACESSO}>
            E-mail
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="voce@suaempresa.com.br" />
          </label>
          <Button type="submit" className="w-full min-h-11" disabled={loading}>{loading ? 'Enviando…' : 'Enviar link'}</Button>
          <Link to="/login" className="font-bold text-blue hover:text-blue-hover text-[14px]">← Voltar para Entrar</Link>
        </form>
      )}
    </TelaAcesso>
  );
}
