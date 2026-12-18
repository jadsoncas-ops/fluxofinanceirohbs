import { TRABALHOS_TABS } from '@/lib/navigation';
import { SubTabs } from '@/components/SubTabs';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, FileStack, Trash2, Clock, Search, X } from 'lucide-react';
import { getDocuments, getClients, getProcesses, deleteDocument } from '@/lib/storage';
import { DocumentRecord, DocumentSituacao, TipoDocumentoTecnico } from '@/lib/types';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { StatusBadge, type BadgeTone } from '@/components/StatusBadge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { OperationContextBar } from '@/components/OperationContextBar';
import { excluirComDesfazer } from '@/lib/lixeira';

type Aba = 'Em produção' | 'Recentes' | 'Concluídos' | 'Modelos';
const ABAS: Aba[] = ['Em produção', 'Recentes', 'Concluídos', 'Modelos'];

const SITUACAO_TONE: Record<DocumentSituacao, BadgeTone> = {
  Vigente: 'success',
  Pendente: 'warning',
  Entregue: 'accent',
  Modelo: 'neutral',
  'Em produção': 'warning',
  'Em revisão': 'warning',
  Rascunho: 'neutral',
  Desatualizado: 'destructive',
  Concluído: 'success', Aprovado: 'success', Enviado: 'accent', Arquivado: 'neutral',
};

function semAcento(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function extOf(nome: string) {
  const m = nome.match(/\.([a-zA-Z0-9]{2,4})$/);
  return (m ? m[1] : 'DOC').toUpperCase();
}

export default function ProducaoPage() {
  const [aba, setAba] = useState<Aba>('Em produção');
  const [escolhendoTipo, setEscolhendoTipo] = useState<TipoDocumentoTecnico | null>(null);
  const [buscaTrabalho, setBuscaTrabalho] = useState('');
  const [key, setKey] = useState(0);
  const [documentoParaExcluir, setDocumentoParaExcluir] = useState<{ id: string; nome: string } | null>(null);
  const [somenteRevisao, setSomenteRevisao] = useState(false);
  const [buscaDocumento, setBuscaDocumento] = useState('');
  const navigate = useNavigate();

  // `todosProcessos` inclui arquivados: um documento de trabalho arquivado continua mostrando
  // (e sendo achado pelo) nome do cliente. `processes` (sem arquivados) é só pra escolher trabalho.
  const { documentos, clients, processes, todosProcessos } = useMemo(() => {
    void key;
    const todosProcessos = getProcesses();
    return { documentos: getDocuments(), clients: getClients(), processes: todosProcessos.filter(p => !p.isArchived), todosProcessos };
  }, [key]);

  function removerDocumento(e: React.MouseEvent, id: string, nome: string) {
    e.stopPropagation();
    setDocumentoParaExcluir({ id, nome });
  }

  function confirmarExclusaoDocumento() {
    if (!documentoParaExcluir) return;
    const d = documentoParaExcluir;
    excluirComDesfazer('Documento', d.nome, l => deleteDocument(d.id, l));
    setDocumentoParaExcluir(null);
    setKey(k => k + 1);
  }

  const tipoLabel = (d: DocumentRecord) => DOCUMENT_REGISTRY.find(f => f.slug === d.tipoTecnico)?.label;

  const vinculoNome = (d: DocumentRecord) => {
    const clienteId = d.clienteId || todosProcessos.find(p => p.id === d.processId)?.clienteId;
    if (clienteId) return clients.find(c => c.id === clienteId)?.nome || 'Cliente';
    if (d.processId) {
      const p = todosProcessos.find(p => p.id === d.processId);
      if (p) return p.objeto || 'Trabalho';
    }
    return 'Modelos';
  };

  const termoBusca = semAcento(buscaDocumento.trim());
  const buscandoDocumento = termoBusca.length > 0;

  function casaBusca(d: DocumentRecord) {
    const trabalho = todosProcessos.find(p => p.id === d.processId);
    const texto = semAcento(`${d.nome} ${vinculoNome(d)} ${trabalho?.objeto || ''} ${tipoLabel(d) || ''}`);
    return termoBusca.split(/\s+/).every(palavra => texto.includes(palavra));
  }

  const filtrados = documentos.filter(d => {
    if (somenteRevisao && d.situacao !== 'Em revisão') return false;
    // Buscando, procura em todas as abas — o documento gerado vai pra "Concluídos", não pra aba que abre primeiro.
    if (buscandoDocumento) return casaBusca(d);
    if (aba === 'Modelos') return d.situacao === 'Modelo';
    if (aba === 'Concluídos') return d.situacao === 'Concluído' || d.situacao === 'Entregue' || d.situacao === 'Vigente';
    if (aba === 'Recentes') return true;
    return d.situacao === 'Em produção' || d.situacao === 'Em revisão' || d.situacao === 'Pendente' || d.situacao === 'Rascunho';
  });

  const contagem = (a: Aba) => documentos.filter(d => {
    if (a === 'Modelos') return d.situacao === 'Modelo';
    if (a === 'Concluídos') return d.situacao === 'Concluído' || d.situacao === 'Entregue' || d.situacao === 'Vigente';
    if (a === 'Recentes') return true;
    return d.situacao === 'Em produção' || d.situacao === 'Em revisão' || d.situacao === 'Pendente' || d.situacao === 'Rascunho';
  }).length;

  function clienteNome(id: string) {
    return clients.find(c => c.id === id)?.nome || 'Cliente';
  }

  const processosFiltrados = processes.filter(p => {
    if (!buscaTrabalho.trim()) return true;
    const q = buscaTrabalho.toLowerCase();
    return (p.objeto || '').toLowerCase().includes(q) || clienteNome(p.clienteId).toLowerCase().includes(q);
  });

  const grupos = Array.from(new Set(DOCUMENT_REGISTRY.map(f => f.grupo)));

  return (
    <div className="space-y-[22px] pb-10 animate-hbs-in">
      <SubTabs items={TRABALHOS_TABS} />
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[12px] uppercase tracking-[.12em] text-accent font-semibold mb-1">Biblioteca de documentos</div>
          <h1 className="text-[24px] font-semibold -tracking-[.03em]">Documentos técnicos</h1>
          <p className="text-[13px] text-muted-foreground mt-1 max-w-[680px]">Crie documentos padronizados a partir dos dados que já estão no cliente e no trabalho. Você revisa, gera e o sistema organiza tudo automaticamente.</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-[12.5px] text-mute-2 bg-card border border-border rounded-xl px-3 py-2.5">
          <span className="w-2 h-2 rounded-full bg-success" /> {DOCUMENT_REGISTRY.filter(f => f.disponivel).length} modelos disponíveis
        </div>
      </div>

      <OperationContextBar eyebrow="Documentos" title="Gere a peça certa a partir do trabalho" description="Os dados do cliente, proprietários e serviço entram no documento para você revisar antes de gerar." next="Escolher modelo" onNext={() => document.getElementById('modelos-hbs')?.scrollIntoView({ behavior: 'smooth' })} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {[
          ['1', 'Escolha o modelo', 'Memorial, requerimento, laudo e outros'],
          ['2', 'Selecione o trabalho', 'Os dados do cliente entram automaticamente'],
          ['3', 'Revise e gere', 'Salve uma versão organizada no sistema'],
        ].map(([n, title, text]) => (
          <div key={n} className="bg-card border border-border rounded-xl px-3.5 py-3 flex items-start gap-3">
            <span className="w-7 h-7 rounded-lg bg-accent-soft text-accent grid place-items-center text-[12px] font-semibold flex-none">{n}</span>
            <div><div className="text-[12px] font-semibold">{title}</div><div className="text-[12.5px] text-mute-2 mt-0.5 leading-[1.35]">{text}</div></div>
          </div>
        ))}
      </div>

      <section id="modelos-hbs">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div><div className="text-[16px] font-semibold">Escolha um modelo</div><div className="text-[12px] text-mute-2 mt-0.5">Organizados do jeito que você pensa no trabalho.</div></div>
          <span className="text-[12.5px] text-mute-2">{DOCUMENT_REGISTRY.length} modelos</span>
        </div>
        <div className="space-y-5">
          {grupos.map(grupo => (
            <div key={grupo}>
              <div className="flex items-center gap-2 mb-2"><span className="text-[12px] uppercase tracking-[.1em] font-semibold text-mute-2">{grupo}</span><span className="h-px bg-border flex-1" /></div>
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' }}>
                {DOCUMENT_REGISTRY.filter(f => f.grupo === grupo).map(f => (
                  <div key={f.slug} className={cn('group bg-card border border-border rounded-xl p-4 flex flex-col hover:border-accent/50 hover:shadow-card-hover transition-all', !f.disponivel && 'opacity-60')}>
                    <div className="flex items-start justify-between gap-3"><span className="w-9 h-9 rounded-lg bg-accent-soft grid place-items-center text-lg">{f.icon}</span><span className={cn('text-[12px] px-2 py-1 rounded-full', f.disponivel ? 'bg-success-soft text-success' : 'bg-surface-2 text-mute-2')}>{f.disponivel ? 'Pronto' : 'Em breve'}</span></div>
                    <div className="text-[13.5px] font-semibold mt-3">{f.label}</div>
                    <p className="text-[12px] text-muted-foreground mt-1.5 leading-[1.45] flex-1">{f.descricao}</p>
                    <button onClick={() => f.disponivel && setEscolhendoTipo(f.slug)} disabled={!f.disponivel} className="mt-4 h-9 w-full rounded-lg bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary-hover transition-colors disabled:bg-surface-2 disabled:text-mute-2 disabled:pointer-events-none">{f.disponivel ? 'Criar documento' : 'Indisponível'}</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="bg-card border border-border rounded-xl p-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {ABAS.map(a => (
          <button key={a} onClick={() => setAba(a)} className={cn('text-left rounded-lg px-3 py-2.5 border transition-all', aba === a ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-surface-2 border-transparent hover:border-border-hover')}>
            <div className="flex items-center justify-between gap-2"><span className="text-[12.5px] font-semibold truncate">{a}</span><span className={cn('text-[12.5px] font-mono-hbs', aba === a ? 'text-primary-foreground/75' : 'text-mute-2')}>{contagem(a)}</span></div>
            <div className={cn('h-1 rounded-full mt-2', aba === a ? 'bg-white/25' : 'bg-border')}><div className={cn('h-full rounded-full', aba === a ? 'bg-white/80' : 'bg-accent')} style={{ width: `${contagem(a) ? Math.max(12, Math.min(100, contagem(a) * 12)) : 0}%` }} /></div>
          </button>
        ))}
      </div>

      {/* Filtro rápido — quem precisa agir primeiro (documento ainda em revisão) sem precisar abrir
          cada aba procurando. */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-[420px]">
          <Search className="w-3.5 h-3.5 text-mute-2 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={buscaDocumento}
            onChange={e => setBuscaDocumento(e.target.value)}
            placeholder="Buscar documento por cliente, trabalho ou tipo"
            className="h-8 pl-8 pr-8 text-[12.5px]"
          />
          {buscaDocumento && (
            <button onClick={() => setBuscaDocumento('')} aria-label="Limpar busca" className="absolute right-2 top-1/2 -translate-y-1/2 text-mute-2 hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => setSomenteRevisao(v => !v)}
          className={cn('h-8 px-2.5 rounded-lg text-[12.5px] font-medium flex items-center gap-1.5 border-2 transition-colors', somenteRevisao ? 'border-warning bg-warning-soft text-warning' : 'hover:border-hover text-muted-foreground')}
        >
          <Clock className="w-3 h-3" /> Pendente de revisão
        </button>
      </div>

      <section className="bg-card border border-border rounded-xl overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="py-14 text-center">
            <FileStack className="w-8 h-8 mx-auto text-mute-3 mb-3" strokeWidth={1.5} />
            {buscandoDocumento ? (
              <>
                <p className="text-sm font-medium">Nenhum documento encontrado para "{buscaDocumento.trim()}".</p>
                <p className="text-xs text-muted-foreground mt-1">Os documentos aparecem aqui assim que você salva ou imprime pelo gerador.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium">{aba === 'Concluídos' ? 'Nenhum documento concluído ainda.' : 'Nada por aqui ainda.'}</p>
                <p className="text-xs text-muted-foreground mt-1">{aba === 'Concluídos' ? 'Quando você finalizar uma revisão, o documento aparece aqui com data e versão.' : 'Escolha uma ferramenta acima para começar.'}</p>
              </>
            )}
          </div>
        ) : (
          filtrados.map(d => (
            <div
              key={d.id}
              onClick={() => d.tipoTecnico && d.processId && navigate(`/producao/${d.processId}/${d.tipoTecnico}`)}
              className={cn('group flex items-center gap-3 px-[18px] py-3 border-t border-3 hover:bg-surface-3 transition-colors', d.tipoTecnico && d.processId && 'cursor-pointer')}
            >
              <span className="w-[31px] h-[31px] flex-none rounded-[7px] bg-neutral-soft grid place-items-center text-[12px] font-mono-hbs text-mute-2">{extOf(d.nome)}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-medium truncate">{d.nome}</div>
                <div className="text-[12.5px] text-mute-2">{vinculoNome(d)}</div>
              </div>
              <span className="text-[12.5px] font-mono-hbs text-mute-2 flex-none">{new Date(d.updatedAt).toLocaleDateString('pt-BR')}</span>
              <span className="flex items-center gap-1 flex-none">
                {tipoLabel(d) && <StatusBadge tone="neutral">{tipoLabel(d)}</StatusBadge>}
                <StatusBadge tone={SITUACAO_TONE[d.situacao]}>{d.situacao}</StatusBadge>
              </span>
              <button onClick={e => removerDocumento(e, d.id, d.nome)} aria-label="Excluir documento" title="Excluir" className="acao-hover w-8 h-8 grid place-items-center rounded-[8px] text-mute-3 hover:bg-tone-red-bg hover:text-destructive flex-none">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </section>

      <Dialog open={!!escolhendoTipo} onOpenChange={v => { if (!v) { setEscolhendoTipo(null); setBuscaTrabalho(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Para qual trabalho?</DialogTitle>
          </DialogHeader>
          {processes.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">Nenhum trabalho cadastrado ainda. Crie um trabalho primeiro em Trabalhos.</p>
          ) : (
            <>
              <Input value={buscaTrabalho} onChange={e => setBuscaTrabalho(e.target.value)} placeholder="Buscar por trabalho ou cliente" className="h-9 text-[13px]" autoFocus />
              <div className="max-h-[360px] overflow-y-auto -mx-1 px-1 space-y-1.5">
                {processosFiltrados.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3 text-center">Nenhum trabalho encontrado.</p>
                ) : (
                  processosFiltrados.map(p => (
                    <button
                      key={p.id}
                      onClick={() => escolhendoTipo && navigate(`/producao/${p.id}/${escolhendoTipo}`)}
                      className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg border-2 hover:border-hover hover:bg-surface-3 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 text-mute-2 flex-none" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-medium truncate">{p.objeto}</div>
                        <div className="text-[12.5px] text-mute-2">{clienteNome(p.clienteId)}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!documentoParaExcluir} onOpenChange={v => !v && setDocumentoParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover documento</AlertDialogTitle>
            <AlertDialogDescription>
              Remover "{documentoParaExcluir?.nome}"? Fica 30 dias na lixeira, de onde dá para trazer de volta.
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
