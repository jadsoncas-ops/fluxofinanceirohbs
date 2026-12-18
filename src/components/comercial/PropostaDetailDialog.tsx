import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SideDrawer, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle2, XCircle, Send, ArrowRight, Printer, Pencil, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Client, Proposta, PropostaStatus, Contrato } from '@/lib/types';
import { getClients, getContratos, getPropostas, updateProposta, deleteProposta, registrarEvento } from '@/lib/storage';
import { aprovarPropostaEGerarContrato, moverStatusProposta, nomeDaProposta } from '@/lib/comercial/fluxo';
import { formatBRL } from '@/lib/comercial/precificacao';
import { NovoTrabalhoDialog } from './NovoTrabalhoDialog';
import { PropostaPainel } from './PropostaPainel';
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
      <SideDrawer open={!!propostaId && !editOpen} onClose={onClose} rotulo={`Proposta ${proposta.codigo}`} titulo={proposta.titulo} largura={600}
        descricao={<span className="inline-flex items-center gap-2"><StatusBadge tone={PROPOSTA_TONE[proposta.status]}>{proposta.status}</StatusBadge>{nome}</span>}
        rodape={contrato ? (
          contrato.trabalhoId
            ? <Botao onClick={() => { onClose(); navigate(`/trabalhos/${contrato.trabalhoId}`); }}>Ver trabalho <ArrowRight className="w-4 h-4" /></Botao>
            : <Botao variante="primario" onClick={() => setNovoTrabalhoOpen(true)}>Criar trabalho</Botao>
        ) : (proposta.status === 'Rascunho' || proposta.status === 'Enviada' || proposta.status === 'Em aprovação') ? (
          <>
            {proposta.status === 'Rascunho' && <Botao onClick={() => setStatus('Enviada')}><Send className="w-4 h-4" /> Marcar como enviada</Botao>}
            <Botao variante="primario" onClick={pedirAprovacao}><CheckCircle2 className="w-4 h-4" /> Aprovar e gerar contrato</Botao>
          </>
        ) : <Botao onClick={onClose}>Fechar</Botao>}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            <Botao pequeno onClick={() => { onClose(); navigate(`/comercial/propostas/${proposta.id}/imprimir`); }}><Printer className="w-4 h-4" /> Imprimir ou PDF</Botao>
            <Botao pequeno onClick={() => setEditOpen(true)}><Pencil className="w-4 h-4" /> Editar</Botao>
            {!contrato && (proposta.status === 'Rascunho' || proposta.status === 'Enviada' || proposta.status === 'Em aprovação') && (
              <button onClick={pedirPerda} className="min-h-[34px] px-2 rounded-[8px] text-[14px] font-medium text-muted-foreground hover:text-destructive hover:bg-tone-red-bg flex items-center gap-1.5"><XCircle className="w-4 h-4" /> Marcar como perdida</button>
            )}
            {!contrato && (
              <button onClick={() => setDeleteConfirm('proposta')} className="min-h-[34px] px-2 rounded-[8px] text-[14px] font-medium text-muted-foreground hover:text-destructive hover:bg-tone-red-bg flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Excluir</button>
            )}
          </div>

          {contrato && (
            <p className="text-[14px] text-tone-yellow-fg bg-tone-yellow-bg rounded-[10px] px-3.5 py-3 leading-relaxed">
              Esta proposta já gerou o contrato {contrato.codigo}. Mudar a proposta não muda o valor nem as parcelas do contrato: se o valor mudar, edite o contrato também.
            </p>
          )}

          <BlocoPainel titulo="Caminho deste negócio">
            <div className="grid grid-cols-4 gap-2">
              {[['Proposta', true], ['Contrato', !!contrato], ['Trabalho', !!contrato?.trabalhoId], ['Financeiro', !!contrato?.trabalhoId && contrato.parcelas.length > 0]].map(([label, done]) => (
                <div key={String(label)} className="flex items-center gap-1.5 min-w-0">
                  <span className={done ? 'w-6 h-6 flex-none rounded-full bg-ok text-white grid place-items-center text-[13px]' : 'w-6 h-6 flex-none rounded-full border border-border text-muted-foreground grid place-items-center text-[13px]'}>{done ? '✓' : '·'}</span>
                  <span className={done ? 'text-[14px] font-semibold truncate' : 'text-[14px] text-muted-foreground truncate'}>{label}</span>
                </div>
              ))}
            </div>
            <p className="text-[14px] text-muted-foreground">{!contrato ? 'Próximo passo: aprovar a proposta. O contrato sai pronto.' : !contrato.trabalhoId ? 'Contrato criado. Agora crie o trabalho e as parcelas.' : contrato.parcelas.length === 0 ? 'Trabalho criado. Falta definir as parcelas para o financeiro.' : 'Tudo ligado: trabalho e recebimentos já estão no sistema.'}</p>
          </BlocoPainel>

          {proposta.clienteId ? (
            <div className="text-[14px] text-muted-foreground">
              Cliente: <button onClick={() => { onClose(); navigate(`/clientes/${proposta.clienteId}`); }} className="min-h-8 font-semibold text-action hover:underline">{nome}</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border px-4 py-3">
              <div className="min-w-0">
                <div className="text-[14px] text-muted-foreground">Para: <span className="text-foreground font-semibold">{nome}</span> · sem cadastro</div>
                {(proposta.prospect?.documento || proposta.prospect?.contato) && (
                  <div className="text-[13px] text-muted-foreground mt-0.5 truncate">{[proposta.prospect?.documento, proposta.prospect?.contato].filter(Boolean).join(' · ')}</div>
                )}
              </div>
              <Botao pequeno onClick={() => { setAprovarAposCadastro(false); setClienteFormOpen(true); }}><UserPlus className="w-4 h-4" /> Cadastrar cliente</Botao>
            </div>
          )}

          {proposta.itens.length > 0 && (
            <BlocoPainel titulo="Etapas">
              {proposta.itens.map(item => (
                <div key={item.etapaId} className="flex justify-between gap-3 text-[14px]">
                  <span>{item.nome}</span>
                  <span className="text-muted-foreground font-mono-hbs whitespace-nowrap">{item.visitas} visitas · {item.horas} h</span>
                </div>
              ))}
            </BlocoPainel>
          )}

          <BlocoPainel titulo="Valor">
            {!proposta.resultado.valorFechado && <>
              <div className="flex justify-between text-[14px] text-muted-foreground"><span>Custo total</span><span className="font-mono-hbs">{formatBRL(proposta.resultado.custoTotal)}</span></div>
              <div className="flex justify-between text-[14px] text-muted-foreground"><span>Margem ({proposta.lucroPercent}%)</span><span className="font-mono-hbs">{formatBRL(proposta.resultado.lucro)}</span></div>
            </>}
            <div className="flex justify-between text-[16px] font-bold pt-2 border-t border-divider"><span>Valor da proposta</span><span className="font-mono-hbs text-tone-green-fg">{formatBRL(proposta.resultado.precoVenda)}</span></div>
          </BlocoPainel>

          {proposta.parcelasPagamento && proposta.parcelasPagamento.length > 0 && (
            <BlocoPainel titulo="Condições de pagamento">
              {proposta.parcelasPagamento.map((p, i) => (
                <div key={i} className="flex justify-between gap-3 text-[14px]">
                  <span>{p.descricao}</span>
                  <span className="font-mono-hbs">{formatBRL(p.valor)}</span>
                </div>
              ))}
            </BlocoPainel>
          )}

          {contrato && (
            <BlocoPainel titulo={`Contrato ${contrato.codigo}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <span className="text-muted-foreground">Valor <span className="font-mono-hbs text-foreground font-semibold">{formatBRL(contrato.valor)}</span></span>
                <StatusBadge tone="success">{contrato.status}</StatusBadge>
              </div>
              {(contrato.contratantesAdicionais?.length ?? 0) > 0 && (
                <div className="text-[14px] text-muted-foreground">Contratantes: <span className="text-foreground">{[nome, ...contrato.contratantesAdicionais!.map(a => a.nome)].join(', ')}</span></div>
              )}
              <div className="flex flex-wrap gap-2">
                <Botao pequeno onClick={() => setEditContratoOpen(true)}><Pencil className="w-4 h-4" /> Editar contrato</Botao>
                <Botao pequeno onClick={() => { onClose(); navigate(`/comercial/contratos/${contrato.id}/imprimir`); }}><Printer className="w-4 h-4" /> Imprimir contrato</Botao>
                <button onClick={() => setExcluirContratoOpen(true)} className="min-h-[34px] px-2 rounded-[8px] text-[14px] font-medium text-muted-foreground hover:text-destructive hover:bg-tone-red-bg flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Excluir contrato</button>
              </div>
            </BlocoPainel>
          )}
        </div>
      </SideDrawer>

      <PropostaPainel
        open={editOpen}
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
