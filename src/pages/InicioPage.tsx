import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useShell } from '@/hooks/use-shell';
import {
  getProcesses, getClients, getTasks, getCompromissos, getPropostas, getDocuments, getHistorico,
  registrarEvento, updateClient,
} from '@/lib/storage';
import { montarInicio, type AcaoInicio, type LinhaInicio } from '@/lib/inicio';
import { montarMensagemLembreteVencimento, linkWhatsApp } from '@/lib/mensagens';
import { StatusChip } from '@/components/ui/StatusChip';
import type { StatusTone } from '@/lib/statusTone';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Quantas linhas cada cartão mostra antes do "Ver todos". */
const MAX_LINHAS = 6;

const CONTADOR: Record<StatusTone, string> = {
  blue: 'bg-tone-blue-bg text-tone-blue-fg',
  green: 'bg-tone-green-bg text-tone-green-fg',
  yellow: 'bg-tone-yellow-bg text-tone-yellow-fg',
  red: 'bg-tone-red-bg text-tone-red-fg',
  gray: 'bg-tone-gray-bg text-tone-gray-fg',
};

function Cartao({ titulo, contador, tom = 'blue', link, children, className }: {
  titulo: string; contador?: string | number; tom?: StatusTone; link: { to: string; label: string }; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn('bg-card border border-border rounded-[14px] overflow-hidden min-w-0', className)}>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[17px] font-bold text-foreground">{titulo}</h2>
          {contador !== undefined && contador !== 0 && (
            <span className={cn('inline-flex items-center justify-center min-w-6 h-6 px-[7px] rounded-full text-[12px] font-bold font-mono-hbs', CONTADOR[tom])}>{contador}</span>
          )}
        </div>
        <Link to={link.to} className="text-[14px] font-semibold text-blue hover:text-blue-hover">{link.label}</Link>
      </div>
      {children}
    </section>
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

  const hoje = new Date().toISOString().slice(0, 10);
  const dados = useMemo(() => {
    void key; void shell.refreshKey;
    return {
      processes: getProcesses(), clients: getClients(), tasks: getTasks(), compromissos: getCompromissos(),
      propostas: getPropostas(), documentos: getDocuments(), eventos: getHistorico(), transacoes: shell.allTransactions,
    };
  }, [key, shell.refreshKey, shell.allTransactions]);
  const inicio = useMemo(() => montarInicio({ hoje, ...dados }), [hoje, dados]);

  const dataExtensa = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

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

  function Linhas({ linhas, primario, vazio, comMarca }: { linhas: LinhaInicio[]; primario?: number; vazio: ReactNode; comMarca?: boolean }) {
    if (linhas.length === 0) return <div className="border-t border-divider">{vazio}</div>;
    return (
      <ul>
        {linhas.slice(0, MAX_LINHAS).map((l, i) => {
          const abrir = l.abrir || (l.acao.tipo === 'registrar_contato' ? undefined : l.acao);
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 border-t border-divider">
              {comMarca && <span className={cn('flex-[0_0_64px] text-[14px] font-bold font-mono-hbs', l.marcaAlerta && 'text-tone-red-fg')}>{l.marca}</span>}
              <div className="flex-[1_1_240px] min-w-0 flex flex-col gap-1">
                {abrir
                  ? <button onClick={() => executar(abrir)} className="text-left text-[15px] font-semibold text-foreground hover:text-blue truncate focus-visible:outline-none focus-visible:underline">{l.titulo}</button>
                  : <span className="text-[15px] font-semibold text-foreground truncate">{l.titulo}</span>}
                {(l.chip || l.meta) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {l.chip && <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>}
                    {l.meta && <span className={cn('text-muted-foreground truncate', l.chip ? 'text-[13px]' : 'text-[14px]')}>{l.meta}</span>}
                  </div>
                )}
              </div>
              <Botao pequeno variante={i === primario ? 'primario' : 'secundario'} onClick={() => executar(l.acao, l)}>{l.rotulo}</Botao>
            </li>
          );
        })}
        {linhas.length > MAX_LINHAS && (
          <li className="px-5 py-3 border-t border-divider text-[13.5px] text-muted-foreground">e mais {linhas.length - MAX_LINHAS}</li>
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
    <div className="w-full flex flex-col gap-6 pt-2 pb-14 animate-hbs-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">Início · {dataExtensa}</span>
          <h1 className="text-[30px] leading-tight font-bold -tracking-[.015em] text-foreground">O que precisa de você hoje</h1>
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
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 px-6 py-5 rounded-[14px] bg-navy text-white">
          <div className="flex-[1_1_420px] flex flex-col gap-1.5 min-w-0">
            <span className="text-[12px] font-bold uppercase tracking-[.08em] text-[#8FB4E8]">Comece por aqui</span>
            <span className="text-[18px] font-semibold leading-snug">{inicio.comece.frase}</span>
            {inicio.comece.detalhe && <span className="text-[14px] text-menu-text">{inicio.comece.detalhe}</span>}
          </div>
          <Botao variante="primario" onClick={() => executar(inicio.comece!.acao)}>Resolver agora</Botao>
        </section>
      ) : dados.clients.length === 0 ? (
        // Empresa nova: o primeiro passo é o primeiro cliente; depois o trabalho dele.
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 px-6 py-5 rounded-[14px] bg-navy text-white">
          <div className="flex-[1_1_420px] flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-[.08em] text-[#8FB4E8]">Comece por aqui</span>
            <span className="text-[18px] font-semibold leading-snug">Cadastre seu primeiro cliente.</span>
            <span className="text-[14px] text-menu-text">Depois crie o trabalho dele: o sistema monta as etapas, o checklist e os documentos do serviço. As cobranças saem do trabalho.</span>
          </div>
          <Botao variante="primario" onClick={() => shell.openNovoCliente()}>+ Cliente</Botao>
        </section>
      ) : (
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 px-6 py-5 rounded-[14px] bg-navy text-white">
          <div className="flex-[1_1_420px] flex flex-col gap-1.5">
            <span className="text-[12px] font-bold uppercase tracking-[.08em] text-[#8FB4E8]">Comece por aqui</span>
            <span className="text-[18px] font-semibold leading-snug">Nada atrasado pedindo ação agora.</span>
          </div>
          <Botao variante="primario" onClick={() => shell.openNovoServico()}>+ Trabalho</Botao>
        </section>
      )}

      <Cartao titulo="Pendências de hoje" contador={inicio.pendencias.length} tom="blue" link={{ to: '/tarefas', label: 'Ver agenda' }}>
        <Linhas linhas={inicio.pendencias} comMarca primario={primeiraUrgente >= 0 ? primeiraUrgente : undefined}
          vazio={<EmptyState texto="Nada marcado para hoje." acao={<Botao pequeno onClick={novaTarefa}>+ Tarefa</Botao>} />} />
      </Cartao>

      <div className="flex flex-wrap gap-6 items-stretch">
        <Cartao className="flex-[1_1_440px]" titulo="Trabalhos atrasados ou parados" contador={inicio.trabalhos.length} tom="red" link={{ to: '/trabalhos', label: 'Ver todos' }}>
          <Linhas linhas={inicio.trabalhos} primario={0} vazio={<EmptyState texto="Nenhum trabalho atrasado ou parado." />} />
        </Cartao>
        <Cartao className="flex-[1_1_440px]" titulo="Documentos aguardando" contador={inicio.documentos.length} tom="yellow" link={{ to: '/producao', label: 'Ver todos' }}>
          <Linhas linhas={inicio.documentos} primario={0} vazio={<EmptyState texto="Nenhum documento pendente nos trabalhos ativos." />} />
        </Cartao>
      </div>

      <div className="flex flex-wrap gap-6 items-stretch">
        <Cartao className="flex-[1_1_440px]" titulo="Próximas tarefas" link={{ to: '/agenda', label: 'Ver semana' }}>
          <Linhas linhas={inicio.proximas} comMarca
            vazio={<EmptyState texto="Nada marcado para os próximos 7 dias." acao={<Botao pequeno onClick={novaTarefa}>+ Tarefa</Botao>} />} />
        </Cartao>
        <Cartao
          className="flex-[1_1_440px]"
          titulo="Cobranças"
          contador={inicio.cobrancasVencidas > 0 ? `${inicio.cobrancasVencidas} ${inicio.cobrancasVencidas === 1 ? 'vencida' : 'vencidas'}` : inicio.cobrancas.length}
          tom={inicio.cobrancasVencidas > 0 ? 'red' : 'blue'}
          link={{ to: '/financeiro', label: 'Abrir Financeiro' }}
        >
          <Linhas linhas={inicio.cobrancas} primario={0}
            vazio={<EmptyState texto="Nenhuma cobrança vencida ou para esta semana." acao={<Botao pequeno onClick={() => shell.openNovoRecebimento()}>+ Cobrança</Botao>} />} />
          {inicio.cobrancasVencidas > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-divider text-[13px] text-muted-foreground">
              <span>Algum cliente já pagou? Importe o extrato do banco e dê baixa de uma vez.</span>
              <Botao pequeno onClick={() => navigate('/caixa/cobranca?importar=1')}>Importar extrato</Botao>
            </div>
          )}
        </Cartao>
      </div>

      <Dialog open={!!contato} onOpenChange={o => !o && setContato(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Registrar contato</DialogTitle></DialogHeader>
          <p className="text-[13.5px] text-muted-foreground -mt-2">{contato?.titulo}</p>
          <Textarea value={contatoTexto} onChange={e => setContatoTexto(e.target.value)} placeholder="O que foi conversado e qual o próximo passo" className="min-h-[110px] text-[14px]" autoFocus />
          <div className="flex justify-end gap-2 pt-1">
            <Botao onClick={() => setContato(null)}>Cancelar</Botao>
            <Botao variante="primario" onClick={salvarContato}>Registrar contato</Botao>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={escolherTrabalho} onOpenChange={setEscolherTrabalho}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Novo documento: escolha o trabalho</DialogTitle></DialogHeader>
          <Input value={buscaTrabalho} onChange={e => setBuscaTrabalho(e.target.value)} placeholder="Buscar por cliente, objeto ou tipo" autoFocus />
          <ul className="max-h-[50vh] overflow-y-auto divide-y divide-divider -mx-1">
            {trabalhosAtivos.length === 0 && <li className="px-2 py-6 text-center text-[14px] text-muted-foreground">Nenhum trabalho ativo encontrado.</li>}
            {trabalhosAtivos.map(p => (
              <li key={p.id}>
                <button onClick={() => { setEscolherTrabalho(false); navigate(`/trabalhos/${p.id}?aba=documentos`); }} className="w-full text-left px-2 py-2.5 rounded-lg hover:bg-[#F4F6F9]">
                  <div className="text-[14.5px] font-semibold">{p.tipoTrabalho || p.objeto}</div>
                  <div className="text-[13px] text-muted-foreground">{[p.objeto, dados.clients.find(c => c.id === p.clienteId)?.nome].filter(Boolean).join(' · ')}</div>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
