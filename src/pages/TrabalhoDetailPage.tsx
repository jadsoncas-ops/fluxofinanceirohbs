import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { nomeDaEmpresa } from '@/lib/empresa';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/hbs/PageHeader';
import { SectionCard } from '@/components/hbs/SectionCard';
import { AnchorNav, type Ancora } from '@/components/hbs/AnchorNav';
import { NextStepBanner } from '@/components/hbs/NextStepBanner';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { StatusChip } from '@/components/ui/StatusChip';
import { toneDe, tonePrazo, type StatusTone } from '@/lib/statusTone';
import { situacaoTrabalho, chipPrazo } from '@/lib/trabalhos/situacao';
import { resumoTrabalho, avancarEtapa, marcarItem, definirEtapaDoFluxo, CONCLUIDO, type AcaoFluxo } from '@/lib/trabalhos/fluxo';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';
import { descreverRegra } from '@/lib/financeiro/repasseRegra';
import { ArrowLeft, Plus, FileText, Trash2, CheckCircle2, Pencil, Clock3, Check, MessageCircle, Link2, ExternalLink, ScrollText, ShieldAlert, ChevronDown, Circle, X, ArrowRight, MoreHorizontal } from 'lucide-react';
import { useShell } from '@/hooks/use-shell';
import {
  getProcesses, getClients, getTasks, getDocuments, getHistorico, getContratos, getCompanyConfig, getPartners,
  updateProcess, addTask, updateTask, deleteTask, deleteProcess, deleteDocument, deleteTransaction, addTransaction, registrarEvento, addDocument,
} from '@/lib/storage';
import { computeTrabalhoFinancials, dataEfetiva } from '@/lib/financials';
import { TrabalhoEtapa, DocumentSituacao, Oficio, Exigencia, ExigenciaStatus, Transaction } from '@/lib/types';
import { Stepper } from '@/components/ui/Stepper';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { ETAPA_DESCRICAO } from '@/lib/etapas';
import { KpiCard, type KpiTone } from '@/components/KpiCard';
import { computeCartorioProgress, limitePrenotacao, prorrogarPrenotacao, prorrogarExigencia, sugestoesProrrogacao } from '@/lib/cartorio';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { montarChecklist, ajustarChecklist, documentosPadraoDoServico } from '@/lib/producao/checklist';
import { TipoDocumentoTecnico } from '@/lib/types';
import { montarMensagemBoasVindas, linkWhatsApp } from '@/lib/mensagens';
import { NovoRepasseDialog } from '@/components/trabalhos/NovoRepasseDialog';
import { NovoTrabalhoDiretoDialog } from '@/components/trabalhos/NovoTrabalhoDiretoDialog';
import { NovoRecebimentoDialog } from '@/components/NovoRecebimentoDialog';
import { PropostaContratoSecao } from '@/components/trabalhos/PropostaContratoSecao';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { FAIXA_CABECALHO, ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';

const ETAPAS: TrabalhoEtapa[] = ['Aguardando cliente', 'Elaboração', 'Tramitando prefeitura', 'Tramitando cartório', 'Pendência/Exigência', 'Concluído'];
// Mesmo padrão de tom por etapa já usado em ClienteDetailPage.tsx e TrabalhosPage.tsx — reaproveitado
// aqui tal como está, sem virar util compartilhado ainda.
const ETAPA_TONE: Record<TrabalhoEtapa, BadgeTone> = {
  'Aguardando cliente': 'warning', 'Elaboração': 'neutral', 'Tramitando prefeitura': 'accent',
  'Tramitando cartório': 'accent', 'Pendência/Exigência': 'destructive', 'Concluído': 'success',
};
const DOC_TONE: Record<string, BadgeTone> = {
  Vigente: 'success', Entregue: 'success', Concluído: 'success',
  Pendente: 'warning', 'Em produção': 'warning', 'Em revisão': 'warning',
  Rascunho: 'neutral', Modelo: 'neutral',
  Desatualizado: 'destructive',
};

interface RepasseGrupo {
  partnerId: string;
  partnerNome: string;
  itens: Transaction[];
  valorTotal: number;
  valorPago: number;
  valorPendente: number;
}

/** Nomes antigos gravados no histórico, mostrados com o nome atual de cada área. */
const NOME_MODULO: Record<string, string> = { 'Produção Técnica': 'Documentos', 'Comercial': 'Propostas e contratos' };

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function TrabalhoDetailPage() {
  const { trabalhoId } = useParams<{ trabalhoId: string }>();
  const navigate = useNavigate();
  const shell = useShell();
  const [key, setKey] = useState(0);
  const [searchParams] = useSearchParams();
  // Página única com atalhos (HBS v2). Links antigos com ?aba=… rolam até a seção equivalente.
  const SECAO_DA_ABA: Record<string, string> = { documentos: 'documentos', cartorio: 'cartorio', tarefas: 'tarefas', financeiro: 'valores', checklist: 'checklist' };
  function irPara(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  const [protPrefOpen, setProtPrefOpen] = useState(false);
  const [protPrefNumero, setProtPrefNumero] = useState('');
  const [protPrefData, setProtPrefData] = useState(() => new Date().toISOString().slice(0, 10));
  const [novaTarefa, setNovaTarefa] = useState('');
  const [novaTarefaPrazo, setNovaTarefaPrazo] = useState('');
  const [editandoTarefaId, setEditandoTarefaId] = useState<string | null>(null);
  const [tituloTarefaEdit, setTituloTarefaEdit] = useState('');
  const [prazoTarefaEdit, setPrazoTarefaEdit] = useState('');
  const [repasseOpen, setRepasseOpen] = useState(false);
  const [recebimentoOpen, setRecebimentoOpen] = useState(false);
  const [recebimentoValorInicial, setRecebimentoValorInicial] = useState<number | undefined>(undefined);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [concluirOpen, setConcluirOpen] = useState(false);
  const [lancamentoParaExcluir, setLancamentoParaExcluir] = useState<{ id: string; descricao: string } | null>(null);
  const [documentoParaExcluir, setDocumentoParaExcluir] = useState<{ id: string; nome: string } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editandoContratado, setEditandoContratado] = useState(false);
  const [contratadoInput, setContratadoInput] = useState('');
  const [novoLancamentoAberto, setNovoLancamentoAberto] = useState(false);
  const [novoTipo, setNovoTipo] = useState<'Receita' | 'Despesa'>('Receita');
  const [novaDescricao, setNovaDescricao] = useState('');
  const [novoValor, setNovoValor] = useState('');
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [novoJaAconteceu, setNovoJaAconteceu] = useState(false);
  const [boasVindasOpen, setBoasVindasOpen] = useState(false);
  const [mensagemBoasVindas, setMensagemBoasVindas] = useState('');
  const [anexarOpen, setAnexarOpen] = useState(false);
  const [anexarNome, setAnexarNome] = useState('');
  const [anexarLink, setAnexarLink] = useState('');
  const [anexarSituacao, setAnexarSituacao] = useState<DocumentSituacao>('Vigente');
  const [protocoloOpen, setProtocoloOpen] = useState(false);
  const [protocoloOficio, setProtocoloOficio] = useState<Oficio>('1º Ofício');
  const [protocoloNumero, setProtocoloNumero] = useState('');
  const [protocoloData, setProtocoloData] = useState(() => new Date().toISOString().slice(0, 10));
  const [protocoloPrazoDias, setProtocoloPrazoDias] = useState('30');
  const [exigenciaOpen, setExigenciaOpen] = useState(false);
  const [exigenciaDescricao, setExigenciaDescricao] = useState('');
  const [exigenciaPrazo, setExigenciaPrazo] = useState('');
  // Prorrogação de prazo concedida pelo ofício: da prenotação ou de uma exigência em aberto.
  const [prorrogar, setProrrogar] = useState<{ tipo: 'prenotacao' } | { tipo: 'exigencia'; id: string } | null>(null);
  const [prorrogarData, setProrrogarData] = useState('');
  const [prorrogarMotivo, setProrrogarMotivo] = useState('');
  const [matriculaOpen, setMatriculaOpen] = useState(false);
  const [matriculaNumero, setMatriculaNumero] = useState('');
  const [matriculaData, setMatriculaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [observacoesDraft, setObservacoesDraft] = useState('');
  const [repasseGrupoAberto, setRepasseGrupoAberto] = useState<string | null>(null);
  const [anotacoesOpen, setAnotacoesOpen] = useState(false);
  const [maisValores, setMaisValores] = useState(false);
  const [linhaCompleta, setLinhaCompleta] = useState(false);

  const { trabalho, cliente, fin, tasks, documentos, historico, contrato, lancamentosDiretos, repassesPorParceiro } = useMemo(() => {
    void key; void shell.refreshKey;
    const trabalho = getProcesses().find(p => p.id === trabalhoId) || null;
    if (!trabalho) return { trabalho: null, cliente: null, fin: null, tasks: [], documentos: [], historico: [], contrato: null, lancamentosDiretos: [], repassesPorParceiro: [] as RepasseGrupo[] };
    const cliente = getClients().find(c => c.id === trabalho.clienteId) || null;
    const fin = computeTrabalhoFinancials(trabalho, shell.allTransactions);
    const tasks = getTasks().filter(t => t.processId === trabalho.id).sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
    const documentos = getDocuments().filter(d => d.processId === trabalho.id);
    // Histórico junta dois registros que já existiam separados: os eventos de
    // getHistorico() e as notas automáticas de pagamento em Process.notas
    // (escritas por PartialPaymentModal a cada pagamento parcial/integral) —
    // essas notas nunca tinham uma tela que as exibisse. Não mexe em como são
    // gravadas, só passa a mostrá-las junto do resto da linha do tempo.
    const notasComoEventos = (trabalho.notas || []).map(n => ({
      id: n.id,
      texto: n.texto,
      createdAt: n.data,
      modulo: 'Financeiro' as const,
    }));
    // HBS 2.1: PartialPaymentModal grava os dois registros acima pro MESMO pagamento (linhas
    // 227-238 de PartialPaymentModal.tsx, a poucos ms de diferença) — um resumo curto
    // ("Pagamento recebido — R$X em Y") e uma nota mais completa ("✅ Pagamento integral..." /
    // "💰 Pagamento parcial...", que já traz o restante quando é parcial). Juntos na mesma linha
    // do tempo, os dois lêem como se o pagamento tivesse sido registrado duas vezes. Aqui só
    // escondemos o resumo curto quando a nota completa do mesmo instante já existe — nenhum
    // dado gravado é alterado ou removido, é só apresentação.
    const notaJaContaEssePagamento = (createdAt: number) =>
      notasComoEventos.some(n => (n.texto.startsWith('✅ Pagamento integral') || n.texto.startsWith('💰 Pagamento parcial')) && Math.abs(n.createdAt - createdAt) < 5000);
    const eventosSemDuplicar = getHistorico({ trabalhoId: trabalho.id }).filter(ev =>
      !(ev.texto.startsWith('Pagamento recebido —') && notaJaContaEssePagamento(ev.createdAt))
    );
    const historico = [...eventosSemDuplicar, ...notasComoEventos].sort((a, b) => b.createdAt - a.createdAt);
    const contrato = trabalho.contratoId ? getContratos().find(c => c.id === trabalho.contratoId) || null : null;

    const todosLancamentos = shell.allTransactions.filter(t => t.processId === trabalho.id).sort((a, b) => a.data.localeCompare(b.data));
    const lancamentosDiretos = todosLancamentos.filter(t => !t.isRepasse);
    // Repasses do mesmo parceiro (ex.: 2 parcelas) ficavam intercalados por data com os
    // lançamentos do cliente, embolando a lista — agrupa por parceiro num card só, expansível.
    const partners = getPartners();
    const porParceiro = new Map<string, Transaction[]>();
    todosLancamentos.filter(t => t.isRepasse).forEach(t => {
      const chave = t.partnerId || 'sem-parceiro';
      const arr = porParceiro.get(chave);
      if (arr) arr.push(t); else porParceiro.set(chave, [t]);
    });
    const repassesPorParceiro: RepasseGrupo[] = Array.from(porParceiro.entries()).map(([partnerId, itens]) => {
      const valorTotal = itens.reduce((s, t) => s + t.valor, 0);
      const valorPago = itens.filter(t => t.status === 'Concluído').reduce((s, t) => s + t.valor, 0);
      return {
        partnerId,
        partnerNome: partners.find(p => p.id === partnerId)?.nome || 'Parceiro',
        itens: [...itens].sort((a, b) => a.data.localeCompare(b.data)),
        valorTotal, valorPago, valorPendente: valorTotal - valorPago,
      };
    }).sort((a, b) => a.partnerNome.localeCompare(b.partnerNome));

    return { trabalho, cliente, fin, tasks, documentos, historico, contrato, lancamentosDiretos, repassesPorParceiro };
  }, [trabalhoId, key, shell.allTransactions, shell.refreshKey]);

  // Só resincroniza ao trocar de trabalho; reagir a trabalho.observacoes aqui apagaria o que
  // o usuário está digitando a cada re-render.
  useEffect(() => {
    const alvo = SECAO_DA_ABA[searchParams.get('aba') || ''];
    if (alvo && trabalho) setTimeout(() => irPara(alvo), 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trabalho?.id]);

  useEffect(() => {
    setObservacoesDraft(trabalho?.observacoes ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trabalho?.id]);

  if (!trabalho || !fin) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        <p className="text-sm font-semibold">Trabalho não encontrado</p>
        <button onClick={() => navigate('/trabalhos')} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-xs">Voltar para trabalhos</button>
      </div>
    );
  }

  const etapaAtual = trabalho.etapa || 'Elaboração';

  const registro = trabalho.registro;
  const hoje = new Date().toISOString().slice(0, 10);
  const { stages: cartorioStages, exigenciasAbertas, temRegistro, currentIdx: cartorioIdx, prenotacaoDiasRestantes } = computeCartorioProgress(registro);
  const dataBR = (iso: string) => iso.split('-').reverse().join('/');
  const limiteAtualPrenotacao = limitePrenotacao(registro);
  const limiteProrrogacao = prorrogar?.tipo === 'prenotacao'
    ? limiteAtualPrenotacao
    : prorrogar?.tipo === 'exigencia' ? (exigenciasAbertas.find(e => e.id === prorrogar.id)?.prazo ?? null) : null;

  function abrirProrrogacao(alvo: NonNullable<typeof prorrogar>) {
    const limite = alvo.tipo === 'prenotacao' ? limiteAtualPrenotacao : (exigenciasAbertas.find(e => e.id === alvo.id)?.prazo ?? null);
    setProrrogar(alvo);
    setProrrogarData(sugestoesProrrogacao(limite, hoje)[1].data); // +30 dias já preenchido; é só ajustar se o ofício deu outro prazo
    setProrrogarMotivo('');
  }

  function confirmarProrrogacao() {
    if (!prorrogar || !trabalho.registro) return;
    const motivo = prorrogarMotivo.trim();
    try {
      if (prorrogar.tipo === 'prenotacao') {
        const de = limiteAtualPrenotacao!;
        updateProcess({ ...trabalho, registro: prorrogarPrenotacao(trabalho.registro, prorrogarData, motivo) });
        registrarEvento({ modulo: 'Cartório', texto: `Prenotação prorrogada de ${dataBR(de)} para ${dataBR(prorrogarData)}${motivo ? ` — ${motivo}` : ''}`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
        toast.success(`Prenotação prorrogada até ${dataBR(prorrogarData)}.`);
      } else {
        const alvo = exigenciasAbertas.find(e => e.id === prorrogar.id);
        updateProcess({ ...trabalho, registro: prorrogarExigencia(trabalho.registro, prorrogar.id, prorrogarData, motivo) });
        registrarEvento({ modulo: 'Cartório', texto: `Prazo da exigência prorrogado${alvo?.prazo ? ` de ${dataBR(alvo.prazo)}` : ''} para ${dataBR(prorrogarData)} — ${alvo?.descricao ?? 'exigência'}${motivo ? ` (${motivo})` : ''}`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
        toast.success(`Prazo da exigência prorrogado até ${dataBR(prorrogarData)}.`);
      }
      setProrrogar(null);
      setKey(k => k + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível prorrogar.');
    }
  }

  function registrarProtocolo() {
    if (!protocoloNumero.trim()) { toast.error('Informe o número do protocolo.'); return; }
    const prazoDias = parseInt(protocoloPrazoDias, 10) || 30;
    updateProcess({
      ...trabalho,
      registro: {
        ...trabalho.registro,
        oficio: protocoloOficio,
        protocolo: protocoloNumero.trim(),
        dataProtocolo: protocoloData,
        dataPrenotacao: protocoloData,
        prazoPrenotacaoDias: prazoDias,
      },
    });
    registrarEvento({
      modulo: 'Cartório',
      texto: `Protocolo registrado no ${protocoloOficio} — nº ${protocoloNumero.trim()}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Protocolo registrado.');
    setProtocoloNumero('');
    setProtocoloOpen(false);
    setKey(k => k + 1);
  }

  function adicionarExigencia() {
    if (!exigenciaDescricao.trim()) { toast.error('Descreva a exigência.'); return; }
    const nova: Exigencia = {
      id: crypto.randomUUID(),
      descricao: exigenciaDescricao.trim(),
      prazo: exigenciaPrazo || undefined,
      status: 'Aberta',
      criadaEm: Date.now(),
    };
    updateProcess({
      ...trabalho,
      registro: { ...trabalho.registro, exigencias: [...(trabalho.registro?.exigencias || []), nova] },
    });
    registrarEvento({
      modulo: 'Cartório',
      texto: `Exigência registrada — ${nova.descricao}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Exigência registrada.');
    setExigenciaDescricao('');
    setExigenciaPrazo('');
    setExigenciaOpen(false);
    setKey(k => k + 1);
  }

  function resolverExigencia(id: string, status: ExigenciaStatus) {
    const atual = trabalho.registro?.exigencias || [];
    const exigencia = atual.find(e => e.id === id);
    if (!exigencia) return;
    const atualizadas = atual.map(e => (e.id === id ? { ...e, status, cumpridaEm: status !== 'Aberta' ? Date.now() : undefined } : e));
    updateProcess({ ...trabalho, registro: { ...trabalho.registro, exigencias: atualizadas } });
    registrarEvento({
      modulo: 'Cartório',
      texto: `Exigência ${status === 'Cumprida' ? 'cumprida' : 'dispensada'} — ${exigencia.descricao}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success(status === 'Cumprida' ? 'Exigência marcada como cumprida.' : 'Exigência dispensada.');
    setKey(k => k + 1);
  }

  function registrarMatricula() {
    if (!matriculaNumero.trim()) { toast.error('Informe o número da matrícula.'); return; }
    updateProcess({
      ...trabalho,
      registro: { ...trabalho.registro, matricula: matriculaNumero.trim(), matriculaEmitidaEm: matriculaData },
    });
    registrarEvento({
      modulo: 'Cartório',
      texto: `Matrícula emitida — nº ${matriculaNumero.trim()}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Matrícula registrada.');
    setMatriculaNumero('');
    setMatriculaOpen(false);
    setKey(k => k + 1);
  }

  function abrirBoasVindas() {
    if (!cliente) return;
    const config = getCompanyConfig();
    const msg = montarMensagemBoasVindas({
      clienteNome: cliente.nome,
      trabalhoObjeto: trabalho!.objeto || 'seu trabalho',
      empresa: { nome: config.nomeFantasia || config.razaoSocial || nomeDaEmpresa(), telefone: config.telefone, email: config.email, endereco: config.endereco },
    });
    setMensagemBoasVindas(msg);
    setBoasVindasOpen(true);
  }

  // Antes só dava pra avançar uma etapa por vez (1 botão sequencial); o Kanban
  // já permitia pular pra qualquer coluna livremente. Esse seletor traz a
  // mesma liberdade pra cá, sem forçar volta ao Kanban pra corrigir uma etapa.
  function definirEtapa(novaEtapa: TrabalhoEtapa) {
    if (novaEtapa === etapaAtual) return;
    updateProcess({ ...trabalho, etapa: novaEtapa });
    toast.success(`Trabalho movido para "${novaEtapa}".`);
    setKey(k => k + 1);
  }

  function salvarObservacoes() {
    if (observacoesDraft === (trabalho.observacoes ?? '')) return;
    updateProcess({ ...trabalho, observacoes: observacoesDraft.trim() || undefined });
    toast.success('Observações salvas.');
    setKey(k => k + 1);
  }

  function toggleTarefa(id: string, done: boolean) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    updateTask({ ...t, status: done ? 'Concluída' : 'Pendente', completedAt: done ? Date.now() : undefined });
    setKey(k => k + 1);
  }

  function removerTarefa(id: string) {
    deleteTask(id);
    setKey(k => k + 1);
  }

  function iniciarEdicaoTarefa(t: (typeof tasks)[number]) {
    setEditandoTarefaId(t.id);
    setTituloTarefaEdit(t.titulo);
    setPrazoTarefaEdit(t.prazo || '');
  }

  function salvarTarefa(id: string) {
    const t = tasks.find(x => x.id === id);
    if (!t || !tituloTarefaEdit.trim()) return;
    updateTask({ ...t, titulo: tituloTarefaEdit.trim(), prazo: prazoTarefaEdit || undefined, updatedAt: Date.now() });
    setEditandoTarefaId(null);
    setKey(k => k + 1);
  }

  function salvarContratado() {
    const valor = parseFloat(contratadoInput.replace(',', '.')) || 0;
    updateProcess({ ...trabalho, valorContrato: valor });
    setEditandoContratado(false);
    setKey(k => k + 1);
  }

  function adicionarLancamentoRapido() {
    if (!novaDescricao.trim()) { toast.error('Escreva uma descrição.'); return; }
    const valor = parseFloat(novoValor.replace(',', '.')) || 0;
    if (valor <= 0) { toast.error('Informe um valor.'); return; }
    const isIncome = novoTipo === 'Receita';
    addTransaction({
      id: crypto.randomUUID(),
      data: novaData,
      tipo: isIncome ? 'A Receber' : 'A Pagar',
      categoria: isIncome ? categoriaDoTrabalho(trabalho.tipoTrabalho) : 'Custos operacionais',
      descricao: novaDescricao.trim(),
      valor,
      status: novoJaAconteceu ? 'Concluído' : 'Pendente',
      isRepasse: false,
      clienteId: trabalho.clienteId,
      processId: trabalho.id,
    });
    registrarEvento({
      modulo: 'Financeiro',
      texto: `${isIncome ? 'Valor a receber' : 'Conta a pagar'} ${novoJaAconteceu ? 'registrada' : 'prevista'} — ${novaDescricao.trim()} — ${fmt(valor)}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Registrado.');
    setNovaDescricao(''); setNovoValor(''); setNovaData(new Date().toISOString().slice(0, 10)); setNovoJaAconteceu(false);
    setNovoLancamentoAberto(false);
    shell.refresh();
  }

  function removerLancamento(id: string, descricao: string) {
    setLancamentoParaExcluir({ id, descricao });
  }

  function confirmarExclusaoLancamento() {
    if (!lancamentoParaExcluir) return;
    deleteTransaction(lancamentoParaExcluir.id);
    toast.success('Excluído.');
    setLancamentoParaExcluir(null);
    shell.refresh();
  }

  // Vincula um documento externo (link do Drive etc.) sem passar pelo gerador
  // técnico. DocumentRecord.link já existia pra isso, só faltava uma tela.
  function anexarDocumentoExterno() {
    if (!anexarNome.trim()) { toast.error('Dê um nome pro documento.'); return; }
    if (!anexarLink.trim()) { toast.error('Cole o link do documento.'); return; }
    const agora = Date.now();
    addDocument({
      id: crypto.randomUUID(),
      nome: anexarNome.trim(),
      clienteId: trabalho.clienteId,
      processId: trabalho.id,
      situacao: anexarSituacao,
      link: anexarLink.trim(),
      createdAt: agora,
      updatedAt: agora,
    });
    toast.success('Documento anexado.');
    setAnexarNome(''); setAnexarLink(''); setAnexarSituacao('Vigente');
    setAnexarOpen(false);
    setKey(k => k + 1);
  }

  // Lista de documentos do trabalho (padrão do tipo de serviço + ajustes deste trabalho).
  const checklist = montarChecklist(trabalho, documentos);
  const checklistProntos = checklist.filter(i => i.situacao === 'pronto').length;
  const proximoSlug = checklist.find(i => i.situacao !== 'pronto')?.template.slug;
  const foraDaLista = DOCUMENT_REGISTRY.filter(t => !checklist.some(i => i.template.slug === t.slug));
  const outrosArquivos = documentos.filter(d => !d.tipoTecnico);
  const temListaPadrao = documentosPadraoDoServico(trabalho.tipoTrabalho).length > 0;

  function alterarChecklist(slug: TipoDocumentoTecnico, acao: 'adicionar' | 'remover') {
    updateProcess(ajustarChecklist(trabalho, slug, acao));
    setKey(k => k + 1);
  }

  function removerDocumento(id: string, nome: string) {
    setDocumentoParaExcluir({ id, nome });
  }

  function confirmarExclusaoDocumento() {
    if (!documentoParaExcluir) return;
    deleteDocument(documentoParaExcluir.id);
    toast.success('Documento removido.');
    setDocumentoParaExcluir(null);
    setKey(k => k + 1);
  }

  function adicionarTarefa() {
    if (!novaTarefa.trim()) return;
    addTask({
      id: crypto.randomUUID(), titulo: novaTarefa.trim(), status: 'Pendente', prioridade: 'Média', prazo: novaTarefaPrazo || undefined,
      processId: trabalho.id, clienteId: trabalho.clienteId, createdAt: Date.now(), updatedAt: Date.now(),
    });
    setNovaTarefa('');
    setNovaTarefaPrazo('');
    setKey(k => k + 1);
  }

  const tarefasConcluidas = tasks.filter(t => t.status === 'Concluída').length;
  const prazoInfo = trabalho.prazo ? Math.round((new Date(trabalho.prazo + 'T12:00:00').getTime() - Date.now()) / 86400000) : null;
  const prazoLabel = etapaAtual === 'Concluído' ? 'Entregue' : prazoInfo === null ? '—' : prazoInfo < 0 ? `${Math.abs(prazoInfo)}d atraso` : `${prazoInfo} dias`;
  const prazoTone: KpiTone = etapaAtual === 'Concluído' ? 'success' : prazoInfo !== null && prazoInfo < 0 ? 'destructive' : prazoInfo !== null && prazoInfo <= 7 ? 'warning' : 'default';

  // Abas: o número ao lado de cada uma e os "Próximos passos" do Resumo saem dos mesmos dados.
  const tarefasAbertas = tasks.filter(t => t.status !== 'Concluída');
  const tarefasAtrasadas = tarefasAbertas.filter(t => t.prazo && t.prazo < hoje);
  const exigenciasVencidas = exigenciasAbertas.filter(e => e.prazo && e.prazo < hoje);
  const transacoesDoTrabalho = shell.allTransactions.filter(t => t.processId === trabalho.id);
  const resumo = resumoTrabalho({ trabalho, documentos, transacoes: transacoesDoTrabalho, tarefas: tasks, hoje });

  const concluido = resumo.indiceAtual >= resumo.etapas.length;
  const nomeEtapaAtual = concluido ? 'Concluído' : resumo.etapaAtual!.nome;
  const toneEtapa = concluido ? 'green' : trabalho.etapa === 'Pendência/Exigência' ? 'red' : toneDe('etapaTrabalho', resumo.etapaAtual?.kanban ?? trabalho.etapa);
  const prazoTexto = concluido ? 'Entregue' : prazoInfo === null ? 'Sem prazo' : prazoInfo < 0 ? `${Math.abs(prazoInfo)} dia(s) de atraso` : prazoInfo === 0 ? 'Vence hoje' : `Vence em ${prazoInfo} dia(s)`;

  function enviarLembrete(assunto: string) {
    if (!cliente?.telefone?.ddd || !cliente?.telefone?.numero) { toast.error('O cliente não tem WhatsApp cadastrado.'); return; }
    const primeiro = cliente.nome.split(' ')[0];
    const msg = `Olá, ${primeiro}! Tudo bem? Para darmos andamento ao trabalho "${trabalho!.objeto}", precisamos de: ${assunto}. Qualquer dúvida, estou à disposição.`;
    window.open(linkWhatsApp(cliente.telefone.ddd, cliente.telefone.numero, msg), '_blank', 'noreferrer');
    registrarEvento({ modulo: 'Trabalhos', texto: `Lembrete enviado ao cliente: ${assunto}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    setKey(k => k + 1);
  }

  function avancar() {
    const { trabalho: novo, concluida, proxima } = avancarEtapa(trabalho!, hoje, resumo.indiceAtual);
    if (!concluida) return;
    updateProcess(novo);
    registrarEvento({ modulo: 'Trabalhos', texto: `Etapa concluída: ${concluida.nome}${proxima ? ` · início de ${proxima.nome}` : ' · trabalho concluído'}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    toast.success(proxima ? `Etapa "${concluida.nome}" concluída. Agora: ${proxima.nome}.` : 'Trabalho concluído.');
    setKey(k => k + 1);
  }

  function marcar(chave: string, label: string, feito: boolean) {
    updateProcess(marcarItem(trabalho!, chave, feito, hoje));
    if (feito) registrarEvento({ modulo: 'Trabalhos', texto: `Feito: ${label}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    setKey(k => k + 1);
  }

  /** Conclui o trabalho na etapa em que está: o cliente contratou só até aqui (ex.: só o alvará). */
  function concluirAqui() {
    const etapa = resumo.etapaAtual?.nome;
    updateProcess(definirEtapaDoFluxo(trabalho!, CONCLUIDO, hoje));
    registrarEvento({ modulo: 'Trabalhos', texto: `Trabalho concluído${etapa ? ` na etapa ${etapa}` : ''}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    toast.success('Trabalho concluído. Ele sai da lista de trabalhos em andamento.');
    setConcluirOpen(false);
    setKey(k => k + 1);
  }

  function mudarEtapa(etapaId: string) {
    const novo = definirEtapaDoFluxo(trabalho!, etapaId, hoje);
    updateProcess(novo);
    const nome = etapaId === CONCLUIDO ? 'Concluído' : resumo.tipo.etapas.find(e => e.id === etapaId)?.nome;
    registrarEvento({ modulo: 'Trabalhos', texto: `Etapa alterada para ${nome}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    toast.success(`Trabalho movido para "${nome}".`);
    setKey(k => k + 1);
  }

  function registrarProtocoloPrefeitura() {
    if (!protPrefNumero.trim()) { toast.error('Informe o número do protocolo.'); return; }
    updateProcess({ ...trabalho!, protocolo: protPrefNumero.trim(), dataProtocolo: protPrefData });
    registrarEvento({ modulo: 'Trabalhos', texto: `Protocolo na prefeitura: nº ${protPrefNumero.trim()}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
    toast.success('Protocolo registrado.');
    setProtPrefOpen(false); setProtPrefNumero('');
    setKey(k => k + 1);
  }

  function rotuloAcao(a: AcaoFluxo): string {
    switch (a.tipo) {
      case 'lembrete': return 'Enviar lembrete';
      case 'documento': return documentos.some(d => d.tipoTecnico === a.slug) ? 'Continuar' : 'Gerar';
      case 'marcar': return 'Marcar feito';
      case 'protocolo_prefeitura': return 'Registrar protocolo';
      case 'cartorio': return temRegistro ? 'Abrir cartório' : 'Registrar protocolo';
      case 'cobrar': return 'Cobrar';
      case 'tarefa': return 'Ver tarefa';
      case 'avancar': return 'Avançar etapa';
    }
  }

  function executar(a: AcaoFluxo, texto = '') {
    switch (a.tipo) {
      case 'lembrete': enviarLembrete(a.assunto); break;
      case 'documento': navigate(`/producao/${trabalho!.id}/${a.slug}`); break;
      case 'marcar': marcar(a.chave, texto, true); break;
      case 'protocolo_prefeitura': setProtPrefOpen(true); break;
      case 'cartorio': if (temRegistro) irPara('cartorio'); else setProtocoloOpen(true); break;
      case 'cobrar': enviarLembrete(`o pagamento da ${texto.toLowerCase()}`); break;
      case 'tarefa': irPara('tarefas'); break;
      case 'avancar': avancar(); break;
    }
  }

  function executavel(i: (typeof resumo.checklist)[number]): AcaoFluxo | null {
    if (i.item.doCliente) return { tipo: 'lembrete', assunto: i.item.label };
    const a = i.item.auto;
    if (a?.tipo === 'documento') return { tipo: 'documento', slug: a.slug };
    if (a?.tipo === 'protocolo_prefeitura') return { tipo: 'protocolo_prefeitura' };
    if (a?.tipo === 'protocolo_cartorio' || a?.tipo === 'matricula') return { tipo: 'cartorio' };
    return null;
  }

  const ancoras: Ancora[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'etapas', label: 'Etapas', contador: concluido ? undefined : `${resumo.indiceAtual + 1}/${resumo.etapas.length}` },
    { id: 'checklist', label: 'Checklist', contador: concluido ? undefined : `${resumo.obrigatoriosFeitos}/${resumo.obrigatoriosTotal}` },
    { id: 'documentos', label: 'Documentos', contador: checklist.length ? `${checklistProntos}/${checklist.length}` : undefined },
    { id: 'tarefas', label: 'Tarefas', contador: tarefasAbertas.length || undefined, alerta: tarefasAtrasadas.length > 0 },
    { id: 'cartorio', label: 'Cartório', contador: exigenciasAbertas.length || undefined, alerta: exigenciasVencidas.length > 0 },
    { id: 'valores', label: 'Valores', alerta: fin.atrasado > 0, contador: fin.atrasado > 0 ? 'atraso' : undefined },
    { id: 'linha-do-tempo', label: 'Linha do tempo' },
  ];

  function handleDeleteTrabalho() {
    documentos.forEach(d => deleteDocument(d.id));
    deleteProcess(trabalho.id);
    toast.success('Trabalho excluído.');
    navigate('/trabalhos');
  }

  function linhaLancamento(t: Transaction) {
    const isIncome = t.tipo === 'Entrada' || t.tipo === 'A Receber';
    const isPendente = t.status !== 'Concluído';
    const isAtrasado = isPendente && t.data < new Date().toISOString().slice(0, 10);
    return (
      <div key={t.id} className="group flex items-center gap-2.5 py-2 border-t border-3 first:border-t-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[12.5px] font-medium truncate">{t.descricao}</span>
            {t.isRepasse && <span className="text-[9px] px-1.5 py-[1px] rounded-[4px] bg-accent-soft text-accent font-medium uppercase tracking-wide flex-none">🤝 Repasse</span>}
          </div>
          <div className="text-[10.5px] text-mute-3 font-mono-hbs">{new Date(dataEfetiva(t) + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
        </div>
        <span className={cn('font-mono-hbs text-[12.5px]', isIncome ? 'text-success' : 'text-warning')}>{fmt(t.valor)}</span>
        <StatusBadge
          tone={t.status === 'Concluído' ? 'success' : isAtrasado ? 'destructive' : 'warning'}
          icon={t.status === 'Concluído' ? CheckCircle2 : Clock3}
        >
          {t.status === 'Concluído' ? (isIncome ? 'Recebida' : 'Paga') : isAtrasado ? 'Atrasada' : 'Prevista'}
        </StatusBadge>
        <div className="flex-none flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {isPendente && (
            <button onClick={() => shell.openCompleteTransaction(t)} className="h-6 w-6 grid place-items-center rounded-md hover:bg-success-soft text-mute-2 hover:text-success" title={isIncome ? 'Marcar como recebida' : 'Marcar como paga'}>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button onClick={() => shell.openEditTransaction(t)} className="h-6 w-6 grid place-items-center rounded-md hover:bg-surface-3 text-mute-2" title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => removerLancamento(t.id, t.descricao)} className="h-6 w-6 grid place-items-center rounded-md hover:bg-destructive-soft text-mute-2 hover:text-destructive" title="Excluir">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ---------- HBS v2: página do trabalho no layout do molde (docs/design/TrabalhoFicha.dc.html)
  const situacao = situacaoTrabalho(trabalho, { hoje, eventos: getHistorico({ trabalhoId: trabalho.id }), documentos });
  const chipDoPrazo = chipPrazo(trabalho, hoje, situacao);
  const mostrarCartorio = temRegistro || exigenciasAbertas.length > 0 || resumo.etapaAtual?.kanban === 'Tramitando cartório' || trabalho.etapa === 'Pendência/Exigência';
  const parcelasReceber = lancamentosDiretos.filter(t => t.tipo === 'A Receber' || t.tipo === 'Entrada');
  const proximaParcela = parcelasReceber.find(t => t.status !== 'Concluído');
  const repassesLista = repassesPorParceiro.flatMap(g => g.itens.map(t => ({ t, nome: g.partnerNome })));
  const outrosLancamentos = lancamentosDiretos.filter(t => !(t.tipo === 'A Receber' || t.tipo === 'Entrada'));
  const pctRecebido = fin.contratado > 0 ? Math.min(100, Math.round((fin.recebido / fin.contratado) * 100)) : 0;
  const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
  const quandoFoi = (ms: number) => { const d = new Date(ms).toISOString().slice(0, 10); return d === hoje ? 'Hoje' : dataCurta(d); };
  const historicoVisivel = linhaCompleta ? historico : historico.slice(0, 8);

  function chipParcela(t: Transaction): { tone: StatusTone; texto: string } {
    if (t.status === 'Concluído') return { tone: 'green', texto: 'Recebida' };
    if (t.status === 'Parcial') return { tone: 'yellow', texto: 'Parcial' };
    if (t.data < hoje) return { tone: 'red', texto: 'Vencida' };
    return { tone: 'blue', texto: 'A vencer' };
  }
  function chipTarefa(t: (typeof tasks)[number]): { tone: StatusTone; texto: string } {
    if (t.status === 'Concluída') return { tone: 'green', texto: 'Concluída' };
    if (!t.prazo) return { tone: 'gray', texto: 'Sem prazo' };
    if (t.prazo < hoje) return { tone: 'red', texto: `Atrasada · ${dataCurta(t.prazo)}` };
    if (t.prazo === hoje) return { tone: 'yellow', texto: 'Hoje' };
    return { tone: 'gray', texto: dataCurta(t.prazo) };
  }

  const ancorasV2: Ancora[] = [
    { id: 'checklist', label: 'Checklist' },
    { id: 'documentos', label: 'Documentos técnicos' },
    { id: 'tarefas', label: 'Tarefas' },
    ...(mostrarCartorio ? [{ id: 'cartorio', label: 'Cartório' }] : []),
    { id: 'contrato', label: 'Proposta e contrato' },
    { id: 'valores', label: 'Valores e pagamentos' },
    { id: 'linha-do-tempo', label: 'Linha do tempo' },
  ];

  const Ok = () => <span className="w-[22px] h-[22px] flex-none rounded-full bg-ok text-white grid place-items-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>;
  const Pd = () => <span className="block w-[22px] h-[22px] flex-none rounded-full border-2 border-warn-bar bg-white" />;
  const Wt = () => <span className="block w-[22px] h-[22px] flex-none rounded-full border-2 border-dashed border-muted-foreground-2 bg-white" />;
  const cartao = 'bg-card border border-border rounded-[12px]';

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pb-14 animate-hbs-in">
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-2 min-w-0">
          <span className={ROTULO_CABECALHO}>
            <Link to="/trabalhos" className="hover:text-foreground">Trabalhos</Link> / {trabalho.objeto}
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={TITULO_CABECALHO}>{trabalho.tipoTrabalho || trabalho.objeto}</h1>
            <StatusChip tone={situacao.tone}>{situacao.texto}</StatusChip>
            {chipDoPrazo && <StatusChip tone={chipDoPrazo.tone}>{chipDoPrazo.texto}</StatusChip>}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14px]">
            <span><span className="text-muted-foreground">Cliente </span><Link to={`/clientes/${trabalho.clienteId}`} className="font-semibold text-blue hover:underline">{cliente?.nome || 'Cliente'}</Link></span>
            {trabalho.endereco && <span><span className="text-muted-foreground">Imóvel </span><span className="font-medium">{trabalho.endereco}</span></span>}
            {trabalho.prazo && <span><span className="text-muted-foreground">Prazo final </span><span className="font-medium font-mono-hbs">{dataBR(trabalho.prazo)}</span></span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!concluido && (
            <Botao onClick={() => setConcluirOpen(true)} title="Concluir o trabalho na etapa atual"><Check className="w-4 h-4" /> Concluir trabalho</Botao>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Botao><Plus className="w-4 h-4" /> Documento</Botao>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 max-h-[60vh] overflow-y-auto">
              {DOCUMENT_REGISTRY.map(d => (
                <DropdownMenuItem key={d.slug} onClick={() => { if (!checklist.some(i => i.template.slug === d.slug)) alterarChecklist(d.slug, 'adicionar'); navigate(`/producao/${trabalho.id}/${d.slug}`); }}>
                  {d.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Botao aria-label="Mais ações" title="Mais ações" className="w-10 px-0"><MoreHorizontal className="w-4 h-4" /></Botao>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2"><ArrowRight className="w-3.5 h-3.5" /> Mudar etapa</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {resumo.tipo.etapas.map(e => (
                    <DropdownMenuItem key={e.id} onClick={() => mudarEtapa(e.id)} className="flex items-center justify-between gap-3">
                      <span>{e.nome}</span>
                      {resumo.etapaAtual?.id === e.id && <Check className="w-3.5 h-3.5 text-blue" />}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem onClick={() => mudarEtapa(CONCLUIDO)} className="flex items-center justify-between gap-3">
                    <span>Concluído</span>
                    {concluido && <Check className="w-3.5 h-3.5 text-blue" />}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onClick={() => setAnotacoesOpen(true)} className="gap-2"><ScrollText className="w-3.5 h-3.5" /> Anotações{trabalho.observacoes ? ' ·' : ''}</DropdownMenuItem>
              {cliente?.telefone?.ddd && cliente?.telefone?.numero && (
                <DropdownMenuItem onClick={abrirBoasVindas} className="gap-2"><MessageCircle className="w-3.5 h-3.5" /> Enviar boas-vindas</DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setEditOpen(true)} className="gap-2"><Pencil className="w-3.5 h-3.5" /> Editar trabalho</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="gap-2 text-destructive focus:text-destructive"><Trash2 className="w-3.5 h-3.5" /> Excluir trabalho</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <NovoTrabalhoDiretoDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onCreated={() => setKey(k => k + 1)}
        trabalho={trabalho}
      />

      {/* Feito · Pendente · Próximo passo */}
      <section id="resumo" className={cn(cartao, 'flex flex-wrap overflow-hidden scroll-mt-20')}>
        <div className="flex-[1_1_260px] flex flex-col gap-2.5 px-5 py-[18px] border-r border-divider max-md:border-r-0 max-md:border-b">
          <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-tone-green-fg">Feito</span>
          {resumo.feito.length === 0 ? <p className="text-[14px] text-muted-foreground">Nada concluído ainda.</p> : resumo.feito.map((m, i) => (
            <div key={i} className="flex gap-2.5 items-start text-[14px] leading-snug"><Ok /><span>{m.texto}{m.data && <span className="text-muted-foreground"> · {dataCurta(m.data)}</span>}</span></div>
          ))}
        </div>
        <div className="flex-[1_1_260px] flex flex-col gap-2.5 px-5 py-[18px] border-r border-divider max-md:border-r-0 max-md:border-b">
          <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-tone-yellow-fg">Pendente{resumo.pendentes.length > 0 && ` · ${resumo.pendentes.length}`}</span>
          {resumo.pendentes.length === 0 ? <p className="text-[14px] text-muted-foreground">Nada travando o trabalho.</p> : (
            <>
              {resumo.pendentes.slice(0, 4).map(p => (
                <div key={p.id} className="flex gap-2.5 items-start text-[14px] leading-snug">
                  {p.tom === 'red' ? <span className="block w-[22px] h-[22px] flex-none rounded-full border-2 border-late bg-white" /> : <Pd />}
                  <div className="flex flex-col gap-1.5 items-start min-w-0">
                    <span>{p.texto}{p.detalhe && <span className={cn(p.tom === 'red' ? 'text-tone-red-fg' : 'text-muted-foreground')}> · {p.detalhe}</span>}</span>
                    <Botao pequeno onClick={() => executar(p.acao, p.texto)}>{rotuloAcao(p.acao)}</Botao>
                  </div>
                </div>
              ))}
              {resumo.pendentes.length > 4 && <span className="text-[13px] text-muted-foreground">e mais {resumo.pendentes.length - 4}</span>}
            </>
          )}
        </div>
        <div className="flex-[1.2_1_300px] flex flex-col gap-2.5 px-5 py-[18px] grade-escura text-white">
          <span className="font-mono-hbs text-[12px] font-semibold uppercase tracking-[.1em] text-brand">Próximo passo</span>
          <span className="text-[17px] font-semibold leading-snug">{resumo.proximo?.texto || (concluido ? 'Trabalho concluído' : 'Sem próximo passo definido')}</span>
          <span className="text-[14px] text-menu-text">
            {resumo.proximo
              ? [resumo.proximo.quando, resumo.proximo.libera].filter(Boolean).join('. ') || 'Resolva para seguir o trabalho.'
              : concluido ? 'Todas as etapas foram feitas.' : 'Adicione uma tarefa ou marque os itens do checklist.'}
          </span>
          {resumo.proximo && (
            <div className="flex flex-wrap gap-2 mt-1">
              <Botao pequeno variante="claro" onClick={() => executar(resumo.proximo!.acao, resumo.proximo!.texto)}>{rotuloAcao(resumo.proximo.acao)}</Botao>
            </div>
          )}
        </div>
      </section>

      {/* Etapas do tipo de serviço */}
      <section id="etapas" className={cn(cartao, 'px-5 py-[18px] flex gap-3 overflow-x-auto scroll-mt-20')} aria-label="Etapas">
        {resumo.etapas.map((e, i) => (
          <div key={e.etapa.id} className="flex-[1_1_0] min-w-[104px] flex flex-col gap-2">
            <div className={cn('h-1.5 rounded-[2px]', e.estado === 'feita' ? 'bg-action' : e.estado === 'atual' ? (situacao.chave === 'atrasado' ? 'bg-late' : situacao.chave === 'parado' ? 'bg-warn-bar' : 'bg-brand') : 'bg-border')} />
            <span className={cn('text-[13px]', e.estado === 'atual' ? 'font-bold text-foreground' : e.estado === 'feita' ? 'font-semibold text-foreground' : 'font-semibold text-muted-foreground')}>{i + 1} · {e.etapa.nome}</span>
            {e.estado === 'feita' && <span className="text-[12px] text-muted-foreground">{e.data ? `Feito ${dataCurta(e.data)}` : 'Feito'}</span>}
            {e.estado === 'atual' && <span className="text-[12px] font-semibold text-action"><span className="tabular-nums">Agora · {resumo.obrigatoriosFeitos} de {resumo.obrigatoriosTotal} itens</span></span>}
          </div>
        ))}
      </section>

      <AnchorNav itens={ancorasV2} />

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex-[2_1_560px] min-w-0 flex flex-col gap-5">
          {/* Checklist da etapa atual */}
          <section id="checklist" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[17px] font-bold">{concluido ? 'Checklist' : `Checklist · ${resumo.etapaAtual!.nome}`}</h2>
                <span className="text-[13px] text-muted-foreground">{concluido ? 'Trabalho concluído' : 'Itens desta etapa'}</span>
              </div>
              {!concluido && <StatusChip tone={resumo.podeAvancar ? 'green' : 'blue'}>{resumo.obrigatoriosFeitos} de {resumo.obrigatoriosTotal}</StatusChip>}
            </div>
            {concluido ? <div className="border-t border-divider"><EmptyState texto="Todas as etapas deste trabalho foram concluídas." /></div> : (
              <>
                {resumo.checklist.map(i => {
                  const acao = executavel(i);
                  const podeMarcar = !(i.feito && i.automatico);
                  return (
                    <div key={i.chave} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                      <button
                        type="button"
                        disabled={!podeMarcar}
                        onClick={() => marcar(i.chave, i.item.label, !i.feito)}
                        aria-label={i.feito ? `Desmarcar ${i.item.label}` : `Marcar ${i.item.label} como feito`}
                        title={i.feito && i.automatico ? 'Marcado pelo sistema' : i.feito ? 'Desmarcar' : 'Marcar como feito'}
                        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-default"
                      >
                        {i.feito ? <Ok /> : <Pd />}
                      </button>
                      <span className={cn('flex-[1_1_260px] text-[15px] min-w-0', !i.feito && 'font-semibold')}>
                        {i.item.label}
                        {(i.item.obrigatorio === false || i.item.doCliente) && <span className="text-[13px] font-normal text-muted-foreground"> · {[i.item.obrigatorio === false && 'opcional', i.item.doCliente && 'depende do cliente'].filter(Boolean).join(' · ')}</span>}
                      </span>
                      {i.feito
                        ? <span className="text-[13px] text-muted-foreground">{i.data ? dataCurta(i.data) : 'Feito'}</span>
                        : acao
                          ? <Botao pequeno onClick={() => executar(acao, i.item.label)}>{rotuloAcao(acao)}</Botao>
                          : <Botao pequeno onClick={() => marcar(i.chave, i.item.label, true)}>Marcar feito</Botao>}
                    </div>
                  );
                })}
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-divider bg-bg-header">
                  <span className="text-[13px] text-muted-foreground">{resumo.podeAvancar ? 'Tudo pronto nesta etapa.' : 'Conclua os itens obrigatórios para avançar.'}</span>
                  <Botao pequeno disabled={!resumo.podeAvancar} onClick={avancar}>{resumo.etapas[resumo.indiceAtual + 1] ? `Avançar para ${resumo.etapas[resumo.indiceAtual + 1].etapa.nome}` : 'Concluir trabalho'}</Botao>
                </div>
              </>
            )}
          </section>

          {/* Documentos técnicos */}
          <section id="documentos" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[17px] font-bold">Documentos técnicos</h2>
                <span className="text-[13px] text-muted-foreground">{checklist.length > 0 ? `${checklistProntos} de ${checklist.length} prontos` : 'Os documentos que este trabalho pede'}</span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Botao pequeno><Plus className="w-4 h-4" /> Novo documento</Botao>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 max-h-[60vh] overflow-y-auto">
                  {DOCUMENT_REGISTRY.map(d => (
                    <DropdownMenuItem key={d.slug} onClick={() => { if (!checklist.some(i => i.template.slug === d.slug)) alterarChecklist(d.slug, 'adicionar'); navigate(`/producao/${trabalho.id}/${d.slug}`); }}>
                      {d.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {checklist.length === 0 && (
              <div className="border-t border-divider">
                <EmptyState texto={temListaPadrao ? 'Você tirou todos os documentos da lista.' : 'Este tipo de serviço não tem uma lista padrão de documentos.'} acao={foraDaLista.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Botao pequeno><Plus className="w-4 h-4" /> Adicionar à lista</Botao></DropdownMenuTrigger>
                    <DropdownMenuContent className="w-64">{foraDaLista.map(d => <DropdownMenuItem key={d.slug} onClick={() => alterarChecklist(d.slug, 'adicionar')}>{d.label}</DropdownMenuItem>)}</DropdownMenuContent>
                  </DropdownMenu>
                )} />
              </div>
            )}
            {checklist.map(item => {
              const doc = item.documento;
              const tom: StatusTone = doc ? toneDe('documento', doc.situacao) : 'gray';
              return (
                <div key={item.template.slug} className="group flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <div className="flex-[1_1_240px] flex flex-col gap-[3px] min-w-0">
                    <button onClick={() => navigate(`/producao/${trabalho.id}/${item.template.slug}`)} className="text-left text-[15px] font-semibold text-foreground hover:text-blue truncate">{item.template.label}</button>
                    <span className={cn('text-[13px] truncate', !doc && item.faltando.length > 0 ? 'text-tone-yellow-fg' : 'text-muted-foreground')}>
                      {doc ? `Versão ${doc.versao || '1'} · atualizado ${new Date(doc.updatedAt).toLocaleDateString('pt-BR')}` : item.faltando.length > 0 ? `Falta: ${item.faltando.join(', ').toLowerCase()}` : 'Ainda não gerado'}
                    </span>
                  </div>
                  <StatusChip tone={tom}>{doc ? doc.situacao : 'A gerar'}</StatusChip>
                  {!doc && (
                    <button onClick={() => alterarChecklist(item.template.slug, 'remover')} title="Este trabalho não precisa deste documento" aria-label={`Tirar ${item.template.label} da lista`} className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-muted">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <Botao pequeno onClick={() => navigate(`/producao/${trabalho.id}/${item.template.slug}`)}>
                    {item.situacao === 'pronto' ? 'Abrir' : item.situacao === 'em_andamento' || doc ? 'Continuar' : 'Gerar'}
                  </Botao>
                </div>
              );
            })}
            {checklist.length > 0 && foraDaLista.length > 0 && (
              <div className="px-5 py-3 border-t border-divider">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button className="text-[14px] font-semibold text-blue hover:text-blue-hover">+ Incluir outro documento na lista</button></DropdownMenuTrigger>
                  <DropdownMenuContent className="w-64">{foraDaLista.map(d => <DropdownMenuItem key={d.slug} onClick={() => alterarChecklist(d.slug, 'adicionar')}>{d.label}</DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-divider bg-bg-header">
              <span className="text-[14px] font-semibold">Arquivos</span>
              <Botao pequeno onClick={() => setAnexarOpen(true)}><Link2 className="w-4 h-4" /> Anexar link</Botao>
            </div>
            {outrosArquivos.length === 0 ? (
              <p className="px-5 py-3.5 border-t border-divider text-[13px] text-muted-foreground">Plantas, fotos e PDFs do cliente: anexe o link do Drive ou de outro lugar.</p>
            ) : outrosArquivos.map(d => (
              <div key={d.id} className="group flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-3 border-t border-divider">
                <ExternalLink className="w-4 h-4 text-muted-foreground flex-none" />
                <div className="flex-[1_1_220px] min-w-0 flex flex-col gap-[3px]">
                  <button onClick={() => { if (d.link) window.open(d.link, '_blank', 'noreferrer'); }} className={cn('text-left text-[15px] truncate', d.link && 'hover:text-blue')}>{d.nome}</button>
                  <span className="text-[13px] text-muted-foreground">Atualizado {new Date(d.updatedAt).toLocaleDateString('pt-BR')}</span>
                </div>
                <StatusChip tone={toneDe('documento', d.situacao)}>{d.situacao}</StatusChip>
                <button onClick={() => removerDocumento(d.id, d.nome)} aria-label={`Remover ${d.nome}`} className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-tone-red-bg hover:text-tone-red-fg">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </section>

          {/* Tarefas */}
          <section id="tarefas" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="text-[17px] font-bold">Tarefas</h2>
              <button onClick={() => document.getElementById('nova-tarefa-input')?.focus()} className="text-[14px] font-semibold text-blue hover:text-blue-hover">+ Adicionar tarefa</button>
            </div>
            {tasks.length === 0 && <p className="px-5 py-3.5 border-t border-divider text-[14px] text-muted-foreground">Nenhuma tarefa neste trabalho.</p>}
            {tasks.map(t => {
              const chip = chipTarefa(t);
              return editandoTarefaId === t.id ? (
                <div key={t.id} className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-divider bg-bg-header">
                  <Input value={tituloTarefaEdit} onChange={e => setTituloTarefaEdit(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvarTarefa(t.id)} className="flex-[1_1_220px]" autoFocus aria-label="Título da tarefa" />
                  <Input type="date" value={prazoTarefaEdit} onChange={e => setPrazoTarefaEdit(e.target.value)} className="w-[160px]" aria-label="Prazo da tarefa" />
                  <Botao pequeno variante="primario" onClick={() => salvarTarefa(t.id)}>Salvar</Botao>
                  <Botao pequeno onClick={() => setEditandoTarefaId(null)}>Cancelar</Botao>
                </div>
              ) : (
                <div key={t.id} className="group flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <button type="button" onClick={() => toggleTarefa(t.id, t.status !== 'Concluída')} aria-label={t.status === 'Concluída' ? `Reabrir ${t.titulo}` : `Concluir ${t.titulo}`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue">
                    {t.status === 'Concluída' ? <Ok /> : t.prazo && t.prazo <= hoje ? <Pd /> : <Wt />}
                  </button>
                  <span className={cn('flex-[1_1_260px] text-[15px] min-w-0', t.status === 'Concluída' ? 'text-muted-foreground line-through' : 'font-semibold')}>{t.titulo}</span>
                  <StatusChip tone={chip.tone}>{chip.texto}</StatusChip>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                    <button onClick={() => iniciarEdicaoTarefa(t)} aria-label="Editar tarefa" className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-muted"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => removerTarefa(t.id)} aria-label="Excluir tarefa" className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2 px-5 py-3 border-t border-divider bg-bg-header">
              <Input id="nova-tarefa-input" value={novaTarefa} onChange={e => setNovaTarefa(e.target.value)} onKeyDown={e => e.key === 'Enter' && adicionarTarefa()} placeholder="Nova tarefa" className="flex-[1_1_220px]" aria-label="Nova tarefa" />
              <Input type="date" value={novaTarefaPrazo} onChange={e => setNovaTarefaPrazo(e.target.value)} className="w-[160px]" aria-label="Prazo da nova tarefa" />
              <Botao pequeno onClick={adicionarTarefa} disabled={!novaTarefa.trim()}>Adicionar</Botao>
            </div>
          </section>

          {/* Cartório: só quando o trabalho já está no cartório */}
          {mostrarCartorio && (
            <section id="cartorio" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[17px] font-bold">Cartório</h2>
                  <span className="text-[13px] text-muted-foreground">Prenotação, prazos e exigências</span>
                </div>
                {temRegistro ? <Stepper stages={cartorioStages} /> : <Botao pequeno onClick={() => setProtocoloOpen(true)}>Registrar protocolo</Botao>}
              </div>
              {temRegistro && (
                <div className="px-5 py-4 border-t border-divider flex flex-col gap-4">
                  <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-[14px] text-muted-foreground">
                    {registro?.oficio && <span>{registro.oficio}</span>}
                    {registro?.protocolo && <span>Protocolo <strong className="text-foreground font-semibold font-mono-hbs">{registro.protocolo}</strong></span>}
                    {registro?.dataPrenotacao && (
                      <span className={cn(
                        prenotacaoDiasRestantes !== null && !registro.matricula && prenotacaoDiasRestantes < 0 && 'text-tone-red-fg',
                        prenotacaoDiasRestantes !== null && !registro.matricula && prenotacaoDiasRestantes >= 0 && prenotacaoDiasRestantes <= 5 && 'text-tone-yellow-fg'
                      )}>
                        Prenotação {dataBR(registro.dataPrenotacao)}
                        {prenotacaoDiasRestantes !== null && !registro.matricula && (prenotacaoDiasRestantes < 0 ? ` · vencida há ${Math.abs(prenotacaoDiasRestantes)} dias` : ` · vence em ${prenotacaoDiasRestantes} dias`)}
                        {limiteAtualPrenotacao && !registro.matricula && ` (limite ${dataBR(limiteAtualPrenotacao)})`}
                      </span>
                    )}
                    {registro?.matricula && <span>Matrícula <strong className="text-foreground font-semibold font-mono-hbs">{registro.matricula}</strong>{registro.matriculaEmitidaEm && ` · emitida ${dataBR(registro.matriculaEmitidaEm)}`}</span>}
                  </div>
                  {(registro?.prorrogacoes?.length ?? 0) > 0 && (
                    <div className="text-[13px] text-muted-foreground flex flex-col gap-0.5">
                      {registro!.prorrogacoes!.slice(-3).map(p => <span key={p.id}>Prenotação prorrogada: {dataBR(p.de)} → <strong className="text-foreground font-semibold">{dataBR(p.ate)}</strong>{p.motivo ? ` · ${p.motivo}` : ''}</span>)}
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-divider bg-bg-header">
                <span className="text-[14px] font-semibold">Exigências</span>
                <Botao pequeno onClick={() => setExigenciaOpen(true)}><Plus className="w-4 h-4" /> Registrar exigência</Botao>
              </div>
              {exigenciasAbertas.length === 0 ? (
                <p className="px-5 py-3.5 border-t border-divider text-[14px] text-muted-foreground">Nenhuma exigência em aberto.</p>
              ) : exigenciasAbertas.map(e => {
                const vencida = !!e.prazo && e.prazo < hoje;
                return (
                  <div key={e.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                    {vencida ? <span className="block w-[22px] h-[22px] flex-none rounded-full border-2 border-late bg-white" /> : <Pd />}
                    <div className="flex-[1_1_240px] min-w-0 flex flex-col gap-[3px]">
                      <span className="text-[15px] font-semibold">{e.descricao}</span>
                      {e.prazo && (
                        <span className={cn('text-[13px]', vencida ? 'text-tone-red-fg' : 'text-muted-foreground')}>
                          Prazo {dataBR(e.prazo)}{(e.prorrogacoes?.length ?? 0) > 0 && ` · prorrogado ${e.prorrogacoes!.length}×`} · <button onClick={() => abrirProrrogacao({ tipo: 'exigencia', id: e.id })} className="font-semibold text-blue hover:underline">Prorrogar</button>
                        </span>
                      )}
                    </div>
                    <Botao pequeno onClick={() => resolverExigencia(e.id, 'Cumprida')}>Cumprida</Botao>
                    <Botao pequeno onClick={() => resolverExigencia(e.id, 'Dispensada')}>Dispensar</Botao>
                  </div>
                );
              })}
              {!registro?.matricula && (cartorioIdx === 3 || !!registro?.dataPrenotacao) && (
                <div className="flex flex-wrap gap-2 px-5 py-3.5 border-t border-divider">
                  {cartorioIdx === 3 && <Botao pequeno onClick={() => setMatriculaOpen(true)}>Registrar matrícula</Botao>}
                  {registro?.dataPrenotacao && <Botao pequeno onClick={() => abrirProrrogacao({ tipo: 'prenotacao' })}>Prorrogar prenotação</Botao>}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="flex-[1_1_320px] min-w-0 flex flex-col gap-5">
          <PropostaContratoSecao trabalho={trabalho} cliente={cliente} contrato={contrato} className={cn(cartao, 'scroll-mt-20')} onMudou={() => { setKey(k => k + 1); shell.refresh(); }} />

          {/* Valores e pagamentos */}
          <section id="valores" className={cn(cartao, 'px-5 py-[18px] flex flex-col gap-3 scroll-mt-20')}>
            <h2 className="text-[17px] font-bold">Valores e pagamentos</h2>
            {fin.contratado > 0 ? (
              <>
                <div className="flex justify-between gap-3 text-[14px]">
                  <span className="text-muted-foreground">Recebido</span>
                  <span className="font-bold font-mono-hbs">{fmt(fin.recebido)} de {fmt(fin.contratado)}</span>
                </div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-ok" style={{ width: `${pctRecebido}%` }} /></div>
              </>
            ) : (
              <p className="text-[14px] text-muted-foreground">Valor do trabalho não informado.</p>
            )}
            {fin.semParcelaRegistrada > 0 && (
              <div className="flex flex-col gap-2 rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3.5 py-3 text-[13.5px]">
                <span>{fmt(fin.semParcelaRegistrada)} do valor contratado ainda não virou cobrança.</span>
                <div><Botao pequeno onClick={() => { setRecebimentoValorInicial(fin.semParcelaRegistrada); setRecebimentoOpen(true); }}>Criar cobrança</Botao></div>
              </div>
            )}
            {(trabalho.repasses ?? []).length > 0 && (
              <div className="flex flex-col gap-1 text-[13.5px]">
                {(trabalho.repasses ?? []).map(r => (
                  <span key={r.id}><span className="text-muted-foreground">Parceiro:</span> <strong className="font-semibold">{getPartners().find(p => p.id === r.partnerId)?.nome ?? 'Parceiro'}</strong> recebe {descreverRegra(r)}</span>
                ))}
              </div>
            )}
            {(parcelasReceber.length > 0 || repassesLista.length > 0) && (
              <div className="flex flex-col">
                {parcelasReceber.map((t, i) => {
                  const chip = chipParcela(t);
                  return (
                    <div key={t.id} className="flex justify-between items-center gap-3 py-[11px] border-t border-divider text-[14px]">
                      <button onClick={() => shell.openEditTransaction(t)} className="text-left min-w-0 hover:text-blue">
                        {i + 1} de {parcelasReceber.length} · {dataCurta(t.status === 'Concluído' ? dataEfetiva(t) : t.data)} · <span className="font-mono-hbs">{fmt(t.valor)}</span>
                      </button>
                      <StatusChip tone={chip.tone}>{chip.texto}</StatusChip>
                    </div>
                  );
                })}
                {repassesLista.map(({ t, nome }) => (
                  <div key={t.id} className="flex justify-between items-center gap-3 py-[11px] border-t border-divider text-[14px]">
                    <button onClick={() => shell.openEditTransaction(t)} className="text-left min-w-0 hover:text-blue truncate">Repasse · {nome} · {dataCurta(t.data)}{t.status === 'Concluído' ? ' · pago' : ''}</button>
                    <span className="font-semibold font-mono-hbs whitespace-nowrap">− {fmt(t.valor)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {proximaParcela
                ? <Botao pequeno onClick={() => shell.openCompleteTransaction(proximaParcela)}>Registrar pagamento</Botao>
                : <Botao pequeno onClick={() => { setRecebimentoValorInicial(undefined); setRecebimentoOpen(true); }}>Criar cobrança</Botao>}
              <Botao pequeno onClick={() => setRepasseOpen(true)}>{(trabalho.repasses ?? []).length ? 'Parceiros' : 'Adicionar parceiro'}</Botao>
              <Botao pequeno onClick={() => setMaisValores(v => !v)} aria-expanded={maisValores}>{maisValores ? 'Menos detalhes' : 'Mais detalhes'}</Botao>
            </div>
            {maisValores && (
              <div className="flex flex-col gap-3 pt-3 border-t border-divider text-[14px]">
                <div className="flex justify-between items-center gap-3">
                  <span className="text-muted-foreground">Valor contratado</span>
                  {editandoContratado ? (
                    <span className="flex items-center gap-1.5">
                      <CampoDinheiro autoFocus value={contratadoInput} onChange={v => setContratadoInput(v)} onKeyDown={e => e.key === 'Enter' && salvarContratado()} className="h-9 w-28 font-mono-hbs" aria-label="Valor contratado" />
                      <Botao pequeno variante="primario" onClick={salvarContratado}>Salvar</Botao>
                    </span>
                  ) : (
                    <button onClick={() => { setContratadoInput(String(fin.contratado || '')); setEditandoContratado(true); }} className="font-mono-hbs font-semibold hover:text-blue inline-flex items-center gap-1.5">{fmt(fin.contratado)} <Pencil className="w-3.5 h-3.5 text-muted-foreground" /></button>
                  )}
                </div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">A receber</span><span className="font-mono-hbs">{fmt(fin.aReceber)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Lucro líquido até agora</span><span className="font-mono-hbs">{fmt(fin.resultadoRealizado)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Lucro líquido previsto</span><span className="font-mono-hbs font-semibold">{fmt(fin.resultadoPrevisto)}</span></div>
                {contrato && <span className="text-[13px] text-muted-foreground">Contrato {contrato.codigo} · gerado em {new Date(contrato.createdAt).toLocaleDateString('pt-BR')}</span>}
                {outrosLancamentos.length > 0 && (
                  <div className="flex flex-col">
                    <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground mb-1">Custos do trabalho</span>
                    {outrosLancamentos.map(t => linhaLancamento(t))}
                  </div>
                )}
                {!novoLancamentoAberto ? (
                  <div className="flex flex-wrap gap-2">
                    <Botao pequeno onClick={() => setNovoLancamentoAberto(true)}><Plus className="w-4 h-4" /> Outro valor</Botao>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 rounded-[10px] border border-border bg-bg-header p-3">
                    <div className="flex gap-1 p-1 rounded-[10px] bg-muted w-fit">
                      {(['Receita', 'Despesa'] as const).map(op => (
                        <button key={op} onClick={() => setNovoTipo(op)} className={cn('min-h-8 px-3 rounded-[8px] text-[13px]', novoTipo === op ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground font-medium')}>{op === 'Receita' ? 'A receber' : 'A pagar'}</button>
                      ))}
                    </div>
                    <Input value={novaDescricao} onChange={e => setNovaDescricao(e.target.value)} placeholder="Descrição (ex.: Parcela 2)" autoFocus aria-label="Descrição" />
                    <div className="grid grid-cols-2 gap-2">
                      <CampoDinheiro value={novoValor} onChange={v => setNovoValor(v)} placeholder="Valor" aria-label="Valor" />
                      <Input type="date" value={novaData} onChange={e => setNovaData(e.target.value)} aria-label="Data" />
                    </div>
                    {novoTipo === 'Despesa' && /repasse/i.test(novaDescricao) && (
                      <span className="text-[13px] text-tone-yellow-fg">Parece um repasse a parceiro. Use o botão "Parceiros" acima: o repasse fica preso a cada parcela e é pago junto com ela.</span>
                    )}
                    <label className="flex items-center gap-2 text-[13px] text-muted-foreground cursor-pointer">
                      <input type="checkbox" checked={novoJaAconteceu} onChange={e => setNovoJaAconteceu(e.target.checked)} className="w-4 h-4 accent-action" />
                      {novoTipo === 'Receita' ? 'Já recebi' : 'Já paguei'}
                    </label>
                    <div className="flex justify-end gap-2">
                      <Botao pequeno onClick={() => setNovoLancamentoAberto(false)}>Cancelar</Botao>
                      <Botao pequeno variante="primario" onClick={adicionarLancamentoRapido}>Adicionar</Botao>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Linha do tempo */}
          <section id="linha-do-tempo" className={cn(cartao, 'px-5 py-[18px] flex flex-col scroll-mt-20')}>
            <h2 className="text-[17px] font-bold mb-2">Linha do tempo</h2>
            {historico.length === 0 ? <p className="text-[14px] text-muted-foreground">Nenhum evento registrado ainda.</p> : (
              <>
                {historicoVisivel.map(h => (
                  <div key={h.id} className="flex gap-3.5 text-[14px] py-2.5 border-t border-divider">
                    <span className="flex-[0_0_74px] text-muted-foreground font-mono-hbs">{quandoFoi(h.createdAt)}</span>
                    <span className="min-w-0">{h.texto}</span>
                  </div>
                ))}
                {historico.length > 8 && (
                  <button onClick={() => setLinhaCompleta(v => !v)} className="self-start mt-2 text-[14px] font-semibold text-blue hover:text-blue-hover">{linhaCompleta ? 'Mostrar menos' : `Ver tudo (${historico.length})`}</button>
                )}
              </>
            )}
          </section>
        </aside>
      </div>

      <Dialog open={anotacoesOpen} onOpenChange={o => { if (!o) salvarObservacoes(); setAnotacoesOpen(o); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Anotações do trabalho</DialogTitle></DialogHeader>
          <Textarea value={observacoesDraft} onChange={e => setObservacoesDraft(e.target.value)} placeholder="Anotações livres sobre este trabalho" className="min-h-[160px]" autoFocus />
          <div className="flex justify-end gap-2">
            <Botao variante="primario" onClick={() => { salvarObservacoes(); setAnotacoesOpen(false); }}>Salvar anotações</Botao>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={protPrefOpen} onOpenChange={setProtPrefOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Registrar protocolo na prefeitura</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <label className="grid gap-1 text-[13px] font-medium">Número do protocolo<Input value={protPrefNumero} onChange={e => setProtPrefNumero(e.target.value)} autoFocus /></label>
            <label className="grid gap-1 text-[13px] font-medium">Data<Input type="date" value={protPrefData} onChange={e => setProtPrefData(e.target.value)} /></label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Botao onClick={() => setProtPrefOpen(false)}>Cancelar</Botao>
            <Botao variante="primario" onClick={registrarProtocoloPrefeitura}>Registrar protocolo</Botao>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={boasVindasOpen} onOpenChange={setBoasVindasOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Boas-vindas para {cliente?.nome}</DialogTitle>
          </DialogHeader>
          <p className="text-[12px] text-muted-foreground -mt-2">Revise ou ajuste o texto antes de enviar.</p>
          <Textarea value={mensagemBoasVindas} onChange={e => setMensagemBoasVindas(e.target.value)} className="min-h-[220px] text-[13px]" />
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setBoasVindasOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button
              onClick={() => {
                if (!cliente?.telefone?.ddd || !cliente?.telefone?.numero) return;
                window.open(linkWhatsApp(cliente.telefone.ddd, cliente.telefone.numero, mensagemBoasVindas), '_blank', 'noreferrer');
                setBoasVindasOpen(false);
              }}
              className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-opacity flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Abrir no WhatsApp
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={anexarOpen} onOpenChange={setAnexarOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Anexar documento externo</DialogTitle>
          </DialogHeader>
          <p className="text-[12px] text-muted-foreground -mt-2">Vincula um link (Drive, etc.) a este trabalho — sem passar pelo gerador técnico.</p>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Nome do documento</label>
              <Input value={anexarNome} onChange={e => setAnexarNome(e.target.value)} placeholder="Ex: Contrato assinado" className="h-9 text-[12.5px] mt-1" autoFocus />
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Link</label>
              <Input value={anexarLink} onChange={e => setAnexarLink(e.target.value)} placeholder="https://drive.google.com/…" className="h-9 text-[12.5px] mt-1" />
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Situação</label>
              <Select value={anexarSituacao} onValueChange={v => setAnexarSituacao(v as DocumentSituacao)}>
                <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Vigente">Vigente</SelectItem>
                  <SelectItem value="Pendente">Pendente</SelectItem>
                  <SelectItem value="Entregue">Entregue</SelectItem>
                  <SelectItem value="Modelo">Modelo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setAnexarOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={anexarDocumentoExterno} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Anexar
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={protocoloOpen} onOpenChange={setProtocoloOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar protocolo em cartório</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Ofício</label>
              <Select value={protocoloOficio} onValueChange={v => setProtocoloOficio(v as Oficio)}>
                <SelectTrigger className="h-9 text-[12.5px] mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1º Ofício">1º Ofício</SelectItem>
                  <SelectItem value="2º Ofício">2º Ofício</SelectItem>
                  <SelectItem value="3º Ofício">3º Ofício</SelectItem>
                  <SelectItem value="Outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Número do protocolo</label>
              <Input value={protocoloNumero} onChange={e => setProtocoloNumero(e.target.value)} placeholder="Ex: 123456" className="h-9 text-[12.5px] mt-1" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Data do protocolo</label>
                <Input type="date" value={protocoloData} onChange={e => setProtocoloData(e.target.value)} className="h-9 text-[12.5px] mt-1 font-mono-hbs" />
              </div>
              <div>
                <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Prazo da prenotação (dias)</label>
                <Input type="number" value={protocoloPrazoDias} onChange={e => setProtocoloPrazoDias(e.target.value)} className="h-9 text-[12.5px] mt-1 font-mono-hbs" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setProtocoloOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={registrarProtocolo} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors">Registrar</button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={exigenciaOpen} onOpenChange={setExigenciaOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar exigência de cartório</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Descrição</label>
              <Textarea value={exigenciaDescricao} onChange={e => setExigenciaDescricao(e.target.value)} placeholder="O que o ofício exigiu?" className="min-h-[80px] text-[12.5px] mt-1" autoFocus />
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Prazo (opcional)</label>
              <Input type="date" value={exigenciaPrazo} onChange={e => setExigenciaPrazo(e.target.value)} className="h-9 text-[12.5px] mt-1 font-mono-hbs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setExigenciaOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={adicionarExigencia} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors">Registrar</button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!prorrogar} onOpenChange={v => !v && setProrrogar(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{prorrogar?.tipo === 'exigencia' ? 'Prorrogar prazo da exigência' : 'Prorrogar prenotação'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div className="text-[12px] text-muted-foreground">
              {limiteProrrogacao
                ? <>Prazo atual: <strong className="text-foreground font-medium font-mono-hbs">{dataBR(limiteProrrogacao)}</strong>{limiteProrrogacao < hoje && <span className="text-destructive"> · já vencido</span>}</>
                : 'Esta exigência está sem prazo definido.'}
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Novo prazo</label>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <Input type="date" value={prorrogarData} onChange={e => setProrrogarData(e.target.value)} className="h-9 text-[12.5px] w-[160px] font-mono-hbs" />
                {sugestoesProrrogacao(limiteProrrogacao, hoje).map(s => (
                  <button key={s.dias} type="button" onClick={() => setProrrogarData(s.data)} className={cn('h-8 px-2.5 rounded-lg border-2 text-[11.5px] font-medium transition-colors', prorrogarData === s.data ? 'border-primary text-primary' : 'hover:border-hover')}>
                    +{s.dias} dias
                  </button>
                ))}
              </div>
              <div className="text-[10.5px] text-mute-2 mt-1">{limiteProrrogacao && limiteProrrogacao > hoje ? 'Os atalhos contam a partir do prazo atual.' : 'Os atalhos contam a partir de hoje.'}</div>
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Motivo / observação (opcional)</label>
              <Input value={prorrogarMotivo} onChange={e => setProrrogarMotivo(e.target.value)} placeholder="Ex: prorrogação concedida pelo Oficial" className="h-9 text-[12.5px] mt-1" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setProrrogar(null)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={confirmarProrrogacao} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors">Prorrogar</button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={matriculaOpen} onOpenChange={setMatriculaOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar matrícula</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Número da matrícula</label>
              <Input value={matriculaNumero} onChange={e => setMatriculaNumero(e.target.value)} placeholder="Ex: 12.345" className="h-9 text-[12.5px] mt-1" autoFocus />
            </div>
            <div>
              <label className="text-[11px] text-mute-2 uppercase tracking-[.06em]">Data de emissão</label>
              <Input type="date" value={matriculaData} onChange={e => setMatriculaData(e.target.value)} className="h-9 text-[12.5px] mt-1 font-mono-hbs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setMatriculaOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button onClick={registrarMatricula} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors">Registrar</button>
          </div>
        </DialogContent>
      </Dialog>

      <NovoRepasseDialog open={repasseOpen} onClose={() => setRepasseOpen(false)} clienteId={trabalho.clienteId} processId={trabalho.id} onCreated={() => shell.refresh()} />
      <NovoRecebimentoDialog
        open={recebimentoOpen}
        onClose={() => setRecebimentoOpen(false)}
        trabalhoFixo={trabalho}
        valorInicial={recebimentoValorInicial}
        descricaoInicial={recebimentoValorInicial ? 'Saldo restante do contrato' : undefined}
        onCreated={() => shell.refresh()}
      />

      <AlertDialog open={concluirOpen} onOpenChange={setConcluirOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Concluir o trabalho aqui?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                <span>Use quando o cliente contratou só até esta etapa (por exemplo, só o alvará). O trabalho sai da lista em andamento e continua no histórico do cliente.</span>
                {resumo.etapas.filter(e => e.estado === 'futura').length > 0 && (
                  <span>Etapas que não serão feitas: {resumo.etapas.filter(e => e.estado === 'futura').map(e => e.etapa.nome).join(', ')}.</span>
                )}
                <span>Se este tipo de serviço sempre termina aqui, crie um serviço próprio em <Link to="/configuracoes?secao=servicos" className="text-blue font-semibold">Configurações › Serviços</Link>, só com as etapas que você faz. Para reabrir, use ⋯ › Mudar etapa.</span>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={concluirAqui}>Concluir trabalho</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir trabalho</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{trabalho.objeto}"? Isso remove o trabalho, suas tarefas e os documentos vinculados. As cobranças e contas a pagar deste trabalho também são removidas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteTrabalho} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!lancamentoParaExcluir} onOpenChange={v => !v && setLancamentoParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este valor</AlertDialogTitle>
            <AlertDialogDescription>
              Excluir "{lancamentoParaExcluir?.descricao}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusaoLancamento} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!documentoParaExcluir} onOpenChange={v => !v && setDocumentoParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover documento</AlertDialogTitle>
            <AlertDialogDescription>
              Remover "{documentoParaExcluir?.nome}"? Isso não afeta o Trabalho, só o registro do documento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusaoDocumento} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
