import { useEffect, useState, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import {
  LayoutGrid, FolderKanban, Users, ListTodo, Settings as SettingsIcon, Plus, FileText,
  Receipt, ArrowUpCircle, ArrowDownCircle, UserPlus, BarChart3, ScrollText, MessageCircle, ShieldAlert, HelpCircle, Sparkles,
} from 'lucide-react';
import { getClients, getProcesses, getTasks, getDocuments } from '@/lib/storage';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { TransactionType, Client, Process, Task, DocumentRecord } from '@/lib/types';
import { ETAPA_DESCRICAO } from '@/lib/etapas';
import { toast } from 'sonner';
import { BRAND_NAME } from '@/lib/marca';

// Sem acento e minúsculo — o cmdk não ignora acentos, então "jose" não acharia "José".
function semAcento(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Com a busca vazia mostramos só alguns itens de cada grupo; digitando, entram todos
// (antes só os 8 primeiros clientes/trabalhos eram pesquisáveis).
const LIMITE_SEM_BUSCA = 8;

const GLOSSARIO:{ termo: string; definicao: string }[] = [
  { termo: 'Trabalho', definicao: 'O serviço técnico que a HBS presta para um cliente — reúne etapa, produção técnica, financeiro e cartório num só lugar.' },
  { termo: 'Documentos', definicao: 'Onde os documentos técnicos do trabalho (memorial, plantas, laudos etc.) são gerados e organizados.' },
  { termo: 'Reserva', definicao: 'Conta marcada como "reserva da empresa" em Contas — protegida do valor disponível para retirada.' },
  { termo: 'A receber', definicao: 'Lançamentos de entrada ainda pendentes de recebimento.' },
  { termo: 'A pagar', definicao: 'Lançamentos de saída ainda pendentes de pagamento.' },
  { termo: 'Repasse', definicao: 'Valor devido a um parceiro (comissionado, indicador, prestador) vinculado a um trabalho.' },
  { termo: 'Proposta', definicao: 'Orçamento comercial enviado ao cliente, antes de virar contrato.' },
  { termo: 'Contrato', definicao: 'Gerado ao aprovar uma proposta — ainda não é um Trabalho até ter o Trabalho criado a partir dele.' },
  ...Object.entries(ETAPA_DESCRICAO).map(([termo, definicao]) => ({ termo, definicao })),
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (path: string) => void;
  onNewTask: () => void;
  onNewServico?: () => void;
  onNewTransaction: (tipo: TransactionType) => void;
  onNewClient?: () => void;
}

function Tile({ icon: Icon }: { icon: React.ElementType }) {
  return (
    <span className="w-[22px] h-[22px] flex-none rounded-[5px] bg-neutral-soft grid place-items-center">
      <Icon className="w-[13px] h-[13px] text-mute-2" strokeWidth={1.75} />
    </span>
  );
}

export function CommandPalette({ open, onOpenChange, onNavigate, onNewTask, onNewTransaction, onNewClient, onNewServico }: Props) {
  const [snapshot, setSnapshot] = useState<{ clients: Client[]; processes: Process[]; tasks: Task[]; documents: DocumentRecord[] }>({ clients: [], processes: [], tasks: [], documents: [] });
  const [busca, setBusca] = useState('');
  const buscando = busca.trim().length > 0;
  const { pathname } = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  // Contexto da tela em que a pessoa estava: "este cliente" e "este trabalho" viram o nome certo.
  const contexto = useMemo(() => {
    const mc = pathname.match(/^\/clientes\/([^/]+)$/);
    const mt = pathname.match(/^\/(?:trabalhos|producao)\/([^/]+)/);
    if (mc && mc[1] !== 'painel') {
      const c = snapshot.clients.find(x => x.id === mc[1]);
      if (c) return { rotulo: `Cliente · ${c.nome}`, cliente: c.nome };
    }
    if (mt && mt[1] !== 'quadro') {
      const p = snapshot.processes.find(x => x.id === mt[1]);
      if (p) {
        const c = snapshot.clients.find(x => x.id === p.clienteId);
        return { rotulo: `Trabalho · ${p.tipoTrabalho || p.objeto}`, trabalho: `${p.objeto}${c ? ` de ${c.nome}` : ''}`, cliente: c?.nome };
      }
    }
    const areas: [string, string][] = [['/clientes', 'Clientes'], ['/trabalhos', 'Trabalhos'], ['/caixa', 'Financeiro'], ['/producao', 'Documentos'], ['/comercial', 'Propostas e contratos']];
    return { rotulo: pathname === '/' ? 'Início' : areas.find(([p]) => pathname.startsWith(p))?.[1] || 'Início' } as { rotulo: string; cliente?: string; trabalho?: string };
  }, [pathname, snapshot]);

  const exemplos = [
    'O que está atrasado?',
    ...(contexto.cliente ? ['Crie uma cobrança para este cliente.'] : ['Recebi 500 do cliente']),
    ...(contexto.trabalho ? ['Gere o documento deste trabalho.'] : []),
    'Quem precisa de retorno hoje?',
  ];

  useEffect(() => {
    if (open) {
      setBusca('');
      setSnapshot({
        clients: getClients(),
        processes: getProcesses(),
        tasks: getTasks().filter(t => t.status !== 'Concluída'),
        documents: getDocuments(),
      });
    }
  }, [open]);

  const limitar = <T,>(lista: T[]) => (buscando ? lista : lista.slice(0, LIMITE_SEM_BUSCA));

  const processItems = useMemo(() => {
    return snapshot.processes.map((p) => {
      const c = snapshot.clients.find((c) => c.id === p.clienteId);
      return { ...p, displayName: `${c?.nome || '?'} — ${p.objeto || 'Serviço'}` };
    });
  }, [snapshot]);

  // Documentos gerados (memorial, laudo…) — pesquisáveis pelo nome do cliente, do trabalho e do tipo.
  const documentItems = useMemo(() => {
    return snapshot.documents.map((d) => {
      const trabalho = snapshot.processes.find((p) => p.id === d.processId);
      const clienteId = d.clienteId || trabalho?.clienteId;
      const cliente = snapshot.clients.find((c) => c.id === clienteId);
      const tipo = DOCUMENT_REGISTRY.find(f => f.slug === d.tipoTecnico)?.label || '';
      const texto = `${d.nome} ${cliente?.nome || ''} ${trabalho?.objeto || ''} ${tipo}`;
      return {
        ...d,
        clienteNome: cliente?.nome || trabalho?.objeto || '',
        tipoLabel: tipo,
        path: d.tipoTecnico && d.processId ? `/producao/${d.processId}/${d.tipoTecnico}` : clienteId ? `/clientes/${clienteId}` : '/producao',
        busca: `documento ${texto} ${semAcento(texto)} ${d.id}`,
      };
    });
  }, [snapshot]);

  // Qualquer texto digitado pode virar um pedido pro Assistente HBS ("recebi 500 do José").
  function pedirAoAssistente() {
    let texto = busca.trim();
    if (!texto) return;
    if (contexto.cliente) texto = texto.replace(/\best[ea] cliente\b/gi, `o cliente ${contexto.cliente}`);
    if (contexto.trabalho) texto = texto.replace(/\beste trabalho\b/gi, `o trabalho ${contexto.trabalho}`);
    onOpenChange(false);
    window.dispatchEvent(new CustomEvent('hbs:assistente', { detail: texto }));
  }

  function go(path: string) {
    onOpenChange(false);
    onNavigate(path);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      overlayClassName="bg-[hsl(216_10%_10%_/_0.32)] backdrop-blur-[2px]"
      contentClassName="left-1/2 -translate-x-1/2 top-[8vh] w-[calc(100%-24px)] max-w-[760px] max-h-[84vh] rounded-[14px] border border-border bg-card shadow-[0_12px_32px_rgba(15,27,45,.16)] flex flex-col"
      commandClassName="rounded-[14px] flex flex-col min-h-0 [&_[cmdk-input-wrapper]]:mx-6 [&_[cmdk-input-wrapper]]:min-h-14 [&_[cmdk-input-wrapper]]:px-4 [&_[cmdk-input-wrapper]]:border-2 [&_[cmdk-input-wrapper]]:border-blue [&_[cmdk-input-wrapper]]:rounded-[12px] [&_[cmdk-input-wrapper]]:bg-card [&_[cmdk-input]]:h-[52px] [&_[cmdk-input]]:text-[17px] [&_[cmdk-input]]:font-medium [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[.06em]"
    >
      <div className="px-6 pt-5 pb-3.5 flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">Comando {BRAND_NAME}</span>
        <span className="text-[24px] leading-tight font-bold -tracking-[.015em]">O que você precisa?</span>
        <span className="text-[14px] text-muted-foreground">Busque um cliente, trabalho ou documento, ou peça em português. Nada é feito sem o seu OK.</span>
        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[13px]">
          <span className="font-semibold text-muted-foreground">Contexto</span>
          <span className="inline-flex items-center h-[26px] px-2.5 rounded-full bg-neutral-bg font-semibold">{contexto.rotulo}</span>
          <span className="text-muted-foreground">· vem da tela em que você estava</span>
        </div>
      </div>
      <CommandInput ref={inputRef} value={busca} onValueChange={setBusca} placeholder="Ex.: “José Alfredo” ou “recebi 500 do José”" />
      <div className="flex flex-wrap gap-2 px-6 pt-3 pb-3.5 border-b border-divider">
        {exemplos.map(e => (
          <button key={e} type="button" onClick={() => { setBusca(e); inputRef.current?.focus(); }}
            className={'inline-flex items-center min-h-8 px-3 rounded-full border text-[13px] font-medium transition-colors ' + (busca === e ? 'bg-navy border-navy text-white' : 'bg-card border-input-border hover:border-muted-foreground-2')}>
            {e}
          </button>
        ))}
      </div>
      <CommandList className="p-2 max-h-none flex-1 min-h-0 overflow-y-auto">
        <CommandEmpty className="py-8 text-center">
          <div className="text-[13px] font-medium">Nenhum cadastro encontrado.</div>
          <div className="text-xs text-muted-foreground mt-1">Aperte Enter para pedir ao Assistente, ou tente o nome do cliente ou do projeto.</div>
        </CommandEmpty>

        <CommandGroup heading="Navegação">
          <CommandItem onSelect={() => go('/')} className="gap-3 py-2"><Tile icon={LayoutGrid} /><span className="text-[13px]">Início</span></CommandItem>
          <CommandItem onSelect={() => go('/clientes')} className="gap-3 py-2"><Tile icon={Users} /><span className="text-[13px]">Clientes</span></CommandItem>
          <CommandItem onSelect={() => go('/trabalhos')} className="gap-3 py-2"><Tile icon={FolderKanban} /><span className="text-[13px]">Trabalhos</span></CommandItem>
          <CommandItem onSelect={() => go('/producao')} className="gap-3 py-2"><Tile icon={FileText} /><span className="text-[13px]">Documentos</span></CommandItem>
          <CommandItem onSelect={() => go('/comercial')} className="gap-3 py-2"><Tile icon={Receipt} /><span className="text-[13px]">Propostas e contratos</span></CommandItem>
          <CommandItem onSelect={() => go('/caixa')} className="gap-3 py-2"><Tile icon={Receipt} /><span className="text-[13px]">Financeiro</span></CommandItem>
          <CommandItem onSelect={() => go('/caixa/relatorios')} className="gap-3 py-2"><Tile icon={BarChart3} /><span className="text-[13px]">Relatórios</span></CommandItem>
          <CommandItem onSelect={() => go('/cartorio')} className="gap-3 py-2"><Tile icon={ScrollText} /><span className="text-[13px]">Cartório</span></CommandItem>
          <CommandItem onSelect={() => go('/tarefas')} className="gap-3 py-2"><Tile icon={ListTodo} /><span className="text-[13px]">Agenda e tarefas</span></CommandItem>
          <CommandItem onSelect={() => go('/configuracoes')} className="gap-3 py-2"><Tile icon={SettingsIcon} /><span className="text-[13px]">Configurações</span></CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Ações rápidas">
          {onNewServico && (
            <CommandItem onSelect={() => { onOpenChange(false); onNewServico(); }} className="gap-3 py-2">
              <Tile icon={Plus} /><span className="text-[13px] font-medium">Novo trabalho</span><span className="text-[11px] text-mute-2 ml-auto">cliente, trabalho e conferir</span>
            </CommandItem>
          )}
          <CommandItem onSelect={() => { onOpenChange(false); onNewTransaction('Entrada'); }} className="gap-3 py-2">
            <Tile icon={ArrowUpCircle} /><span className="text-[13px]">Nova receita</span>
          </CommandItem>
          <CommandItem onSelect={() => { onOpenChange(false); onNewTransaction('Saída'); }} className="gap-3 py-2">
            <Tile icon={ArrowDownCircle} /><span className="text-[13px]">Nova despesa</span>
          </CommandItem>
          {onNewClient && (
            <CommandItem onSelect={() => { onOpenChange(false); onNewClient(); }} className="gap-3 py-2">
              <Tile icon={UserPlus} /><span className="text-[13px]">Novo cliente</span>
            </CommandItem>
          )}
          <CommandItem onSelect={() => { onOpenChange(false); onNewTask(); }} className="gap-3 py-2">
            <Tile icon={Plus} /><span className="text-[13px]">Nova tarefa</span>
          </CommandItem>
          <CommandItem onSelect={() => go('/caixa')} className="gap-3 py-2">
            <Tile icon={MessageCircle} /><span className="text-[13px]">Cobrar vencidos em lote</span>
          </CommandItem>
          <CommandItem onSelect={() => go('/cartorio')} className="gap-3 py-2">
            <Tile icon={ShieldAlert} /><span className="text-[13px]">Registrar exigência de cartório</span>
          </CommandItem>
        </CommandGroup>

        {processItems.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Trabalhos">
              {limitar(processItems).map((p) => (
                <CommandItem key={p.id} value={`trabalho ${p.displayName} ${semAcento(p.displayName)} ${p.id}`} onSelect={() => go(`/trabalhos/${p.id}`)} className="gap-3 py-2">
                  <Tile icon={FolderKanban} />
                  <span className="text-[13px] truncate flex-1">{p.displayName}</span>
                  <span className="text-[11px] text-mute-3 font-mono-hbs">projeto</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {buscando && documentItems.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Documentos">
              {documentItems.map((d) => (
                <CommandItem key={d.id} value={d.busca} onSelect={() => go(d.path)} className="gap-3 py-2">
                  <Tile icon={FileText} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] truncate">{d.nome}</span>
                    {d.clienteNome && <span className="block text-[11px] text-mute-2 truncate">{d.clienteNome}</span>}
                  </span>
                  <span className="text-[11px] text-mute-3 font-mono-hbs">{d.tipoLabel ? d.tipoLabel.toLowerCase() : 'documento'}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {snapshot.tasks.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Tarefas pendentes">
              {limitar(snapshot.tasks).map((t) => (
                <CommandItem key={t.id} value={`tarefa ${t.titulo} ${semAcento(t.titulo || '')} ${t.id}`} onSelect={() => go('/tarefas')} className="gap-3 py-2">
                  <Tile icon={ListTodo} />
                  <span className="text-[13px] truncate flex-1">{t.titulo}</span>
                  <span className="text-[11px] text-mute-3 font-mono-hbs">tarefa</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Glossário">
          {GLOSSARIO.map(g => (
            <CommandItem key={g.termo} value={`glossário ${g.termo}`} onSelect={() => toast.info(g.termo, { description: g.definicao })} className="gap-3 py-2">
              <Tile icon={HelpCircle} />
              <span className="text-[13px] truncate flex-1">{g.termo}</span>
              <span className="text-[11px] text-mute-3 font-mono-hbs">o que é isso?</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {snapshot.clients.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Clientes">
              {limitar(snapshot.clients).map((c) => (
                <CommandItem key={c.id} value={`cliente ${c.nome} ${semAcento(c.nome || '')} ${c.id}`} onSelect={() => go(`/clientes/${c.id}`)} className="gap-3 py-2">
                  <Tile icon={Users} />
                  <span className="text-[13px] truncate flex-1">{c.nome}</span>
                  <span className="text-[11px] text-mute-3 font-mono-hbs">cliente</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {buscando && (
          <CommandGroup heading="Assistente HBS" forceMount>
            <CommandItem value={`__assistente__ ${busca}`} onSelect={pedirAoAssistente} className="gap-3 py-2" forceMount>
              <span className="w-[22px] h-[22px] flex-none rounded-[5px] bg-accent-soft grid place-items-center"><Sparkles className="w-[13px] h-[13px] text-accent" strokeWidth={1.75} /></span>
              <span className="text-[13px] truncate">Pedir ao Assistente: <span className="font-medium">“{busca.trim()}”</span></span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
