import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/hbs/PageHeader';
import { SectionCard } from '@/components/hbs/SectionCard';
import { AnchorNav, type Ancora } from '@/components/hbs/AnchorNav';
import { NextStepBanner } from '@/components/hbs/NextStepBanner';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { StatusChip } from '@/components/ui/StatusChip';
import { toneDe, tonePrazo } from '@/lib/statusTone';
import { resumoTrabalho, avancarEtapa, marcarItem, definirEtapaDoFluxo, codigoTrabalho, CONCLUIDO, type AcaoFluxo } from '@/lib/trabalhos/fluxo';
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
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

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
  const SECAO_DA_ABA: Record<string, string> = { documentos: 'documentos', cartorio: 'cartorio', tarefas: 'tarefas', financeiro: 'valores' };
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
      empresa: { nome: config.razaoSocial || 'HBS Engenharia', telefone: config.telefone, email: config.email, endereco: config.endereco },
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
    if (!novaDescricao.trim()) { toast.error('Descreva o lançamento.'); return; }
    const valor = parseFloat(novoValor.replace(',', '.')) || 0;
    if (valor <= 0) { toast.error('Informe um valor.'); return; }
    const isIncome = novoTipo === 'Receita';
    addTransaction({
      id: crypto.randomUUID(),
      data: novaData,
      tipo: isIncome ? 'A Receber' : 'A Pagar',
      categoria: isIncome ? '📐 Elaboração de Projeto' : '⚙️ Custos operacionais',
      descricao: novaDescricao.trim(),
      valor,
      status: novoJaAconteceu ? 'Concluído' : 'Pendente',
      isRepasse: false,
      clienteId: trabalho.clienteId,
      processId: trabalho.id,
    });
    registrarEvento({
      modulo: 'Financeiro',
      texto: `${isIncome ? 'Receita' : 'Despesa'} ${novoJaAconteceu ? 'registrada' : 'prevista'} — ${novaDescricao.trim()} — ${fmt(valor)}`,
      clienteId: trabalho.clienteId,
      trabalhoId: trabalho.id,
    });
    toast.success('Lançamento adicionado.');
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
    toast.success('Lançamento excluído.');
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
  const codigo = codigoTrabalho(trabalho.id, getProcesses());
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

  return (
    <div className="flex flex-col gap-5 pb-10 animate-hbs-in">
      <PageHeader
        trilha={[{ label: 'Trabalhos', to: '/trabalhos' }, { label: codigo }]}
        titulo={trabalho.tipoTrabalho || 'Trabalho'}
        chips={<>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue" title="Mudar a etapa">
                <StatusChip tone={toneEtapa}>{nomeEtapaAtual} <ChevronDown className="w-3 h-3" /></StatusChip>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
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
            </DropdownMenuContent>
          </DropdownMenu>
          <StatusChip tone={tonePrazo(prazoInfo, concluido)}>{prazoTexto}</StatusChip>
        </>}
        contexto={trabalho.objeto}
        meta={<>
          <span>Cliente: <Link to={`/clientes/${trabalho.clienteId}`} className="text-blue font-semibold hover:underline">{cliente?.nome || 'Cliente'}</Link></span>
          {trabalho.endereco && <span>Imóvel: <span className="text-foreground">{trabalho.endereco}</span></span>}
          <span>Prazo final: <span className="text-foreground font-mono-hbs">{trabalho.prazo ? dataBR(trabalho.prazo) : 'sem prazo'}</span></span>
        </>}
        acoes={<>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Botao variante="primario"><Plus className="w-4 h-4" /> Documento</Botao>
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
              <Botao aria-label="Mais ações" title="Mais ações" className="w-11 px-0"><MoreHorizontal className="w-4 h-4" /></Botao>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {cliente?.telefone?.ddd && cliente?.telefone?.numero && (
                <DropdownMenuItem onClick={abrirBoasVindas} className="gap-2"><MessageCircle className="w-3.5 h-3.5" /> Enviar boas-vindas</DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setEditOpen(true)} className="gap-2"><Pencil className="w-3.5 h-3.5" /> Editar trabalho</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="gap-2 text-destructive focus:text-destructive"><Trash2 className="w-3.5 h-3.5" /> Excluir trabalho</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>}
      />

      <NovoTrabalhoDiretoDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onCreated={() => setKey(k => k + 1)}
        trabalho={trabalho}
      />

      <AnchorNav itens={ancoras} />

      {/* Feito · Pendente · Próximo passo */}
      <section id="resumo" className="scroll-mt-20 grid gap-4 md:grid-cols-2 min-[1180px]:grid-cols-3">
        <div className="bg-card border border-border rounded-[14px] p-5">
          <div className="text-[12px] font-semibold uppercase tracking-[.06em] text-tone-green-fg mb-3">Feito</div>
          {resumo.feito.length === 0 ? <p className="text-[14px] text-muted-foreground">Nada concluído ainda.</p> : (
            <ul className="flex flex-col gap-2.5">
              {resumo.feito.map((m, i) => (
                <li key={i} className="flex gap-2.5">
                  <CheckCircle2 className="w-[18px] h-[18px] text-tone-green-fg flex-none mt-px" strokeWidth={1.8} />
                  <div className="min-w-0">
                    <div className="text-[14px] text-foreground leading-snug">{m.texto}</div>
                    {m.data && <div className="text-[12.5px] text-muted-foreground font-mono-hbs">{dataBR(m.data)}</div>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-card border border-border rounded-[14px] p-5">
          <div className="text-[12px] font-semibold uppercase tracking-[.06em] text-tone-yellow-fg mb-3">Pendente</div>
          {resumo.pendentes.length === 0 ? <p className="text-[14px] text-muted-foreground">Nada travando o trabalho.</p> : (
            <ul className="flex flex-col gap-3">
              {resumo.pendentes.slice(0, 5).map(p => (
                <li key={p.id} className="flex flex-wrap items-start gap-x-2.5 gap-y-1.5">
                  <span className={cn('w-2 h-2 rounded-full flex-none mt-[7px]', p.tom === 'red' ? 'bg-tone-red-fg' : 'bg-tone-yellow-fg')} />
                  <div className="min-w-[140px] flex-1">
                    <div className="text-[14px] text-foreground leading-snug">{p.texto}</div>
                    {p.detalhe && <div className={cn('text-[12.5px]', p.tom === 'red' ? 'text-tone-red-fg' : 'text-muted-foreground')}>{p.detalhe}</div>}
                  </div>
                  <Botao pequeno onClick={() => executar(p.acao, p.texto)}>{rotuloAcao(p.acao)}</Botao>
                </li>
              ))}
              {resumo.pendentes.length > 5 && <li className="text-[13px] text-muted-foreground">e mais {resumo.pendentes.length - 5}</li>}
            </ul>
          )}
        </div>
        <NextStepBanner
          className="md:col-span-2 min-[1180px]:col-span-1"
          frase={resumo.proximo?.texto || (concluido ? 'Trabalho concluído' : 'Sem próximo passo definido')}
          detalhe={resumo.proximo ? [resumo.proximo.quando, resumo.proximo.libera].filter(Boolean).join(' · ') || undefined : concluido ? 'Todas as etapas foram feitas.' : 'Adicione uma tarefa ou marque os itens do checklist.'}
          acao={resumo.proximo && <Botao variante="claro" onClick={() => executar(resumo.proximo!.acao, resumo.proximo!.texto)}>{rotuloAcao(resumo.proximo.acao)}</Botao>}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="flex flex-col gap-5 min-w-0">
          <SectionCard id="etapas" titulo="Etapas" contador={concluido ? 'concluído' : `${resumo.indiceAtual + 1} de ${resumo.etapas.length}`}>
            <ol className="flex gap-2 overflow-x-auto pb-1">
              {resumo.etapas.map(e => (
                <li key={e.etapa.id} className="flex-1 min-w-[108px]">
                  <div className={cn('h-1.5 rounded-full', e.estado === 'feita' ? 'bg-tone-green-fg' : e.estado === 'atual' ? 'bg-blue' : 'bg-tone-gray-bg')} />
                  <div className={cn('text-[13.5px] font-semibold mt-2', e.estado === 'futura' ? 'text-muted-foreground' : 'text-foreground')}>{e.etapa.nome}</div>
                  <div className={cn('text-[12px]', e.estado === 'feita' ? 'text-tone-green-fg' : e.estado === 'atual' ? 'text-blue' : 'text-muted-foreground')}>
                    {e.estado === 'feita' ? (e.data ? `Feita em ${dataBR(e.data)}` : 'Feita') : e.estado === 'atual' ? (e.data ? `Desde ${dataBR(e.data)}` : 'Em andamento') : 'A fazer'}
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>

          <SectionCard
            id="checklist"
            titulo={concluido ? 'Checklist' : `Checklist: ${resumo.etapaAtual!.nome}`}
            contador={concluido ? undefined : `${resumo.obrigatoriosFeitos} de ${resumo.obrigatoriosTotal}`}
            acoes={!concluido && <Botao variante="primario" pequeno disabled={!resumo.podeAvancar} onClick={avancar} title={resumo.podeAvancar ? undefined : 'Conclua os itens obrigatórios para avançar'}>Avançar etapa</Botao>}
            semPadding
          >
            {concluido ? <EmptyState texto="Todas as etapas deste trabalho foram concluídas." /> : (
              <ul className="divide-y divide-divider border-t border-divider">
                {resumo.checklist.map(i => {
                  const acao = executavel(i);
                  return (
                    <li key={i.chave} className="flex items-center gap-3 px-5 py-3">
                      <input
                        type="checkbox"
                        checked={i.feito}
                        disabled={i.feito && i.automatico}
                        onChange={e => marcar(i.chave, i.item.label, e.target.checked)}
                        aria-label={i.item.label}
                        className="w-5 h-5 accent-[#08703F] flex-none"
                      />
                      <div className="min-w-0 flex-1">
                        <div className={cn('text-[14.5px]', i.feito ? 'text-muted-foreground line-through' : 'text-foreground font-medium')}>{i.item.label}</div>
                        <div className="text-[12.5px] text-muted-foreground">
                          {[i.item.obrigatorio === false && 'Opcional', i.item.doCliente && 'Depende do cliente', i.feito && i.automatico && 'Marcado pelo sistema', i.feito && i.data && `Feito em ${dataBR(i.data)}`].filter(Boolean).join(' · ') || 'Obrigatório'}
                        </div>
                      </div>
                      {!i.feito && acao && <Botao pequeno onClick={() => executar(acao, i.item.label)}>{rotuloAcao(acao)}</Botao>}
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <div id="documentos" className="scroll-mt-20 flex flex-col gap-5">
              {/* Documentos do trabalho — o que este tipo de serviço precisa, com a situação de cada um e o
                  botão que abre o gerador já neste trabalho. */}
              <section className="bg-card border border-border rounded-[14px] overflow-hidden">
                <div className="px-[18px] py-[14px] border-b border-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-mute-2" />
                      <span className="text-[13.5px] font-semibold">Documentos deste trabalho</span>
                      {checklist.length > 0 && <span className="text-[11.5px] text-muted-foreground"><span className="font-mono-hbs text-foreground">{checklistProntos}</span> de {checklist.length} prontos</span>}
                    </div>
                    {checklist.length > 0 && (
                      <div className="h-1.5 w-[220px] max-w-full rounded-full bg-surface-3 mt-2 overflow-hidden">
                        <div className="h-full rounded-full bg-success transition-all" style={{ width: `${(checklistProntos / checklist.length) * 100}%` }} />
                      </div>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="h-8 px-3 rounded-lg border-2 text-[12px] font-medium hover:border-hover transition-colors flex items-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Adicionar documento
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                      {foraDaLista.length === 0 && <div className="px-2 py-1.5 text-[12px] text-muted-foreground">Todos os documentos já estão na lista.</div>}
                      {foraDaLista.map(d => (
                        <DropdownMenuItem key={d.slug} onClick={() => alterarChecklist(d.slug, 'adicionar')}>
                          <span>{d.icon} {d.label}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {checklist.length === 0 ? (
                  <div className="px-[18px] py-6 text-[12px] text-muted-foreground">
                    {temListaPadrao
                      ? 'Você tirou todos os documentos da lista. Use "Adicionar documento" para incluir de novo.'
                      : <>{trabalho.tipoTrabalho ? <>"{trabalho.tipoTrabalho}" não tem uma lista padrão de documentos.</> : 'Este trabalho não tem tipo de serviço definido.'} Use <strong className="text-foreground font-medium">"Adicionar documento"</strong> para montar a lista dele.</>}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2">
                    {checklist.map(item => {
                      const ehProximo = item.template.slug === proximoSlug;
                      return (
                        <div key={item.template.slug} className={cn('group flex items-center gap-3 px-[18px] py-3 border-t border-3 md:odd:border-r', ehProximo && 'bg-accent-soft/40')}>
                          {item.situacao === 'pronto'
                            ? <CheckCircle2 className="w-[18px] h-[18px] text-success flex-none" />
                            : item.situacao === 'em_andamento'
                              ? <Clock3 className="w-[18px] h-[18px] text-warning flex-none" />
                              : <Circle className="w-[18px] h-[18px] text-mute-3 flex-none" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[12.5px] font-medium truncate">{item.template.label}</span>
                              {ehProximo && <span className="text-[9px] uppercase tracking-wide font-semibold text-accent bg-accent-soft px-1.5 py-px rounded">Próximo</span>}
                            </div>
                            <div className={cn('text-[10.5px] truncate mt-0.5', item.situacao === 'falta' && item.faltando.length > 0 ? 'text-warning' : 'text-mute-2')}>
                              {item.documento
                                ? <span className="font-mono-hbs">{item.documento.situacao} · v{item.documento.versao || '1'} · {new Date(item.documento.updatedAt).toLocaleDateString('pt-BR')}</span>
                                : item.faltando.length > 0 ? `Falta: ${item.faltando.join(', ').toLowerCase()}` : 'Ainda não gerado'}
                            </div>
                          </div>
                          {!item.documento && (
                            <button onClick={() => alterarChecklist(item.template.slug, 'remover')} title="Este trabalho não precisa deste documento" className="opacity-0 group-hover:opacity-100 transition-opacity text-mute-3 hover:text-foreground flex-none">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => navigate(`/producao/${trabalho.id}/${item.template.slug}`)}
                            className={cn('h-7 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center gap-1 flex-none whitespace-nowrap transition-colors',
                              item.situacao === 'pronto' ? 'border-2 hover:border-hover' : 'bg-primary text-primary-foreground hover:bg-primary-hover')}
                          >
                            {item.situacao === 'pronto' ? 'Abrir' : item.situacao === 'em_andamento' ? 'Continuar' : 'Fazer'} <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Documentação */}
              <section className="bg-card border border-border rounded-[14px] overflow-hidden">
                <div className="px-[18px] py-[15px] border-b border-3 flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold">Outros arquivos</span>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setAnexarOpen(true)} className="text-[11.5px] font-medium text-accent flex items-center gap-1">
                      <Link2 className="w-3.5 h-3.5" /> Anexar link
                    </button>
                  </div>
                </div>
                {outrosArquivos.length === 0 ? (
                  <div className="px-[18px] py-6 text-xs text-muted-foreground">Plantas, fotos, PDFs do cliente… Use <strong className="text-foreground font-medium">"Anexar link"</strong> para vincular um arquivo do Drive ou de outro lugar.</div>
                ) : (
                  outrosArquivos.map(d => (
                    <div key={d.id} className={cn('group flex items-center gap-[11px] px-[18px] py-[10px] border-t border-3 hover:bg-surface-3 transition-colors')}>
                      {d.tipoTecnico ? (
                        <FileText className="w-3.5 h-3.5 text-mute-2 flex-none" />
                      ) : (
                        <ExternalLink className="w-3.5 h-3.5 text-mute-2 flex-none" />
                      )}
                      <div className="flex-1 min-w-0">
                        <button
                          onClick={() => {
                            if (d.tipoTecnico) navigate(`/producao/${trabalho.id}/${d.tipoTecnico}`);
                            else if (d.link) window.open(d.link, '_blank', 'noreferrer');
                          }}
                          className={cn('text-[12.5px] block truncate text-left', (d.tipoTecnico || d.link) && 'hover:underline')}
                        >
                          {d.nome}
                        </button>
                        <div className="text-[10.5px] text-mute-3 font-mono-hbs">{d.versao ? `v${d.versao} · ` : ''}atualizado {new Date(d.updatedAt).toLocaleDateString('pt-BR')}</div>
                      </div>
                      <StatusBadge tone={DOC_TONE[d.situacao] || 'neutral'}>{d.situacao}</StatusBadge>
                      <button onClick={() => removerDocumento(d.id, d.nome)} className="opacity-0 group-hover:opacity-100 transition-opacity text-mute-3 hover:text-destructive flex-none">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </section>
          </div>

          <div id="tarefas" className="scroll-mt-20 flex flex-col gap-5">
              {/* Etapas / Tarefas */}
              <section className="bg-card border border-border rounded-[14px] overflow-hidden">
                <div className="px-[18px] py-[15px] border-b border-3 text-[13.5px] font-semibold">Tarefas</div>
                {tasks.length === 0 && <div className="px-[18px] py-6 text-xs text-muted-foreground">Nenhuma tarefa ainda.</div>}
                {tasks.map(t => (
                  editandoTarefaId === t.id ? (
                    <div key={t.id} className="flex items-center gap-2 px-[18px] py-[11px] border-t border-3 bg-surface-3">
                      <Input value={tituloTarefaEdit} onChange={e => setTituloTarefaEdit(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvarTarefa(t.id)} className="h-8 text-xs flex-1" autoFocus />
                      <Input type="date" value={prazoTarefaEdit} onChange={e => setPrazoTarefaEdit(e.target.value)} className="h-8 text-xs w-[150px] font-mono-hbs" />
                      <button onClick={() => salvarTarefa(t.id)} className="h-8 w-8 flex-none grid place-items-center rounded-lg bg-primary text-primary-foreground"><Check className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setEditandoTarefaId(null)} className="h-8 w-8 flex-none grid place-items-center rounded-lg border-2 text-mute-2 hover:border-hover">✕</button>
                    </div>
                  ) : (
                    <div key={t.id} className="group flex items-center gap-[11px] px-[18px] py-[11px] border-t border-3 hover:bg-surface-3 transition-colors">
                      <label className="flex items-center gap-[11px] flex-1 min-w-0 cursor-pointer">
                        <input type="checkbox" checked={t.status === 'Concluída'} onChange={e => toggleTarefa(t.id, e.target.checked)} className="w-4 h-4 accent-primary flex-none" />
                        <span className={cn('text-[12.5px] flex-1 min-w-0', t.status === 'Concluída' && 'line-through text-muted-foreground')}>{t.titulo}</span>
                      </label>
                      {t.prazo && <span className={cn('text-[11px] font-mono-hbs text-mute-2', t.prazo < new Date().toISOString().slice(0, 10) && t.status !== 'Concluída' && 'text-destructive')}>{new Date(t.prazo + 'T12:00:00').toLocaleDateString('pt-BR')}</span>}
                      <button onClick={() => iniciarEdicaoTarefa(t)} className="opacity-0 group-hover:opacity-100 transition-opacity text-mute-3 hover:text-foreground flex-none">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => removerTarefa(t.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-mute-3 hover:text-destructive flex-none">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                ))}
                <div className="flex gap-2 px-[18px] py-3 border-t border-3">
                  <Input value={novaTarefa} onChange={e => setNovaTarefa(e.target.value)} onKeyDown={e => e.key === 'Enter' && adicionarTarefa()} placeholder="Nova tarefa…" className="h-8 text-xs flex-1" />
                  <Input type="date" value={novaTarefaPrazo} onChange={e => setNovaTarefaPrazo(e.target.value)} className="h-8 text-xs w-[136px] font-mono-hbs" />
                  <button onClick={adicionarTarefa} className="h-8 w-8 flex-none grid place-items-center rounded-lg border-2 hover:border-hover transition-colors"><Plus className="w-3.5 h-3.5" /></button>
                </div>
                <div className="px-[18px] py-3 border-t border-3">
                  <div className="text-[10.5px] uppercase tracking-[.06em] text-mute-2 mb-1.5">Observações</div>
                  <Textarea
                    value={observacoesDraft}
                    onChange={e => setObservacoesDraft(e.target.value)}
                    onBlur={salvarObservacoes}
                    placeholder="Anotações livres sobre este trabalho…"
                    className="min-h-[70px] text-[12.5px]"
                  />
                </div>
              </section>
          </div>

          <div id="cartorio" className="scroll-mt-20 flex flex-col gap-5">
              {/* Cartório */}
              <section className="bg-card border border-border rounded-[14px] p-[17px_18px]">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <ScrollText className="w-4 h-4 text-mute-2" />
                    <span className="text-[13.5px] font-semibold">Cartório</span>
                  </div>
                  {temRegistro ? (
                    <Stepper stages={cartorioStages} />
                  ) : (
                    <button onClick={() => setProtocoloOpen(true)} className="h-8 px-3 bg-primary text-primary-foreground rounded-lg text-[12px] font-medium">
                      Iniciar registro em cartório
                    </button>
                  )}
                </div>

                {temRegistro && (
                  <div className="mt-4 pt-4 border-t border-3 flex flex-col gap-3.5">
                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-[11.5px] text-muted-foreground">
                      {registro?.oficio && <span>{registro.oficio}</span>}
                      {registro?.protocolo && <span>Protocolo <strong className="text-foreground font-medium font-mono-hbs">{registro.protocolo}</strong></span>}
                      {registro?.dataPrenotacao && (
                        <span className={cn(
                          prenotacaoDiasRestantes !== null && !registro.matricula && prenotacaoDiasRestantes < 0 && 'text-destructive',
                          prenotacaoDiasRestantes !== null && !registro.matricula && prenotacaoDiasRestantes >= 0 && prenotacaoDiasRestantes <= 5 && 'text-warning'
                        )}>
                          Prenotação {new Date(registro.dataPrenotacao + 'T12:00:00').toLocaleDateString('pt-BR')}
                          {prenotacaoDiasRestantes !== null && !registro.matricula && (
                            prenotacaoDiasRestantes < 0 ? ` · vencida há ${Math.abs(prenotacaoDiasRestantes)}d` : ` · vence em ${prenotacaoDiasRestantes}d`
                          )}
                          {limiteAtualPrenotacao && !registro.matricula && ` (limite ${dataBR(limiteAtualPrenotacao)})`}
                        </span>
                      )}
                      {registro?.matricula && (
                        <span>Matrícula <strong className="text-foreground font-medium font-mono-hbs">{registro.matricula}</strong>{registro.matriculaEmitidaEm && ` · emitida ${new Date(registro.matriculaEmitidaEm + 'T12:00:00').toLocaleDateString('pt-BR')}`}</span>
                      )}
                    </div>

                    {(registro?.prorrogacoes?.length ?? 0) > 0 && (
                      <div className="text-[11px] text-mute-2 -mt-1.5 flex flex-col gap-0.5">
                        {registro!.prorrogacoes!.slice(-3).map(p => (
                          <span key={p.id}>Prenotação prorrogada: {dataBR(p.de)} → <strong className="text-foreground font-medium">{dataBR(p.ate)}</strong>{p.motivo ? ` · ${p.motivo}` : ''}</span>
                        ))}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="text-[11px] uppercase tracking-[.07em] text-mute-2">Exigências</div>
                        <button onClick={() => setExigenciaOpen(true)} className="text-[11.5px] font-medium text-accent flex items-center gap-1">
                          <Plus className="w-3.5 h-3.5" /> Registrar exigência
                        </button>
                      </div>
                      {exigenciasAbertas.length === 0 ? (
                        <div className="text-[11.5px] text-muted-foreground">Nenhuma exigência em aberto.</div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {exigenciasAbertas.map(e => {
                            const vencida = e.prazo && e.prazo < hoje;
                            return (
                              <div key={e.id} className="flex items-center gap-2.5 bg-warning-soft rounded-lg px-3 py-2">
                                <ShieldAlert className={cn('w-3.5 h-3.5 flex-none', vencida ? 'text-destructive' : 'text-warning')} />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12px] leading-tight">{e.descricao}</div>
                                  {e.prazo && (
                                    <div className={cn('text-[10.5px] font-mono-hbs mt-0.5 flex items-center gap-2', vencida ? 'text-destructive' : 'text-mute-2')}>
                                      <span>prazo {new Date(e.prazo + 'T12:00:00').toLocaleDateString('pt-BR')}{(e.prorrogacoes?.length ?? 0) > 0 && ` · prorrogado ${e.prorrogacoes!.length}×`}</span>
                                      <button onClick={() => abrirProrrogacao({ tipo: 'exigencia', id: e.id })} className="font-sans text-[10.5px] font-medium text-accent hover:underline">Prorrogar</button>
                                    </div>
                                  )}
                                </div>
                                <button onClick={() => resolverExigencia(e.id, 'Cumprida')} className="h-7 px-2.5 rounded-lg bg-success text-white text-[11px] font-medium flex-none whitespace-nowrap">Cumprida</button>
                                <button onClick={() => resolverExigencia(e.id, 'Dispensada')} className="h-7 px-2.5 rounded-lg border-2 text-[11px] font-medium flex-none whitespace-nowrap">Dispensar</button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {!registro?.matricula && (cartorioIdx === 3 || !!registro?.dataPrenotacao) && (
                      <div className="self-start flex flex-wrap gap-2">
                        {cartorioIdx === 3 && (
                          <button onClick={() => setMatriculaOpen(true)} className="h-8 px-3 bg-primary text-primary-foreground rounded-lg text-[12px] font-medium">
                            Registrar matrícula
                          </button>
                        )}
                        {registro?.dataPrenotacao && (
                          <button onClick={() => abrirProrrogacao({ tipo: 'prenotacao' })} className="h-8 px-3 border-2 rounded-lg text-[12px] font-medium hover:border-hover transition-colors">
                            Prorrogar prenotação
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
          </div>
        </div>

        <div className="flex flex-col gap-5 min-w-0">
          <div id="valores" className="scroll-mt-20 flex flex-col gap-5">
              {/* Financeiro */}
              <section className="bg-card border border-border rounded-[14px] p-[17px_18px]">
                <div className="text-[13.5px] font-semibold">Financeiro do trabalho</div>

                <div className="flex gap-[14px] mt-3.5 flex-wrap items-start">
                  <div className="px-[8px] sm:px-[14px] py-[11px]">
                    <div className="text-[10.5px] uppercase tracking-[.07em] text-mute-2">Contratado</div>
                    {editandoContratado ? (
                      <div className="flex items-center gap-1.5 mt-1">
                        <Input
                          type="number"
                          autoFocus
                          value={contratadoInput}
                          onChange={e => setContratadoInput(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && salvarContratado()}
                          className="h-8 w-28 text-[15px] font-mono-hbs px-2"
                        />
                        <button onClick={salvarContratado} className="h-7 w-7 grid place-items-center rounded-lg bg-primary text-primary-foreground flex-none"><Check className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <button onClick={() => { setContratadoInput(String(fin.contratado || '')); setEditandoContratado(true); }} className="font-mono-hbs text-[18px] mt-1 hover:text-accent transition-colors flex items-center gap-1.5 group">
                        {fmt(fin.contratado)}
                        <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                      </button>
                    )}
                  </div>
                  <KpiCard label="Recebido" value={fmt(fin.recebido)} tone="success" size="compact" className="min-w-[110px]" />
                  <KpiCard label="A receber" value={fmt(fin.aReceber)} tone={fin.aReceber > 0 ? 'destructive' : 'default'} size="compact" className="min-w-[110px]" />
                  <KpiCard label="Lucro líquido até agora" value={fmt(fin.resultadoRealizado)} size="compact" className="min-w-[110px]" />
                  <KpiCard label="Lucro líquido previsto" value={fmt(fin.resultadoPrevisto)} tone="accent" size="compact" className="min-w-[110px]" />
                </div>
                <div className="text-[11px] text-mute-2 mt-1.5">Já descontando repasses a parceiros — é o que efetivamente fica com a HBS neste trabalho.</div>

                {fin.semParcelaRegistrada > 0 && (
                  <div className="flex items-center justify-between gap-3 bg-warning-soft text-warning rounded-lg px-3 py-2.5 mt-3 text-[12px]">
                    <span>{fmt(fin.semParcelaRegistrada)} do valor contratado ainda não tem parcela registrada como a receber.</span>
                    <button onClick={() => { setRecebimentoValorInicial(fin.semParcelaRegistrada); setRecebimentoOpen(true); }} className="h-7 px-2.5 rounded-lg bg-warning text-white text-[11px] font-medium flex-none whitespace-nowrap">Registrar como a receber</button>
                  </div>
                )}

                {(fin.repassado > 0 || fin.repasseAPagar > 0 || fin.proximoVencimento || fin.atrasado > 0) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground mt-3 pt-3 border-t border-3">
                    {(fin.repassado > 0 || fin.repasseAPagar > 0) && <span>Repassado a parceiros: <strong className="text-foreground font-medium">{fmt(fin.repassado)}</strong>{fin.repasseAPagar > 0 && ` (+ ${fmt(fin.repasseAPagar)} previsto)`}</span>}
                    {fin.proximoVencimento && <span>Próximo vencimento: <strong className="text-foreground font-medium">{fmt(fin.proximoVencimento.valor)} em {new Date(fin.proximoVencimento.data + 'T12:00:00').toLocaleDateString('pt-BR')}</strong></span>}
                    {fin.atrasado > 0 && <span className="text-destructive">{fmt(fin.atrasado)} em atraso</span>}
                  </div>
                )}
                {contrato && (
                  <div className="text-[11.5px] text-mute-2 mt-2">Origem: contrato {contrato.codigo}{contrato.assinadoEm ? ` · assinado em ${new Date(contrato.assinadoEm).toLocaleDateString('pt-BR')}` : ''}</div>
                )}

                <div className="mt-4 pt-4 border-t border-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[11px] uppercase tracking-[.07em] text-mute-2">Lançamentos</div>
                    <div className="flex items-center gap-3">
                      {!novoLancamentoAberto && (
                        <button onClick={() => setNovoLancamentoAberto(true)} className="text-[11.5px] font-medium text-accent flex items-center gap-1">
                          <Plus className="w-3.5 h-3.5" /> Adicionar
                        </button>
                      )}
                    </div>
                  </div>

                  {novoLancamentoAberto && (
                    <div className="bg-surface-2 border border-3 rounded-lg p-3 mb-3 space-y-2.5">
                      <div className="flex bg-card border-2 rounded-lg overflow-hidden w-fit">
                        <button onClick={() => setNovoTipo('Receita')} className={cn('px-3 py-1.5 text-[11.5px] font-medium', novoTipo === 'Receita' ? 'bg-success text-white' : 'text-muted-foreground')}>Receita</button>
                        <button onClick={() => setNovoTipo('Despesa')} className={cn('px-3 py-1.5 text-[11.5px] font-medium', novoTipo === 'Despesa' ? 'bg-warning text-white' : 'text-muted-foreground')}>Despesa</button>
                      </div>
                      <div className="grid gap-2" style={{ gridTemplateColumns: '2fr 1fr 1fr' }}>
                        <Input value={novaDescricao} onChange={e => setNovaDescricao(e.target.value)} placeholder="Descrição (ex: Parcela 2)" className="h-8 text-xs" autoFocus />
                        <Input type="number" value={novoValor} onChange={e => setNovoValor(e.target.value)} placeholder="Valor" className="h-8 text-xs" />
                        <Input type="date" value={novaData} onChange={e => setNovaData(e.target.value)} className="h-8 text-xs" />
                      </div>
                      {novoTipo === 'Despesa' && /repasse/i.test(novaDescricao) && (
                        <div className="text-[11px] text-warning bg-warning-soft rounded-lg px-2.5 py-2">
                          Isso parece um repasse a parceiro. Se lançar aqui, ele <strong>não</strong> é descontado do lucro líquido — use{' '}
                          <button type="button" onClick={() => { setNovoLancamentoAberto(false); setRepasseOpen(true); }} className="underline font-medium">Repasse a um parceiro</button> abaixo.
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-[11.5px] text-mute-2 cursor-pointer">
                          <input type="checkbox" checked={novoJaAconteceu} onChange={e => setNovoJaAconteceu(e.target.checked)} className="w-3.5 h-3.5 accent-primary" />
                          {novoTipo === 'Receita' ? 'Já recebi' : 'Já paguei'}
                        </label>
                        <div className="flex gap-2">
                          <button onClick={() => setNovoLancamentoAberto(false)} className="h-7 px-2.5 rounded-lg text-[11.5px] text-muted-foreground">Cancelar</button>
                          <button onClick={adicionarLancamentoRapido} className="h-7 px-3 bg-primary text-primary-foreground rounded-lg text-[11.5px] font-medium">Adicionar</button>
                        </div>
                      </div>
                      <div className="flex gap-3 pt-1 border-t border-3">
                        <button onClick={() => { setNovoLancamentoAberto(false); setRecebimentoValorInicial(undefined); setRecebimentoOpen(true); }} className="text-[10.5px] text-mute-2 hover:text-accent underline">Receita parcelada em várias vezes</button>
                        <button onClick={() => { setNovoLancamentoAberto(false); setRepasseOpen(true); }} className="text-[10.5px] text-mute-2 hover:text-accent underline">Repasse a um parceiro</button>
                      </div>
                    </div>
                  )}

                  {lancamentosDiretos.length === 0 && repassesPorParceiro.length === 0 && !novoLancamentoAberto ? (
                    <div className="text-xs text-muted-foreground py-2">Nenhum lançamento ainda.</div>
                  ) : (
                    <>
                      {lancamentosDiretos.map(t => linhaLancamento(t))}
                      {repassesPorParceiro.map(grupo => {
                        const aberto = repasseGrupoAberto === grupo.partnerId;
                        const resumo = grupo.valorPago > 0 && grupo.valorPendente > 0
                          ? `${fmt(grupo.valorPago)} pago + ${fmt(grupo.valorPendente)} previsto`
                          : `${grupo.itens.length} parcela${grupo.itens.length > 1 ? 's' : ''} ${grupo.valorPendente > 0 ? 'prevista' : 'paga'}${grupo.itens.length > 1 ? 's' : ''}`;
                        return (
                          <div key={grupo.partnerId} className="border-t border-3">
                            <button onClick={() => setRepasseGrupoAberto(aberto ? null : grupo.partnerId)} className="w-full flex items-center gap-2.5 py-2 text-left hover:bg-surface-3 transition-colors -mx-1 px-1 rounded-md">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[12.5px] font-medium truncate">{grupo.partnerNome}</span>
                                  <span className="text-[9px] px-1.5 py-[1px] rounded-[4px] bg-accent-soft text-accent font-medium uppercase tracking-wide flex-none">🤝 Repasse</span>
                                </div>
                                <div className="text-[10.5px] text-mute-3">{resumo}</div>
                              </div>
                              <span className="font-mono-hbs text-[12.5px] text-warning">{fmt(grupo.valorTotal)}</span>
                              <ChevronDown className={cn('w-3.5 h-3.5 text-mute-3 flex-none transition-transform', aberto && 'rotate-180')} />
                            </button>
                            {aberto && (
                              <div className="pl-3 ml-1 border-l-2 border-3 mb-2">
                                {grupo.itens.map(t => linhaLancamento(t))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </section>
          </div>

          <div id="linha-do-tempo" className="scroll-mt-20">
              <section className="bg-card border border-border rounded-[14px] p-[17px_18px]">
                <div className="text-[13.5px] font-semibold mb-3.5">Linha do tempo</div>
                {historico.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum evento registrado ainda.</p>
                ) : (
                  historico.map((h, i) => (
                    <div key={h.id} className="flex gap-3">
                      <div className="flex flex-col items-center flex-none">
                        <span className="w-[7px] h-[7px] rounded-full bg-border-hover mt-[5px]" />
                        {i < historico.length - 1 && <span className="flex-1 w-px bg-border" />}
                      </div>
                      <div className="pb-[15px] min-w-0">
                        <div className="text-[12.5px] leading-[1.4]">{h.texto} <span className="text-mute-3">· {NOME_MODULO[h.modulo] || h.modulo}</span></div>
                        <div className="text-[10.5px] text-mute-3 font-mono-hbs mt-[3px]">{new Date(h.createdAt).toLocaleDateString('pt-BR')}</div>
                      </div>
                    </div>
                  ))
                )}
              </section>
          </div>
        </div>
      </div>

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

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir trabalho</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{trabalho.objeto}"? Isso remove o trabalho, suas tarefas e os documentos vinculados. Os lançamentos financeiros deste trabalho também são removidos. Esta ação não pode ser desfeita.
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
            <AlertDialogTitle>Excluir lançamento</AlertDialogTitle>
            <AlertDialogDescription>
              Excluir o lançamento "{lancamentoParaExcluir?.descricao}"? Esta ação não pode ser desfeita.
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
