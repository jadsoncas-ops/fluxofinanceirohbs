import { useEffect, useId, useState } from 'react';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Botao } from '@/components/hbs/Botao';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { StatusChip } from '@/components/ui/StatusChip';
import { onStorageChange, salvarFormasDaEmpresa } from '@/lib/storage';
import { erroDaForma, formasDePagamento, MARCOS_SUGERIDOS, somaPercentual, type FormaPagamento, type ParcelaForma } from '@/lib/comercial/formasPagamento';
import { lerValor } from '@/lib/novoServico';

const pct = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
const quando = (p: ParcelaForma) => (p.marco ? '' : p.dias === 0 ? ', na contratação' : `, em ${p.dias} dias`);
const resumo = (f: FormaPagamento) => f.parcelas.map(p => `${pct(p.percentual)}% ${p.descricao}${quando(p)}`).join(' · ');

/** Configurações › Formas de pagamento: as opções que aparecem na proposta e no contrato. */
export function FormasPagamentoEditor({ podeEditar }: { podeEditar: boolean }) {
  const [, setVersao] = useState(0);
  useEffect(() => onStorageChange(() => setVersao(v => v + 1)), []);
  const [editando, setEditando] = useState<FormaPagamento | null>(null);
  const [salvando, setSalvando] = useState(false);
  const formas = formasDePagamento();

  async function gravar(lista: FormaPagamento[], aviso: string) {
    setSalvando(true);
    try {
      await salvarFormasDaEmpresa({ formas: lista });
      toast.success(aviso);
      setEditando(null);
    } catch {
      toast.error('Não foi possível salvar as formas de pagamento. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  if (editando) {
    return <EditorForma inicial={editando} salvando={salvando} onCancelar={() => setEditando(null)}
      onSalvar={f => gravar(formas.some(x => x.id === f.id) ? formas.map(x => (x.id === f.id ? f : x)) : [...formas, f], 'Forma de pagamento salva.')} />;
  }

  return (
    <div>
      {formas.map((f, i) => (
        <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[13px] border-t border-divider">
          <div className="min-w-0 flex-1 basis-[260px]">
            <div className="flex items-center gap-2"><span className="font-semibold text-[15px]">{f.nome}</span>{i === 0 && <StatusChip tone="green">Padrão</StatusChip>}</div>
            <p className="text-[13px] text-muted-foreground mt-0.5">{resumo(f)}</p>
          </div>
          {podeEditar && (
            <div className="flex flex-wrap gap-2">
              {i > 0 && <Botao pequeno disabled={salvando} onClick={() => gravar([f, ...formas.filter(x => x.id !== f.id)], `"${f.nome}" agora é a padrão.`)}><Star className="w-3.5 h-3.5" /> Usar como padrão</Botao>}
              <Botao pequeno onClick={() => setEditando(f)}><Pencil className="w-3.5 h-3.5" /> Editar</Botao>
              <Botao pequeno disabled={salvando || formas.length === 1} aria-label={`Remover ${f.nome}`} onClick={() => gravar(formas.filter(x => x.id !== f.id), `"${f.nome}" removida. Propostas e contratos feitos com ela não mudam.`)}><Trash2 className="w-3.5 h-3.5" /></Botao>
            </div>
          )}
        </div>
      ))}
      <div className="px-[22px] py-4 border-t border-divider">
        {podeEditar
          ? <Botao onClick={() => setEditando({ id: `forma-${Date.now().toString(36)}`, nome: '', parcelas: [{ descricao: MARCOS_SUGERIDOS[0], percentual: 50, marco: true, dias: 0 }, { descricao: '', percentual: 50, marco: true, dias: 30 }] })}><Plus className="w-4 h-4" /> Nova forma</Botao>
          : <p className="text-[13px] text-muted-foreground">Só um administrador muda as formas de pagamento.</p>}
      </div>
    </div>
  );
}

function EditorForma({ inicial, salvando, onSalvar, onCancelar }: { inicial: FormaPagamento; salvando: boolean; onSalvar: (f: FormaPagamento) => void; onCancelar: () => void }) {
  const lista = useId();
  const [nome, setNome] = useState(inicial.nome);
  const [parcelas, setParcelas] = useState(() => inicial.parcelas.map(p => ({ ...p, texto: pct(p.percentual) })));
  const mudar = (i: number, parte: Partial<(typeof parcelas)[number]>) => setParcelas(ps => ps.map((p, idx) => (idx === i ? { ...p, ...parte } : p)));
  const soma = somaPercentual(parcelas);

  function salvar() {
    const forma: FormaPagamento = { id: inicial.id, nome: nome.trim(), parcelas: parcelas.map(({ texto: _t, ...p }) => ({ ...p, descricao: p.descricao.trim() })) };
    const erro = erroDaForma(forma);
    if (erro) { toast.error(erro); return; }
    onSalvar(forma);
  }

  return (
    <div className="p-[22px] flex flex-col gap-4 max-w-[760px]">
      <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">Nome</span>
        <input className={CAMPO} value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Assinatura + protocolo na prefeitura" />
      </label>
      <datalist id={lista}>{MARCOS_SUGERIDOS.map(m => <option key={m} value={m} />)}</datalist>
      {parcelas.map((p, i) => (
        <div key={i} className="rounded-[10px] border border-border p-3 grid gap-2 grid-cols-[1fr_36px] sm:grid-cols-[1fr_100px_36px] items-center">
          <input aria-label={`Descrição da parcela ${i + 1}`} list={p.marco ? lista : undefined} className={`${CAMPO} max-sm:col-span-2`} value={p.descricao} onChange={e => mudar(i, { descricao: e.target.value })} placeholder="Ex.: Na assinatura do contrato" />
          <label className="relative"><input aria-label={`Percentual da parcela ${i + 1}`} className={`${CAMPO} pr-8`} inputMode="decimal" value={p.texto} onChange={e => mudar(i, { texto: e.target.value, percentual: lerValor(e.target.value) })} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span></label>
          <button type="button" disabled={parcelas.length === 1} onClick={() => setParcelas(ps => ps.filter((_, idx) => idx !== i))} aria-label={`Remover parcela ${i + 1}`} className="w-9 h-9 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
          <div className="col-span-full flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <select aria-label={`Quando vence a parcela ${i + 1}`} className={`${CAMPO} sm:w-[210px]`} value={p.marco ? 'marco' : 'data'} onChange={e => mudar(i, { marco: e.target.value === 'marco' })}>
              <option value="marco">Vence nesta etapa</option>
              <option value="data">Vence numa data</option>
            </select>
            <label className="flex items-center gap-2">{p.marco ? 'Previsão em' : 'Vence em'}
              <input aria-label={`Dias da parcela ${i + 1}`} className={`${CAMPO} !w-[84px]`} type="number" min={0} value={p.dias} onChange={e => mudar(i, { dias: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /> dias
            </label>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Botao pequeno onClick={() => setParcelas(ps => { const resto = Math.max(0, Math.round((100 - somaPercentual(ps)) * 100) / 100); return [...ps, { descricao: '', percentual: resto, texto: pct(resto), marco: true, dias: (ps[ps.length - 1]?.dias ?? 0) + 30 }]; })}><Plus className="w-4 h-4" /> Parcela</Botao>
        <span className="text-[13px] text-muted-foreground">Soma: {pct(soma)}%</span>
      </div>
      <p className="text-[13px] text-muted-foreground">Os dias contam a partir da proposta. Nas parcelas por etapa, servem só de previsão para o Financeiro.</p>
      <div className="flex gap-2"><Botao variante="primario" disabled={salvando} onClick={salvar}>Salvar forma</Botao><Botao onClick={onCancelar}>Cancelar</Botao></div>
    </div>
  );
}
