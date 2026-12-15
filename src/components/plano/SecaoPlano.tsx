import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { minhaEmpresa, souDonoDaPlataforma, type MinhaEmpresa } from '@/lib/auth';
import { NOME_DO_PLANO, PLANOS, situacaoDoPlano, textoDaSituacao, type Plano } from '@/lib/plano';
import { LEGAL } from '@/lib/legal';
import { cn } from '@/lib/utils';

/** Configurações › Plano: situação, planos e como pagar. Troca de plano é feita pela plataforma. */
export function SecaoPlano() {
  const [empresa, setEmpresa] = useState<MinhaEmpresa | null>(null);
  const [dono, setDono] = useState(false);
  useEffect(() => { void minhaEmpresa().then(setEmpresa); void souDonoDaPlataforma().then(setDono); }, []);
  if (!empresa) return <p className="p-[22px] text-[14px] text-muted-foreground">Carregando…</p>;
  const s = situacaoDoPlano(empresa, new Date().toISOString().slice(0, 10));
  const plano = (empresa.plano ?? 'cortesia') as Plano;

  return (
    <div className="flex flex-col gap-5 p-[22px]">
      <div className={cn('rounded-[12px] px-4 py-3.5 flex flex-col gap-1',
        s.estado === 'somente_leitura' ? 'bg-tone-red-bg text-tone-red-fg' : s.avisar ? 'bg-tone-yellow-bg text-tone-yellow-fg' : 'bg-tone-green-bg text-tone-green-fg')}>
        <span className="text-[15px] font-bold">Plano {NOME_DO_PLANO[plano] ?? plano}</span>
        <span className="text-[14px]">{textoDaSituacao(s)}</span>
      </div>

      {plano !== 'cortesia' && (
        <>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            {PLANOS.map(p => (
              <div key={p.id} className={cn('rounded-[12px] border p-4 flex flex-col gap-1', p.id === plano ? 'border-blue' : 'border-border')}>
                <span className="text-[15px] font-bold">{p.nome}{p.id === plano && <span className="text-blue text-[12px] font-semibold"> · atual</span>}</span>
                <span className="text-[12.5px] text-muted-foreground">{p.para}</span>
                <span className="text-[13px]">{p.inclui}</span>
              </div>
            ))}
          </div>
          <div className="text-[14px] text-muted-foreground flex flex-col gap-1">
            <span><strong className="text-foreground">Como pagar:</strong> por Pix, com os dados enviados por {LEGAL.email}. Assim que o pagamento é registrado, a data acima é atualizada.</span>
            <span>Se a assinatura vencer, o sistema fica somente leitura depois de 7 dias: nada é apagado, e você pode ver e exportar tudo.</span>
          </div>
        </>
      )}

      {dono && <Link to="/plataforma" className="self-start min-h-9 px-3.5 rounded-lg border border-border text-[13px] font-semibold grid place-items-center">Painel da plataforma (empresas e pagamentos)</Link>}
    </div>
  );
}
