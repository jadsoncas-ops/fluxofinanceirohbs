import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { bootstrapStorage, isStorageReady } from '@/lib/storage';
import { signOut } from '@/lib/auth';

export function RequireAuth() {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  const [storageReady, setStorageReady] = useState(isStorageReady());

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
          <p className="text-[15px] text-muted-foreground">A conta foi criada, mas não está ligada à equipe. Peça a um administrador o código de convite e crie a conta com ele, ou fale com quem administra o sistema.</p>
          <div className="flex justify-center gap-2 mt-2">
            <button onClick={() => window.location.reload()} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">Tentar de novo</button>
            <button onClick={() => signOut()} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">Sair</button>
          </div>
        </div>
      </div>
    );
  }
  if (!storageReady) {
    return <div className="h-screen grid place-items-center text-[13px] text-mute-2">Sincronizando dados…</div>;
  }
  return <Outlet />;
}
