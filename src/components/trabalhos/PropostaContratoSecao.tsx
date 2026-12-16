import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileSignature, FileText, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Botao } from '@/components/hbs/Botao';
import { StatusChip } from '@/components/ui/StatusChip';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { PropostaDoTrabalhoPainel } from '@/components/comercial/PropostaDoTrabalhoPainel';
import { EditarContratoDialog } from '@/components/comercial/EditarContratoDialog';
import { getPropostas } from '@/lib/storage';
import { aprovarPropostaEGerarContrato } from '@/lib/comercial/fluxo';
import { propostaDoTrabalho } from '@/lib/comercial/propostaDoTrabalho';
import { formatBRL } from '@/lib/comercial/precificacao';
import { cn } from '@/lib/utils';
import type { Client, Contrato, Process } from '@/lib/types';

/** Proposta que vira contrato quando o cliente aprova, dentro da página do trabalho. */
export function PropostaContratoSecao({ trabalho, cliente, contrato, className, onMudou }: {
  trabalho: Process;
  cliente: Client | null;
  contrato: Contrato | null;
  className?: string;
  onMudou: () => void;
}) {
  const navigate = useNavigate();
  const [painel, setPainel] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [editarContrato, setEditarContrato] = useState(false);
  const proposta = contrato
    ? getPropostas().find(p => p.id === contrato.propostaId) || null
    : propostaDoTrabalho(getPropostas(), trabalho);
  const voltar = { state: { trabalhoId: trabalho.id } };

  function editarProposta() {
    // Proposta calculada por horas e margem continua sendo editada na tela dela.
    if (proposta && !proposta.resultado.valorFechado) navigate('/comercial', { state: { abrirPropostaId: proposta.id } });
    else setPainel(true);
  }

  function aprovar() {
    const novo = aprovarPropostaEGerarContrato(proposta!);
    toast.success(`Contrato ${novo.codigo} gerado.`, { description: 'Abra o contrato, confira e baixe o PDF para o cliente assinar.' });
    onMudou();
  }

  return (
    <section id="contrato" className={cn('px-5 py-[18px] flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold">Proposta e contrato</h2>
        {contrato ? <StatusChip tone="green">Contrato gerado</StatusChip> : proposta && <StatusChip tone="blue">Aguardando cliente</StatusChip>}
      </div>

      {contrato ? (
        <>
          <p className="text-[14px]"><span className="font-semibold">{contrato.codigo}</span> · <span className="font-mono-hbs">{formatBRL(contrato.valor)}</span></p>
          <div className="flex flex-wrap gap-2">
            <Botao pequeno variante="primario" onClick={() => navigate(`/comercial/contratos/${contrato.id}/imprimir`, voltar)}><FileSignature className="w-4 h-4" /> Abrir contrato</Botao>
            <Botao pequeno onClick={() => setEditarContrato(true)}><Pencil className="w-4 h-4" /> Editar</Botao>
            {proposta && <Botao pequeno onClick={() => navigate(`/comercial/propostas/${proposta.id}/imprimir`, voltar)}>Ver proposta</Botao>}
          </div>
        </>
      ) : proposta ? (
        <>
          <p className="text-[14px]"><span className="font-semibold">{proposta.codigo}</span> · <span className="font-mono-hbs">{formatBRL(proposta.resultado.precoVenda)}</span></p>
          <div className="flex flex-wrap gap-2">
            <Botao pequeno variante="primario" onClick={() => setConfirmar(true)}><CheckCircle2 className="w-4 h-4" /> Cliente aprovou</Botao>
            <Botao pequeno onClick={() => navigate(`/comercial/propostas/${proposta.id}/imprimir`, voltar)}><FileText className="w-4 h-4" /> Abrir proposta</Botao>
            <Botao pequeno onClick={editarProposta}><Pencil className="w-4 h-4" /> Editar</Botao>
          </div>
        </>
      ) : (
        <>
          <p className="text-[14px] text-muted-foreground">Gere a proposta com o valor combinado. Quando o cliente aprovar, ela vira contrato.</p>
          <div><Botao pequeno variante="primario" onClick={() => setPainel(true)}><FileText className="w-4 h-4" /> Gerar proposta</Botao></div>
        </>
      )}

      <PropostaDoTrabalhoPainel open={painel} onClose={() => setPainel(false)} onSaved={onMudou} trabalho={trabalho} proposta={contrato ? null : proposta} />
      <EditarContratoDialog open={editarContrato} onClose={() => setEditarContrato(false)} onSaved={onMudou} contrato={contrato} />

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>O cliente aprovou a proposta?</AlertDialogTitle>
            <AlertDialogDescription>
              O sistema gera o contrato de {cliente?.nome || 'cliente'} no valor de {proposta ? formatBRL(proposta.resultado.precoVenda) : ''}, já ligado a este trabalho. Nenhuma cobrança que já existe é repetida.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Ainda não</AlertDialogCancel>
            <AlertDialogAction onClick={aprovar}>Aprovou, gerar contrato</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
