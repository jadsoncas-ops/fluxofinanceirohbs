import { useEffect, useState, useMemo } from 'react';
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

// Sem acento e minúsculo — o cmdk não ignora acentos, então "jose" não acharia "José".
function semAcento(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Com a busca vazia mostramos só alguns itens de cada grupo; digitando, entram todos
// (antes só os 8 primeiros clientes/trabalhos eram pesquisáveis).
const LIMITE_SEM_BUSCA = 8;

const GLOSSARIO:{ termo: string; definicao: string }[] = [
  { termo: 'Trabalho', definicao: 'O serviço técnico que a HBS presta para um cliente — reúne etapa, produção técnica, financeiro e cartório num só lugar.' },
  { termo: 'Produção técnica', definicao: 'Onde os documentos técnicos do trabalho (memorial, plantas, laudos etc.) são gerados e organizados.' },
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
    const texto = busca.trim();
    if (!texto) return;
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
      contentClassName="left-1/2 -translate-x-1/2 top-[12vh] w-full max-w-[580px] max-h-[68vh] rounded-[14px] border-0 shadow-palette"
      commandClassName="rounded-[14px]"
    >
      <CommandInput value={busca} onValueChange={setBusca} placeholder="Buscar ou pedir algo — ex.: “José Alfredo” ou “recebi 500 do José”" className="text-[14.5px]" />
      <CommandList className="p-2">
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
          <CommandItem onSelect={() => go('/caixa/visao-geral')} className="gap-3 py-2"><Tile icon={Receipt} /><span className="text-[13px]">Financeiro</span></CommandItem>
          <CommandItem onSelect={() => go('/caixa/relatorios')} className="gap-3 py-2"><Tile icon={BarChart3} /><span className="text-[13px]">Relatórios</span></CommandItem>
          <CommandItem onSelect={() => go('/cartorio')} className="gap-3 py-2"><Tile icon={ScrollText} /><span className="text-[13px]">Cartório</span></CommandItem>
          <CommandItem onSelect={() => go('/tarefas')} className="gap-3 py-2"><Tile icon={ListTodo} /><span className="text-[13px]">Agenda e tarefas</span></CommandItem>
          <CommandItem onSelect={() => go('/configuracoes')} className="gap-3 py-2"><Tile icon={SettingsIcon} /><span className="text-[13px]">Configurações</span></CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Ações rápidas">
          {onNewServico && (
            <CommandItem onSelect={() => { onOpenChange(false); onNewServico(); }} className="gap-3 py-2">
              <Tile icon={Plus} /><span className="text-[13px] font-medium">Novo serviço</span><span className="text-[11px] text-mute-2 ml-auto">cliente, serviço e parcelas</span>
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
          <CommandItem onSelect={() => go('/')} className="gap-3 py-2">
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
