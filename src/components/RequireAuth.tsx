import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { bootstrapStorage, isStorageReady } from '@/lib/storage';
import { signOut, minhaEmpresa } from '@/lib/auth';
import { ADIAR_PRIMEIRO_ACESSO } from '@/lib/empresa';
import { emDemonstracao } from '@/lib/demo/modo';

export function RequireAuth() {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  const [storageReady, setStorageReady] = useState(isStorageReady());
  // Empresa nova: o administrador passa pelo Primeiro acesso antes de usar (pode adiar).
  const [faltaPrimeiroAcesso, setFaltaPrimeiroAcesso] = useState<boolean | null>(null);

  useEffect(() => {
    if (!profile) return;
    if (profile.role !== 'admin' || emDemonstracao() || sessionStorage.getItem(ADIAR_PRIMEIRO_ACESSO)) { setFaltaPrimeiroAcesso(false); return; }
    minhaEmpresa().then(e => setFaltaPrimeiroAcesso(e?.primeiro_acesso_concluido === false)).catch(() => setFaltaPrimeiroAcesso(false));
  }, [profile]);

  useEffect(() => {
    if (!session || !profile) return;
    if (isStorageReady()) { setStorageReady(true); return; }
    bootstrapStorage().then(() => setStorageReady(true));
  }, [session, profile]);

  if (loading) {
    return <div className="h-screen grid place-items-center text-[13px] text-mute-2">Carregando…</div>;
  }
  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (!profile) {
    return (
      <div className="h-screen grid place-items-center px-6">
        <div className="max-w-[420px] flex flex-col gap-3 text-center">
          <h1 className="text-[22px] font-bold">Sua conta ainda não tem acesso</h1>
          <p className="text-[15px] text-muted-foreground">A conta foi criada, mas não está ligada a nenhuma empresa. Peça a um administrador que envie um convite para o seu e-mail, ou fale com quem administra o sistema.</p>
          <div className="flex justify-center gap-2 mt-2">
            <button onClick={() => window.location.reload()} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">Tentar de novo</button>
            <button onClick={() => signOut()} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">Sair</button>
          </div>
        </div>
      </div>
    );
  }
  if (!storageReady || faltaPrimeiroAcesso === null) {
    return <div className="h-screen grid place-items-center text-[13px] text-mute-2">Sincronizando dados…</div>;
  }
  if (faltaPrimeiroAcesso && location.pathname !== '/primeiro-acesso') {
    return <Navigate to="/primeiro-acesso" replace />;
  }
  return <Outlet />;
}
