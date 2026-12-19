import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { emDemonstracao } from '@/lib/demo/modo';

interface Profile {
  id: string;
  nome: string | null;
  role: string;
  pode_aprovar_documentos?: boolean;
  empresa_id?: string;
}

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, profile: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, profile: null, loading: true });

  useEffect(() => {
    if (emDemonstracao()) {
      // Visitante da demonstração: administrador de um escritório fictício, sem conta de verdade.
      setState({ session: { user: { id: 'demo' } } as Session, profile: { id: 'demo', nome: 'Visitante', role: 'admin', pode_aprovar_documentos: true, empresa_id: 'demo' }, loading: false });
      return;
    }
    let mounted = true;

    async function loadProfile(session: Session | null) {
      if (!session) {
        if (mounted) setState({ session: null, profile: null, loading: false });
        return;
      }
      // Enquanto o perfil não chega, a tela espera ("Carregando…") em vez de concluir que não há
      // ninguém logado: era isso que mandava de volta para o login logo depois de entrar. Na troca
      // de token do mesmo usuário o perfil já está aí e nada pisca.
      if (mounted) setState(s => s.profile && s.session?.user.id === session.user.id ? { ...s, session } : { ...s, loading: true });
      try {
        // O perfil é criado pelo banco no cadastro; aqui só lemos. Sem perfil = sem acesso.
        const { data } = await supabase.from('hbs_profiles').select('id, nome, role, pode_aprovar_documentos, empresa_id').eq('id', session.user.id).maybeSingle();
        if (mounted) setState({ session, profile: data ?? null, loading: false });
      } catch {
        if (mounted) setState({ session, profile: null, loading: false });
      }
    }

    supabase.auth.getSession().then(({ data }) => loadProfile(data.session));

    // Fora do callback: consultar o banco de dentro dele pode travar o cliente de autenticação.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setState(s => s.profile && s.session?.user.id === session.user.id ? { ...s, session } : { ...s, loading: true });
      setTimeout(() => loadProfile(session), 0);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
