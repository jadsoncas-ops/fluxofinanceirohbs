import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Trash2, Plus, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Process, Transaction } from '@/lib/types';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';
import { CampoCategoria } from '@/components/financeiro/CampoCategoria';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';
import { getClients, getProcesses, addTransactions, registrarEvento } from '@/lib/storage';

interface ParcelaInput {
  descricao: string;
  valor: number;
  data: string;
}

export type SentidoDinheiro = 'receber' | 'pagar';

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
  /** Abre já em "Vou receber" (padrão) ou "Vou pagar". */
  tipoInicial?: SentidoDinheiro;
  categoriaInicial?: string;
  dataInicial?: string;
  jaAconteceuInicial?: boolean;
}

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * A porta única para lançar dinheiro: "Vou receber" ou "Vou pagar", já aconteceu ou ainda não,
 * à vista ou parcelado. Abre de qualquer lugar (+ Novo, Financeiro, trabalho, cliente) já
 * preenchida pelo contexto. Cada parcela vira um registro próprio, com data própria.
 * Editar um valor que já existe continua no TransactionForm.
 */
export function NovoRecebimentoDialog({ open, onClose, onCreated, trabalhoFixo, clienteIdInicial, valorInicial, descricaoInicial, tipoInicial, categoriaInicial, dataInicial, jaAconteceuInicial }: Props) {
  const clients = useMemo(() => getClients(), [open]);
  const [sentido, setSentido] = useState<SentidoDinheiro>(tipoInicial || 'receber');
  const [jaAconteceu, setJaAconteceu] = useState(!!jaAconteceuInicial);
  const [contaId, setContaId] = useState('');
  const [clienteId, setClienteId] = useState(trabalhoFixo?.clienteId || clienteIdInicial || '');
  const trabalhosAtivos = useMemo(() => getProcesses().filter(p => !p.isArchived), [open]);
  const trabalhosDoCliente = useMemo(() => trabalhosAtivos.filter(p => p.clienteId === clienteId), [trabalhosAtivos, clienteId]);
  const [trabalhoId, setTrabalhoId] = useState(trabalhoFixo?.id || '');
  const [descricaoBase, setDescricaoBase] = useState(descricaoInicial || '');
  // Recebimento: a categoria segue o serviço do trabalho. Pagamento: escolhida pela pessoa.
  const categoriaPadrao = (s: SentidoDinheiro, id?: string) =>
    s === 'receber' ? categoriaDoTrabalho(getProcesses().find(p => p.id === id)?.tipoTrabalho) : '';
  const [categoria, setCategoria] = useState(() => categoriaInicial || categoriaPadrao(tipoInicial || 'receber', trabalhoFixo?.id));
  const [modo, setModo] = useState<'unico' | 'parcelado'>('unico');
  const [valorTotal, setValorTotal] = useState(valorInicial ? String(valorInicial) : '');
  const [parcelas, setParcelas] = useState<ParcelaInput[]>([{ descricao: '', valor: valorInicial || 0, data: dataInicial || todayPlus(0) }]);

  function reset() {
    const s = tipoInicial || 'receber';
    setSentido(s);
    setJaAconteceu(!!jaAconteceuInicial);
    setContaId(contaInicial());
    setClienteId(trabalhoFixo?.clienteId || clienteIdInicial || '');
    setTrabalhoId(trabalhoFixo?.id || '');
    setCategoria(categoriaInicial || categoriaPadrao(s, trabalhoFixo?.id));
    setDescricaoBase(descricaoInicial || '');
    setModo('unico');
    setValorTotal(valorInicial ? String(valorInicial) : '');
    setParcelas([{ descricao: '', valor: valorInicial || 0, data: dataInicial || todayPlus(0) }]);
  }

  useEffect(() => {
    if (open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trabalhoFixo?.id, clienteIdInicial, valorInicial, descricaoInicial, tipoInicial, categoriaInicial, dataInicial, jaAconteceuInicial]);

  const receber = sentido === 'receber';
  const totalParcelas = parcelas.reduce((s, p) => s + p.valor, 0);
  const valorNum = parseFloat(valorTotal.replace(',', '.')) || 0;
  const parcelado = !jaAconteceu && modo === 'parcelado';
  // Pagamento sem cliente escolhido: o trabalho pode ser qualquer um (o cliente vem dele).
  const opcoesTrabalho = !receber && !clienteId ? trabalhosAtivos : trabalhosDoCliente;

  function mudarSentido(s: SentidoDinheiro) {
    setSentido(s);
    setCategoria(categoriaPadrao(s, trabalhoId));
  }

  function mudarJaAconteceu(v: boolean) {
    setJaAconteceu(v);
    if (v) {
      setModo('unico');
      setParcelas([{ descricao: '', valor: valorNum, data: todayPlus(0) }]);
    }
  }

  function resetParaModo(novoModo: 'unico' | 'parcelado') {
    setModo(novoModo);
    if (novoModo === 'unico') setParcelas([{ descricao: '', valor: valorNum, data: parcelas[0]?.data || todayPlus(0) }]);
    else definirQuantidade(2);
  }

  function definirQuantidade(qtd: number) {
    const cada = qtd > 0 ? Math.round((valorNum / qtd) * 100) / 100 : 0;
    setParcelas(Array.from({ length: qtd }, (_, i) => ({
      descricao: i === 0 ? 'Entrada' : `Parcela ${i + 1}`,
      valor: i === qtd - 1 ? Math.round((valorNum - cada * (qtd - 1)) * 100) / 100 : cada,
      data: todayPlus(30 * i),
    })));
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
    const total = valorNum || totalParcelas;
    if (!total || parcelas.length === 0) return;
    const cada = Math.round((total / parcelas.length) * 100) / 100;
    setParcelas(prev => prev.map((p, i) => ({ ...p, valor: i === prev.length - 1 ? Math.round((total - cada * (prev.length - 1)) * 100) / 100 : cada })));
  }

  function escolherTrabalho(id: string) {
    setTrabalhoId(id);
    const t = trabalhosAtivos.find(p => p.id === id);
    if (t && !clienteId) setClienteId(t.clienteId);
    if (receber) setCategoria(categoriaPadrao('receber', id));
  }

  function handleCreate() {
    if (receber && !clienteId) { toast.error('Escolha de quem vai receber.'); return; }
    if (!descricaoBase.trim()) { toast.error(receber ? 'Descreva a cobrança.' : 'Escreva o que é esta conta.'); return; }
    const validas = (parcelado ? parcelas : [{ ...parcelas[0], valor: valorNum }]).filter(p => p.valor > 0);
    if (validas.length === 0) { toast.error('Informe o valor.'); return; }

    const varias = validas.length > 1;
    const trabalho = trabalhosAtivos.find(p => p.id === trabalhoId);
    const idCliente = clienteId || trabalho?.clienteId || undefined;
    const categoriaFinal = categoria.trim() || (receber ? categoriaDoTrabalho(trabalho?.tipoTrabalho) : 'Outros');
    const txs: Transaction[] = validas.map((p, i) => ({
      id: crypto.randomUUID(),
      data: p.data,
      tipo: receber ? (jaAconteceu ? 'Entrada' : 'A Receber') : (jaAconteceu ? 'Saída' : 'A Pagar'),
      categoria: categoriaFinal,
      descricao: varias ? `${descricaoBase.trim()} — ${p.descricao || `Parcela ${i + 1}`}` : descricaoBase.trim(),
      valor: p.valor,
      status: jaAconteceu ? 'Concluído' : 'Pendente',
      ...(jaAconteceu ? { dataConclusao: p.data, contaId: contaId || undefined } : {}),
      isRepasse: false,
      clienteId: idCliente,
      processId: trabalhoId || undefined,
    }));
    addTransactions(txs);
    if (jaAconteceu) lembrarConta(contaId);

    const total = txs.reduce((s, t) => s + t.valor, 0);
    const nomeCliente = clients.find(c => c.id === idCliente)?.nome;
    const quem = nomeCliente ? ` — ${nomeCliente}` : '';
    registrarEvento({
      modulo: 'Financeiro',
      texto: receber
        ? (jaAconteceu ? `Recebimento registrado${quem} — ${fmt(total)}` : varias ? `${txs.length} parcelas a receber${quem} — total de ${fmt(total)}` : `Cobrança criada${quem} — ${fmt(total)}`)
        : (jaAconteceu ? `Pagamento registrado — ${descricaoBase.trim()} — ${fmt(total)}` : varias ? `${txs.length} parcelas a pagar — ${descricaoBase.trim()} — total de ${fmt(total)}` : `Conta a pagar — ${descricaoBase.trim()} — ${fmt(total)}`),
      clienteId: idCliente,
      trabalhoId: trabalhoId || undefined,
    });

    toast.success(receber
      ? (jaAconteceu ? 'Recebimento registrado.' : varias ? `${txs.length} cobranças criadas.` : 'Cobrança criada.')
      : (jaAconteceu ? 'Pagamento registrado.' : varias ? `${txs.length} contas a pagar criadas.` : 'Conta a pagar criada.'));
    onCreated();
    onClose();
  }

  const segmento = (ativo: boolean) => cn('flex-1 min-h-9 px-3 rounded-[8px] text-[14px] transition-colors', ativo ? 'bg-card text-foreground font-semibold shadow-sm' : 'text-muted-foreground font-medium hover:text-foreground');
  const titulo = receber ? (jaAconteceu ? 'Registrar recebimento' : 'Nova cobrança') : (jaAconteceu ? 'Registrar pagamento' : 'Nova conta a pagar');
  const textoBotao = jaAconteceu
    ? (receber ? 'Registrar recebimento' : 'Registrar pagamento')
    : parcelado && parcelas.length > 1
      ? (receber ? `Criar ${parcelas.length} cobranças` : `Criar ${parcelas.length} contas`)
      : (receber ? 'Criar cobrança' : 'Criar conta a pagar');
  const pareceRepasse = !receber && /repasse|comiss/i.test(descricaoBase);

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Financeiro"
      titulo={titulo}
      descricao="Dinheiro que vai entrar ou sair. Parcelado, cada parcela fica com a sua data."
      largura={720}
      rodape={<>
        <Botao onClick={onClose}>Cancelar</Botao>
        <Botao variante="primario" onClick={handleCreate}>{textoBotao}</Botao>
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Receber ou pagar">
          {([['receber', 'Vou receber', 'De um cliente', ArrowDownCircle, 'border-ok bg-tone-green-bg'], ['pagar', 'Vou pagar', 'Conta, custo, fornecedor', ArrowUpCircle, 'border-tone-red-fg bg-tone-red-bg']] as const).map(([s, rotulo, sub, Icone, ativo]) => (
            <button key={s} type="button" role="radio" aria-checked={sentido === s} onClick={() => mudarSentido(s)}
              className={cn('rounded-xl border-2 p-3 text-left transition-colors', sentido === s ? ativo : 'border-border bg-card hover:border-muted-foreground-2')}>
              <Icone className={cn('w-5 h-5 mb-1.5', s === 'receber' ? 'text-ok' : 'text-tone-red-fg')} />
              <div className="text-[14px] font-semibold">{rotulo}</div>
              <div className="text-[12px] text-muted-foreground">{sub}</div>
            </button>
          ))}
        </div>

        <BlocoPainel titulo={receber ? 'De quem receber' : 'O que é'}>
          {receber ? (
            <Campo rotulo="Descrição" obrigatorio>
              <input className={CAMPO} value={descricaoBase} onChange={e => setDescricaoBase(e.target.value)} placeholder="Ex.: Regularização da casa da Rua A" />
            </Campo>
          ) : (
            <Campo rotulo="Descrição" obrigatorio dica={pareceRepasse ? 'Repasse a parceiro? Use "Parceiros" na ficha do trabalho: ele fica preso a cada parcela e é pago junto.' : undefined}>
              <input className={CAMPO} value={descricaoBase} onChange={e => setDescricaoBase(e.target.value)} placeholder="Ex.: ART do projeto, aluguel, impressão" />
            </Campo>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo={receber ? 'Cliente' : 'Cliente (opcional)'} obrigatorio={receber}>
              {trabalhoFixo
                ? <input className={CAMPO} disabled value={clients.find(c => c.id === clienteId)?.nome || '—'} />
                : (
                  <select className={CAMPO} value={clienteId} onChange={e => { setClienteId(e.target.value); setTrabalhoId(''); if (receber) setCategoria(categoriaPadrao('receber')); }}>
                    <option value="">{receber ? 'Selecione' : 'Nenhum'}</option>
                    {[...clients].sort((a, b) => a.nome.localeCompare(b.nome)).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                )}
            </Campo>
            <Campo rotulo="Trabalho (opcional)" dica={!trabalhoFixo && clienteId && trabalhosDoCliente.length === 0 ? 'Este cliente não tem trabalho ativo.' : undefined}>
              {trabalhoFixo
                ? <input className={CAMPO} disabled value={trabalhoFixo.objeto} />
                : (
                  <select className={CAMPO} value={trabalhoId} onChange={e => escolherTrabalho(e.target.value)} disabled={opcoesTrabalho.length === 0}>
                    <option value="">Sem trabalho</option>
                    {opcoesTrabalho.map(p => <option key={p.id} value={p.id}>{p.tipoTrabalho ? `${p.tipoTrabalho} · ${p.objeto}` : p.objeto}</option>)}
                  </select>
                )}
            </Campo>
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Valor e data">
          <Campo rotulo={receber ? 'Já recebeu?' : 'Já pagou?'}>
            <div className="flex gap-1 p-1 rounded-[10px] bg-muted max-w-sm" role="radiogroup">
              <button type="button" role="radio" aria-checked={!jaAconteceu} onClick={() => mudarJaAconteceu(false)} className={segmento(!jaAconteceu)}>Ainda não</button>
              <button type="button" role="radio" aria-checked={jaAconteceu} onClick={() => mudarJaAconteceu(true)} className={segmento(jaAconteceu)}>{receber ? 'Já recebi' : 'Já paguei'}</button>
            </div>
          </Campo>
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo={parcelado ? 'Valor total' : 'Valor'} obrigatorio>
              <CampoDinheiro nativo className={cn(CAMPO, 'font-mono-hbs')} value={valorTotal} onChange={v => { setValorTotal(v); if (!parcelado) updateParcela(0, { valor: parseFloat(v) || 0 }); }} autoFocus />
            </Campo>
            {!jaAconteceu && (
              <Campo rotulo="Forma">
                <div className="flex gap-1 p-1 rounded-[10px] bg-muted" role="radiogroup">
                  <button type="button" role="radio" aria-checked={modo === 'unico'} onClick={() => resetParaModo('unico')} className={segmento(modo === 'unico')}>De uma vez</button>
                  <button type="button" role="radio" aria-checked={modo === 'parcelado'} onClick={() => resetParaModo('parcelado')} className={segmento(modo === 'parcelado')}>Parcelado</button>
                </div>
              </Campo>
            )}
          </div>

          {!parcelado ? (
            <div className="grid sm:grid-cols-2 gap-3">
              <Campo rotulo={jaAconteceu ? (receber ? 'Em que dia entrou' : 'Em que dia saiu') : 'Vencimento'}>
                <input className={CAMPO} type="date" value={parcelas[0]?.data || todayPlus(0)} onChange={e => updateParcela(0, { data: e.target.value })} />
              </Campo>
              {jaAconteceu && temContas() && (
                <Campo rotulo={receber ? 'Entrou em qual conta' : 'Saiu de qual conta'} dica="O saldo da conta se atualiza sozinho.">
                  <CampoConta entrada={receber} value={contaId} onChange={setContaId} className={CAMPO} />
                </Campo>
              )}
            </div>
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
                    <CampoDinheiro nativo className={cn(CAMPO, 'w-[140px] font-mono-hbs')} value={p.valor || ''} onChange={v => updateParcela(i, { valor: Number(v) || 0 })} placeholder="Valor" aria-label={`Valor da parcela ${i + 1}`} />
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
          <Campo rotulo="Categoria" dica={receber ? 'Vem do serviço do trabalho. Não é nenhuma da lista? Escolha "Outra…" e escreva.' : 'Para os relatórios mostrarem para onde o dinheiro vai.'}>
            <CampoCategoria key={sentido} tipo={receber ? 'A Receber' : 'A Pagar'} className={CAMPO} value={categoria} onChange={setCategoria} />
          </Campo>
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}

/** Nome novo da porta única; o antigo continua para quem já importa. */
export { NovoRecebimentoDialog as RegistrarDinheiroDialog };
