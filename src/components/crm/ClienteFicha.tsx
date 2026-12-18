import { useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';
import { nomeDaEmpresa } from '@/lib/empresa';
import { useNavigate } from 'react-router-dom';
import { useShell } from '@/hooks/use-shell';
import { Plus, ExternalLink, ArrowRight, Trash2, MessageCircle, Camera, X, Check, Phone, Pencil, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { AnchorNav, type Ancora } from '@/components/hbs/AnchorNav';
import { toneDe } from '@/lib/statusTone';
import { linhasTrabalhos } from '@/lib/trabalhos/situacao';
import {
  getClients, getProcesses, getDocuments, getPropostas, getContratos, getHistorico, deleteClient, getCompanyConfig,
  getTasks, addTask, updateTask, deleteTask, addTransaction, registrarEvento, updateClient,
  getParticipantes, addParticipante, removeParticipante, getPessoa,
} from '@/lib/storage';
import { computeClientFinancials, computeTrabalhoFinancials } from '@/lib/financials';
import { formatBRL } from '@/lib/comercial/precificacao';
import { montarMensagemBoasVindas, montarMensagemLembreteVencimento, linkWhatsApp } from '@/lib/mensagens';
import { comprimirFoto } from '@/lib/clientes/foto';
import { ClientForm } from '@/components/ClientForm';
import { ParticipantesEditor } from '@/components/crm/ParticipantesEditor';
import { ProprietariosEditor } from '@/components/crm/ProprietariosEditor';
import { donosEmEdicao, removerDono, salvarDono } from '@/lib/clientes/proprietarios';
import { ehPapelDeDono, enderecoEmTexto } from '@/lib/producao/proprietarios';
import { PropostaDetailDialog } from '@/components/comercial/PropostaDetailDialog';
import { NovoRepasseDialog } from '@/components/trabalhos/NovoRepasseDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';

function initials(nome: string) {
  const parts = nome.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
}

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface Props {
  clienteId: string;
  /** Chamado antes de qualquer navegação que leve pra fora da ficha (abrir um trabalho, ir pro
   *  Fluxo de Caixa) — a página cheia (`ClienteDetailPage`) não precisa disso (a navegação já troca
   *  de tela sozinha); o painel lateral do Hub usa isto pra se fechar antes de navegar. */
  onLeave?: () => void;
  /** "← Clientes" só faz sentido na página cheia — o painel lateral já tem o X do próprio Sheet. */
  showBackLink?: boolean;
}

/** Ficha completa do cliente — identificação, KPIs, financeiro (com lançamento avulso inline),
 *  trabalhos, tarefas (com adição inline), comercial, documentos e histórico. Extraída de
 *  `src/pages/ClienteDetailPage.tsx` (HBS 2.0) pra ser reaproveitada tanto na rota /clientes/:id
 *  quanto no painel lateral do novo Hub de Clientes — mesmas queries, mesmos diálogos, nenhuma
 *  funcionalidade perdida na extração. */
export function ClienteFicha({ clienteId, onLeave, showBackLink = false }: Props) {
  const navigate = useNavigate();
  const shell = useShell();
  const [editOpen, setEditOpen] = useState(false);
  const [localKey, setLocalKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [propostaAberta, setPropostaAberta] = useState<string | null>(null);
  const [boasVindasOpen, setBoasVindasOpen] = useState(false);
  const [mensagemBoasVindas, setMensagemBoasVindas] = useState('');
  const [novaTarefa, setNovaTarefa] = useState('');
  const [novaTarefaPrazo, setNovaTarefaPrazo] = useState('');
  const [novoLancamentoAberto, setNovoLancamentoAberto] = useState(false);
  const [novoTipo, setNovoTipo] = useState<'Receita' | 'Despesa'>('Receita');
  const [novaDescricao, setNovaDescricao] = useState('');
  const [novoValor, setNovoValor] = useState('');
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [novoJaAconteceu, setNovoJaAconteceu] = useState(false);
  const [novoTrabalhoId, setNovoTrabalhoId] = useState('');
  const [repasseOpen, setRepasseOpen] = useState(false);
  const [fotoEnviando, setFotoEnviando] = useState(false);
  const [contatoOpen, setContatoOpen] = useState(false);
  const [contatoTexto, setContatoTexto] = useState('');
  const [maisValores, setMaisValores] = useState(false);
  const [docsCompletos, setDocsCompletos] = useState(false);

  const { client, processes, financials, txs, documents, propostas, contratos, eventos, trabalhoPendente, tasks, participantes, linhasDoCliente } = useMemo(() => {
    void shell.refreshKey;
    void localKey;
    const clients = getClients();
    const client = clients.find(c => c.id === clienteId) || null;
    const processes = getProcesses().filter(p => p.clienteId === clienteId);
    const txs = shell.allTransactions
      .filter(t => t.clienteId === clienteId)
      .sort((a, b) => b.data.localeCompare(a.data));
    const financials = clienteId ? computeClientFinancials(clienteId, shell.allTransactions, getProcesses()) : null;
    const documents = getDocuments().filter(d => d.clienteId === clienteId || processes.some(p => p.id === d.processId));
    const propostas = clienteId ? getPropostas().filter(p => p.clienteId === clienteId) : [];
    const contratos = clienteId ? getContratos().filter(c => c.clienteId === clienteId) : [];
    const eventos = clienteId ? getHistorico({ clienteId }) : [];
    const tasks = clienteId ? getTasks().filter(t => t.clienteId === clienteId).sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999')) : [];
    const participantes = getParticipantes('cliente', clienteId).map(p => ({ participante: p, nome: getPessoa(p.pessoaId)?.nome || 'Pessoa' }));

    // Trabalho com a pendência mais urgente deste cliente — pra ir direto lá da caixa de
    // Financeiro em vez de precisar achar na lista de Trabalhos (é lá que se edita o valor).
    const trabalhoPendente = processes
      .map(p => ({ p, fin: computeTrabalhoFinancials(p, shell.allTransactions) }))
      .filter(x => x.fin.atrasado > 0 || x.fin.aReceber > 0)
      .sort((a, b) => (b.fin.atrasado - a.fin.atrasado) || (b.fin.aReceber - a.fin.aReceber))[0] || null;

    const linhasDoCliente = client ? linhasTrabalhos({
      hoje: new Date().toISOString().slice(0, 10), processes, clients: [client], documentos: getDocuments(),
      transacoes: shell.allTransactions, tarefas: getTasks(), eventos: getHistorico(),
    }) : [];

    return { client, processes, financials, txs, documents, propostas, contratos, eventos, trabalhoPendente, tasks, participantes, linhasDoCliente };
  }, [clienteId, shell.allTransactions, shell.refreshKey, localKey]);

  function irPara(to: string) {
    onLeave?.();
    navigate(to);
  }

  async function trocarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !client) return;
    setFotoEnviando(true);
    try {
      const dataUrl = await comprimirFoto(file);
      updateClient({ ...client, foto: dataUrl });
      toast.success('Foto atualizada.');
      setLocalKey(k => k + 1);
    } catch {
      toast.error('Não foi possível processar essa imagem.');
    } finally {
      setFotoEnviando(false);
    }
  }

  function removerFoto() {
    if (!client) return;
    updateClient({ ...client, foto: null });
    toast.success('Foto removida.');
    setLocalKey(k => k + 1);
  }

  if (!client) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        <p className="text-sm font-semibold">Cliente não encontrado</p>
        <button onClick={() => irPara('/clientes')} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-xs">Voltar para clientes</button>
      </div>
    );
  }

  const hasWhatsApp = client.telefone?.ddd && client.telefone?.numero;
  const linkWa = hasWhatsApp ? `https://wa.me/55${client.telefone!.ddd}${client.telefone!.numero}` : null;
  const desde = client.createdAt ? new Date(client.createdAt).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : '—';
  const pctFin = financials && financials.totalContratado > 0 ? Math.min(100, Math.round((financials.recebido / financials.totalContratado) * 100)) : 0;

  const txsAvulsos = txs.filter(t => !t.processId);
  const trabalhosDoCliente = processes.filter(p => !p.isArchived);
  // Saídas ainda não pagas (despesas e repasses a parceiros) — ficam separadas das cobranças.
  const aPagar = txs.filter(t => (t.tipo === 'A Pagar' || t.tipo === 'Saída') && t.status !== 'Concluído').sort((a, b) => a.data.localeCompare(b.data));
  const trabalhosAtivos = processes.filter(p => !p.isArchived && (p.etapa || 'Elaboração') !== 'Concluído').length;
  const podeExcluir = processes.length === 0 && txs.length === 0 && propostas.length === 0;

  function abrirBoasVindas() {
    const trabalhoRef = processes.find(p => !p.isArchived) || processes[0];
    const config = getCompanyConfig();
    const msg = montarMensagemBoasVindas({
      clienteNome: client!.nome,
      trabalhoObjeto: trabalhoRef?.objeto || 'o trabalho contratado',
      empresa: { nome: config.nomeFantasia || config.razaoSocial || nomeDaEmpresa(), telefone: config.telefone, email: config.email, endereco: config.endereco },
    });
    setMensagemBoasVindas(msg);
    setBoasVindasOpen(true);
  }

  function handleDeleteCliente() {
    deleteClient(client!.id);
    toast.success('Cliente excluído.');
    irPara('/clientes');
  }

  // Ações rápidas em contexto — mesmo padrão comprovado em TrabalhoDetailPage.tsx:
  // lançamento e tarefa direto na página do cliente, sem precisar abrir um trabalho
  // específico ou passar por /tarefas.
  function adicionarTarefa() {
    if (!novaTarefa.trim() || !client) return;
    addTask({
      id: crypto.randomUUID(), titulo: novaTarefa.trim(), status: 'Pendente', prioridade: 'Média', prazo: novaTarefaPrazo || undefined,
      clienteId: client.id, createdAt: Date.now(), updatedAt: Date.now(),
    });
    setNovaTarefa('');
    setNovaTarefaPrazo('');
    setLocalKey(k => k + 1);
  }

  function toggleTarefa(id: string, done: boolean) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    updateTask({ ...t, status: done ? 'Concluída' : 'Pendente', completedAt: done ? Date.now() : undefined });
    setLocalKey(k => k + 1);
  }

  function removerTarefa(id: string) {
    deleteTask(id);
    setLocalKey(k => k + 1);
  }

  function adicionarLancamentoRapido() {
    if (!client) return;
    if (!novaDescricao.trim()) { toast.error('Escreva uma descrição.'); return; }
    const valor = parseFloat(novoValor.replace(',', '.')) || 0;
    if (valor <= 0) { toast.error('Informe um valor.'); return; }
    const isIncome = novoTipo === 'Receita';
    const trabalho = processes.find(p => p.id === novoTrabalhoId);
    const jaAconteceu = novoJaAconteceu;
    addTransaction({
      id: crypto.randomUUID(),
      data: novaData,
      tipo: isIncome ? 'A Receber' : 'A Pagar',
      categoria: isIncome ? categoriaDoTrabalho(trabalho?.tipoTrabalho) : 'Custos operacionais',
      descricao: novaDescricao.trim(),
      valor,
      status: jaAconteceu ? 'Concluído' : 'Pendente',
      isRepasse: false,
      clienteId: client.id,
      processId: trabalho?.id,
    });
    registrarEvento({
      modulo: 'Financeiro',
      texto: `${isIncome ? 'Valor a receber' : 'Conta a pagar'} ${jaAconteceu ? 'registrada' : 'prevista'} — ${novaDescricao.trim()} — ${fmt(valor)}`,
      clienteId: client.id,
      trabalhoId: trabalho?.id,
    });
    toast.success('Registrado.');
    setNovaDescricao(''); setNovoValor(''); setNovaData(new Date().toISOString().slice(0, 10)); setNovoJaAconteceu(false);
    setNovoLancamentoAberto(false);
    shell.refresh();
  }

  // Eventos são a fonte principal (proposta/contrato/trabalho/pagamento já vêm daqui).
  // Lançamentos concluídos antes de existir o registro de eventos entram como fallback,
  // só nas datas em que não há evento nenhum, pra não duplicar pagamentos recentes.
  const primeiroEvento = eventos.length > 0 ? Math.min(...eventos.map(e => e.createdAt)) : Date.now();
  const historico = [
    ...eventos.map(e => ({ key: e.id, texto: e.texto, ts: e.createdAt, modulo: e.modulo as string })),
    ...txs.filter(t => t.status === 'Concluído' && new Date(t.data + 'T12:00:00').getTime() < primeiroEvento).map(t => ({
      key: t.id,
      texto: `${t.tipo === 'Entrada' || t.tipo === 'A Receber' ? 'Recebido' : 'Pago'} — ${t.descricao} — ${fmt(t.valor)}`,
      ts: new Date(t.data + 'T12:00:00').getTime(),
      modulo: 'Financeiro',
    })),
  ].sort((a, b) => b.ts - a.ts).slice(0, 12);

  // ---------- HBS v2: ficha do cliente no layout do molde (docs/design/ClienteFicha.dc.html)
  const hoje = new Date().toISOString().slice(0, 10);
  const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
  const quando = (ms: number) => { const d = new Date(ms).toISOString().slice(0, 10); return d === hoje ? `Hoje ${new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : dataCurta(d); };
  const urgente = linhasDoCliente.find(l => l.situacao.chave !== 'concluido');
  const abertas = txs.filter(t => (t.tipo === 'A Receber' || t.tipo === 'Entrada') && !t.isRepasse && t.status !== 'Concluído').sort((a, b) => a.data.localeCompare(b.data));
  const proximaCobranca = abertas[0];
  const emAtraso = abertas.filter(t => t.data < hoje);
  const propostaEmAberto = propostas.find(p => p.status === 'Enviada' || p.status === 'Em aprovação');
  const comunicacao = eventos.filter(e => /contato|lembrete|whatsapp|boas-vindas|cobran/i.test(e.texto)).slice(0, 6);
  const cidadeUf = [client.endereco?.cidade, client.endereco?.estado].filter(Boolean).join('/');
  const arquivados = processes.filter(p => p.isArchived);
  const q = client.qualificacao;

  const fraseProximo = (() => {
    const partes: string[] = [];
    if (urgente) partes.push(`${urgente.proximo.rotulo} em ${urgente.trabalho.tipoTrabalho || urgente.trabalho.objeto} (${urgente.situacao.texto.toLowerCase()}).`);
    else if (propostaEmAberto) partes.push(`Proposta ${propostaEmAberto.codigo} aguardando retorno do cliente.`);
    if (emAtraso.length > 0) partes.push(`${fmt(emAtraso.reduce((s, t) => s + t.valor, 0))} em atraso.`);
    else if (proximaCobranca) partes.push(`A parcela de ${fmt(proximaCobranca.valor)} vence em ${dataCurta(proximaCobranca.data)}.`);
    return partes.join(' ');
  })();

  function enviarLembreteCobranca() {
    if (!client || abertas.length === 0) return;
    if (!client.telefone?.ddd || !client.telefone?.numero) { toast.error('Este cliente não tem WhatsApp cadastrado.'); return; }
    const itens = (emAtraso.length > 0 ? emAtraso : [abertas[0]]).map(t => ({ descricao: t.descricao, valor: t.valor, data: t.data, trabalho: processes.find(p => p.id === t.processId)?.objeto }));
    window.open(linkWhatsApp(client.telefone.ddd, client.telefone.numero, montarMensagemLembreteVencimento({ clienteNome: client.nome, itens })), '_blank', 'noreferrer');
    const jaHoje = (client.lembretesCobranca || []).some(ts => new Date(ts).toISOString().slice(0, 10) === hoje);
    if (!jaHoje) updateClient({ ...client, lembretesCobranca: [...(client.lembretesCobranca || []), Date.now()] });
    registrarEvento({ modulo: 'Financeiro', texto: `Lembrete de cobrança enviado por WhatsApp`, clienteId: client.id });
    setLocalKey(k => k + 1);
  }

  function salvarContato() {
    if (!client) return;
    if (!contatoTexto.trim()) { toast.error('Escreva o que foi conversado.'); return; }
    registrarEvento({ modulo: 'Clientes', texto: `Contato: ${contatoTexto.trim()}`, clienteId: client.id });
    toast.success('Contato registrado.');
    setContatoOpen(false);
    setContatoTexto('');
    setLocalKey(k => k + 1);
  }

  function abrirDocumento(d: (typeof documents)[number]) {
    if (d.tipoTecnico && d.processId) irPara(`/producao/${d.processId}/${d.tipoTecnico}`);
    else if (d.link) window.open(d.link, '_blank', 'noreferrer');
    else if (d.processId) irPara(`/trabalhos/${d.processId}?aba=documentos`);
  }

  const ancoras: Ancora[] = [
    { id: 'trabalhos', label: 'Trabalhos' },
    { id: 'documentos', label: 'Documentos' },
    { id: 'valores', label: 'Valores e cobranças' },
    { id: 'comunicacao', label: 'Comunicação' },
    { id: 'dados', label: 'Dados cadastrais' },
    { id: 'historico', label: 'Histórico' },
  ];
  const cartao = 'bg-card border border-border rounded-[14px]';
  const kv = 'flex justify-between gap-4 py-[11px] border-t border-divider text-[14px]';

  return (
    <div className="max-w-[1160px] w-full mx-auto flex flex-col gap-5 pt-2 pb-14 animate-hbs-in">
      <header className="flex flex-wrap items-center gap-4">
        <div className="relative w-14 h-14 flex-none group">
          {client.foto ? (
            <img src={client.foto} alt={client.nome} className="w-14 h-14 rounded-full object-cover" />
          ) : (
            <span className="w-14 h-14 flex rounded-full bg-accent-soft text-action items-center justify-center text-[18px] font-bold">{initials(client.nome)}</span>
          )}
          <label title="Trocar foto" className={cn('absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity grid place-items-center cursor-pointer', fotoEnviando && 'opacity-100')}>
            <input type="file" accept="image/*" className="sr-only" onChange={trocarFoto} disabled={fotoEnviando} aria-label="Trocar foto do cliente" />
            {fotoEnviando ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Camera className="w-4 h-4 text-white" />}
          </label>
          {client.foto && !fotoEnviando && (
            <button onClick={removerFoto} title="Remover foto" aria-label="Remover foto" className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-1.5">
          <span className={ROTULO_CABECALHO}>
            {showBackLink || !onLeave ? <button onClick={() => irPara('/clientes')} className="uppercase hover:text-foreground">Clientes</button> : 'Clientes'} / ficha
          </span>
          <h1 className={TITULO_CABECALHO}>{client.nome}</h1>
          <span className="text-[14px] text-muted-foreground">
            {[client.tipo || 'Pessoa física', cidadeUf, client.createdAt ? `cliente desde ${desde}` : null, trabalhosAtivos > 0 ? `${trabalhosAtivos} ${trabalhosAtivos === 1 ? 'trabalho ativo' : 'trabalhos ativos'}` : 'nenhum trabalho ativo'].filter(Boolean).join(' · ')}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasWhatsApp && <Botao onClick={() => window.open(linkWa!, "_blank", "noreferrer")}><MessageCircle className="w-4 h-4" /> WhatsApp</Botao>}
          {hasWhatsApp && <Botao onClick={() => { window.location.href = `tel:+55${client.telefone!.ddd}${client.telefone!.numero}`; }}><Phone className="w-4 h-4" /> Ligar</Botao>}
          <Botao onClick={() => { onLeave?.(); shell.openNovoTrabalho({ clienteId: client.id }); }}><Plus className="w-4 h-4" /> Novo trabalho</Botao>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Botao aria-label="Mais ações" title="Mais ações" className="w-10 px-0"><MoreHorizontal className="w-4 h-4" /></Botao>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {hasWhatsApp && <DropdownMenuItem onClick={abrirBoasVindas} className="gap-2"><MessageCircle className="w-3.5 h-3.5" /> Enviar boas-vindas</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => setEditOpen(true)} className="gap-2"><Pencil className="w-3.5 h-3.5" /> Editar cadastro</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => podeExcluir ? setDeleteOpen(true) : toast.error('Este cliente tem trabalhos, propostas ou valores no financeiro vinculados. Remova-os primeiro.')}
                className="gap-2 text-destructive focus:text-destructive"
              ><Trash2 className="w-3.5 h-3.5" /> Excluir cliente</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {fraseProximo && (
        <section className="rounded-[14px] grade-escura text-white px-5 py-[18px] flex flex-wrap items-center gap-4">
          <div className="flex-[1_1_360px] flex flex-col gap-1.5">
            <span className="font-mono-hbs text-[11px] uppercase tracking-[.12em] text-brand">Próximo passo com este cliente</span>
            <span className="font-display text-[18px] font-bold leading-snug">{fraseProximo}</span>
          </div>
          {urgente
            ? <Botao variante="claro" onClick={() => irPara(`/trabalhos/${urgente.trabalho.id}`)}>Abrir trabalho</Botao>
            : propostaEmAberto ? <Botao variante="claro" onClick={() => setPropostaAberta(propostaEmAberto.id)}>Ver proposta</Botao>
            : proximaCobranca ? <Botao variante="claro" onClick={() => shell.openCompleteTransaction(proximaCobranca)}>Registrar pagamento</Botao> : null}
        </section>
      )}

      <AnchorNav itens={ancoras} />

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex-[2_1_560px] min-w-0 flex flex-col gap-5">
          {/* Trabalhos */}
          <section id="trabalhos" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="text-[17px] font-bold">Trabalhos</h2>
              <button onClick={() => { onLeave?.(); shell.openNovoTrabalho({ clienteId: client.id }); }} className="text-[14px] font-semibold text-blue hover:text-blue-hover">+ Novo trabalho</button>
            </div>
            {linhasDoCliente.length === 0 && arquivados.length === 0 ? (
              <div className="border-t border-divider"><EmptyState texto="Nenhum trabalho deste cliente ainda." acao={<Botao pequeno onClick={() => { onLeave?.(); shell.openNovoTrabalho({ clienteId: client.id }); }}>Novo trabalho</Botao>} /></div>
            ) : (
              <>
                {linhasDoCliente.map(l => {
                  const feito = l.situacao.chave === 'concluido';
                  return (
                    <div key={l.trabalho.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                      <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-[3px]">
                        <button onClick={() => irPara(`/trabalhos/${l.trabalho.id}`)} className="text-left text-[15px] font-semibold text-foreground hover:text-blue truncate">{l.trabalho.tipoTrabalho || l.trabalho.objeto}</button>
                        <span className="text-[13px] text-muted-foreground truncate">{[l.trabalho.tipoTrabalho ? l.trabalho.objeto : null, feito ? 'concluído' : `etapa ${l.etapaTexto}`].filter(Boolean).join(' · ')}</span>
                      </div>
                      <StatusChip tone={l.situacao.tone}>{l.situacao.texto}</StatusChip>
                      <Botao pequeno onClick={() => irPara(`/trabalhos/${l.trabalho.id}`)}>{feito ? 'Ver' : 'Abrir'}</Botao>
                    </div>
                  );
                })}
                {arquivados.map(p => (
                  <div key={p.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider opacity-70">
                    <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-[3px]">
                      <span className="text-[15px] font-semibold truncate">{p.tipoTrabalho || p.objeto}</span>
                      <span className="text-[13px] text-muted-foreground truncate">{p.objeto}</span>
                    </div>
                    <StatusChip tone="gray">Arquivado</StatusChip>
                    <Botao pequeno onClick={() => irPara(`/trabalhos/${p.id}`)}>Ver</Botao>
                  </div>
                ))}
              </>
            )}
          </section>

          {/* Documentos */}
          <section id="documentos" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="text-[17px] font-bold">Documentos</h2>
              <span className="text-[13px] text-muted-foreground">Gerados dentro de cada trabalho</span>
            </div>
            {documents.length === 0 && processes.every(p => !p.driveLink) && <p className="px-5 py-3.5 border-t border-divider text-[14px] text-muted-foreground">Nenhum documento ainda. Eles são gerados dentro de cada trabalho.</p>}
            {[...documents].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, docsCompletos ? undefined : 6).map(d => {
              const trab = processes.find(p => p.id === d.processId);
              return (
                <div key={d.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-[3px]">
                    <span className="text-[15px] font-semibold truncate">{d.nome}</span>
                    <span className="text-[13px] text-muted-foreground truncate">{[trab?.objeto, d.versao ? `versão ${d.versao}` : null, `atualizado ${new Date(d.updatedAt).toLocaleDateString('pt-BR')}`].filter(Boolean).join(' · ')}</span>
                  </div>
                  <StatusChip tone={toneDe('documento', d.situacao)}>{d.situacao}</StatusChip>
                  {(d.tipoTecnico || d.link || d.processId) && <Botao pequeno onClick={() => abrirDocumento(d)}>Abrir</Botao>}
                </div>
              );
            })}
            {documents.length > 6 && (
              <div className="px-5 py-3 border-t border-divider"><button onClick={() => setDocsCompletos(v => !v)} className="text-[14px] font-semibold text-blue hover:text-blue-hover">{docsCompletos ? 'Mostrar menos' : `Ver todos (${documents.length})`}</button></div>
            )}
            {processes.filter(p => p.driveLink).map(p => (
              <a key={p.id} href={p.driveLink} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-5 py-3 border-t border-divider text-[14px] hover:bg-bg-header">
                <ExternalLink className="w-4 h-4 text-blue flex-none" />
                <span className="min-w-0 truncate">Pasta do trabalho · {p.objeto || 'link externo'}</span>
              </a>
            ))}
          </section>

          {/* Comunicação */}
          <section id="comunicacao" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="text-[17px] font-bold">Comunicação</h2>
              <Botao pequeno onClick={() => { setContatoTexto(''); setContatoOpen(true); }}>Registrar contato</Botao>
            </div>
            {comunicacao.length === 0 ? (
              <p className="px-5 py-3.5 border-t border-divider text-[14px] text-muted-foreground">Nenhum contato registrado. Registre ligações e conversas para lembrar o que foi combinado.</p>
            ) : comunicacao.map(e => (
              <div key={e.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-5 py-[13px] border-t border-divider">
                <StatusChip tone={/whatsapp|lembrete|boas-vindas/i.test(e.texto) ? 'green' : 'gray'}>{/whatsapp|lembrete|boas-vindas/i.test(e.texto) ? 'WhatsApp' : 'Contato'}</StatusChip>
                <span className="flex-[1_1_240px] min-w-0 text-[14px]">{e.texto.replace(/^Contato( sobre a proposta)?: /, '')}</span>
                <span className="text-[13px] text-muted-foreground font-mono-hbs">{quando(e.createdAt)}</span>
              </div>
            ))}
          </section>

          {/* Tarefas do cliente (fora de trabalho) */}
          <section id="tarefas" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
            <div className="px-5 py-4"><h2 className="text-[17px] font-bold">Tarefas</h2></div>
            {tasks.length === 0 && <p className="px-5 py-3.5 border-t border-divider text-[14px] text-muted-foreground">Nenhuma tarefa deste cliente.</p>}
            {tasks.map(t => {
              const feita = t.status === 'Concluída';
              const atrasada = !feita && !!t.prazo && t.prazo < hoje;
              return (
                <div key={t.id} className="group flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <button type="button" onClick={() => toggleTarefa(t.id, !feita)} aria-label={feita ? `Reabrir ${t.titulo}` : `Concluir ${t.titulo}`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue">
                    {feita
                      ? <span className="w-[22px] h-[22px] rounded-full bg-ok text-white grid place-items-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>
                      : <span className={cn('block w-[22px] h-[22px] rounded-full border-2 bg-white', atrasada ? 'border-late' : 'border-warn-bar')} />}
                  </button>
                  <span className={cn('flex-[1_1_240px] min-w-0 text-[15px]', feita ? 'line-through text-muted-foreground' : 'font-semibold')}>{t.titulo}</span>
                  {t.prazo && <StatusChip tone={feita ? 'green' : atrasada ? 'red' : t.prazo === hoje ? 'yellow' : 'gray'}>{t.prazo === hoje ? 'Hoje' : dataCurta(t.prazo)}</StatusChip>}
                  <button onClick={() => removerTarefa(t.id)} aria-label={`Excluir ${t.titulo}`} className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-tone-red-bg hover:text-tone-red-fg"><Trash2 className="w-4 h-4" /></button>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2 px-5 py-3 border-t border-divider bg-bg-header">
              <Input value={novaTarefa} onChange={e => setNovaTarefa(e.target.value)} onKeyDown={e => e.key === 'Enter' && adicionarTarefa()} placeholder="Nova tarefa" className="flex-[1_1_220px]" aria-label="Nova tarefa" />
              <Input type="date" value={novaTarefaPrazo} onChange={e => setNovaTarefaPrazo(e.target.value)} className="w-[160px]" aria-label="Prazo da nova tarefa" />
              <Botao pequeno onClick={adicionarTarefa} disabled={!novaTarefa.trim()}>Adicionar</Botao>
            </div>
          </section>

          {/* Propostas e contratos: só quando existem */}
          {(propostas.length > 0 || contratos.length > 0) && (
            <section id="propostas" className={cn(cartao, 'overflow-hidden scroll-mt-20')}>
              <div className="px-5 py-4"><h2 className="text-[17px] font-bold">Propostas e contratos</h2></div>
              {propostas.map(p => (
                <div key={p.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <div className="flex-[1_1_240px] min-w-0 flex flex-col gap-[3px]">
                    <span className="text-[15px] font-semibold truncate">{p.titulo}</span>
                    <span className="text-[13px] text-muted-foreground font-mono-hbs">{p.codigo} · {formatBRL(p.resultado.precoVenda)}</span>
                  </div>
                  <StatusChip tone={toneDe("proposta", p.status)}>{p.status}</StatusChip>
                  <Botao pequeno onClick={() => setPropostaAberta(p.id)}>Abrir</Botao>
                </div>
              ))}
              {contratos.map(c => (
                <div key={c.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-[13px] border-t border-divider">
                  <div className="flex-[1_1_240px] min-w-0 flex flex-col gap-[3px]">
                    <span className="text-[15px] font-semibold truncate">Contrato {c.codigo}</span>
                    <span className="text-[13px] text-muted-foreground font-mono-hbs">{formatBRL(c.valor)}</span>
                  </div>
                  {c.trabalhoId ? <Botao pequeno onClick={() => irPara(`/trabalhos/${c.trabalhoId}`)}>Abrir trabalho</Botao> : <span className="text-[13px] text-muted-foreground">Sem trabalho</span>}
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="flex-[1_1_320px] min-w-0 flex flex-col gap-5">
          {/* Valores e cobranças */}
          <section id="valores" className={cn(cartao, 'px-5 py-[18px] flex flex-col gap-3 scroll-mt-20')}>
            <h2 className="text-[17px] font-bold">Valores e cobranças</h2>
            {financials && financials.totalContratado > 0 ? (
              <>
                <div className="flex justify-between gap-3 text-[14px]">
                  <span className="text-muted-foreground">Recebido</span>
                  <span className="font-bold font-mono-hbs">{fmt(financials.recebido)} de {fmt(financials.totalContratado)}</span>
                </div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-ok" style={{ width: `${pctFin}%` }} /></div>
              </>
            ) : <p className="text-[14px] text-muted-foreground">Nenhum valor contratado ainda.</p>}
            {abertas.length > 0 && (
              <div className="flex flex-col">
                {abertas.slice(0, 6).map(t => {
                  const vencida = t.data < hoje;
                  return (
                    <div key={t.id} className="flex justify-between items-center gap-3 py-[11px] border-t border-divider text-[14px]">
                      <button onClick={() => shell.openEditTransaction(t)} className="text-left min-w-0 flex flex-col items-start gap-1 hover:text-blue">
                        <span className="truncate">{t.descricao}</span>
                        <StatusChip tone={t.status === 'Parcial' ? 'yellow' : vencida ? 'red' : 'blue'}>{t.status === 'Parcial' ? 'Parcial' : vencida ? `Vencida ${dataCurta(t.data)}` : `Vence ${dataCurta(t.data)}`}</StatusChip>
                      </button>
                      <span className="font-semibold font-mono-hbs whitespace-nowrap">{fmt(t.valor)}</span>
                    </div>
                  );
                })}
                {abertas.length > 6 && <span className="text-[13px] text-muted-foreground pt-1">e mais {abertas.length - 6} em aberto</span>}
              </div>
            )}
            {aPagar.length > 0 && (
              <div className="flex flex-col">
                <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground pt-1 pb-1">A pagar</span>
                {aPagar.slice(0, 6).map(t => {
                  const vencida = t.data < hoje;
                  const trabalho = processes.find(p => p.id === t.processId);
                  return (
                    <div key={t.id} className="flex justify-between items-center gap-3 py-[11px] border-t border-divider text-[14px]">
                      <button onClick={() => shell.openEditTransaction(t)} className="text-left min-w-0 flex flex-col items-start gap-1 hover:text-blue">
                        <span className="truncate">{t.descricao}</span>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusChip tone={t.status === 'Parcial' ? 'yellow' : vencida ? 'red' : 'blue'}>{t.status === 'Parcial' ? 'Parcial' : vencida ? `Vencida ${dataCurta(t.data)}` : `Vence ${dataCurta(t.data)}`}</StatusChip>
                          <span className="text-[12px] text-muted-foreground">{t.isRepasse ? 'Repasse' : 'A pagar'}{trabalho ? ` · ${trabalho.objeto || 'Trabalho'}` : ' · sem trabalho'}</span>
                        </span>
                      </button>
                      <span className="font-semibold font-mono-hbs whitespace-nowrap">{fmt(t.valor)}</span>
                    </div>
                  );
                })}
                {aPagar.length > 6 && <span className="text-[13px] text-muted-foreground pt-1">e mais {aPagar.length - 6} a pagar</span>}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {proximaCobranca && <Botao pequeno onClick={() => shell.openCompleteTransaction(emAtraso[0] || proximaCobranca)}>Registrar pagamento</Botao>}
              {abertas.length > 0 && hasWhatsApp && <Botao pequeno onClick={enviarLembreteCobranca}>Enviar lembrete</Botao>}
              <Botao pequeno onClick={() => setMaisValores(v => !v)} aria-expanded={maisValores}>{maisValores ? 'Menos detalhes' : 'Mais detalhes'}</Botao>
            </div>
            {maisValores && (
              <div className="flex flex-col gap-3 pt-3 border-t border-divider text-[14px]">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">A receber</span><span className="font-mono-hbs">{fmt(financials?.aReceber || 0)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Em atraso</span><span className="font-mono-hbs">{fmt(financials?.atrasado || 0)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Lucro líquido previsto</span><span className="font-mono-hbs font-semibold">{fmt(financials?.resultadoPrevisto || 0)}</span></div>
                <p className="text-[13px] text-muted-foreground">Os valores são a soma dos trabalhos deste cliente. Para editar, abra o trabalho.</p>
                {trabalhoPendente && <div><Botao pequeno onClick={() => irPara(`/trabalhos/${trabalhoPendente.p.id}`)}>Ir para {trabalhoPendente.p.objeto || 'o trabalho'} <ArrowRight className="w-3.5 h-3.5" /></Botao></div>}
                {txsAvulsos.length > 0 && (
                  <p className="text-[13px] rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3 py-2.5">
                    {txsAvulsos.length} {txsAvulsos.length > 1 ? 'valores' : 'valor'} sem trabalho vinculado. Para ligar a um trabalho, clique no valor em aberto acima ou edite no <button onClick={() => irPara('/caixa/receitas')} className="underline font-semibold">Financeiro</button>.
                  </p>
                )}
                {!novoLancamentoAberto ? (
                  <div className="flex flex-wrap gap-2">
                    <Botao pequeno onClick={() => { setNovoTrabalhoId(trabalhosDoCliente.length === 1 ? trabalhosDoCliente[0].id : ''); setNovoLancamentoAberto(true); }}><Plus className="w-4 h-4" /> Outro valor</Botao>
                    {trabalhosDoCliente.length > 0 && <Botao pequeno onClick={() => setRepasseOpen(true)}>Parceiros do trabalho</Botao>}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 rounded-[10px] border border-border bg-bg-header p-3">
                    <div className="flex gap-1 p-1 rounded-[10px] bg-muted w-fit">
                      {(['Receita', 'Despesa'] as const).map(op => (
                        <button key={op} onClick={() => setNovoTipo(op)} className={cn('min-h-8 px-3 rounded-[8px] text-[13px]', novoTipo === op ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground font-medium')}>{op === 'Receita' ? 'A receber' : 'A pagar'}</button>
                      ))}
                    </div>
                    {trabalhosDoCliente.length > 0 && (
                      <select value={novoTrabalhoId} onChange={e => setNovoTrabalhoId(e.target.value)} aria-label="Trabalho"
                        className="h-10 px-3 rounded-md border border-input bg-background text-sm">
                        <option value="">Sem trabalho (despesa geral do cliente)</option>
                        {trabalhosDoCliente.map(p => <option key={p.id} value={p.id}>{p.objeto || 'Trabalho'}</option>)}
                      </select>
                    )}
                    <Input value={novaDescricao} onChange={e => setNovaDescricao(e.target.value)} placeholder="Descrição" autoFocus aria-label="Descrição" />
                    <div className="grid grid-cols-2 gap-2">
                      <CampoDinheiro value={novoValor} onChange={v => setNovoValor(v)} placeholder="Valor" aria-label="Valor" />
                      <Input type="date" value={novaData} onChange={e => setNovaData(e.target.value)} aria-label="Data" />
                    </div>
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

          {/* Dados cadastrais */}
          <section id="dados" className={cn(cartao, 'px-5 py-[18px] flex flex-col scroll-mt-20')}>
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-[17px] font-bold">Dados cadastrais</h2>
              <button onClick={() => setEditOpen(true)} className="text-[14px] font-semibold text-blue hover:text-blue-hover">Editar</button>
            </div>
            {[
              [client.tipo === 'Pessoa jurídica' ? 'CNPJ' : 'CPF', client.documento],
              ['RG', q?.rg],
              ['Estado civil', [q?.estadoCivil, q?.regimeBens].filter(Boolean).join(' · ')],
              ['Cônjuge', q?.conjuge?.nome],
              ['Profissão', q?.profissao],
              ['Endereço', [[client.endereco?.rua, client.endereco?.numero].filter(Boolean).join(', '), client.endereco?.bairro, client.endereco?.cidade].filter(Boolean).join(' · ')],
              ['Contato', hasWhatsApp ? `(${client.telefone!.ddd}) ${client.telefone!.numero}` : null],
            ].filter(([, v]) => !!v).map(([k, v]) => (
              <div key={k as string} className={kv}><span className="text-muted-foreground flex-none">{k}</span><span className="text-right min-w-0 break-words">{v}</span></div>
            ))}
            {!client.documento && !hasWhatsApp && !client.endereco?.cidade && (
              <div className="py-3 border-t border-divider flex flex-wrap items-center justify-between gap-2 text-[14px] text-muted-foreground">
                Cadastro incompleto. <Botao pequeno onClick={() => setEditOpen(true)}>Completar cadastro</Botao>
              </div>
            )}
            <div className="pt-3 mt-1 border-t border-divider flex flex-col gap-2">
              <span className="text-[14px] font-semibold">Outros proprietários</span>
              <ProprietariosEditor
                lista={donosEmEdicao(client.id)}
                principal={{ nome: client.nome, cpf: client.documento }}
                enderecoPrincipal={enderecoEmTexto(client.endereco)}
                onSalvar={d => { void salvarDono(client.id, d, client.endereco).then(() => setLocalKey(k => k + 1)); }}
                onRemover={key => { const p = participantes.find(x => x.participante.id === key); if (p) removerDono(p.participante); setLocalKey(k => k + 1); }}
              />
            </div>
            <div className="pt-3 mt-3 border-t border-divider flex flex-col gap-2">
              <span className="text-[14px] font-semibold">Participantes</span>
              <ParticipantesEditor
                ocultar={['Proprietário', 'Coproprietário']}
                items={participantes.filter(x => !x.participante.papeis.some(ehPapelDeDono)).map(({ participante, nome }) => ({ key: participante.id, pessoaId: participante.pessoaId, nome, papeis: participante.papeis }))}
                onAdd={d => { addParticipante({ id: crypto.randomUUID(), pessoaId: d.pessoaId, contextoTipo: 'cliente', contextoId: client.id, papeis: d.papeis, createdAt: Date.now() }); setLocalKey(k => k + 1); }}
                onRemove={key => { removeParticipante(key); setLocalKey(k => k + 1); }}
              />
            </div>
            <p className="text-[13px] text-muted-foreground mt-3">Esses dados preenchem sozinhos contratos, cobranças e documentos técnicos.</p>
          </section>
        </aside>
      </div>

      {/* Histórico */}
      <section id="historico" className={cn(cartao, 'px-5 py-[18px] flex flex-col scroll-mt-20')}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <h2 className="text-[17px] font-bold">Histórico</h2>
          <span className="text-[13px] text-muted-foreground">Tudo o que aconteceu com este cliente, em um só lugar</span>
        </div>
        {historico.length === 0 ? <p className="text-[14px] text-muted-foreground">Nenhum evento registrado ainda.</p> : historico.map(h => (
          <div key={h.key} className="flex gap-3.5 text-[14px] py-2.5 border-t border-divider">
            <span className="flex-[0_0_96px] text-muted-foreground font-mono-hbs">{quando(h.ts)}</span>
            <span className="min-w-0">{h.texto}</span>
          </div>
        ))}
      </section>

      <Dialog open={contatoOpen} onOpenChange={setContatoOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Registrar contato</DialogTitle></DialogHeader>
          <p className="text-[13.5px] text-muted-foreground -mt-2">{client.nome}</p>
          <Textarea value={contatoTexto} onChange={e => setContatoTexto(e.target.value)} placeholder="O que foi conversado e qual o próximo passo" className="min-h-[110px] text-[14px]" autoFocus />
          <div className="flex justify-end gap-2">
            <Botao onClick={() => setContatoOpen(false)}>Cancelar</Botao>
            <Botao variante="primario" onClick={salvarContato}>Registrar contato</Botao>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={boasVindasOpen} onOpenChange={setBoasVindasOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Boas-vindas para {client.nome}</DialogTitle>
          </DialogHeader>
          <p className="text-[12px] text-muted-foreground -mt-2">Revise ou ajuste o texto antes de enviar.</p>
          <Textarea value={mensagemBoasVindas} onChange={e => setMensagemBoasVindas(e.target.value)} className="min-h-[220px] text-[13px]" />
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setBoasVindasOpen(false)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
            <button
              onClick={() => {
                if (!client.telefone?.ddd || !client.telefone?.numero) return;
                window.open(linkWhatsApp(client.telefone.ddd, client.telefone.numero, mensagemBoasVindas), '_blank', 'noreferrer');
                setBoasVindasOpen(false);
              }}
              className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-opacity flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Abrir no WhatsApp
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <ClientForm open={editOpen} onClose={() => setEditOpen(false)} onSave={() => { setEditOpen(false); setLocalKey(k => k + 1); shell.refresh(); }} editItem={client} />
      <PropostaDetailDialog propostaId={propostaAberta} onClose={() => setPropostaAberta(null)} onChanged={() => setLocalKey(k => k + 1)} />
      <NovoRepasseDialog open={repasseOpen} onClose={() => setRepasseOpen(false)} clienteId={client.id}
        trabalhos={trabalhosDoCliente.map(p => ({ id: p.id, objeto: p.objeto }))} onCreated={() => shell.refresh()} />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir "{client.nome}"? Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCliente} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
