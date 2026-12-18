import { useId } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Plus, Trash2 } from 'lucide-react';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { aplicarForma, dividirPorPercentual, formasDePagamento, MARCOS_SUGERIDOS, type FormaPagamento } from '@/lib/comercial/formasPagamento';
import { formatBRL } from '@/lib/comercial/precificacao';
import { hojeIso, lerValor } from '@/lib/novoServico';
import type { PropostaParcela } from '@/lib/types';

/** Parcela em digitação. `id` e `transactionId` só existem nas parcelas de um contrato. */
export interface LinhaParcela { id?: string; transactionId?: string; descricao: string; valor: string; vencimento: string; marco: boolean }

const paraTexto = (v: number) => (v > 0 ? v.toFixed(2).replace('.', ',') : '');

export const linhaDaParcela = (p: PropostaParcela & { id?: string; transactionId?: string }): LinhaParcela =>
  ({ id: p.id, transactionId: p.transactionId, descricao: p.descricao, valor: paraTexto(p.valor), vencimento: p.vencimento || '', marco: !!p.marco });

export const parcelaDaLinha = (l: LinhaParcela): PropostaParcela =>
  ({ descricao: l.descricao.trim(), valor: lerValor(l.valor), vencimento: l.vencimento || undefined, ...(l.marco ? { marco: true } : {}) });

/** Quanto falta (positivo) ou sobra para as parcelas fecharem com o total. */
export const faltaNasParcelas = (linhas: LinhaParcela[], total: number) =>
  Math.round((total - linhas.reduce((s, l) => s + lerValor(l.valor), 0)) * 100) / 100;

/** A forma de pagamento que as linhas seguem; sem nenhuma, as condições são próprias deste caso. */
function formaDasLinhas(linhas: LinhaParcela[], total: number): FormaPagamento | undefined {
  return formasDePagamento().find(f => {
    if (f.parcelas.length !== linhas.length) return false;
    const valores = dividirPorPercentual(total, f.parcelas.map(p => p.percentual));
    return f.parcelas.every((p, i) => p.descricao === linhas[i].descricao && p.marco === linhas[i].marco && valores[i] === lerValor(linhas[i].valor));
  });
}

/** O total mudou: quem segue uma forma de pagamento (ou tem parcela única) é dividido de novo, sem mexer nas datas. */
export function redividir(linhas: LinhaParcela[], antes: number, agora: number): LinhaParcela[] {
  const percentuais = linhas.length === 1 ? [100] : formaDasLinhas(linhas, antes)?.parcelas.map(p => p.percentual);
  if (!percentuais) return linhas;
  return dividirPorPercentual(agora, percentuais).map((v, i) => ({ ...linhas[i], valor: paraTexto(v) }));
}

/** Forma de pagamento e parcelas: por data ou por etapa do serviço (assinatura, protocolo…). */
export function ParcelasEditor({ linhas, onChange, total, trocarForma = true }: {
  linhas: LinhaParcela[];
  onChange: (linhas: LinhaParcela[]) => void;
  total: number;
  /** `false` quando já há parcela recebida: trocar tudo mudaria o que o cliente já pagou. */
  trocarForma?: boolean;
}) {
  const lista = useId();
  const falta = faltaNasParcelas(linhas, total);
  const atual = formaDasLinhas(linhas, total);

  const mudar = (i: number, parte: Partial<LinhaParcela>) => onChange(linhas.map((l, idx) => (idx === i ? { ...l, ...parte } : l)));

  function usarForma(id: string) {
    const forma = formasDePagamento().find(f => f.id === id);
    if (!forma) return;
    // Mantém a ligação com as cobranças já lançadas, na ordem.
    onChange(aplicarForma(forma, total, hojeIso()).map((p, i) => ({ ...linhaDaParcela(p), id: linhas[i]?.id, transactionId: linhas[i]?.transactionId })));
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold">Forma de pagamento</span>
        <select className={CAMPO} value={atual?.id ?? ''} disabled={!trocarForma} onChange={e => usarForma(e.target.value)}>
          {!atual && <option value="">Personalizada</option>}
          {formasDePagamento().map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
        <span className="text-[13px] text-muted-foreground">
          {trocarForma
            ? <>Escolha uma e ajuste abaixo se precisar. <a href="/configuracoes?secao=pagamento" target="_blank" rel="noreferrer" className="underline">Configurar as formas</a></>
            : 'Já há parcela recebida: ajuste as que faltam uma a uma.'}
        </span>
      </label>

      <datalist id={lista}>{MARCOS_SUGERIDOS.map(m => <option key={m} value={m} />)}</datalist>
      {linhas.map((l, i) => (
        <div key={i} className="rounded-[10px] border border-border p-3 grid gap-2 grid-cols-[1fr_36px] sm:grid-cols-[1fr_130px_36px] items-center">
          <input aria-label={`Descrição da parcela ${i + 1}`} list={l.marco ? lista : undefined} className={`${CAMPO} max-sm:col-span-2`} value={l.descricao} onChange={e => mudar(i, { descricao: e.target.value })} placeholder={l.marco ? 'Ex.: Na assinatura do contrato' : 'Ex.: Entrada'} />
          <CampoDinheiro nativo aria-label={`Valor da parcela ${i + 1}`} className={CAMPO} value={l.valor} onChange={v => mudar(i, { valor: v })} />
          <button type="button" disabled={linhas.length === 1} onClick={() => onChange(linhas.filter((_, idx) => idx !== i))} aria-label={`Remover parcela ${i + 1}`} className="w-9 h-9 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg disabled:opacity-30 disabled:pointer-events-none">
            <Trash2 className="w-4 h-4" />
          </button>
          <div className="col-span-full flex flex-wrap items-center gap-2 text-[13px]">
            <select aria-label={`Quando vence a parcela ${i + 1}`} className={`${CAMPO} sm:w-[210px]`} value={l.marco ? 'marco' : 'data'} onChange={e => mudar(i, { marco: e.target.value === 'marco' })}>
              <option value="marco">Vence nesta etapa</option>
              <option value="data">Vence numa data</option>
            </select>
            <label className="flex items-center gap-2 text-muted-foreground">
              {l.marco ? 'Data prevista' : 'Vencimento'}
              <input aria-label={`Data da parcela ${i + 1}`} className={`${CAMPO} sm:w-[170px]`} type="date" value={l.vencimento} onChange={e => mudar(i, { vencimento: e.target.value })} />
            </label>
          </div>
        </div>
      ))}
      {linhas.some(l => l.marco) && <p className="text-[13px] text-muted-foreground">Na parcela por etapa, o contrato mostra a etapa. A data prevista serve só para o seu Financeiro.</p>}
      <div>
        <Botao pequeno onClick={() => onChange([...linhas, { descricao: `Parcela ${linhas.length + 1}`, valor: paraTexto(Math.max(0, falta)), vencimento: linhas[linhas.length - 1]?.vencimento || hojeIso(), marco: false }])}><Plus className="w-4 h-4" /> Parcela</Botao>
      </div>
      {falta !== 0 && <p role="alert" className="text-[13px] text-tone-red-fg">As parcelas somam {formatBRL(total - falta)}: {falta > 0 ? `faltam ${formatBRL(falta)}` : `sobram ${formatBRL(-falta)}`}.</p>}
    </div>
  );
}
