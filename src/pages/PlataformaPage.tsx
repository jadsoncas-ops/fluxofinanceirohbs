import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { definirPlanoDaEmpresa, empresasDaPlataforma, souDonoDaPlataforma, type EmpresaDaPlataforma } from '@/lib/auth';
import { NOME_DO_PLANO, situacaoDoPlano, textoDaSituacao, type Plano } from '@/lib/plano';
import { StatusChip } from '@/components/ui/StatusChip';

const OPCOES: Plano[] = ['teste', 'essencial', 'escritorio', 'empresa', 'cortesia'];
const CAMPO = 'h-9 px-2.5 rounded-lg border border-border bg-background text-[13px]';

/** Painel do dono da plataforma: empresas, plano e registro de pagamento (Pix recebido na conta). */
export default function PlataformaPage() {
  const [permitido, setPermitido] = useState<boolean | null>(null);
  const [empresas, setEmpresas] = useState<EmpresaDaPlataforma[]>([]);
  const hoje = new Date().toISOString().slice(0, 10);

  async function carregar() {
    try { setEmpresas(await empresasDaPlataforma()); } catch { toast.error('Não foi possível carregar as empresas.'); }
  }
  useEffect(() => { void souDonoDaPlataforma().then(ok => { setPermitido(ok); if (ok) void carregar(); }); }, []);

  if (permitido === null) return <p className="p-6 text-muted-foreground">Carregando…</p>;
  if (!permitido) return <p className="p-6 text-muted-foreground">Esta página é só para quem opera a plataforma.</p>;

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pt-2 pb-14">
      <header className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">Plataforma</span>
        <h1 className="text-[30px] font-bold -tracking-[.015em]">Empresas e assinaturas</h1>
        <p className="text-[15px] text-muted-foreground">Recebeu o Pix de uma assinatura? Ajuste o plano e o "pago até" e salve. Só números aparecem aqui, nunca dados de clientes.</p>
      </header>
      <section className="bg-card border border-border rounded-[14px] overflow-hidden">
        {empresas.map((e, i) => <LinhaEmpresa key={e.id} empresa={e} hoje={hoje} primeira={i === 0} onSalvo={carregar} />)}
        {!empresas.length && <p className="p-5 text-muted-foreground">Nenhuma empresa.</p>}
      </section>
    </div>
  );
}

function LinhaEmpresa({ empresa, hoje, primeira, onSalvo }: { empresa: EmpresaDaPlataforma; hoje: string; primeira: boolean; onSalvo: () => void }) {
  const [plano, setPlano] = useState(empresa.plano);
  const [pagoAte, setPagoAte] = useState(empresa.pago_ate ?? '');
  const [obs, setObs] = useState(empresa.observacao_plano ?? '');
  const [salvando, setSalvando] = useState(false);
  const s = situacaoDoPlano(empresa, hoje);
  const mudou = plano !== empresa.plano || pagoAte !== (empresa.pago_ate ?? '') || obs !== (empresa.observacao_plano ?? '');

  async function salvar() {
    setSalvando(true);
    try {
      await definirPlanoDaEmpresa(empresa.id, plano, pagoAte || null, obs);
      toast.success(`Plano de ${empresa.nome} atualizado.`);
      onSalvo();
    } catch {
      toast.error('Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={'flex flex-col gap-3 px-5 py-4' + (primeira ? '' : ' border-t border-divider')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{empresa.nome}</span>
          <span className="text-[12.5px] text-muted-foreground">Desde {new Date(empresa.criada_em).toLocaleDateString('pt-BR')} · {empresa.usuarios} usuários · {empresa.clientes} clientes · {empresa.trabalhos} trabalhos</span>
        </span>
        <StatusChip tone={empresa.pode_gravar ? (s.avisar ? 'yellow' : 'green') : 'red'}>{empresa.pode_gravar ? (s.avisar ? 'Vence em breve' : 'Ativa') : 'Somente leitura'}</StatusChip>
      </div>
      <span className="text-[13px] text-muted-foreground">{textoDaSituacao(s)}</span>
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="flex flex-col gap-1 text-[12px] font-semibold">Plano
          <select className={CAMPO} value={plano} onChange={e => setPlano(e.target.value)}>
            {OPCOES.map(p => <option key={p} value={p}>{NOME_DO_PLANO[p]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold">Pago até
          <input type="date" className={CAMPO} value={pagoAte} onChange={e => setPagoAte(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold flex-1 min-w-[200px]">Observação
          <input className={CAMPO} value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: Pix de dez/2026 recebido em 10/12" />
        </label>
        <button onClick={salvar} disabled={!mudou || salvando} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold disabled:opacity-40">{salvando ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </div>
  );
}
