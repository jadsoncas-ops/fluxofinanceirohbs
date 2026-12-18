import { useState } from 'react';
import { toast } from 'sonner';
import { FileUp } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getClients, getProcesses, getTransactions, lancamentosConciliados, marcarLancamentosConciliados } from '@/lib/storage';
import { conciliar, lerOfx, type Conciliacao, type Sugestao } from '@/lib/financeiro/extrato';
import { darBaixaIntegral } from '@/lib/financeiro/baixa';
import { CampoConta, contaInicial, lembrarConta, temContas } from '@/components/financeiro/CampoConta';
import { cn } from '@/lib/utils';

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtData = (d: string) => d.split('-').reverse().join('/');

/** OFX de banco brasileiro costuma vir em Windows-1252; o cabeçalho diz. */
async function lerArquivo(arquivo: File): Promise<string> {
  const bytes = await arquivo.arrayBuffer();
  const cabecalho = new TextDecoder('ascii').decode(bytes.slice(0, 400));
  const latin = /CHARSET:\s*(1252|ISO-8859-1|8859)/i.test(cabecalho) || /encoding="(windows-1252|iso-8859-1)"/i.test(cabecalho);
  return new TextDecoder(latin ? 'windows-1252' : 'utf-8').decode(bytes);
}

function rotulo(s: Sugestao): string {
  const nome = s.cliente?.nome ?? 'Cliente';
  if (s.parcelas.length > 1) return `${nome} — ${s.parcelas.length} parcelas em aberto (total)`;
  const p = s.parcelas[0];
  const trabalho = getProcesses().find(x => x.id === p.processId)?.objeto;
  return `${nome} — ${p.descricao}${trabalho ? ` · ${trabalho}` : ''} · vence ${fmtData(p.data)}`;
}

export function ImportarExtratoDialog({ open, onClose, onConcluir }: { open: boolean; onClose: () => void; onConcluir: () => void }) {
  const [itens, setItens] = useState<Conciliacao[] | null>(null);
  const [escolha, setEscolha] = useState<Record<string, number>>({});
  const [salvando, setSalvando] = useState(false);
  // O extrato é de uma conta: as baixas entram no saldo dela.
  const [contaId, setContaId] = useState(() => contaInicial());

  function fechar() {
    setItens(null);
    setEscolha({});
    onClose();
  }

  async function carregar(arquivo?: File) {
    if (!arquivo) return;
    try {
      const extrato = lerOfx(await lerArquivo(arquivo));
      const r = conciliar(extrato.lancamentos, getTransactions(), getClients(), lancamentosConciliados());
      setItens(r);
      // Só já vem marcado o que bate em valor e nome; o resto a pessoa escolhe.
      setEscolha(Object.fromEntries(r.map(c => [c.lancamento.id, c.sugestoes[0]?.nomeBate ? 0 : -1])));
      if (!r.length) toast.info('Nenhum crédito novo neste extrato.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.');
    }
  }

  const comSugestao = itens?.filter(c => c.sugestoes.length) ?? [];
  const semSugestao = itens?.filter(c => !c.sugestoes.length) ?? [];
  const escolhidos = comSugestao.filter(c => (escolha[c.lancamento.id] ?? -1) >= 0);

  async function confirmar() {
    if (!escolhidos.length) return;
    setSalvando(true);
    try {
      for (const c of escolhidos) {
        const s = c.sugestoes[escolha[c.lancamento.id]];
        for (const p of s.parcelas) darBaixaIntegral(p, c.lancamento.data, 'conciliado pelo extrato', contaId || undefined);
      }
      lembrarConta(contaId);
      await marcarLancamentosConciliados(escolhidos.map(c => c.lancamento.id));
      toast.success(escolhidos.length === 1 ? '1 pagamento baixado.' : `${escolhidos.length} pagamentos baixados.`);
      onConcluir();
      fechar();
    } catch {
      toast.error('As baixas foram feitas, mas não consegui anotar o extrato como conciliado. Se importar de novo, confira antes de confirmar.');
      onConcluir();
      fechar();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && fechar()}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader><DialogTitle>Importar extrato do banco</DialogTitle></DialogHeader>

        {!itens ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-mute-2">
              No app ou site do banco, exporte o extrato da conta empresarial no formato <b>OFX</b> (às vezes chamado de "Money"). O sistema procura, para cada crédito, a parcela em aberto com o mesmo valor e mostra para você confirmar. Nada é baixado sem sua confirmação.
            </p>
            <label className="flex flex-col items-center justify-center gap-2 h-36 rounded-xl border-2 border-dashed border-border cursor-pointer hover:border-hover text-[13px] font-medium">
              <FileUp className="w-5 h-5 text-mute-2" />
              Escolher arquivo .ofx
              <input type="file" accept=".ofx,.OFX,application/x-ofx" className="hidden" onChange={e => carregar(e.target.files?.[0])} />
            </label>
          </div>
        ) : (
          <div className="flex flex-col gap-4 min-w-0">
            {temContas() && (
              <label className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-medium">Este extrato é da conta</span>
                <CampoConta entrada value={contaId} onChange={setContaId} className="h-9 px-2 rounded-lg border-2 bg-background text-[13px]" />
              </label>
            )}
            {comSugestao.length > 0 ? (
              <div className="flex flex-col rounded-xl border border-border overflow-hidden">
                {comSugestao.map((c, i) => {
                  const atual = escolha[c.lancamento.id] ?? -1;
                  return (
                    <div key={c.lancamento.id} className={cn('flex flex-col gap-2 px-4 py-3 min-w-0', i > 0 && 'border-t border-border', atual >= 0 && 'bg-success-soft/40')}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[13px] min-w-0 truncate"><span className="text-mute-2">{fmtData(c.lancamento.data)}</span> · {c.lancamento.descricao || 'Crédito'}</span>
                        <span className="font-mono-hbs text-[14px] flex-none">{fmt(c.lancamento.valor)}</span>
                      </div>
                      <select value={atual} onChange={e => setEscolha(x => ({ ...x, [c.lancamento.id]: Number(e.target.value) }))}
                        className="w-full min-w-0 h-9 px-2 rounded-lg border-2 bg-background text-[12.5px] truncate">
                        <option value={-1}>Não dar baixa</option>
                        {c.sugestoes.map((s, j) => <option key={j} value={j}>{s.nomeBate ? '✓ ' : ''}{rotulo(s)}</option>)}
                      </select>
                      {atual >= 0 && !c.sugestoes[atual].nomeBate && <span className="text-[12.5px] text-warning">Só o valor bate; o nome no extrato é diferente. Confira antes de confirmar.</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[13px] text-mute-2">Nenhum crédito deste extrato bate com uma parcela em aberto.</p>
            )}

            {semSugestao.length > 0 && (
              <details className="text-[12.5px]">
                <summary className="cursor-pointer text-mute-2">{semSugestao.length === 1 ? '1 crédito' : `${semSugestao.length} créditos`} sem parcela com o mesmo valor</summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {semSugestao.map(c => <li key={c.lancamento.id}>{fmtData(c.lancamento.data)} · {c.lancamento.descricao || 'Crédito'} · {fmt(c.lancamento.valor)}</li>)}
                </ul>
                <p className="mt-2 text-mute-2">Pagamento parcial ou com valor diferente: dê baixa pelo botão "Receber" da parcela.</p>
              </details>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={fechar}>Cancelar</Button>
          {itens && <Button onClick={confirmar} disabled={!escolhidos.length || salvando}>{salvando ? 'Baixando…' : escolhidos.length === 1 ? 'Dar baixa em 1 pagamento' : `Dar baixa em ${escolhidos.length} pagamentos`}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
