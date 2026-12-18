import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle2, XCircle, Send, ArrowRight, Printer, Pencil, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Client, Proposta, PropostaStatus, Contrato } from '@/lib/types';
import { getClients, getContratos, getPropostas, updateProposta, deleteProposta, registrarEvento } from '@/lib/storage';
import { aprovarPropostaEGerarContrato, moverStatusProposta, nomeDaProposta } from '@/lib/comercial/fluxo';
import { formatBRL } from '@/lib/comercial/precificacao';
import { NovoTrabalhoDialog } from './NovoTrabalhoDialog';
import { NovaPropostaDialog } from './NovaPropostaDialog';
import { PropostaDoTrabalhoPainel } from './PropostaDoTrabalhoPainel';
import { EditarContratoDialog } from './EditarContratoDialog';
import { ExcluirContratoDialog } from './ExcluirContratoDialog';
import { ClientForm } from '@/components/ClientForm';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { excluirComDesfazer } from '@/lib/lixeira';

interface Props {
  propostaId: string | null;
  onClose: () => void;
  onChanged: () => void;
  /** Disparado pelo Kanban Comercial ao soltar um cartão em "Contrato fechado" ou "Negociação
   *  perdida" — abre este mesmo diálogo já no passo de confirmação correspondente, em vez de duplicar
   *  a lógica de aprovação/perda em outro lugar. Dispara uma vez só por proposta (ver autoFiredRef). */
  autoAction?: 'aprovar' | 'perder' | null;
}

const PROPOSTA_TONE: Record<PropostaStatus, BadgeTone> = {
  Rascunho: 'neutral',
  Enviada: 'accent',
  'Em aprovação': 'warning',
  Aprovada: 'success',
  Perdida: 'destructive',
};

export function PropostaDetailDialog({ propostaId, onClose, onChanged, autoAction }: Props) {
  const navigate = useNavigate();
  const [key, setKey] = useState(0);
  const [novoTrabalhoOpen, setNovoTrabalhoOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editContratoOpen, setEditContratoOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<'proposta' | null>(null);
  const [excluirContratoOpen, setExcluirContratoOpen] = useState(false);
  const [confirmarAprovar, setConfirmarAprovar] = useState(false);
  const [confirmarPerder, setConfirmarPerder] = useState(false);
  const [motivoPerda, setMotivoPerda] = useState('');
  const [clienteFormOpen, setClienteFormOpen] = useState(false);
  // Aprovar uma proposta sem cadastro passa pelo cadastro do cliente; depois dele, segue pra confirmação de aprovar.
  const [aprovarAposCadastro, setAprovarAposCadastro] = useState(false);
  const autoFiredRef = useRef<string | null>(null);

  const { proposta, nome, contrato } = useMemo(() => {
    void key;
    if (!propostaId) return { proposta: null, nome: '', contrato: null };
    const p: Proposta | undefined = getPropostas().find((x: Proposta) => x.id === propostaId);
    if (!p) return { proposta: null, nome: '', contrato: null };
    const clientes = getClients();
    const contrato = getContratos().find(c => c.propostaId === p.id) || null;
    return { proposta: p, nome: nomeDaProposta(p, clientes), contrato };
  }, [propostaId, key]);

  function pedirAprovacao() {
    if (!proposta!.clienteId) {
      setAprovarAposCadastro(true);
      setClienteFormOpen(true);
      return;
    }
    setConfirmarAprovar(true);
  }

  function pedirPerda() {
    setMotivoPerda('');
    setConfirmarPerder(true);
  }

  // Arrastar um cartão do Kanban Comercial pra "Contrato fechado"/"Negociação perdida" abre este
  // diálogo já no passo de confirmação certo, reaproveitando a mesma função/regra de sempre — nunca
  // um status direto. autoFiredRef garante que dispara uma vez só por proposta+ação.
  useEffect(() => {
    if (!proposta || !autoAction) return;
    const fireKey = `${proposta.id}:${autoAction}`;
    if (autoFiredRef.current === fireKey) return;
    autoFiredRef.current = fireKey;
    if (autoAction === 'aprovar') pedirAprovacao();
    else pedirPerda();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposta, autoAction]);

  if (!proposta) return null;

  function setStatus(status: Exclude<PropostaStatus, 'Aprovada'>) {
    moverStatusProposta(proposta!, status);
    setKey(k => k + 1);
    onChanged();
  }

  function handlePerder() {
    moverStatusProposta(proposta!, 'Perdida');
    if (motivoPerda.trim()) {
      registrarEvento({ modulo: 'Comercial', texto: `Motivo da perda — proposta ${proposta!.codigo}: ${motivoPerda.trim()}`, clienteId: proposta!.clienteId, propostaId: proposta!.id });
    }
    toast.success('Proposta marcada como perdida.');
    setConfirmarPerder(false);
    setKey(k => k + 1);
    onChanged();
  }

  function handleClienteCadastrado(novo?: Client) {
    if (!novo) return;
    updateProposta({ ...proposta!, clienteId: novo.id, prospect: undefined, updatedAt: Date.now() });
    registrarEvento({ modulo: 'Comercial', texto: `Proposta ${proposta!.codigo} vinculada ao cliente ${novo.nome}`, clienteId: novo.id, propostaId: proposta!.id });
    toast.success(`Proposta ${proposta!.codigo} vinculada a ${novo.nome}.`);
    setKey(k => k + 1);
    onChanged();
    if (aprovarAposCadastro) setConfirmarAprovar(true);
    setAprovarAposCadastro(false);
  }

  function handleAprovar() {
    const novo = aprovarPropostaEGerarContrato(proposta!);
    toast.success('Proposta aprovada e contrato gerado.', {
      description: novo.trabalhoId ? 'O contrato já está ligado ao trabalho.' : 'Agora crie o Trabalho a partir do contrato para gerar as parcelas no financeiro.',
    });
    setConfirmarAprovar(false);
    setKey(k => k + 1);
    onChanged();
  }

  function handleDeleteProposta() {
    registrarEvento({ modulo: 'Comercial', texto: `Proposta ${proposta!.codigo} excluída`, clienteId: proposta!.clienteId });
    const p = proposta!;
    excluirComDesfazer('Proposta', p.codigo, l => deleteProposta(p.id, l));
    setDeleteConfirm(null);
    onChanged();
    onClose();
  }

  return (
    <>
      <Dialog open={!!propostaId && !editOpen} onOpenChange={v => !v && onClose()}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <DialogTitle>{proposta.codigo} · {proposta.titulo}</DialogTitle>
              <StatusBadge tone={PROPOSTA_TONE[proposta.status]}>{proposta.status}</StatusBadge>
            </div>
          </DialogHeader>

          <div className="flex gap-2">
            <button
              onClick={() => { onClose(); navigate(`/comercial/propostas/${proposta.id}/imprimir`); }}
              className="flex-1 h-9 rounded-lg border-2 text-[12.5px] font-medium hover:border-hover transition-colors flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
            <button onClick={() => setEditOpen(true)} className="h-9 px-3 rounded-lg border-2 text-[12.5px] font-medium hover:border-hover transition-colors flex items-center justify-center gap-1.5">
              <Pencil className="w-3.5 h-3.5" /> Editar
            </button>
            {!contrato && (
              <button onClick={() => setDeleteConfirm('proposta')} className="h-9 px-3 rounded-lg border-2 text-[12.5px] font-medium text-destructive hover:border-destructive transition-colors flex items-center justify-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {contrato && (
            <div className="text-[11.5px] text-warning bg-warning-soft rounded-lg px-3 py-2.5 leading-[1.4]">
              Esta proposta já gerou o contrato {contrato.codigo}. Alterações aqui não atualizam o valor/parcelas já registrados no contrato — revise o contrato separadamente se o valor mudar.
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface-2 p-3">
            <div className="text-[10px] uppercase tracking-[.1em] text-accent font-semibold mb-2">Caminho deste negócio</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[['Proposta', true], ['Contrato', !!contrato], ['Trabalho', !!contrato?.trabalhoId], ['Financeiro', !!contrato?.trabalhoId && contrato.parcelas.length > 0]].map(([label, done]) => <div key={String(label)} className="flex items-center gap-1.5 min-w-0"><span className={done ? 'w-5 h-5 rounded-full bg-success text-success-foreground grid place-items-center text-[10px]' : 'w-5 h-5 rounded-full border border-border text-mute-2 grid place-items-center text-[10px]'}>{done ? '✓' : '·'}</span><span className={done ? 'text-[10.5px] font-semibold truncate' : 'text-[10.5px] text-mute-2 truncate'}>{label}</span></div>)}
            </div>
            <div className="text-[11px] text-mute-2 mt-2">{!contrato ? 'A próxima ação é aprovar a proposta para gerar o contrato automaticamente.' : !contrato.trabalhoId ? 'Contrato criado. Agora transforme-o em trabalho e defina as parcelas.' : contrato.parcelas.length === 0 ? 'Trabalho criado. Defina as parcelas para alimentar o financeiro.' : 'Fluxo conectado: execução e recebimentos já estão vinculados.'}</div>
          </div>

          <div className="space-y-4">
            {proposta.clienteId ? (
              <div className="text-[13px] text-muted-foreground">
                Cliente: <button onClick={() => { onClose(); navigate(`/clientes/${proposta.clienteId}`); }} className="text-accent font-medium hover:underline">{nome}</button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 border border-3 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-[13px] text-muted-foreground">Para: <span className="text-foreground font-medium">{nome}</span> <span className="text-[11px] text-mute-2">· sem cadastro</span></div>
                  {(proposta.prospect?.documento || proposta.prospect?.contato) && (
                    <div className="text-[11px] text-mute-2 mt-0.5 truncate">{[proposta.prospect?.documento, proposta.prospect?.contato].filter(Boolean).join(' · ')}</div>
                  )}
                </div>
                <button onClick={() => { setAprovarAposCadastro(false); setClienteFormOpen(true); }} className="flex-none text-[11.5px] font-medium text-accent flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" /> Cadastrar cliente
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              {proposta.itens.map(item => (
                <div key={item.etapaId} className="flex justify-between text-[12.5px]">
                  <span>{item.nome}</span>
                  <span className="text-mute-2 font-mono-hbs">{item.visitas}v + {item.horas}h</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border p-4 bg-surface-2 space-y-1.5">
              {!proposta.resultado.valorFechado && <><div className="flex justify-between text-xs text-muted-foreground"><span>Custo total</span><span className="font-mono-hbs">{formatBRL(proposta.resultado.custoTotal)}</span></div>
              <div className="flex justify-between text-xs text-muted-foreground"><span>Margem ({proposta.lucroPercent}%)</span><span className="font-mono-hbs">{formatBRL(proposta.resultado.lucro)}</span></div></>}
              <div className="flex justify-between text-sm font-semibold pt-1.5 border-t border-3"><span>Valor da proposta</span><span className="font-mono-hbs text-success">{formatBRL(proposta.resultado.precoVenda)}</span></div>
            </div>

            {proposta.parcelasPagamento && proposta.parcelasPagamento.length > 0 && (
              <div className="rounded-xl border border-border p-4 space-y-1.5">
                <div className="text-[11px] uppercase tracking-[.07em] text-mute-2 mb-1">Condições de pagamento</div>
                {proposta.parcelasPagamento.map((p, i) => (
                  <div key={i} className="flex justify-between text-[12.5px]">
                    <span>{p.descricao}</span>
                    <span className="font-mono-hbs">{formatBRL(p.valor)}</span>
                  </div>
                ))}
              </div>
            )}

            {contrato ? (
              <div className="rounded-xl border border-border p-4 space-y-2.5">
                <div className="text-[13px] font-semibold flex items-center gap-2">Contrato {contrato.codigo} <StatusBadge tone="success">{contrato.status}</StatusBadge></div>
                <div className="flex items-center justify-between">
                  <div className="text-[12px] text-muted-foreground">Valor: <span className="font-mono-hbs text-foreground">{formatBRL(contrato.valor)}</span></div>
                  <button onClick={() => setEditContratoOpen(true)} className="text-[11.5px] font-medium text-accent flex items-center gap-1"><Pencil className="w-3 h-3" /> Editar</button>
                </div>
                {(contrato.contratantesAdicionais?.length ?? 0) > 0 && (
                  <div className="text-[11.5px] text-muted-foreground">
                    Contratantes: <span className="text-foreground">{[nome, ...contrato.contratantesAdicionais!.map(a => a.nome)].join(', ')}</span>
                  </div>
                )}
                <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => { onClose(); navigate(`/comercial/contratos/${contrato.id}/imprimir`); }}>
                  <Printer className="w-3.5 h-3.5" /> Imprimir contrato
                </Button>
                {contrato.trabalhoId ? (
                  <Button size="sm" variant="outline" className="w-full" onClick={() => { onClose(); navigate(`/trabalhos/${contrato.trabalhoId}`); }}>Ver trabalho <ArrowRight className="w-3.5 h-3.5 ml-1.5" /></Button>
                ) : (
                  <Button size="sm" className="w-full" onClick={() => setNovoTrabalhoOpen(true)}>Criar Trabalho</Button>
                )}
                <Button size="sm" variant="ghost" className="w-full gap-1.5 text-destructive hover:text-destructive" onClick={() => setExcluirContratoOpen(true)}><Trash2 className="w-3.5 h-3.5" /> Excluir contrato</Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {proposta.status === 'Rascunho' && (
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setStatus('Enviada')}><Send className="w-3.5 h-3.5" /> Marcar como enviada</Button>
                )}
                {(proposta.status === 'Rascunho' || proposta.status === 'Enviada' || proposta.status === 'Em aprovação') && (
                  <>
                    <Button size="sm" className="gap-1.5" onClick={pedirAprovacao}><CheckCircle2 className="w-3.5 h-3.5" /> Aprovar e gerar contrato</Button>
                    <Button size="sm" variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" onClick={pedirPerda}><XCircle className="w-3.5 h-3.5" /> Marcar como perdida</Button>
                  </>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <NovaPropostaDialog
        open={editOpen && !proposta.resultado.valorFechado}
        onClose={() => setEditOpen(false)}
        onSaved={() => { setKey(k => k + 1); onChanged(); }}
        editItem={proposta}
      />

      {/* Valor fechado com o cliente: editar pelo cálculo de horas trocaria o preço combinado. */}
      <PropostaDoTrabalhoPainel
        open={editOpen && !!proposta.resultado.valorFechado}
        onClose={() => setEditOpen(false)}
        onSaved={() => { setKey(k => k + 1); onChanged(); }}
        proposta={proposta}
      />

      <EditarContratoDialog
        open={editContratoOpen}
        onClose={() => setEditContratoOpen(false)}
        onSaved={() => { setKey(k => k + 1); onChanged(); }}
        contrato={contrato}
      />

      <NovoTrabalhoDialog
        open={novoTrabalhoOpen}
        onClose={() => setNovoTrabalhoOpen(false)}
        onCreated={(trabalhoId) => { setKey(k => k + 1); onChanged(); onClose(); navigate(`/trabalhos/${trabalhoId}`); }}
        contrato={contrato}
        proposta={proposta}
      />

      <ClientForm
        open={clienteFormOpen}
        onClose={() => { setClienteFormOpen(false); setAprovarAposCadastro(false); }}
        onSave={handleClienteCadastrado}
        inicial={{ nome: proposta.prospect?.nome, documento: proposta.prospect?.documento }}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={v => !v && setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir proposta</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a proposta {proposta.codigo}? Fica 30 dias na lixeira, de onde dá para trazer de volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProposta} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ExcluirContratoDialog
        contrato={excluirContratoOpen ? contrato : null}
        onClose={() => setExcluirContratoOpen(false)}
        onDeleted={() => { setKey(k => k + 1); onChanged(); }}
      />

      <AlertDialog open={confirmarAprovar} onOpenChange={setConfirmarAprovar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Aprovar proposta e gerar contrato</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Cliente: <strong className="text-foreground font-medium">{nome}</strong> · Valor: <strong className="text-foreground font-medium">{formatBRL(proposta.resultado.precoVenda)}</strong></p>
                <p>Isso vai marcar a proposta {proposta.codigo} como Aprovada e criar um contrato no valor acima. Depois disso a proposta não pode mais ser excluída diretamente{proposta.trabalhoId ? ', e o contrato fica ligado ao trabalho que já existe.' : ' — e o próximo passo será criar o Trabalho a partir do contrato para gerar as parcelas no financeiro.'}</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleAprovar}>Aprovar e gerar contrato</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmarPerder} onOpenChange={setConfirmarPerder}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Marcar proposta como perdida</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <p>A proposta {proposta.codigo} ({nome}) vai para "Negociação perdida". Ela continua no histórico — nada é excluído.</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea value={motivoPerda} onChange={e => setMotivoPerda(e.target.value)} placeholder="Motivo da perda (opcional)" className="text-[13px] min-h-[80px]" />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handlePerder} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Marcar como perdida</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
