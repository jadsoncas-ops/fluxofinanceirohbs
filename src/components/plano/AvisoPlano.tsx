import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { minhaEmpresa, type MinhaEmpresa } from '@/lib/auth';
import { situacaoDoPlano, textoDaSituacao } from '@/lib/plano';
import { cn } from '@/lib/utils';

/** Faixa no topo: avisa antes do fim do teste/assinatura e explica o somente leitura. */
export function AvisoPlano() {
  const [empresa, setEmpresa] = useState<MinhaEmpresa | null>(null);
  useEffect(() => { void minhaEmpresa().then(setEmpresa); }, []);
  if (!empresa?.plano) return null;
  const s = situacaoDoPlano(empresa, new Date().toISOString().slice(0, 10));
  if (!s.avisar) return null;
  const bloqueado = s.estado === 'somente_leitura';
  return (
    <div role="status" className={cn('no-print flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-[12px] mb-4 text-[13.5px]',
      bloqueado ? 'bg-tone-red-bg text-tone-red-fg' : 'bg-tone-yellow-bg text-tone-yellow-fg')}>
      <span className="font-medium">{textoDaSituacao(s)}</span>
      <Link to="/configuracoes?secao=plano" className="font-semibold underline underline-offset-2">Ver plano e como pagar</Link>
    </div>
  );
}
