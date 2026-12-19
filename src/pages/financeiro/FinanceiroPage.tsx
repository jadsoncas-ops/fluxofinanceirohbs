import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarraFinanceiro } from '@/components/financeiro/BarraFinanceiro';
import { FileUp, MessageCircle, Plus, Search } from 'lucide-react';
import { useShell } from '@/hooks/use-shell';
import { getClients, getProcesses } from '@/lib/storage';
import { saidasNoMes } from '@/lib/financials';
import { montarCobrancas, type AbaCobranca, type LinhaCobranca } from '@/lib/financeiro/cobrancas';
import { filaDeCobranca, type ClienteNaFila } from '@/lib/financeiro/filaCobranca';
import { CobrarAtrasadosPainel } from '@/components/financeiro/CobrarAtrasadosPainel';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { SideDrawer, CAMPO } from '@/components/hbs/SideDrawer';
import { ImportarExtratoDialog } from '@/components/financeiro/ImportarExtratoDialog';
import { cn } from '@/lib/utils';
import { FAIXA_CABECALHO, ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';

const reais = (v: number, casas = 0) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MOSTRAR = 30;

/** Tela principal do Financeiro: as cobranças em atraso, as próximas, tudo o que está a receber
 *  e o que entrou no mês. É o único "A receber" do app (/caixa/cobranca redireciona para cá).
 *  ?aba=receber abre direto numa aba; ?importar=1 abre a importação do extrato. */
export default function FinanceiroPage() {
  const shell = useShell();
  const [params] = useSearchParams();
  const [aba, setAba] = useState<AbaCobranca>(() => {
    const a = params.get('aba');
    return a === 'prox' || a === 'receber' || a === 'pago' ? a : 'atraso';
  });
  const [importando, setImportando] = useState(() => params.get('importar') === '1');
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(MOSTRAR);
  const [key, setKey] = useState(0);
  const [filaAberta, setFilaAberta] = useState<ClienteNaFila[] | null>(null);
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [buscaPagamento, setBuscaPagamento] = useState('');
  const hoje = new Date().toISOString().slice(0, 10);
  const mesNome = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const abas = useMemo(() => {
    void key; void shell.refreshKey;
    return montarCobrancas({ hoje, transacoes: shell.allTransactions, clientes: getClients(), trabalhos: getProcesses() });
  }, [hoje, key, shell.refreshKey, shell.allTransactions]);

  // O que sobrou no mês: recebido − pago, os dois pela data em que o dinheiro entrou ou saiu.
  const saiuNoMes = useMemo(() => saidasNoMes(shell.allTransactions, Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1), [shell.allTransactions, hoje]);
  const sobrouNoMes = Math.round((abas.pago.total - saiuNoMes) * 100) / 100;
  const textoSobrou = `${sobrouNoMes >= 0 ? 'sobrou' : 'faltou'} ${reais(Math.abs(sobrouNoMes))}`;
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  const defs: { id: AbaCobranca; label: string; cor: string; hint: string; legenda: string }[] = [
    { id: 'atraso', label: 'Em atraso', cor: 'text-tone-red-fg', hint: plural(abas.atraso.quantidade, 'cobrança', 'cobranças'), legenda: abas.atraso.quantidade === 0 ? 'Nenhuma cobrança vencida.' : `${plural(abas.atraso.quantidade, 'cobrança vencida', 'cobranças vencidas')}, da mais antiga para a mais recente.` },
    { id: 'prox', label: 'Próximas cobranças', cor: 'text-blue', hint: `${abas.prox.quantidade} nos próximos 7 dias`, legenda: abas.prox.quantidade === 0 ? 'Nenhuma cobrança vence nos próximos 7 dias.' : `${plural(abas.prox.quantidade, 'cobrança vence', 'cobranças vencem')} nos próximos 7 dias.` },
    { id: 'receber', label: 'A receber', cor: 'text-neutral', hint: plural(abas.receber.quantidade, 'cobrança aberta', 'cobranças abertas'), legenda: 'Tudo o que está em aberto, incluindo atrasadas.' },
    { id: 'pago', label: 'Recebido no mês', cor: 'text-tone-green-fg', hint: `${plural(abas.pago.quantidade, 'pagamento', 'pagamentos')} · ${textoSobrou}`, legenda: `Pagamentos de ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}. Saíram ${reais(saiuNoMes)} em pagamentos e ${textoSobrou}.` },
  ];
  const atual = abas[aba];
  const def = defs.find(d => d.id === aba)!;
  const q = semAcento(busca.trim());
  const filtradas = q ? atual.linhas.filter(l => [l.cliente?.nome, l.detalhe, l.t.descricao].some(v => semAcento(v || '').includes(q))) : atual.linhas;
  const visiveis = filtradas.slice(0, limite);

  // "Cobrar os atrasados": um cliente por vez, com todas as parcelas vencidas dele.
  const filaAtraso = useMemo(() => filaDeCobranca(abas.atraso.linhas, hoje), [abas, hoje]);
  function cobrarUm(l: LinhaCobranca) { setFilaAberta(filaDeCobranca([l], hoje).fila); }

  const qPag = semAcento(buscaPagamento.trim());
  const paraPagamento = abas.receber.linhas.filter(l => !qPag || [l.cliente?.nome, l.detalhe, l.t.descricao].some(v => semAcento(v || '').includes(qPag))).slice(0, 12);

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pb-14 animate-hbs-in">
      <BarraFinanceiro />
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-1.5">
          <span className={ROTULO_CABECALHO}>Financeiro · {mesNome}</span>
          <h1 className={TITULO_CABECALHO}>Financeiro</h1>
          <p className="text-[15px] text-muted-foreground">Cada cobrança nasce do contrato de um trabalho. Aqui você cobra, recebe e acompanha.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => setImportando(true)}><FileUp className="w-4 h-4" /> Importar extrato</Botao>
          <Botao onClick={() => { setBuscaPagamento(''); setPagamentoOpen(true); }} disabled={abas.receber.quantidade === 0}>Registrar pagamento</Botao>
          <Botao variante="primario" onClick={() => shell.openNovoRecebimento()}><Plus className="w-4 h-4" /> Criar cobrança</Botao>
        </div>
      </header>

      <section className="bg-card border border-border rounded-[14px] overflow-hidden">
        <div role="tablist" aria-label="Situação das cobranças" className="flex flex-wrap border-b border-divider">
          {defs.map(d => {
            const on = aba === d.id;
            return (
              <button key={d.id} role="tab" aria-selected={on} onClick={() => { setAba(d.id); setLimite(MOSTRAR); }}
                className={cn('flex-[1_1_220px] flex flex-col items-start gap-1 px-5 py-[18px] border-b-[3px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue',
                  on ? 'border-blue bg-accent-soft' : 'border-transparent bg-card hover:bg-bg-header')}>
                <span className={cn('text-[13px] font-semibold', d.cor)}>{d.label}</span>
                <span className="text-[24px] font-bold font-mono-hbs text-foreground">{reais(abas[d.id].total)}</span>
                <span className="text-[13px] text-muted-foreground">{d.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-bg-header">
          <span className="text-[14px] font-medium flex-[1_1_260px]">{q ? `${plural(filtradas.length, 'cobrança encontrada', 'cobranças encontradas')}.` : def.legenda}{filtradas.length > visiveis.length && ` Mostrando ${visiveis.length} de ${filtradas.length}.`}</span>
          <label className="relative flex-[1_1_220px] max-w-[320px]">
            <span className="sr-only">Buscar cliente ou trabalho</span>
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="search" value={busca} onChange={e => { setBusca(e.target.value); setLimite(MOSTRAR); }} placeholder="Buscar cliente ou trabalho" className={cn(CAMPO, 'pl-9')} />
          </label>
          {aba === 'atraso' && filaAtraso.fila.length > 0 && <Botao pequeno variante="primario" onClick={() => setFilaAberta(filaAtraso.fila)}><MessageCircle className="w-4 h-4" /> Cobrar os atrasados ({plural(filaAtraso.fila.length, 'cliente', 'clientes')})</Botao>}
        </div>
        {visiveis.length === 0 ? (
          <div className="border-t border-divider">
            <EmptyState texto={q ? 'Nenhuma cobrança com essa busca.' : aba === 'pago' ? 'Nenhum pagamento recebido neste mês ainda.' : 'Nada por aqui.'} acao={aba !== 'pago' && <Botao pequeno onClick={() => shell.openNovoRecebimento()}>Criar cobrança</Botao>} />
          </div>
        ) : visiveis.map(l => (
          <div key={l.t.id} className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5 px-5 py-3.5 border-t border-divider">
            <div className="flex-[1_1_260px] min-w-0 flex flex-col items-start">
              {l.cliente
                ? <Link to={`/clientes/${l.cliente.id}`} className="min-h-8 inline-flex items-center max-w-full text-[15px] font-semibold text-foreground hover:text-blue"><span className="truncate">{l.cliente.nome}</span></Link>
                : <span className="text-[15px] font-semibold truncate">{l.t.descricao}</span>}
              {l.trabalho
                ? <Link to={`/trabalhos/${l.trabalho.id}`} className="min-h-8 inline-flex items-center max-w-full text-[13px] text-muted-foreground hover:text-blue"><span className="truncate">{l.detalhe}</span></Link>
                : <span className="text-[13px] text-muted-foreground truncate">{l.cliente ? l.detalhe : 'Sem cliente vinculado'}</span>}
            </div>
            <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>
            <button onClick={() => shell.openEditTransaction(l.t)} title="Editar cobrança" className="flex-[0_0_130px] min-h-10 text-right font-bold text-[15px] font-mono-hbs hover:text-blue">{reais(l.t.valor, 2)}</button>
            <div className="flex flex-none gap-2">
              {l.aberta ? (
                <>
                  {l.cliente && <Botao pequeno onClick={() => cobrarUm(l)}>Enviar lembrete</Botao>}
                  <Botao pequeno onClick={() => shell.openCompleteTransaction(l.t)}>Registrar pagamento</Botao>
                </>
              ) : l.cliente && (
                <Link to={`/clientes/${l.cliente.id}#historico`} className="inline-flex items-center min-h-[34px] px-3 rounded-[9px] border border-input-border text-[13px] font-semibold text-foreground hover:bg-bg-header">Ver histórico</Link>
              )}
            </div>
          </div>
        ))}
        {filtradas.length > visiveis.length && (
          <div className="px-5 py-3 border-t border-divider"><Botao pequeno onClick={() => setLimite(n => n + MOSTRAR)}>Mostrar mais</Botao></div>
        )}
      </section>

      <CobrarAtrasadosPainel open={!!filaAberta} onClose={() => setFilaAberta(null)} fila={filaAberta || []} onMudou={() => setKey(k => k + 1)}
        titulo={filaAberta && filaAberta.length === 1 && filaAberta !== filaAtraso.fila ? 'Enviar lembrete' : 'Cobrar os atrasados'} />

      <SideDrawer open={pagamentoOpen} onClose={() => setPagamentoOpen(false)} rotulo="Financeiro" titulo="Registrar pagamento" descricao="Escolha a cobrança que foi paga." largura={640}>
        <div className="flex flex-col gap-3">
          <label className="flex items-center gap-2.5 min-h-11 px-3.5 border border-input-border rounded-[10px] bg-card text-muted-foreground focus-within:ring-2 focus-within:ring-blue">
            <Search className="w-[18px] h-[18px] flex-none" />
            <span className="sr-only">Buscar cobrança</span>
            <input autoFocus type="search" value={buscaPagamento} onChange={e => setBuscaPagamento(e.target.value)} placeholder="Cliente ou trabalho" className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground" />
          </label>
          <div className="flex flex-col">
            {paraPagamento.length === 0 && <p className="py-4 text-[14px] text-muted-foreground">Nenhuma cobrança aberta com essa busca.</p>}
            {paraPagamento.map(l => (
              <button key={l.t.id} onClick={() => { setPagamentoOpen(false); shell.openCompleteTransaction(l.t); }} className="flex flex-wrap items-center gap-3 py-3 border-t border-divider text-left hover:bg-bg-header rounded-[8px] px-1">
                <div className="flex-[1_1_200px] min-w-0 flex flex-col gap-0.5">
                  <span className="text-[15px] font-semibold truncate">{l.cliente?.nome || l.t.descricao}</span>
                  <span className="text-[13px] text-muted-foreground truncate">{l.detalhe}</span>
                </div>
                <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>
                <span className="font-bold font-mono-hbs text-[14px]">{reais(l.t.valor, 2)}</span>
              </button>
            ))}
          </div>
        </div>
      </SideDrawer>

      <ImportarExtratoDialog open={importando} onClose={() => setImportando(false)} onConcluir={() => setKey(k => k + 1)} />
    </div>
  );
}
