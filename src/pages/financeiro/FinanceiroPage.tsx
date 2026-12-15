import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useShell } from '@/hooks/use-shell';
import { getClients, getProcesses, updateClient, registrarEvento } from '@/lib/storage';
import { montarCobrancas, type AbaCobranca, type LinhaCobranca } from '@/lib/financeiro/cobrancas';
import { montarMensagemLembreteVencimento, linkWhatsApp } from '@/lib/mensagens';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Client } from '@/lib/types';

const reais = (v: number, casas = 0) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MOSTRAR = 30;

/** Tela principal do Financeiro no HBS v2 (molde docs/design/Financeiro.dc.html). As telas
 *  antigas (visão geral, movimentações, a pagar, contas, parceiros, relatórios) continuam nas
 *  rotas /caixa/*, abertas pelo link "Abrir Relatórios". */
export default function FinanceiroPage() {
  const shell = useShell();
  const [aba, setAba] = useState<AbaCobranca>('atraso');
  const [limite, setLimite] = useState(MOSTRAR);
  const [key, setKey] = useState(0);
  const [lembretesOpen, setLembretesOpen] = useState(false);
  const [enviados, setEnviados] = useState<Set<string>>(new Set());
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [buscaPagamento, setBuscaPagamento] = useState('');
  const hoje = new Date().toISOString().slice(0, 10);
  const mesNome = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const abas = useMemo(() => {
    void key; void shell.refreshKey;
    return montarCobrancas({ hoje, transacoes: shell.allTransactions, clientes: getClients(), trabalhos: getProcesses() });
  }, [hoje, key, shell.refreshKey, shell.allTransactions]);

  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  const defs: { id: AbaCobranca; label: string; cor: string; hint: string; legenda: string }[] = [
    { id: 'atraso', label: 'Em atraso', cor: 'text-tone-red-fg', hint: plural(abas.atraso.quantidade, 'cobrança', 'cobranças'), legenda: abas.atraso.quantidade === 0 ? 'Nenhuma cobrança vencida.' : `${plural(abas.atraso.quantidade, 'cobrança vencida', 'cobranças vencidas')}, da mais antiga para a mais recente.` },
    { id: 'prox', label: 'Próximas cobranças', cor: 'text-blue', hint: `${abas.prox.quantidade} nos próximos 7 dias`, legenda: abas.prox.quantidade === 0 ? 'Nenhuma cobrança vence nos próximos 7 dias.' : `${plural(abas.prox.quantidade, 'cobrança vence', 'cobranças vencem')} nos próximos 7 dias.` },
    { id: 'receber', label: 'A receber', cor: 'text-[#4B5768]', hint: plural(abas.receber.quantidade, 'cobrança aberta', 'cobranças abertas'), legenda: 'Tudo o que está em aberto, incluindo atrasadas.' },
    { id: 'pago', label: 'Recebido no mês', cor: 'text-tone-green-fg', hint: plural(abas.pago.quantidade, 'pagamento', 'pagamentos'), legenda: `Pagamentos de ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}.` },
  ];
  const atual = abas[aba];
  const def = defs.find(d => d.id === aba)!;
  const visiveis = atual.linhas.slice(0, limite);

  function marcarLembrete(c: Client) {
    const jaHoje = (c.lembretesCobranca || []).some(ts => new Date(ts).toISOString().slice(0, 10) === hoje);
    if (!jaHoje) updateClient({ ...c, lembretesCobranca: [...(c.lembretesCobranca || []), Date.now()] });
  }

  function enviarLembrete(linhas: LinhaCobranca[]): boolean {
    const c = linhas[0]?.cliente;
    if (!c) { toast.error('Esta cobrança não tem cliente vinculado.'); return false; }
    if (!c.telefone?.ddd || !c.telefone.numero) { toast.error(`${c.nome} não tem WhatsApp cadastrado.`); return false; }
    const itens = linhas.map(l => ({ descricao: l.t.descricao, valor: l.t.valor, data: l.t.data, trabalho: l.trabalho?.objeto }));
    window.open(linkWhatsApp(c.telefone.ddd, c.telefone.numero, montarMensagemLembreteVencimento({ clienteNome: c.nome, itens })), '_blank', 'noreferrer');
    marcarLembrete(c);
    registrarEvento({ modulo: 'Financeiro', texto: `Lembrete de cobrança enviado: ${linhas.map(l => l.t.descricao).join(', ')}`, clienteId: c.id, trabalhoId: linhas.length === 1 ? linhas[0].t.processId || null : null });
    setKey(k => k + 1);
    return true;
  }

  // Atrasos agrupados por cliente, para "Enviar lembrete para todos" (um WhatsApp por cliente).
  const atrasoPorCliente = useMemo(() => {
    const m = new Map<string, LinhaCobranca[]>();
    abas.atraso.linhas.forEach(l => { const id = l.cliente?.id || `sem-${l.t.id}`; m.set(id, [...(m.get(id) || []), l]); });
    return [...m.entries()].map(([id, linhas]) => ({ id, linhas, total: linhas.reduce((s, l) => s + l.t.valor, 0) }));
  }, [abas]);

  const qPag = semAcento(buscaPagamento.trim());
  const paraPagamento = abas.receber.linhas.filter(l => !qPag || [l.cliente?.nome, l.detalhe, l.t.descricao].some(v => semAcento(v || '').includes(qPag))).slice(0, 12);

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pt-2 pb-14 animate-hbs-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">Financeiro · {mesNome}</span>
          <h1 className="text-[30px] leading-tight font-bold -tracking-[.015em] text-foreground">Financeiro</h1>
          <p className="text-[15px] text-muted-foreground">Cada cobrança nasce do contrato de um trabalho. Aqui você cobra, recebe e acompanha.</p>
        </div>
        <div className="flex flex-wrap gap-2">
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
                  on ? 'border-blue bg-[#F5F9FE]' : 'border-transparent bg-card hover:bg-[#F8FAFC]')}>
                <span className={cn('text-[13px] font-semibold', d.cor)}>{d.label}</span>
                <span className="text-[24px] font-bold font-mono-hbs text-foreground">{reais(abas[d.id].total)}</span>
                <span className="text-[13px] text-muted-foreground">{d.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#F8FAFC]">
          <span className="text-[14px] font-medium">{def.legenda}{atual.quantidade > visiveis.length && ` Mostrando ${visiveis.length} de ${atual.quantidade}.`}</span>
          {aba === 'atraso' && atrasoPorCliente.length > 0 && <Botao pequeno variante="primario" onClick={() => { setEnviados(new Set()); setLembretesOpen(true); }}>Enviar lembrete para todos</Botao>}
        </div>
        {visiveis.length === 0 ? (
          <div className="border-t border-divider">
            <EmptyState texto={aba === 'pago' ? 'Nenhum pagamento recebido neste mês ainda.' : 'Nada por aqui.'} acao={aba !== 'pago' && <Botao pequeno onClick={() => shell.openNovoRecebimento()}>Criar cobrança</Botao>} />
          </div>
        ) : visiveis.map(l => (
          <div key={l.t.id} className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5 px-5 py-3.5 border-t border-divider">
            <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-[3px]">
              {l.cliente
                ? <Link to={`/clientes/${l.cliente.id}`} className="text-[15px] font-semibold text-foreground hover:text-blue truncate">{l.cliente.nome}</Link>
                : <span className="text-[15px] font-semibold truncate">{l.t.descricao}</span>}
              {l.trabalho
                ? <Link to={`/trabalhos/${l.trabalho.id}`} className="text-[13px] text-muted-foreground hover:text-blue truncate">{l.detalhe}</Link>
                : <span className="text-[13px] text-muted-foreground truncate">{l.cliente ? l.detalhe : 'Sem cliente vinculado'}</span>}
            </div>
            <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>
            <button onClick={() => shell.openEditTransaction(l.t)} title="Editar cobrança" className="flex-[0_0_130px] text-right font-bold text-[15px] font-mono-hbs hover:text-blue">{reais(l.t.valor, 2)}</button>
            <div className="flex flex-none gap-2">
              {l.aberta ? (
                <>
                  {l.cliente?.telefone?.numero && <Botao pequeno onClick={() => enviarLembrete([l])}>Enviar lembrete</Botao>}
                  <Botao pequeno variante="primario" onClick={() => shell.openCompleteTransaction(l.t)}>Registrar pagamento</Botao>
                </>
              ) : l.cliente && (
                <Link to={`/clientes/${l.cliente.id}#historico`} className="inline-flex items-center min-h-[34px] px-3 rounded-[9px] border border-[#CDD5E0] text-[13px] font-semibold text-foreground hover:bg-[#F8FAFC]">Ver histórico</Link>
              )}
            </div>
          </div>
        ))}
        {atual.quantidade > visiveis.length && (
          <div className="px-5 py-3 border-t border-divider"><Botao pequeno onClick={() => setLimite(n => n + MOSTRAR)}>Mostrar mais</Botao></div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border border-dashed border-[#CDD5E0] rounded-[14px]">
        <span className="text-[14px] text-muted-foreground">Fluxo de caixa, despesas, comissões e repasses ficam em Relatórios, fora da operação do dia a dia.</span>
        <Link to="/caixa/visao-geral" className="text-[14px] font-semibold text-blue hover:text-blue-hover">Abrir Relatórios →</Link>
      </div>

      <Dialog open={lembretesOpen} onOpenChange={setLembretesOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Lembretes de cobrança</DialogTitle></DialogHeader>
          <p className="text-[13.5px] text-muted-foreground -mt-2">Um WhatsApp por cliente, com todas as parcelas vencidas dele.</p>
          <div className="flex flex-col">
            {atrasoPorCliente.map(g => {
              const c = g.linhas[0].cliente;
              const feito = enviados.has(g.id);
              return (
                <div key={g.id} className="flex flex-wrap items-center gap-3 py-3 border-t border-divider">
                  <div className="flex-[1_1_200px] min-w-0 flex flex-col gap-0.5">
                    <span className="text-[15px] font-semibold truncate">{c?.nome || g.linhas[0].t.descricao}</span>
                    <span className="text-[13px] text-muted-foreground">{plural(g.linhas.length, 'parcela', 'parcelas')} · {reais(g.total, 2)}</span>
                  </div>
                  {feito ? <StatusChip tone="green">Enviado</StatusChip>
                    : !c?.telefone?.numero ? <StatusChip tone="gray">Sem WhatsApp</StatusChip>
                    : <Botao pequeno variante="primario" onClick={() => { if (enviarLembrete(g.linhas)) setEnviados(s => new Set(s).add(g.id)); }}>Enviar</Botao>}
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={pagamentoOpen} onOpenChange={setPagamentoOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Registrar pagamento</DialogTitle></DialogHeader>
          <p className="text-[13.5px] text-muted-foreground -mt-2">Escolha a cobrança que foi paga.</p>
          <label className="flex items-center gap-2.5 min-h-11 px-3.5 border border-[#CDD5E0] rounded-[10px] bg-card text-muted-foreground focus-within:ring-2 focus-within:ring-blue">
            <Search className="w-[18px] h-[18px] flex-none" />
            <span className="sr-only">Buscar cobrança</span>
            <input autoFocus type="search" value={buscaPagamento} onChange={e => setBuscaPagamento(e.target.value)} placeholder="Cliente ou trabalho" className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground" />
          </label>
          <div className="flex flex-col">
            {paraPagamento.length === 0 && <p className="py-4 text-[14px] text-muted-foreground">Nenhuma cobrança aberta com essa busca.</p>}
            {paraPagamento.map(l => (
              <button key={l.t.id} onClick={() => { setPagamentoOpen(false); shell.openCompleteTransaction(l.t); }} className="flex flex-wrap items-center gap-3 py-3 border-t border-divider text-left hover:bg-[#F8FAFC] rounded-[8px] px-1">
                <div className="flex-[1_1_200px] min-w-0 flex flex-col gap-0.5">
                  <span className="text-[15px] font-semibold truncate">{l.cliente?.nome || l.t.descricao}</span>
                  <span className="text-[13px] text-muted-foreground truncate">{l.detalhe}</span>
                </div>
                <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>
                <span className="font-bold font-mono-hbs text-[14px]">{reais(l.t.valor, 2)}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
