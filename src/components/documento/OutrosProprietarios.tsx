import type { EstadoCivil, ProprietarioGeral } from '@/lib/types';
import { CampoEdicao, campoInputCls } from './CampoEdicao';
import { juntarNomes } from '@/lib/producao/proprietarios';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

/**
 * Editor dos demais proprietários de um documento (o primeiro fica nos campos de sempre).
 * `sugeridos`: coproprietários do cadastro que ainda não estão na lista, para puxar com um toque.
 */
export function OutrosProprietarios({ lista, onChange, sugeridos = [], rotulo = 'proprietário', completo = true }: {
  lista: ProprietarioGeral[];
  onChange: (l: ProprietarioGeral[]) => void;
  sugeridos?: ProprietarioGeral[];
  rotulo?: string;
  /** false = só nome e CPF (ex.: confrontantes da anuência). */
  completo?: boolean;
}) {
  const mudar = (i: number, p: Partial<ProprietarioGeral>) => onChange(lista.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const faltam = sugeridos.filter(s => !lista.some(l => (l.cpf && l.cpf === s.cpf) || l.nome.trim().toLowerCase() === s.nome.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-2.5">
      {lista.map((p, i) => (
        <div key={i} className="flex flex-col gap-2.5 rounded-lg border border-border bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold">{i + 2}º {rotulo}</span>
            <button type="button" onClick={() => onChange(lista.filter((_, j) => j !== i))} className="text-[12px] text-destructive font-medium">Remover</button>
          </div>
          <div className="grid gap-2.5" style={{ gridTemplateColumns: '2fr 1fr' }}>
            <CampoEdicao label="Nome completo"><input className={campoInputCls} value={p.nome} onChange={e => mudar(i, { nome: e.target.value })} /></CampoEdicao>
            <CampoEdicao label="CPF"><input className={campoInputCls} value={p.cpf} onChange={e => mudar(i, { cpf: e.target.value })} /></CampoEdicao>
          </div>
          {completo && (
            <>
              <div className="grid gap-2.5" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                <CampoEdicao label="Nacionalidade"><input className={campoInputCls} value={p.nacionalidade || ''} onChange={e => mudar(i, { nacionalidade: e.target.value })} placeholder="Brasileiro(a)" /></CampoEdicao>
                <CampoEdicao label="Estado civil">
                  <select className={campoInputCls} value={p.estadoCivil || ''} onChange={e => mudar(i, { estadoCivil: (e.target.value || undefined) as EstadoCivil | undefined })}>
                    <option value="">Selecione</option>
                    {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </CampoEdicao>
                <CampoEdicao label="Profissão"><input className={campoInputCls} value={p.profissao || ''} onChange={e => mudar(i, { profissao: e.target.value })} /></CampoEdicao>
              </div>
              <div className="grid gap-2.5" style={{ gridTemplateColumns: '1fr 2fr' }}>
                <CampoEdicao label="RG"><input className={campoInputCls} value={p.rg || ''} onChange={e => mudar(i, { rg: e.target.value })} /></CampoEdicao>
                <CampoEdicao label="Endereço"><input className={campoInputCls} value={p.endereco || ''} onChange={e => mudar(i, { endereco: e.target.value })} /></CampoEdicao>
              </div>
            </>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange([...lista, { nome: '', cpf: '' }])} className="h-8 px-3 rounded-lg border border-border bg-white text-[12px] font-medium">+ Adicionar {rotulo}</button>
        {faltam.length > 0 && (
          <button type="button" onClick={() => onChange([...lista, ...faltam])} className="h-8 px-3 rounded-lg border border-border bg-white text-[12px] font-medium">
            Puxar do cadastro: {juntarNomes(faltam.map(f => f.nome))}
          </button>
        )}
      </div>
    </div>
  );
}
