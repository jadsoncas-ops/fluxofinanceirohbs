import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Trash2, Plus } from 'lucide-react';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Process } from '@/lib/types';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';
import { CampoCategoria } from '@/components/financeiro/CampoCategoria';
import { getClients, getProcesses, addTransaction, registrarEvento } from '@/lib/storage';

interface ParcelaInput {
  descricao: string;
  valor: number;
  data: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  /** Quando informado, trava cliente e trabalho neste Trabalho — usado ao abrir a partir da ficha do Trabalho. */
  trabalhoFixo?: Process;
  /** Quando informado (sem trabalhoFixo), pré-seleciona o cliente mas deixa o trabalho livre — usado ao abrir a partir da ficha do Cliente. */
  clienteIdInicial?: string;
  /** Pré-preenche valor total e descrição — usado quando já se sabe quanto falta receber (ex.: saldo do contrato). */
  valorInicial?: number;
  descricaoInicial?: string;
}

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Novo recebimento — único ou parcelado em N vezes, cada parcela com data própria. Cada parcela vira um Transaction 'A Receber' independente, e aparece em Próximos compromissos assim que estiver dentro de 15 dias. */
export function NovoRecebimentoDialog({ open, onClose, onCreated, trabalhoFixo, clienteIdInicial, valorInicial, descricaoInicial }: Props) {
  const clients = useMemo(() => getClients(), [open]);
  const [clienteId, setClienteId] = useState(trabalhoFixo?.clienteId || clienteIdInicial || '');
  const trabalhosDoCliente = useMemo(() => getProcesses().filter(p => !p.isArchived && p.clienteId === clienteId), [clienteId]);
  const [trabalhoId, setTrabalhoId] = useState(trabalhoFixo?.id || '');
  const [descricaoBase, setDescricaoBase] = useState(descricaoInicial || '');
  // A categoria segue o serviço do trabalho escolhido; dá para trocar ou escrever outra.
  const categoriaPadrao = (id?: string) => categoriaDoTrabalho(getProcesses().find(p => p.id === id)?.tipoTrabalho);
  const [categoria, setCategoria] = useState(() => categoriaPadrao(trabalhoFixo?.id));
  const [modo, setModo] = useState<'unico' | 'parcelado'>('unico');
  const [valorTotal, setValorTotal] = useState(valorInicial ? String(valorInicial) : '');
  const [parcelas, setParcelas] = useState<ParcelaInput[]>([{ descricao: '', valor: valorInicial || 0, data: todayPlus(0) }]);

  useEffect(() => {
    if (!open) return;
    setClienteId(trabalhoFixo?.clienteId || clienteIdInicial || '');
    setTrabalhoId(trabalhoFixo?.id || '');
    setCategoria(categoriaPadrao(trabalhoFixo?.id));
    setDescricaoBase(descricaoInicial || '');
    setValorTotal(valorInicial ? String(valorInicial) : '');
    setParcelas([{ descricao: '', valor: valorInicial || 0, data: todayPlus(0) }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trabalhoFixo?.id, clienteIdInicial, valorInicial, descricaoInicial]);

  const totalParcelas = parcelas.reduce((s, p) => s + p.valor, 0);

  function resetParaModo(novoModo: 'unico' | 'parcelado') {
    setModo(novoModo);
    if (novoModo === 'unico') {
      setParcelas([{ descricao: '', valor: parseFloat(valorTotal.replace(',', '.')) || 0, data: todayPlus(0) }]);
    }
  }

  function definirQuantidade(qtd: number) {
    const total = parseFloat(valorTotal.replace(',', '.')) || 0;
    const cada = qtd > 0 ? Math.round((total / qtd) * 100) / 100 : 0;
    const novas: ParcelaInput[] = Array.from({ length: qtd }, (_, i) => ({
      descricao: i === 0 ? 'Entrada' : `Parcela ${i + 1}`,
      valor: i === qtd - 1 ? Math.round((total - cada * (qtd - 1)) * 100) / 100 : cada,
      data: todayPlus(30 * i),
    }));
    setParcelas(novas);
  }

  function updateParcela(i: number, patch: Partial<ParcelaInput>) {
    setParcelas(prev => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  }

  function addParcela() {
    const n = parcelas.length + 1;
    setParcelas(prev => [...prev, { descricao: `Parcela ${n}`, valor: 0, data: todayPlus(30 * (n - 1)) }]);
  }

  function removeParcela(i: number) {
    setParcelas(prev => prev.filter((_, idx) => idx !== i));
  }

  function dividirIgualmente() {
    const total = parseFloat(valorTotal.replace(',', '.')) || totalParcelas;
    if (!total || parcelas.length === 0) return;
    const cada = Math.round((total / parcelas.length) * 100) / 100;
    setParcelas(prev => prev.map((p, i) => ({ ...p, valor: i === prev.length - 1 ? Math.round((total - cada * (prev.length - 1)) * 100) / 100 : cada })));
  }

  function reset() {
    setClienteId(trabalhoFixo?.clienteId || clienteIdInicial || ''); setTrabalhoId(trabalhoFixo?.id || ''); setDescricaoBase(descricaoInicial || ''); setCategoria(categoriaPadrao(trabalhoFixo?.id));
    setModo('unico'); setValorTotal(valorInicial ? String(valorInicial) : ''); setParcelas([{ descricao: '', valor: valorInicial || 0, data: todayPlus(0) }]);
  }

  function handleCreate() {
    if (!clienteId) { toast.error('Selecione o cliente.'); return; }
    if (!descricaoBase.trim()) { toast.error('Descreva a cobrança.'); return; }
    const parcelasValidas = parcelas.filter(p => p.valor > 0);
    if (parcelasValidas.length === 0) { toast.error('Defina ao menos uma parcela com valor.'); return; }

    const cliente = clients.find(c => c.id === clienteId)!;
    const isParcelado = modo === 'parcelado' && parcelasValidas.length > 1;

    parcelasValidas.forEach((p, i) => {
      addTransaction({
        id: crypto.randomUUID(),
        data: p.data,
        tipo: 'A Receber',
        categoria,
        descricao: isParcelado ? `${descricaoBase} — ${p.descricao || `Parcela ${i + 1}`}` : descricaoBase,
        valor: p.valor,
        status: 'Pendente',
        isRepasse: false,
        clienteId,
        processId: trabalhoId || undefined,
      });
    });

    registrarEvento({
      modulo: 'Financeiro',
      texto: isParcelado
        ? `${parcelasValidas.length} parcelas previstas para ${cliente.nome} — total de ${fmt(totalParcelas)}`
        : `Recebimento previsto para ${cliente.nome} — ${fmt(parcelasValidas[0].valor)}`,
      clienteId,
      trabalhoId: trabalhoId || undefined,
    });

    toast.success(isParcelado ? `${parcelasValidas.length} cobranças criadas.` : 'Cobrança criada.');
    onCreated();
    reset();
    onClose();
  }

  const valorNum = parseFloat(valorTotal.replace(',', '.')) || 0;
  const segmento = (ativo: boolean) => cn('flex-1 min-h-9 px-3 rounded-[8px] text-[14px] transition-colors', ativo ? 'bg-card text-foreground font-semibold shadow-sm' : 'text-muted-foreground font-medium hover:text-foreground');

  return (
    <SideDrawer
      open={open}
      onClose={() => { reset(); onClose(); }}
      rotulo="Financeiro"
      titulo="Nova cobrança"
      descricao="Valor, vencimento e de quem cobrar. Cada parcela vira uma cobrança com data própria."
      largura={720}
      rodape={<>
        <Botao onClick={() => { reset(); onClose(); }}>Cancelar</Botao>
        <Botao variante="primario" onClick={handleCreate}>{modo === 'parcelado' && parcelas.length > 1 ? `Criar ${parcelas.length} cobranças` : 'Criar cobrança'}</Botao>
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        <BlocoPainel titulo="De quem cobrar">
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo="Cliente" obrigatorio>
              {trabalhoFixo
                ? <input className={CAMPO} disabled value={clients.find(c => c.id === clienteId)?.nome || '—'} />
                : (
                  <select className={CAMPO} value={clienteId} onChange={e => { setClienteId(e.target.value); setTrabalhoId(''); setCategoria(categoriaPadrao()); }}>
                    <option value="">Selecione</option>
                    {[...clients].sort((a, b) => a.nome.localeCompare(b.nome)).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                )}
            </Campo>
            <Campo rotulo="Trabalho" dica={!trabalhoFixo && clienteId && trabalhosDoCliente.length === 0 ? 'Este cliente não tem trabalho ativo.' : undefined}>
              {trabalhoFixo
                ? <input className={CAMPO} disabled value={trabalhoFixo.objeto} />
                : (
                  <select className={CAMPO} value={trabalhoId} onChange={e => { setTrabalhoId(e.target.value); setCategoria(categoriaPadrao(e.target.value)); }} disabled={!clienteId || trabalhosDoCliente.length === 0}>
                    <option value="">Sem trabalho</option>
                    {trabalhosDoCliente.map(p => <option key={p.id} value={p.id}>{p.tipoTrabalho ? `${p.tipoTrabalho} · ${p.objeto}` : p.objeto}</option>)}
                  </select>
                )}
            </Campo>
          </div>
          <Campo rotulo="Descrição" obrigatorio>
            <input className={CAMPO} value={descricaoBase} onChange={e => setDescricaoBase(e.target.value)} placeholder="Ex.: Regularização da casa da Rua A" />
          </Campo>
        </BlocoPainel>

        <BlocoPainel titulo="Valor e vencimento">
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo="Valor total" obrigatorio>
              <CampoDinheiro nativo className={cn(CAMPO, 'font-mono-hbs')} value={valorTotal} onChange={v => { setValorTotal(v); if (modo === 'unico') updateParcela(0, { valor: parseFloat(v.replace(',', '.')) || 0 }); }} autoFocus />
            </Campo>
            <Campo rotulo="Forma">
              <div className="flex gap-1 p-1 rounded-[10px] bg-muted" role="radiogroup">
                <button type="button" role="radio" aria-checked={modo === 'unico'} onClick={() => resetParaModo('unico')} className={segmento(modo === 'unico')}>À vista</button>
                <button type="button" role="radio" aria-checked={modo === 'parcelado'} onClick={() => resetParaModo('parcelado')} className={segmento(modo === 'parcelado')}>Parcelado</button>
              </div>
            </Campo>
          </div>

          {modo === 'unico' ? (
            <Campo rotulo="Vencimento"><input className={CAMPO} type="date" value={parcelas[0]?.data || todayPlus(0)} onChange={e => updateParcela(0, { data: e.target.value })} /></Campo>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-[14px] font-semibold">Quantas parcelas</span>
                <div className="flex flex-wrap gap-2">
                  {[2, 3, 4, 6, 12].map(n => (
                    <button key={n} type="button" onClick={() => definirQuantidade(n)} className={cn('min-h-9 px-3.5 rounded-full border text-[14px] font-medium', parcelas.length === n ? 'bg-navy border-navy text-white' : 'bg-card border-input-border hover:border-muted-foreground-2')}>{n}x</button>
                  ))}
                  <input type="number" min={2} placeholder="Outra" aria-label="Outra quantidade" className={cn(CAMPO, 'w-24 min-h-9')} onChange={e => { const n = parseInt(e.target.value); if (n > 1) definirQuantidade(n); }} />
                </div>
              </div>
              <ul className="-mx-5 border-t border-divider">
                {parcelas.map((p, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-divider last:border-b-0">
                    <span className="text-[13px] font-semibold text-muted-foreground w-14 flex-none">{i + 1} de {parcelas.length}</span>
                    <input className={cn(CAMPO, 'flex-[1_1_160px]')} value={p.descricao} onChange={e => updateParcela(i, { descricao: e.target.value })} placeholder="Descrição" aria-label={`Descrição da parcela ${i + 1}`} />
                    <CampoDinheiro nativo className={cn(CAMPO, 'w-[120px] font-mono-hbs')} value={p.valor || ''} onChange={v => updateParcela(i, { valor: Number(v) || 0 })} placeholder="Valor" aria-label={`Valor da parcela ${i + 1}`} />
                    <input className={cn(CAMPO, 'w-[160px]')} type="date" value={p.data} onChange={e => updateParcela(i, { data: e.target.value })} aria-label={`Vencimento da parcela ${i + 1}`} />
                    {parcelas.length > 1 && <button type="button" onClick={() => removeParcela(i)} aria-label={`Remover parcela ${i + 1}`} className="w-10 h-10 grid place-items-center rounded-[9px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg"><Trash2 className="w-4 h-4" /></button>}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={cn('text-[14px] font-mono-hbs', valorNum > 0 && Math.abs(totalParcelas - valorNum) > 0.009 ? 'text-tone-red-fg font-semibold' : 'text-muted-foreground')}>Total das parcelas: {fmt(totalParcelas)}</span>
                <div className="flex gap-2">
                  {parcelas.length > 1 && <Botao pequeno onClick={dividirIgualmente}>Dividir igualmente</Botao>}
                  <Botao pequeno onClick={addParcela}><Plus className="w-4 h-4" /> Parcela</Botao>
                </div>
              </div>
            </>
          )}
        </BlocoPainel>

        <BlocoPainel titulo="Categoria">
          <Campo rotulo="Categoria da receita">
            <CampoCategoria tipo="A Receber" className={CAMPO} value={categoria} onChange={setCategoria} />
          </Campo>
          <p className="text-[12.5px] text-muted-foreground">Vem do serviço do trabalho. Não é nenhuma da lista? Escolha "Outra…" e escreva.</p>
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}
