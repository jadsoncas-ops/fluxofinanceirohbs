import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, FileText, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addClient, addTransactions, getClients, registrarEvento, updateProcess } from '@/lib/storage';
import { CATEGORIAS_ENTRADA, Client, Process, Transaction } from '@/lib/types';
import { documentosPadraoDoServico } from '@/lib/producao/checklist';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { TIPOS_TRABALHO } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import { cn } from '@/lib/utils';
import { dividirParcelas, hojeIso, lerValor } from '@/lib/novoServico';

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function semAcento(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function enderecoDoCliente(c?: Client) {
  // Só a cidade/estado não é endereço de imóvel — sem rua, deixa em branco pra você digitar.
  if (!c?.endereco?.rua) return '';
  return [c.endereco.rua, c.endereco.numero, c.endereco.bairro, c.endereco.cidade, c.endereco.estado].filter(Boolean).join(', ');
}

const PASSOS = ['Cliente', 'Serviço', 'Conferir'] as const;

/** "Novo serviço" — o caminho mais comum do dia a dia num lugar só: escolhe (ou cadastra) o cliente,
 *  descreve o serviço com valor e parcelas, confere e cria. No fim existem o cliente, o trabalho
 *  (com a lista de documentos do tipo de serviço) e as parcelas a receber. */
export function NovoServicoWizard({ open, onClose, onCreated }: {
  open: boolean;
  onClose: () => void;
  onCreated: (trabalhoId: string) => void;
}) {
  const [passo, setPasso] = useState(0);
  const [busca, setBusca] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [novoCliente, setNovoCliente] = useState<{ nome: string; ddd: string; telefone: string } | null>(null);
  const [tipo, setTipo] = useState(TIPOS_TRABALHO[0]);
  const [objeto, setObjeto] = useState('');
  const [endereco, setEndereco] = useState('');
  const [prazo, setPrazo] = useState('');
  const [valor, setValor] = useState('');
  const [nParcelas, setNParcelas] = useState(1);
  const [primeira, setPrimeira] = useState(hojeIso());

  useEffect(() => {
    if (!open) return;
    setPasso(0); setBusca(''); setClienteId(''); setNovoCliente(null);
    setTipo(TIPOS_TRABALHO[0]); setObjeto(''); setEndereco(''); setPrazo('');
    setValor(''); setNParcelas(1); setPrimeira(hojeIso());
  }, [open]);

  const clientes = useMemo(() => (open ? getClients() : []), [open]);
  const encontrados = useMemo(() => {
    const q = semAcento(busca.trim());
    const lista = q
      ? clientes.filter(c => semAcento(c.nome).includes(q) || (c.documento || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '#'))
      : [...clientes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return lista.slice(0, 6);
  }, [busca, clientes]);
  const cliente = clientes.find(c => c.id === clienteId);
  const nomeCliente = novoCliente?.nome.trim() || cliente?.nome || '';

  const valorNum = lerValor(valor);
  const parcelas = valorNum > 0 ? dividirParcelas(valorNum, Math.max(1, nParcelas), primeira) : [];
  const documentos = documentosPadraoDoServico(tipo).map(slug => DOCUMENT_REGISTRY.find(t => t.slug === slug)?.label).filter(Boolean) as string[];

  const podeSeguir = passo === 0 ? !!(clienteId || novoCliente?.nome.trim()) : passo === 1 ? !!objeto.trim() : true;

  function escolherCliente(c: Client) {
    setClienteId(c.id);
    setNovoCliente(null);
    setEndereco(e => e || enderecoDoCliente(c));
    setPasso(1);
  }

  function cadastrarNovo() {
    setClienteId('');
    setNovoCliente({ nome: busca.trim(), ddd: '', telefone: '' });
  }

  function escolherTipo(t: string) {
    // A descrição sugerida acompanha o tipo enquanto você não escreveu outra.
    setObjeto(o => (!o || o === tipo ? t : o));
    setTipo(t);
  }

  function criar() {
    const agora = Date.now();
    let idCliente = clienteId;
    if (novoCliente) {
      const c: Client = {
        id: crypto.randomUUID(),
        nome: novoCliente.nome.trim(),
        telefone: novoCliente.telefone.trim() ? { ddd: novoCliente.ddd.replace(/\D/g, '') || null, numero: novoCliente.telefone.replace(/\D/g, '') } : null,
        createdAt: agora,
      };
      addClient(c);
      registrarEvento({ modulo: 'Clientes', texto: `Cliente ${c.nome} cadastrado`, clienteId: c.id });
      idCliente = c.id;
    }

    const trabalho: Process = {
      id: crypto.randomUUID(),
      status: 'Levantamento',
      etapa: 'Elaboração',
      notas: [],
      createdAt: agora,
      updatedAt: agora,
      clienteId: idCliente,
      objeto: objeto.trim(),
      tipoTrabalho: tipo,
      endereco: endereco.trim() || undefined,
      valorContrato: valorNum > 0 ? valorNum : undefined,
      prazo: prazo || undefined,
    } as Process;
    updateProcess(trabalho);
    registrarEvento({ modulo: 'Trabalhos', texto: `Trabalho "${trabalho.objeto}" criado`, clienteId: idCliente, trabalhoId: trabalho.id });

    if (parcelas.length > 0) {
      const parcelado = parcelas.length > 1;
      const txs: Transaction[] = parcelas.map((p, i) => ({
        id: crypto.randomUUID(),
        data: p.data,
        tipo: 'A Receber',
        categoria: CATEGORIAS_ENTRADA[0],
        descricao: parcelado ? `${trabalho.objeto} — Parcela ${i + 1}/${parcelas.length}` : trabalho.objeto,
        valor: p.valor,
        status: 'Pendente',
        isRepasse: false,
        clienteId: idCliente,
        processId: trabalho.id,
      }));
      addTransactions(txs);
      registrarEvento({
        modulo: 'Financeiro',
        texto: parcelado ? `${parcelas.length} parcelas previstas para ${nomeCliente} — total de ${fmt(valorNum)}` : `Recebimento previsto para ${nomeCliente} — ${fmt(valorNum)}`,
        clienteId: idCliente, trabalhoId: trabalho.id,
      });
    }

    toast.success('Serviço criado.', {
      description: [novoCliente && 'cliente cadastrado', 'trabalho aberto', parcelas.length > 0 && `${fmt(valorNum)} a receber`].filter(Boolean).join(' · '),
    });
    onCreated(trabalho.id);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-[520px] p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border text-left">
          <DialogTitle>Novo serviço</DialogTitle>
          <DialogDescription className="text-[12px]">Cliente, serviço e valor — no fim o trabalho e as parcelas já ficam criados.</DialogDescription>
          <ol className="flex items-center gap-2 pt-3">
            {PASSOS.map((p, i) => (
              <li key={p} className="flex items-center gap-2 text-[12px]">
                <span className={cn('w-5 h-5 rounded-full grid place-items-center text-[10.5px] font-semibold', i < passo ? 'bg-success text-white' : i === passo ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-mute-2')}>
                  {i < passo ? <Check className="w-3 h-3" /> : i + 1}
                </span>
                <span className={cn(i === passo ? 'font-medium text-foreground' : 'text-mute-2')}>{p}</span>
                {i < PASSOS.length - 1 && <span className="w-6 h-px bg-border" />}
              </li>
            ))}
          </ol>
        </DialogHeader>

        <div className="px-6 py-5 max-h-[60vh] overflow-y-auto">
          {passo === 0 && (
            novoCliente ? (
              <div className="flex flex-col gap-3">
                <div className="text-[12.5px] font-medium flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" /> Cliente novo</div>
                <div><Label className="text-[11.5px]">Nome</Label><Input autoFocus value={novoCliente.nome} onChange={e => setNovoCliente({ ...novoCliente, nome: e.target.value })} /></div>
                <div className="grid grid-cols-[70px_1fr] gap-2">
                  <div><Label className="text-[11.5px]">DDD</Label><Input value={novoCliente.ddd} onChange={e => setNovoCliente({ ...novoCliente, ddd: e.target.value })} placeholder="73" /></div>
                  <div><Label className="text-[11.5px]">WhatsApp (opcional)</Label><Input value={novoCliente.telefone} onChange={e => setNovoCliente({ ...novoCliente, telefone: e.target.value })} placeholder="99999-9999" /></div>
                </div>
                <p className="text-[11px] text-mute-2">CPF, endereço e o resto você completa depois, na ficha do cliente.</p>
                <button onClick={() => setNovoCliente(null)} className="self-start text-[12px] text-mute-2 hover:text-foreground">← Escolher um cliente que já existe</button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-mute-2" />
                  <Input autoFocus value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome ou CPF do cliente" className="pl-8" />
                </div>
                <ul className="flex flex-col">
                  {encontrados.map(c => (
                    <li key={c.id}>
                      <button onClick={() => escolherCliente(c)} className={cn('w-full text-left px-3 py-2.5 rounded-lg hover:bg-surface-2 flex items-center justify-between gap-3', c.id === clienteId && 'bg-primary/10')}>
                        <span className="text-[13px] truncate">{c.nome}</span>
                        {c.documento && <span className="text-[11px] font-mono-hbs text-mute-2 flex-none">{c.documento}</span>}
                      </button>
                    </li>
                  ))}
                  {busca.trim() && encontrados.length === 0 && <li className="px-3 py-2 text-[12px] text-mute-2">Nenhum cliente com esse nome.</li>}
                </ul>
                <button onClick={cadastrarNovo} className="h-9 rounded-lg border-2 border-dashed text-[12.5px] font-medium flex items-center justify-center gap-2 hover:border-hover">
                  <UserPlus className="w-4 h-4" /> {busca.trim() ? `Cadastrar "${busca.trim()}" como cliente novo` : 'Cadastrar cliente novo'}
                </button>
              </div>
            )
          )}

          {passo === 1 && (
            <div className="flex flex-col gap-3.5">
              <div>
                <Label className="text-[11.5px]">Tipo de serviço</Label>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {TIPOS_TRABALHO.map(t => (
                    <button key={t} onClick={() => escolherTipo(t)} className={cn('h-8 px-3 rounded-full border text-[12px] transition-colors', t === tipo ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border hover:border-hover')}>{t}</button>
                  ))}
                </div>
              </div>
              <div><Label className="text-[11.5px]">Descrição</Label><Input value={objeto} onChange={e => setObjeto(e.target.value)} placeholder="Ex.: Edifício Sousa" /></div>
              <div><Label className="text-[11.5px]">Endereço do imóvel</Label><Input value={endereco} onChange={e => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><Label className="text-[11.5px]">Valor do serviço</Label><Input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" /></div>
                <div><Label className="text-[11.5px]">Prazo de entrega</Label><Input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} /></div>
              </div>
              {valorNum > 0 && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label className="text-[11.5px]">Parcelas</Label>
                    <select value={nParcelas} onChange={e => setNParcelas(Number(e.target.value))} className="w-full h-10 rounded-md border border-input bg-background px-3 text-[13px]">
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? 'À vista' : `${n}x de ${fmt(dividirParcelas(valorNum, n, primeira)[0].valor)}`}</option>)}
                    </select>
                  </div>
                  <div><Label className="text-[11.5px]">{nParcelas === 1 ? 'Vencimento' : '1ª parcela'}</Label><Input type="date" value={primeira} onChange={e => setPrimeira(e.target.value || hojeIso())} /></div>
                </div>
              )}
            </div>
          )}

          {passo === 2 && (
            <div className="flex flex-col gap-3 text-[12.5px]">
              <Linha rotulo="Cliente" valor={`${nomeCliente}${novoCliente ? ' (novo)' : ''}`} />
              <Linha rotulo="Serviço" valor={objeto.trim() === tipo ? tipo : `${tipo} — ${objeto.trim()}`} />
              {endereco.trim() && <Linha rotulo="Endereço" valor={endereco.trim()} />}
              {prazo && <Linha rotulo="Prazo" valor={new Date(prazo + 'T12:00:00').toLocaleDateString('pt-BR')} />}
              <Linha rotulo="A receber" valor={parcelas.length === 0 ? 'Sem valor (você lança depois)' : parcelas.length === 1 ? `${fmt(valorNum)} em ${new Date(primeira + 'T12:00:00').toLocaleDateString('pt-BR')}` : `${parcelas.length}x — total ${fmt(valorNum)}`} />
              {parcelas.length > 1 && (
                <ul className="ml-[92px] -mt-1.5 text-[11.5px] text-mute-2 font-mono-hbs">
                  {parcelas.map((p, i) => <li key={i}>{i + 1}ª · {new Date(p.data + 'T12:00:00').toLocaleDateString('pt-BR')} · {fmt(p.valor)}</li>)}
                </ul>
              )}
              <div className="rounded-lg bg-surface-2/70 px-3 py-2.5 mt-1">
                <div className="text-[11.5px] font-medium flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Documentos que este serviço pede</div>
                <div className="text-[11.5px] text-mute-2 mt-1">{documentos.length > 0 ? documentos.join(' · ') : 'Nenhum padrão — você monta a lista dentro do trabalho.'}</div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-border flex items-center justify-between gap-3">
          {passo > 0
            ? <button onClick={() => setPasso(p => p - 1)} className="text-[12.5px] text-mute-2 hover:text-foreground flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5" /> Voltar</button>
            : <span />}
          {passo < 2 ? (
            <button disabled={!podeSeguir} onClick={() => setPasso(p => p + 1)} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[12.5px] font-semibold disabled:opacity-40 hover:bg-primary-hover">Continuar</button>
          ) : (
            <button onClick={criar} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[12.5px] font-semibold hover:bg-primary-hover">Criar serviço</button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-[80px] flex-none text-mute-2">{rotulo}</span>
      <span className="font-medium min-w-0">{valor}</span>
    </div>
  );
}
