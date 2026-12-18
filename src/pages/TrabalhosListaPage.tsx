import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useShell } from '@/hooks/use-shell';
import { getProcesses, getClients, getDocuments, getTasks, getHistorico, registrarEvento } from '@/lib/storage';
import { linhasTrabalhos, type FiltroLista, type LinhaTrabalho } from '@/lib/trabalhos/situacao';
import { linkWhatsApp } from '@/lib/mensagens';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { cn } from '@/lib/utils';
import { FAIXA_CABECALHO, ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';
import { SubTabs, Segmentos } from '@/components/SubTabs';
import { TRABALHOS_TABS, TRABALHOS_VISOES } from '@/lib/navigation';

const FILTROS: { id: FiltroLista; label: string; ponto?: string }[] = [
  { id: 'ativos', label: 'Ativos' },
  { id: 'atrasados', label: 'Atrasados', ponto: 'bg-late' },
  { id: 'parados', label: 'Parados', ponto: 'bg-warn-bar' },
  { id: 'semana', label: 'Vencem nesta semana' },
  { id: 'concluidos', label: 'Concluídos' },
];

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

/** Lista de Trabalhos do HBS v2 (molde docs/design/Trabalhos.dc.html). A visão antiga (Fluxo/Kanban)
 *  continua no código em TrabalhosPage.tsx, aberta em /trabalhos/quadro, sem link. */
/** Barra de progresso das etapas: verde concluído, âmbar parado, vermelho atrasado; senão, cor de ação. */
function Progresso({ l, largura = 'w-[120px]' }: { l: LinhaTrabalho; largura?: string }) {
  const cor = l.situacao.chave === 'concluido' ? 'bg-ok' : l.situacao.chave === 'atrasado' ? 'bg-late' : l.situacao.chave === 'parado' ? 'bg-warn-bar' : 'bg-action';
  return <div className={cn('h-1.5 rounded-[2px] bg-muted', largura)}><span className={cn('block h-1.5 rounded-[2px]', cor)} style={{ width: `${Math.round(l.progresso * 100)}%` }} /></div>;
}

export default function TrabalhosListaPage() {
  const shell = useShell();
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState<FiltroLista>('ativos');
  const [busca, setBusca] = useState('');
  // 20 por vez: a lista longa não empurra o resto da tela; "Mostrar mais" traz os próximos.
  const [limite, setLimite] = useState(20);
  const [key, setKey] = useState(0);
  const hoje = new Date().toISOString().slice(0, 10);

  const linhas = useMemo(() => {
    void key; void shell.refreshKey;
    return linhasTrabalhos({
      hoje, processes: getProcesses(), clients: getClients(), documentos: getDocuments(),
      transacoes: shell.allTransactions, tarefas: getTasks(), eventos: getHistorico(),
    });
  }, [hoje, key, shell.refreshKey, shell.allTransactions]);

  const contagem = (f: FiltroLista) => linhas.filter(l => l.filtros.has(f)).length;
  const q = semAcento(busca.trim());
  const filtradas = linhas.filter(l => l.filtros.has(filtro)).filter(l => !q || [l.trabalho.tipoTrabalho, l.trabalho.objeto, l.trabalho.endereco, l.cliente?.nome].some(v => semAcento(v || '').includes(q)));
  const visiveis = filtradas.slice(0, limite);
  const ativos = contagem('ativos');

  function executar(l: LinhaTrabalho) {
    const a = l.proximo.acao;
    if (a.tipo === 'documento') { navigate(`/producao/${l.trabalho.id}/${a.slug}`); return; }
    if (a.tipo === 'lembrete') {
      const c = l.cliente;
      if (!c?.telefone?.ddd || !c.telefone.numero) { toast.error('O cliente não tem WhatsApp cadastrado.'); return; }
      const msg = `Olá, ${c.nome.split(' ')[0]}! Tudo bem? Para darmos andamento ao trabalho "${l.trabalho.objeto}", precisamos de: ${a.assunto}. Qualquer dúvida, estou à disposição.`;
      window.open(linkWhatsApp(c.telefone.ddd, c.telefone.numero, msg), '_blank', 'noreferrer');
      registrarEvento({ modulo: 'Trabalhos', texto: `Lembrete enviado ao cliente: ${a.assunto}`, clienteId: l.trabalho.clienteId, trabalhoId: l.trabalho.id });
      setKey(k => k + 1);
      return;
    }
    const aba: Record<string, string> = { cartorio: 'cartorio', checklist: 'checklist' };
    navigate(`/trabalhos/${l.trabalho.id}${a.secao && aba[a.secao] ? `?aba=${aba[a.secao]}` : ''}`);
  }

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pb-14 animate-hbs-in">
      <SubTabs items={TRABALHOS_TABS} />
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-1.5">
          <span className={ROTULO_CABECALHO}>Trabalhos</span>
          <h1 className={TITULO_CABECALHO}>Trabalhos</h1>
          <p className="text-[15px] text-muted-foreground">
            {ativos === 0 ? 'Nenhum trabalho ativo.' : `${ativos} ${ativos === 1 ? 'trabalho ativo' : 'trabalhos ativos'}. Os que precisam de você aparecem primeiro.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmentos grupos={[TRABALHOS_VISOES]} />
          <Botao variante="primario" onClick={() => shell.openNovoServico()}><Plus className="w-4 h-4" /> Novo trabalho</Botao>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex-[1_1_280px] max-w-[380px] flex items-center gap-2.5 min-h-11 px-3.5 border border-input-border rounded-[10px] bg-card text-muted-foreground focus-within:ring-2 focus-within:ring-blue">
          <Search className="w-[18px] h-[18px] flex-none" />
          <span className="sr-only">Buscar trabalho</span>
          <input type="search" value={busca} onChange={e => { setBusca(e.target.value); setLimite(20); }} placeholder="Cliente, tipo ou endereço" className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground" />
        </label>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar trabalhos">
          {FILTROS.map(f => {
            const on = filtro === f.id;
            const n = contagem(f.id);
            return (
              <button key={f.id} role="tab" aria-selected={on} onClick={() => { setFiltro(f.id); setLimite(20); }}
                className={cn('inline-flex items-center gap-2 min-h-9 px-3.5 rounded-full text-[14px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue',
                  on ? 'bg-navy border-navy text-white font-semibold' : 'bg-card border-input-border text-foreground font-medium hover:border-muted-foreground-2')}>
                {f.ponto && n > 0 && <span className={cn('w-2 h-2 rounded-full', f.ponto)} />}
                {f.label}{f.id !== 'concluidos' && ` · ${n}`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-card border border-border rounded-[12px] overflow-x-auto">
        {visiveis.length === 0 ? (
          <EmptyState
            texto={busca.trim() ? 'Nenhum trabalho com essa busca.' : 'Nenhum trabalho neste filtro.'}
            acao={!busca.trim() && <Botao pequeno onClick={() => shell.openNovoServico()}>Novo trabalho</Botao>}
          />
        ) : (
          <>
          <ul className="md:hidden divide-y divide-divider" aria-label="Trabalhos">
            {visiveis.map(l => {
              const atrasado = l.situacao.chave === 'atrasado';
              return (
                <li key={l.trabalho.id} className="flex flex-col gap-2.5 px-4 py-4">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <Link to={`/trabalhos/${l.trabalho.id}`} className="text-[15px] font-semibold text-foreground hover:text-action">{l.trabalho.tipoTrabalho || l.trabalho.objeto}</Link>
                      <span className="text-[13px] text-muted-foreground truncate">{[l.cliente?.nome, l.trabalho.tipoTrabalho ? l.trabalho.objeto : null].filter(Boolean).join(' · ') || '—'}</span>
                    </div>
                    <StatusChip tone={l.situacao.tone}>{l.situacao.texto}</StatusChip>
                  </div>
                  <div className="flex items-center gap-3 text-[13px]">
                    <span className="text-foreground truncate flex-1 min-w-0">{l.etapaTexto}</span>
                    <span className={cn('font-mono-hbs flex-none', atrasado ? 'text-late font-semibold' : 'text-muted-foreground')}>{l.trabalho.prazo ? dataCurta(l.trabalho.prazo) : '—'}</span>
                  </div>
                  <Progresso l={l} largura="w-full" />
                  <Botao pequeno onClick={() => executar(l)} className="w-full"><span className="truncate">{l.proximo.rotulo}</span></Botao>
                </li>
              );
            })}
          </ul>
          <table className="hidden md:table w-full min-w-[940px] border-collapse">
            <thead>
              <tr>
                {[['Trabalho', '26%'], ['Cliente', '18%'], ['Status', '14%'], ['Etapa', '17%'], ['Prazo', '8%'], ['Próximo passo', '17%']].map(([t, w]) => (
                  <th key={t} scope="col" style={{ width: w }} className="text-left text-[12px] font-semibold text-muted-foreground px-4 py-3 bg-bg-header border-b border-border">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map(l => {
                const atrasado = l.situacao.chave === 'atrasado';
                                return (
                  <tr key={l.trabalho.id} className="group [&>td]:px-4 [&>td]:py-3.5 [&>td]:border-b [&>td]:border-divider [&:last-child>td]:border-b-0 hover:[&>td]:bg-bg-header align-middle">
                    <td>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <Link to={`/trabalhos/${l.trabalho.id}`} className="text-[15px] font-semibold text-foreground hover:text-action truncate">{l.trabalho.tipoTrabalho || l.trabalho.objeto}</Link>
                        {l.trabalho.tipoTrabalho && l.trabalho.objeto && <span className="text-[13px] text-muted-foreground truncate">{l.trabalho.objeto}</span>}
                      </div>
                    </td>
                    <td className="text-[14px]">
                      {l.cliente ? <Link to={`/clientes/${l.cliente.id}`} className="text-foreground hover:text-action">{l.cliente.nome}</Link> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td><StatusChip tone={l.situacao.tone}>{l.situacao.texto}</StatusChip></td>
                    <td>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[13px] text-foreground">{l.etapaTexto}</span>
                        <Progresso l={l} />
                      </div>
                    </td>
                    <td className={cn('text-[14px] font-mono-hbs', atrasado ? 'text-late font-semibold' : 'text-foreground')}>{l.trabalho.prazo ? dataCurta(l.trabalho.prazo) : '—'}</td>
                    <td><Botao pequeno onClick={() => executar(l)} className="max-w-full"><span className="truncate">{l.proximo.rotulo}</span></Botao></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
      {visiveis.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-muted-foreground">Mostrando {visiveis.length} de {filtradas.length} · clique no trabalho para ver tudo dele: etapas, documentos, tarefas e valores.</p>
          {filtradas.length > visiveis.length && <Botao pequeno onClick={() => setLimite(n => n + 20)}>Mostrar mais</Botao>}
        </div>
      )}
    </div>
  );
}
