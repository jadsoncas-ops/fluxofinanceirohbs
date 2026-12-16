import { useMemo, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Printer, AlertTriangle, ChevronDown, Pencil, Save } from 'lucide-react';
import { toast } from 'sonner';
import { getContratos, getPropostas, getClients, getCompanyConfig, getProcesses, updateContrato } from '@/lib/storage';
import { montarContrato, pendenciasDoContrato } from '@/lib/comercial/contratoDoc';
import { modeloInstituicaoCondominio } from '@/lib/comercial/contratoClausulas';
import { DocumentoContrato } from '@/components/documento/DocumentoContrato';
import { EditarContratoDialog } from '@/components/comercial/EditarContratoDialog';
import { donosForaDoContrato } from '@/lib/clientes/proprietarios';
import { juntarNomes } from '@/lib/producao/proprietarios';
import { Textarea } from '@/components/ui/textarea';
import { usePrintTitle } from '@/hooks/use-print-title';
import { AjustesClausulas, TextoContrato } from '@/lib/types';
import { hojeIso } from '@/lib/novoServico';
import { cn } from '@/lib/utils';

const rotulo = 'text-[11px] text-mute-2 uppercase tracking-[.06em]';

export default function ContratoImpressaoPage() {
  const { contratoId } = useParams<{ contratoId: string }>();
  const navigate = useNavigate();
  const voltarTrabalho = (useLocation().state as { trabalhoId?: string } | null)?.trabalhoId;

  const [versao, setVersao] = useState(0);
  const [editarContrato, setEditarContrato] = useState(false);

  const { contrato, proposta, cliente, config, trabalho } = useMemo(() => {
    const contrato = getContratos().find(c => c.id === contratoId) || null;
    const cliente = contrato ? getClients().find(c => c.id === contrato.clienteId) : undefined;
    const proposta = contrato ? getPropostas().find(p => p.id === contrato.propostaId) : undefined;
    const trabalho = contrato?.trabalhoId ? getProcesses().find(p => p.id === contrato.trabalhoId) : undefined;
    return { contrato, proposta, cliente, config: getCompanyConfig(), trabalho };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contratoId, versao]);

  // O que está na tela (e na prévia) é o rascunho; "Salvar texto" grava no contrato.
  const [texto, setTexto] = useState<TextoContrato>(() => getContratos().find(c => c.id === contratoId)?.textoPersonalizado || {});
  const [dataCampo, setDataCampo] = useState(() => texto.data || hojeIso());
  const [painelAberto, setPainelAberto] = useState(true);
  const [salvoJson, setSalvoJson] = useState(() => JSON.stringify(getContratos().find(c => c.id === contratoId)?.textoPersonalizado || {}));

  const dados = useMemo(
    () => (contrato && cliente ? montarContrato(contrato, proposta, cliente, config, { trabalho, texto }) : null),
    [contrato, proposta, cliente, config, trabalho, texto]
  );
  const pendencias = useMemo(() => (contrato && cliente ? pendenciasDoContrato(contrato, cliente, config, proposta) : []), [contrato, cliente, config, proposta]);

  usePrintTitle(contrato && dados ? `Contrato ${contrato.codigo} - ${dados.contratantes.map(c => c.nome).join(' e ')}` : undefined);

  if (!contrato || !cliente || !dados) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        <p className="text-sm font-semibold">Contrato não encontrado</p>
        <button onClick={() => navigate('/comercial')} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-xs">Voltar para Comercial</button>
      </div>
    );
  }

  const donosFora = donosForaDoContrato(contrato);
  const alterado = JSON.stringify(texto) !== salvoJson;

  function gravar(novo: TextoContrato) {
    const atual = getContratos().find(c => c.id === contratoId);
    if (!atual) return;
    updateContrato({ ...atual, textoPersonalizado: novo, updatedAt: Date.now() });
    setSalvoJson(JSON.stringify(novo));
    setVersao(v => v + 1);
  }

  function salvarTexto() {
    gravar(texto);
    toast.success('Texto do contrato salvo.');
  }

  // Cláusulas e data são gravadas na hora, sem levar junto o que está em digitação no painel.
  function gravarSo(parte: Pick<TextoContrato, 'clausulas'> | Pick<TextoContrato, 'data'>) {
    gravar({ ...getContratos().find(c => c.id === contratoId)?.textoPersonalizado, ...parte });
    setTexto(t => ({ ...t, ...parte }));
  }
  const gravarClausulas = (clausulas: AjustesClausulas | undefined) => gravarSo({ clausulas });

  function mudarData(v: string) {
    setDataCampo(v);
    // Enquanto o ano está sendo digitado o navegador manda "0002-…": só grava data de verdade.
    if (v >= '2000-01-01' && v <= '2100-01-01') gravarSo({ data: v });
  }

  function usarDataDoDia() {
    setDataCampo(hojeIso());
    gravarSo({ data: undefined });
  }

  function mudarClausulas(novas: AjustesClausulas | undefined, aviso: string) {
    const antes = texto.clausulas;
    gravarClausulas(novas);
    toast.success(aviso, { duration: 10000, action: { label: 'Desfazer', onClick: () => gravarClausulas(antes) } });
  }

  function usarModeloCondominio() {
    setTexto(t => ({
      ...modeloInstituicaoCondominio({ plural: dados!.plural, prazoDias: proposta?.prazoDias || 15, endereco: trabalho?.endereco, matricula: trabalho?.tecnico?.matricula }),
      testemunhas: t.testemunhas,
      data: t.data,
      clausulas: t.clausulas,
    }));
  }

  return (
    <div className="flex flex-col gap-[18px] pb-10 print:pb-0 animate-hbs-in">
      <div className="no-print flex flex-col gap-3.5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <button onClick={() => navigate(voltarTrabalho ? `/trabalhos/${voltarTrabalho}` : '/comercial')} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <ArrowLeft className="w-3 h-3" /> {voltarTrabalho ? 'Trabalho' : 'Comercial'}
          </button>
          <div className="flex flex-wrap gap-2">
          <button onClick={() => setEditarContrato(true)} className="h-9 px-3.5 border-2 bg-card rounded-lg text-[12.5px] font-medium hover:border-hover transition-colors flex items-center gap-1.5">
            <Pencil className="w-3.5 h-3.5" /> Valor e pagamento
          </button>
          <button onClick={() => window.print()} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Imprimir / Baixar PDF
          </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-card border border-border rounded-xl px-[18px] py-3">
          <label className="flex flex-wrap items-center gap-2.5 text-[13.5px] font-semibold">
            Data do contrato
            <input type="date" value={dataCampo} onChange={e => mudarData(e.target.value)} onBlur={() => setDataCampo(texto.data || hojeIso())} className="h-10 px-3 rounded-lg border border-input-border bg-card text-[14px] font-normal" />
          </label>
          <span className="text-[12.5px] text-muted-foreground">{texto.data ? 'Data fixa: não muda quando você reabrir o contrato.' : 'Sai a data do dia em que você abrir. Escolha uma para fixar.'}</span>
          {texto.data && <button onClick={usarDataDoDia} className="h-9 px-2 text-[12.5px] font-medium text-muted-foreground hover:text-foreground">Voltar para a data do dia</button>}
        </div>

        {pendencias.length > 0 && (
          <div className="flex items-start gap-2.5 bg-warning-soft text-warning rounded-lg px-3 py-2.5 text-[12px]">
            <AlertTriangle className="w-3.5 h-3.5 flex-none mt-[1px]" />
            <span>Antes de imprimir, falta preencher: {pendencias.join('; ')}. O que faltar sai como "(a preencher)" no contrato.</span>
          </div>
        )}

        {donosFora.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-surface-2 rounded-lg px-3 py-2.5 text-[12.5px]">
            <span>{juntarNomes(donosFora.map(d => d.nome))} também {donosFora.length > 1 ? 'são donos' : 'consta como dono(a)'} do imóvel e não {donosFora.length > 1 ? 'assinam' : 'assina'} este contrato.</span>
            <button onClick={() => setEditarContrato(true)} className="h-9 px-3 border-2 bg-card rounded-lg font-medium hover:border-hover">Incluir como contratante</button>
          </div>
        )}

        <section className="bg-card border border-border rounded-xl">
          <button onClick={() => setPainelAberto(a => !a)} className="w-full flex items-center justify-between gap-3 px-[18px] py-3.5 text-left">
            <div>
              <div className="text-[13.5px] font-semibold">Ajustar texto do contrato</div>
              <div className="text-[11.5px] text-mute-2 mt-0.5">Objeto, fases e prazo. As outras cláusulas mudam em "Editar cláusulas", na folha; valor, parcelas e contratantes, em "Valor e pagamento".</div>
            </div>
            <ChevronDown className={cn('w-4 h-4 text-mute-2 flex-none transition-transform', painelAberto && 'rotate-180')} />
          </button>

          {painelAberto && (
            <div className="px-[18px] pb-[18px] space-y-3 border-t border-3 pt-3.5">
              <div>
                <label className={rotulo}>Objeto (cláusula I)</label>
                <Textarea value={texto.objeto ?? dados.padroes.objeto} onChange={e => setTexto(t => ({ ...t, objeto: e.target.value }))} className="mt-1 min-h-[80px] text-[12.5px]" />
              </div>
              <div>
                <label className={rotulo}>Fases (cláusula II) — uma por linha</label>
                <Textarea value={(texto.fases ?? dados.padroes.fases).join('\n')} onChange={e => setTexto(t => ({ ...t, fases: e.target.value.split('\n') }))} className="mt-1 min-h-[110px] text-[12.5px]" />
              </div>
              <div>
                <label className={rotulo}>Prazo de entrega (cláusula III, alínea c)</label>
                <Textarea value={texto.prazoEntrega ?? dados.padroes.prazoEntrega} onChange={e => setTexto(t => ({ ...t, prazoEntrega: e.target.value }))} className="mt-1 min-h-[80px] text-[12.5px]" />
              </div>
              <div>
                <label className={rotulo}>Parágrafo único da cláusula III — limite de responsabilidade (opcional)</label>
                <Textarea value={texto.paragrafoUnico ?? dados.padroes.paragrafoUnico} onChange={e => setTexto(t => ({ ...t, paragrafoUnico: e.target.value }))} placeholder="Deixe vazio para não incluir. Ex.: quando o protocolo no cartório fica com outro profissional." className="mt-1 min-h-[80px] text-[12.5px]" />
              </div>
              <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                <input type="checkbox" checked={!!texto.testemunhas} onChange={e => setTexto(t => ({ ...t, testemunhas: e.target.checked }))} className="w-3.5 h-3.5 accent-primary" />
                Incluir duas linhas de testemunhas (com elas o contrato vale como título executivo)
              </label>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button onClick={salvarTexto} disabled={!alterado} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5 disabled:opacity-40">
                  <Save className="w-3.5 h-3.5" /> Salvar texto
                </button>
                <button onClick={usarModeloCondominio} className="h-9 px-3.5 border-2 rounded-lg text-[12.5px] font-medium hover:border-hover transition-colors">Usar modelo de Instituição de Condomínio</button>
                <button onClick={() => setTexto(t => ({ clausulas: t.clausulas, data: t.data }))} className="h-9 px-3 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Voltar ao padrão</button>
                {alterado && <span className="text-[11.5px] text-warning">alterações não salvas</span>}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="overflow-x-auto print:overflow-visible">
        <DocumentoContrato dados={dados} ajustes={texto.clausulas} onMudarClausulas={mudarClausulas} />
      </div>

      <EditarContratoDialog open={editarContrato} onClose={() => setEditarContrato(false)} onSaved={() => setVersao(v => v + 1)} contrato={contrato} />
    </div>
  );
}
