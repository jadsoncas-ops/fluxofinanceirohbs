import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useShell } from '@/hooks/use-shell';
import { getProcesses, getClients, getDocuments, getTasks, getHistorico, getPropostas, registrarEvento } from '@/lib/storage';
import { linhasTrabalhos } from '@/lib/trabalhos/situacao';
import { linhasClientes, type FiltroClientes, type LinhaCliente } from '@/lib/clientes/lista';
import { linkWhatsApp } from '@/lib/mensagens';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { cn } from '@/lib/utils';
import { FAIXA_CABECALHO, ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';
import { SubTabs, Segmentos } from '@/components/SubTabs';
import { CLIENTES_TABS, CLIENTES_VISOES } from '@/lib/navigation';

const FILTROS: { id: FiltroClientes; label: string; ponto?: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'acao', label: 'Precisam de ação', ponto: 'bg-late' },
  { id: 'ativos', label: 'Com trabalho ativo' },
  { id: 'inativos', label: 'Inativos' },
];
const POR_PAGINA = 40;

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Lista de Clientes do HBS v2 (molde docs/design/Clientes.dc.html). O hub antigo (indicadores,
 *  cards e 6 abas) continua no código em components/crm/ClientesHub.tsx, aberto em /clientes/painel. */
export default function ClientesListaPage() {
  const shell = useShell();
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState<FiltroClientes>('todos');
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [key, setKey] = useState(0);
  const hoje = new Date().toISOString().slice(0, 10);

  const linhas = useMemo(() => {
    void key; void shell.refreshKey;
    const clientes = getClients();
    const eventos = getHistorico();
    const trabalhos = linhasTrabalhos({
      hoje, processes: getProcesses(), clients: clientes, documentos: getDocuments(),
      transacoes: shell.allTransactions, tarefas: getTasks(), eventos,
    });
    const ultimaAtividade = new Map<string, number>();
    const marcar = (id: string | null | undefined, ms: number | undefined) => { if (id && ms) ultimaAtividade.set(id, Math.max(ultimaAtividade.get(id) || 0, ms)); };
    eventos.forEach(e => marcar(e.clienteId, e.createdAt));
    shell.allTransactions.forEach(t => marcar(t.clienteId, t.updatedAt));
    getProcesses().forEach(p => marcar(p.clienteId, p.updatedAt));
    return linhasClientes({ hoje, clientes, trabalhos, propostas: getPropostas(), transacoes: shell.allTransactions, ultimaAtividade });
  }, [hoje, key, shell.refreshKey, shell.allTransactions]);

  const contagem = (f: FiltroClientes) => linhas.filter(l => l.filtros.has(f)).length;
  const q = semAcento(busca.trim());
  const qDig = busca.replace(/\D/g, '');
  const filtradas = linhas.filter(l => l.filtros.has(filtro)).filter(l => {
    if (!q) return true;
    const c = l.cliente;
    const textos = [c.nome, c.endereco?.cidade, c.endereco?.bairro, l.trabalho?.trabalho.objeto, l.trabalho?.trabalho.tipoTrabalho];
    if (textos.some(v => semAcento(v || '').includes(q))) return true;
    if (qDig.length >= 3) {
      const tel = `${c.telefone?.ddd || ''}${c.telefone?.numero || ''}`;
      return (c.documento || '').replace(/\D/g, '').includes(qDig) || tel.includes(qDig);
    }
    return false;
  });
  const visiveis = filtradas.slice(0, limite);

  function executar(l: LinhaCliente) {
    const a = l.proximaAcao.acao;
    if (a.tipo === 'novo_trabalho') { shell.openNovoTrabalho({ clienteId: l.cliente.id }); return; }
    if (a.tipo === 'proposta') { navigate('/comercial'); return; }
    if (a.tipo === 'cadastro') { navigate(`/clientes/${l.cliente.id}`); return; }
    const linha = a.linha;
    const acao = linha.proximo.acao;
    if (acao.tipo === 'documento') { navigate(`/producao/${linha.trabalho.id}/${acao.slug}`); return; }
    if (acao.tipo === 'lembrete') {
      const c = l.cliente;
      if (!c.telefone?.ddd || !c.telefone.numero) { toast.error('O cliente não tem WhatsApp cadastrado.'); return; }
      const msg = `Olá, ${c.nome.split(' ')[0]}! Tudo bem? Para darmos andamento ao trabalho "${linha.trabalho.objeto}", precisamos de: ${acao.assunto}. Qualquer dúvida, estou à disposição.`;
      window.open(linkWhatsApp(c.telefone.ddd, c.telefone.numero, msg), '_blank', 'noreferrer');
      registrarEvento({ modulo: 'Trabalhos', texto: `Lembrete enviado ao cliente: ${acao.assunto}`, clienteId: c.id, trabalhoId: linha.trabalho.id });
      setKey(k => k + 1);
      return;
    }
    const aba: Record<string, string> = { cartorio: 'cartorio', checklist: 'checklist' };
    navigate(`/trabalhos/${linha.trabalho.id}${acao.secao && aba[acao.secao] ? `?aba=${aba[acao.secao]}` : ''}`);
  }

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pb-14 animate-hbs-in">
      <SubTabs items={CLIENTES_TABS} />
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-1.5">
          <span className={ROTULO_CABECALHO}>Clientes</span>
          <h1 className={TITULO_CABECALHO}>Clientes</h1>
          <p className="text-[15px] text-muted-foreground">
            {linhas.length === 0 ? 'Nenhum cliente cadastrado.' : `${linhas.length} ${linhas.length === 1 ? 'cliente' : 'clientes'}. Cada linha mostra o trabalho atual e o que fazer em seguida.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmentos grupos={[CLIENTES_VISOES]} />
          <Botao variante="primario" onClick={() => shell.openNovoCliente()}><Plus className="w-4 h-4" /> Novo cliente</Botao>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex-[1_1_300px] max-w-[440px] flex items-center gap-2.5 min-h-11 px-3.5 border border-input-border rounded-[10px] bg-card text-muted-foreground focus-within:ring-2 focus-within:ring-blue">
          <Search className="w-[18px] h-[18px] flex-none" />
          <span className="sr-only">Buscar cliente</span>
          <input type="search" value={busca} onChange={e => { setBusca(e.target.value); setLimite(POR_PAGINA); }} placeholder="Nome, CPF/CNPJ, telefone ou cidade" className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground" />
        </label>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar clientes">
          {FILTROS.map(f => {
            const on = filtro === f.id;
            const n = contagem(f.id);
            return (
              <button key={f.id} role="tab" aria-selected={on} onClick={() => { setFiltro(f.id); setLimite(POR_PAGINA); }}
                className={cn('inline-flex items-center gap-2 min-h-9 px-3.5 rounded-full text-[14px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue',
                  on ? 'bg-navy border-navy text-white font-semibold' : 'bg-card border-input-border text-foreground font-medium hover:border-muted-foreground-2')}>
                {f.ponto && n > 0 && <span className={cn('w-2 h-2 rounded-full', f.ponto)} />}
                {f.label} · {n}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-card border border-border rounded-[14px] overflow-x-auto">
        {visiveis.length === 0 ? (
          <EmptyState
            texto={busca.trim() ? 'Nenhum cliente com essa busca.' : linhas.length === 0 ? 'Cadastre o primeiro cliente.' : 'Nenhum cliente neste filtro.'}
            acao={!busca.trim() && <Botao pequeno onClick={() => shell.openNovoCliente()}>Novo cliente</Botao>}
          />
        ) : (
          <>
          {/* No celular: um cartão por cliente, como na lista de Trabalhos (item 15 da auditoria). */}
          <ul className="md:hidden divide-y divide-divider" aria-label="Clientes">
            {visiveis.map(l => {
              const c = l.cliente;
              const t = l.trabalho?.trabalho;
              return (
                <li key={c.id} className="flex flex-col gap-2.5 px-4 py-4">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <Link to={`/clientes/${c.id}`} className="text-[15px] font-semibold text-foreground hover:text-action break-words">{c.nome}</Link>
                      <span className="text-[13px] text-muted-foreground truncate">
                        {t ? <Link to={`/trabalhos/${t.id}`} className="text-blue">{t.tipoTrabalho || t.objeto}</Link> : l.semTrabalhoTexto}
                        {l.trabalhosAtivos > 1 && ` e mais ${l.trabalhosAtivos - 1}`}
                        {c.endereco?.cidade && ` · ${c.endereco.cidade}`}
                      </span>
                    </div>
                    {l.status && <StatusChip tone={l.status.tone}>{l.status.texto}</StatusChip>}
                  </div>
                  <div><StatusChip tone={l.financeiro.tone}>{l.financeiro.texto}</StatusChip></div>
                  <Botao pequeno onClick={() => executar(l)} className="w-full"><span className="truncate">{l.proximaAcao.rotulo}</span></Botao>
                </li>
              );
            })}
          </ul>
          <table className="hidden md:table w-full min-w-[1040px] border-collapse">
            <thead>
              <tr>
                {[['Cliente', '19%'], ['Tipo', '10%'], ['Cidade', '9%'], ['Trabalho atual', '17%'], ['Status', '13%'], ['Próxima ação', '17%'], ['Financeiro', '15%']].map(([t, w]) => (
                  <th key={t} scope="col" style={{ width: w }} className="text-left text-[12px] font-semibold tracking-[.04em] uppercase text-muted-foreground px-4 py-3 bg-bg-header border-b border-border">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map(l => {
                const c = l.cliente;
                const t = l.trabalho?.trabalho;
                return (
                  <tr key={c.id} className="[&>td]:px-4 [&>td]:py-3.5 [&>td]:border-b [&>td]:border-divider [&:last-child>td]:border-b-0 hover:[&>td]:bg-bg-header align-middle">
                    <td><Link to={`/clientes/${c.id}`} className="text-[15px] font-semibold text-foreground hover:text-blue">{c.nome}</Link></td>
                    <td className="text-[14px] text-muted-foreground">{c.tipo || 'Pessoa física'}</td>
                    <td className="text-[14px]">{c.endereco?.cidade || <span className="text-muted-foreground">—</span>}</td>
                    <td className="text-[14px]">
                      {t ? (
                        <Link to={`/trabalhos/${t.id}`} className="text-blue hover:underline">{t.tipoTrabalho || t.objeto}</Link>
                      ) : <span className="text-muted-foreground">{l.semTrabalhoTexto}</span>}
                      {l.trabalhosAtivos > 1 && <span className="text-[13px] text-muted-foreground"> e mais {l.trabalhosAtivos - 1}</span>}
                    </td>
                    <td>{l.status ? <StatusChip tone={l.status.tone}>{l.status.texto}</StatusChip> : <span className="text-muted-foreground">—</span>}</td>
                    <td><button onClick={() => executar(l)} className="text-left text-[14px] font-semibold text-blue hover:underline">{l.proximaAcao.rotulo}</button></td>
                    <td><StatusChip tone={l.financeiro.tone}>{l.financeiro.texto}</StatusChip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
      {visiveis.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[14px] text-muted-foreground">Ordenado por quem precisa de ação primeiro · mostrando {visiveis.length} de {filtradas.length}.</p>
          {filtradas.length > visiveis.length && <Botao pequeno onClick={() => setLimite(n => n + POR_PAGINA)}>Mostrar mais</Botao>}
        </div>
      )}
    </div>
  );
}
