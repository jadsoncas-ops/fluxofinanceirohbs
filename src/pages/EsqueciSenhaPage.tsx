import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { TelaAcesso, CAMPO_ACESSO, BOTAO_ACESSO, TITULO_ACESSO } from '@/components/hbs/TelaAcesso';
import { Botao } from '@/components/hbs/Botao';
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
          <h2 className={TITULO_ACESSO}>Veja seu e-mail</h2>
          <p className="text-[15px] text-muted-foreground">Se <strong className="text-foreground">{email.trim()}</strong> tiver conta, chega em instantes um link para criar uma senha nova. Confira também a caixa de spam.</p>
          <Link to="/login" className="font-bold text-action hover:text-action-hover text-[14px]">Voltar para Entrar →</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className={TITULO_ACESSO}>Esqueci a senha</h2>
            <p className="text-[15px] text-muted-foreground">Informe o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
          </div>
          <label className={CAMPO_ACESSO}>
            E-mail
            <input className={CAMPO} type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus autoComplete="email" placeholder="voce@suaempresa.com.br" />
          </label>
          <Botao type="submit" variante="primario" className={BOTAO_ACESSO} disabled={loading}>{loading ? 'Enviando…' : 'Enviar link'}</Botao>
          <Link to="/login" className="font-bold text-action hover:text-action-hover text-[14px]">← Voltar para Entrar</Link>
        </form>
      )}
    </TelaAcesso>
  );
}
