import { useMemo, useState, type ReactNode } from 'react';
import { emDemonstracao } from '@/lib/demo/modo';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useShell } from '@/hooks/use-shell';
import {
  getCompanyConfig,
  getProcesses, getClients, getTasks, getCompromissos, getPropostas, getDocuments, getHistorico,
  registrarEvento, updateClient,
} from '@/lib/storage';
import { montarInicio, type AcaoInicio, type LinhaInicio } from '@/lib/inicio';
import { montarCobrancas } from '@/lib/financeiro/cobrancas';
import { FAIXA_CABECALHO, TITULO_CABECALHO, dataCabecalho } from '@/components/hbs/PageHeader';
import { montarMensagemLembreteVencimento, linkWhatsApp } from '@/lib/mensagens';
import { StatusChip } from '@/components/ui/StatusChip';
import type { StatusTone } from '@/lib/statusTone';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { SideDrawer, Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { cn } from '@/lib/utils';
import { PrimeirosPassos, CHAVE_PASSOS_OCULTO } from '@/components/inicio/PrimeirosPassos';
import { montarPrimeirosPassos, type IdPasso } from '@/lib/primeirosPassos';

/** Quantas linhas cada cartão mostra fechado; "Mostrar mais" abre até MAX_ABERTO. Assim o Início
 *  cabe em poucas telas no celular e o mais urgente (primeiro da lista) fica sempre à vista. */
const MAX_LINHAS = 3;
const MAX_ABERTO = 10;

const CONTADOR: Record<StatusTone, string> = {
  blue: 'bg-tone-blue-bg text-tone-blue-fg',
  green: 'bg-tone-green-bg text-tone-green-fg',
  yellow: 'bg-tone-yellow-bg text-tone-yellow-fg',
  red: 'bg-tone-red-bg text-tone-red-fg',
  gray: 'bg-tone-gray-bg text-tone-gray-fg',
};

/** Cartão de seção do Início: número da seção em mono (02, 03…), título em Plus Jakarta e contador. */
function Cartao({ numero, titulo, contador, tom = 'blue', link, children, className }: {
  numero: string; titulo: string; contador?: string | number; tom?: StatusTone; link: { to: string; label: string }; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn('bg-card border border-border rounded-[12px] overflow-hidden min-w-0', className)}>
      <div className="flex items-center justify-between gap-3 px-5 py-[18px]">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span className="font-mono-hbs text-[12px] font-semibold text-action">{numero}</span>
          <h2 className="font-display text-[18px] font-bold text-foreground">{titulo}</h2>
          {contador !== undefined && contador !== 0 && (
            <span className={cn('self-center inline-flex items-center justify-center min-w-6 h-6 px-[7px] rounded-[6px] text-[12px] font-bold font-mono-hbs', CONTADOR[tom])}>{contador}</span>
          )}
        </div>
        <Link to={link.to} className="min-h-8 inline-flex items-center text-[14px] font-semibold text-action hover:text-action-hover whitespace-nowrap">{link.label}</Link>
      </div>
      {children}
    </section>
  );
}

const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
/** Contagens com dois dígitos, como no painel da referência ("02"). */
const dois = (n: number) => String(n).padStart(2, '0');

/** Faixa "01 · Comece por aqui": azul-marinho com grade de planta; a ação principal do Início. */
function FaixaComece({ frase, detalhe, children }: { frase: ReactNode; detalhe?: ReactNode; children: ReactNode }) {
  return (
    <section className="grade-escura text-white rounded-[14px] px-6 py-6 flex flex-wrap items-center gap-x-7 gap-y-[18px]">
      <div className="flex-[1_1_440px] flex flex-col gap-2 min-w-0">
        <span className="font-mono-hbs text-[12.5px] tracking-[.12em] text-brand">01 · COMECE POR AQUI</span>
        <span className="font-display text-[21px] font-bold leading-[1.3] -tracking-[.01em]">{frase}</span>
        {detalhe && <span className="text-[14px] text-on-dark-2">{detalhe}</span>}
      </div>
      {children}
    </section>
  );
}

/** Célula do painel de números: rótulo, valor em mono e sempre uma linha de contexto. A cor só
 *  aparece quando o número representa atraso (late) ou atenção (warn). */
function CelulaPainel({ to, rotulo, valor, contexto, tom }: { to: string; rotulo: string; valor: string; contexto: string; tom?: 'late' | 'warn' }) {
  const cor = tom === 'late' ? 'text-late' : tom === 'warn' ? 'text-warn' : undefined;
  return (
    <Link to={to} className="flex flex-col gap-1.5 px-5 py-[18px] min-w-0 border-border [&:not(:last-child)]:lg:border-r max-lg:[&:nth-child(odd)]:border-r max-lg:[&:nth-child(-n+2)]:border-b hover:bg-bg-header transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action">
      <span className={cn('text-[12.5px] font-semibold', cor || 'text-muted-foreground')}>{rotulo}</span>
      <span className={cn('font-mono-hbs text-[20px] md:text-[26px] font-semibold -tracking-[.02em] truncate', cor || 'text-foreground')}>{valor}</span>
      <span className="text-[13px] text-muted-foreground truncate">{contexto}</span>
    </Link>
  );
}

/**
 * Início do HBS v2 (molde docs/design/Main.dc.html): só o que pede decisão ou ação hoje, cada
 * linha com o botão que resolve. O Início anterior (DashboardPage) continua no código, sem rota.
 */
export default function InicioPage() {
  const shell = useShell();
  const navigate = useNavigate();
  const [key, setKey] = useState(0);
  const [contato, setContato] = useState<{ propostaId: string; clienteId?: string; titulo: string } | null>(null);
  const [contatoTexto, setContatoTexto] = useState('');
  const [escolherTrabalho, setEscolherTrabalho] = useState(false);
  const [buscaTrabalho, setBuscaTrabalho] = useState('');
  const [abertos, setAbertos] = useState<string[]>([]);

  const hoje = new Date().toISOString().slice(0, 10);
  const dados = useMemo(() => {
    void key; void shell.refreshKey;
    return {
      processes: getProcesses(), clients: getClients(), tasks: getTasks(), compromissos: getCompromissos(),
      propostas: getPropostas(), documentos: getDocuments(), eventos: getHistorico(), transacoes: shell.allTransactions,
    };
  }, [key, shell.refreshKey, shell.allTransactions]);
  const passos = useMemo(() => montarPrimeirosPassos({ config: getCompanyConfig(), clientes: dados.clients, trabalhos: dados.processes, documentos: dados.documentos, transacoes: dados.transacoes }), [dados]);
  const [passosOcultos, setPassosOcultos] = useState(() => localStorage.getItem(CHAVE_PASSOS_OCULTO) === '1');
  // Na demonstração o escritório já está montado: o guia de primeiros passos só atrapalharia.
  const emPrimeirosPassos = !passosOcultos && !emDemonstracao() && passos.some(p => !p.feito);
  function irPasso(id: IdPasso) {
    if (id === 'empresa' || id === 'logo') navigate('/configuracoes?secao=empresa');
    else if (id === 'responsavel') navigate('/configuracoes?secao=responsavel');
    else if (id === 'cliente') shell.openNovoCliente();
    else if (id === 'trabalho') shell.openNovoServico();
    else if (id === 'documento') { if (dados.processes.length) { setBuscaTrabalho(''); setEscolherTrabalho(true); } else navigate('/producao'); }
    else shell.openNovoRecebimento();
  }
  const inicio = useMemo(() => montarInicio({ hoje, ...dados }), [hoje, dados]);

  // Painel de números: mesmas contas do Financeiro (montarCobrancas) e das listas do Início.
  const cobrancas = useMemo(() => montarCobrancas({ hoje, transacoes: dados.transacoes, clientes: dados.clients, trabalhos: dados.processes }), [hoje, dados]);

  function whatsappDoCliente(clienteId: string | null | undefined, mensagem: (primeiroNome: string, nome: string) => string): boolean {
    const c = dados.clients.find(x => x.id === clienteId);
    if (!c?.telefone?.ddd || !c.telefone.numero) { toast.error('O cliente não tem WhatsApp cadastrado.'); return false; }
    window.open(linkWhatsApp(c.telefone.ddd, c.telefone.numero, mensagem(c.nome.split(' ')[0], c.nome)), '_blank', 'noreferrer');
    return true;
  }

  function executar(a: AcaoInicio, linha?: LinhaInicio) {
    switch (a.tipo) {
      case 'trabalho': {
        const aba: Record<string, string> = { cartorio: 'cartorio', tarefas: 'tarefas', documentos: 'documentos' };
        navigate(`/trabalhos/${a.id}${a.secao && aba[a.secao] ? `?aba=${aba[a.secao]}` : ''}`);
        break;
      }
      case 'tarefas': navigate('/tarefas'); break;
      case 'cliente': navigate(`/clientes/${a.id}`); break;
      case 'documento': navigate(`/producao/${a.trabalhoId}/${a.slug}`); break;
      case 'registrar_contato': setContato({ propostaId: a.propostaId, clienteId: a.clienteId, titulo: linha?.titulo || 'Proposta' }); setContatoTexto(''); break;
      case 'cobrar_cliente': {
        const p = dados.processes.find(x => x.id === a.trabalhoId);
        if (!p) return;
        const ok = whatsappDoCliente(p.clienteId, primeiro => `Olá, ${primeiro}! Tudo bem? Para darmos andamento ao trabalho "${p.objeto}", precisamos de um retorno seu. Pode nos responder por aqui? Obrigado!`);
        if (ok) { registrarEvento({ modulo: 'Trabalhos', texto: 'Lembrete enviado ao cliente (trabalho aguardando retorno)', clienteId: p.clienteId, trabalhoId: p.id }); setKey(k => k + 1); }
        break;
      }
      case 'lembrete_cobranca': {
        const t = dados.transacoes.find(x => x.id === a.transacaoId);
        if (!t) return;
        const p = dados.processes.find(x => x.id === t.processId);
        const clienteId = t.clienteId || p?.clienteId;
        const ok = whatsappDoCliente(clienteId, (_, nome) => montarMensagemLembreteVencimento({ clienteNome: nome, itens: [{ descricao: t.descricao, valor: t.valor, trabalho: p?.objeto, data: t.data }] }));
        if (ok) {
          const c = dados.clients.find(x => x.id === clienteId)!;
          const jaHoje = (c.lembretesCobranca || []).some(ts => new Date(ts).toISOString().slice(0, 10) === hoje);
          if (!jaHoje) updateClient({ ...c, lembretesCobranca: [...(c.lembretesCobranca || []), Date.now()] });
          registrarEvento({ modulo: 'Financeiro', texto: `Lembrete de cobrança enviado: ${t.descricao}`, clienteId, trabalhoId: t.processId || null });
          setKey(k => k + 1);
        }
        break;
      }
      case 'registrar_pagamento': {
        const t = dados.transacoes.find(x => x.id === a.transacaoId);
        if (t) shell.openCompleteTransaction(t);
        break;
      }
    }
  }

  function salvarContato() {
    if (!contato) return;
    if (!contatoTexto.trim()) { toast.error('Escreva o que foi conversado.'); return; }
    registrarEvento({ modulo: 'Comercial', texto: `Contato sobre a proposta: ${contatoTexto.trim()}`, clienteId: contato.clienteId || null, propostaId: contato.propostaId });
    toast.success('Contato registrado.');
    setContato(null);
    setKey(k => k + 1);
  }

  function novaTarefa() { shell.requestNewTask({}); navigate('/tarefas'); }

  function Linhas({ chave, linhas, primario, vazio, comMarca }: { chave: string; linhas: LinhaInicio[]; primario?: number; vazio: ReactNode; comMarca?: boolean }) {
    if (linhas.length === 0) return <div className="border-t border-divider">{vazio}</div>;
    const aberto = abertos.includes(chave);
    const limite = aberto ? MAX_ABERTO : MAX_LINHAS;
    return (
      <ul>
        {linhas.slice(0, limite).map((l, i) => {
          const abrir = l.abrir || (l.acao.tipo === 'registrar_contato' ? undefined : l.acao);
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 border-t border-divider">
              {comMarca && <span className={cn('flex-[0_0_64px] text-[14px] font-bold font-mono-hbs', l.marcaAlerta && 'text-late')}>{l.marca}</span>}
              <div className="flex-[1_1_240px] min-w-0 flex flex-col gap-1">
                {abrir
                  ? <button onClick={() => executar(abrir)} className="min-h-8 max-w-full text-left text-[15px] font-semibold text-foreground hover:text-action truncate focus-visible:outline-none focus-visible:underline">{l.titulo}</button>
                  : <span className="text-[15px] font-semibold text-foreground truncate">{l.titulo}</span>}
                {(l.chip || l.meta) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {l.chip && <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>}
                    {l.meta && <span className={cn('text-muted-foreground truncate', l.chip ? 'text-[13px]' : 'text-[14px]')}>{l.meta}</span>}
                  </div>
                )}
              </div>
              {/* Um único botão principal por tela (o da faixa Comece por aqui); nas listas, todos secundários. */}
              <Botao pequeno onClick={() => executar(l.acao, l)}>{l.rotulo}</Botao>
            </li>
          );
        })}
        {linhas.length > MAX_LINHAS && (
          <li className="px-5 py-2 border-t border-divider">
            <button onClick={() => setAbertos(a => aberto ? a.filter(x => x !== chave) : [...a, chave])} aria-expanded={aberto}
              className="min-h-10 text-[14px] font-semibold text-action hover:text-action-hover">
              {aberto ? 'Mostrar menos' : `Mostrar mais ${Math.min(linhas.length, MAX_ABERTO) - MAX_LINHAS}`}
            </button>
            {aberto && linhas.length > MAX_ABERTO && <span className="ml-2 text-[13.5px] text-muted-foreground">e mais {linhas.length - MAX_ABERTO} em "Ver todos"</span>}
          </li>
        )}
      </ul>
    );
  }

  const primeiraUrgente = inicio.pendencias.slice(0, MAX_LINHAS).findIndex(l => l.marcaAlerta);
  const trabalhosAtivos = dados.processes
    .filter(p => !p.isArchived && (p.etapa || 'Elaboração') !== 'Concluído')
    .filter(p => {
      const q = buscaTrabalho.trim().toLowerCase();
      if (!q) return true;
      const nome = dados.clients.find(c => c.id === p.clienteId)?.nome || '';
      return [p.objeto, p.tipoTrabalho, nome].some(v => (v || '').toLowerCase().includes(q));
    });

  return (
    <div className="w-full flex flex-col gap-6 pb-14 animate-hbs-in">
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-2">
          <span className="font-mono-hbs text-[12px] tracking-[.12em] text-action">{dataCabecalho()}</span>
          <h1 className={TITULO_CABECALHO}>O que precisa de você hoje</h1>
          <p className="text-[15px] text-muted-foreground">Só aparece aqui o que pede decisão ou ação. Cada item tem o botão que resolve.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao pequeno onClick={() => shell.openNovoCliente()}>+ Cliente</Botao>
          <Botao pequeno onClick={() => shell.openNovoServico()}>+ Trabalho</Botao>
          <Botao pequeno onClick={() => { setBuscaTrabalho(''); setEscolherTrabalho(true); }}>+ Documento</Botao>
          <Botao pequeno onClick={() => shell.openNovoRecebimento()}>+ Cobrança</Botao>
        </div>
      </header>

      {inicio.comece ? (
        <FaixaComece frase={inicio.comece.frase} detalhe={inicio.comece.detalhe}>
          <Botao variante="claro" className="min-h-12 px-5 text-[15px]" onClick={() => executar(inicio.comece!.acao)}>Resolver agora</Botao>
        </FaixaComece>
      ) : emPrimeirosPassos ? null : dados.clients.length === 0 ? (
        // Empresa nova: o primeiro passo é o primeiro cliente; depois o trabalho dele.
        <FaixaComece frase="Cadastre seu primeiro cliente." detalhe="Depois crie o trabalho dele: o sistema monta as etapas, o checklist e os documentos do serviço. As cobranças saem do trabalho.">
          <Botao variante="claro" className="min-h-12 px-5 text-[15px]" onClick={() => shell.openNovoCliente()}>+ Cliente</Botao>
        </FaixaComece>
      ) : (
        <FaixaComece frase="Nada atrasado pedindo ação agora.">
          <Botao variante="claro" className="min-h-12 px-5 text-[15px]" onClick={() => shell.openNovoServico()}>+ Trabalho</Botao>
        </FaixaComece>
      )}

      {emPrimeirosPassos && (
        <PrimeirosPassos passos={passos} onPasso={irPasso} principal={!inicio.comece}
          onEsconder={() => { localStorage.setItem(CHAVE_PASSOS_OCULTO, '1'); setPassosOcultos(true); }} />
      )}

      <section className="bg-card border border-border rounded-[12px] overflow-hidden grid grid-cols-2 lg:grid-cols-4" aria-label="Painel do escritório">
        <CelulaPainel
          to="/financeiro" rotulo="A receber" valor={reais(cobrancas.receber.total)}
          contexto={cobrancas.receber.quantidade === 0 ? 'Nenhuma cobrança aberta' : plural(cobrancas.receber.quantidade, 'parcela aberta', 'parcelas abertas')}
        />
        <CelulaPainel
          to="/financeiro" rotulo="Vencido" tom={cobrancas.atraso.quantidade > 0 ? 'late' : undefined} valor={reais(cobrancas.atraso.total)}
          contexto={cobrancas.atraso.quantidade === 0 ? 'Nada vencido' : cobrancas.atraso.quantidade === 1
            ? `1 parcela · ${cobrancas.atraso.linhas[0].cliente?.nome || cobrancas.atraso.linhas[0].detalhe}`
            : plural(cobrancas.atraso.quantidade, 'parcela', 'parcelas')}
        />
        <CelulaPainel
          to="/producao" rotulo="Documentos a gerar" valor={dois(inicio.documentos.length)}
          contexto={inicio.documentos.length === 0 ? 'Nenhum pendente' : 'nos trabalhos ativos'}
        />
        <CelulaPainel
          to="/trabalhos" rotulo="Atrasados ou parados" tom={inicio.trabalhos.length > 0 ? 'warn' : undefined} valor={dois(inicio.trabalhos.length)}
          contexto={inicio.trabalhos.length === 0 ? 'Todos andando' : 'atrasados ou sem movimento'}
        />
      </section>

      <Cartao numero="02" titulo="Pendências de hoje" contador={inicio.pendencias.length} tom="blue" link={{ to: '/tarefas', label: 'Ver agenda' }}>
        <Linhas chave="pendencias" linhas={inicio.pendencias} comMarca primario={primeiraUrgente >= 0 ? primeiraUrgente : undefined}
          vazio={<EmptyState texto="Nada marcado para hoje." acao={<Botao pequeno onClick={novaTarefa}>+ Tarefa</Botao>} />} />
      </Cartao>

      <div className="flex flex-wrap gap-6 items-stretch">
        <Cartao className="flex-[1_1_440px]" numero="03" titulo="Trabalhos atrasados ou parados" contador={inicio.trabalhos.length} tom="red" link={{ to: '/trabalhos', label: 'Ver todos' }}>
          <Linhas chave="trabalhos" linhas={inicio.trabalhos} primario={0} vazio={<EmptyState texto="Nenhum trabalho atrasado ou parado." />} />
        </Cartao>
        <Cartao className="flex-[1_1_440px]" numero="04" titulo="Documentos aguardando" contador={inicio.documentos.length} tom="yellow" link={{ to: '/producao', label: 'Ver todos' }}>
          <Linhas chave="documentos" linhas={inicio.documentos} primario={0} vazio={<EmptyState texto="Nenhum documento pendente nos trabalhos ativos." />} />
        </Cartao>
      </div>

      <div className="flex flex-wrap gap-6 items-stretch">
        <Cartao className="flex-[1_1_440px]" numero="05" titulo="Próximas tarefas" link={{ to: '/agenda', label: 'Ver semana' }}>
          <Linhas chave="proximas" linhas={inicio.proximas} comMarca
            vazio={<EmptyState texto="Nada marcado para os próximos 7 dias." acao={<Botao pequeno onClick={novaTarefa}>+ Tarefa</Botao>} />} />
        </Cartao>
        <Cartao
          className="flex-[1_1_440px]"
          numero="06"
          titulo="Cobranças"
          contador={inicio.cobrancasVencidas > 0 ? `${inicio.cobrancasVencidas} ${inicio.cobrancasVencidas === 1 ? 'vencida' : 'vencidas'}` : inicio.cobrancas.length}
          tom={inicio.cobrancasVencidas > 0 ? 'red' : 'blue'}
          link={{ to: '/financeiro', label: 'Abrir Financeiro' }}
        >
          <Linhas chave="cobrancas" linhas={inicio.cobrancas} primario={0}
            vazio={<EmptyState texto="Nenhuma cobrança vencida ou para esta semana." acao={<Botao pequeno onClick={() => shell.openNovoRecebimento()}>+ Cobrança</Botao>} />} />
          {inicio.cobrancasVencidas > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-divider text-[13px] text-muted-foreground">
              <span>Algum cliente já pagou? Importe o extrato do banco e dê baixa de uma vez.</span>
              <Botao pequeno onClick={() => navigate('/caixa?importar=1')}>Importar extrato</Botao>
            </div>
          )}
        </Cartao>
      </div>

      <SideDrawer open={!!contato} onClose={() => setContato(null)} rotulo="Proposta" titulo="Registrar contato" descricao={contato?.titulo} largura={560}
        rodape={<><Botao onClick={() => setContato(null)}>Cancelar</Botao><Botao variante="primario" onClick={salvarContato}>Registrar contato</Botao></>}>
        <Campo rotulo="O que foi conversado">
          <textarea value={contatoTexto} onChange={e => setContatoTexto(e.target.value)} placeholder="O que foi conversado e qual o próximo passo" rows={6} className={cn(CAMPO, 'py-3 leading-relaxed')} autoFocus />
        </Campo>
      </SideDrawer>

      <SideDrawer open={escolherTrabalho} onClose={() => setEscolherTrabalho(false)} rotulo="Documentos" titulo="Novo documento: escolha o trabalho" largura={640}>
        <div className="flex flex-col gap-3">
          <input type="search" value={buscaTrabalho} onChange={e => setBuscaTrabalho(e.target.value)} placeholder="Buscar por cliente, objeto ou tipo" aria-label="Buscar trabalho" className={CAMPO} autoFocus />
          <ul className="divide-y divide-divider">
            {trabalhosAtivos.length === 0 && <li className="px-2 py-6 text-center text-[14px] text-muted-foreground">Nenhum trabalho ativo encontrado.</li>}
            {trabalhosAtivos.map(p => (
              <li key={p.id}>
                <button onClick={() => { setEscolherTrabalho(false); navigate(`/trabalhos/${p.id}?aba=documentos`); }} className="w-full min-h-12 text-left px-2 py-2.5 rounded-lg hover:bg-muted">
                  <div className="text-[15px] font-semibold">{p.tipoTrabalho || p.objeto}</div>
                  <div className="text-[13.5px] text-muted-foreground">{[p.objeto, dados.clients.find(c => c.id === p.clienteId)?.nome].filter(Boolean).join(' · ')}</div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </SideDrawer>
    </div>
  );
}
