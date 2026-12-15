import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { StatusChip } from '@/components/ui/StatusChip';
import { onStorageChange, salvarServicosDaEmpresa } from '@/lib/storage';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { DOCUMENTOS_POR_SERVICO } from '@/lib/producao/checklist';
import {
  catalogoDeServicos, servicosDaEmpresa, TIPOS_SERVICO_PADRAO, TIPO_GENERICO,
  type EtapaServico, type TipoServico,
} from '@/lib/trabalhos/tiposServico';
import type { TipoDocumentoTecnico, TrabalhoEtapa } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * Configurações › Serviços (fase F): a empresa ajusta os serviços padrão ou cria os seus, com
 * etapas, checklist e documentos sugeridos. Grava por cima dos padrões do código; nada que já foi
 * marcado nos trabalhos se perde (o progresso fica guardado pelo id da etapa e do item).
 */

const COLUNAS: { valor: TrabalhoEtapa | ''; rotulo: string }[] = [
  { valor: 'Aguardando cliente', rotulo: 'Aguardando cliente' },
  { valor: 'Elaboração', rotulo: 'Elaboração' },
  { valor: 'Tramitando prefeitura', rotulo: 'Tramitando prefeitura' },
  { valor: 'Tramitando cartório', rotulo: 'Tramitando cartório' },
  { valor: '', rotulo: 'Entrega (última etapa)' },
];

const CAMPO = 'min-h-10 px-3 rounded-lg border border-border bg-background text-[14px]';
const BOTAO = 'min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40';

const novoId = (prefixo: string) => `${prefixo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const copia = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function documentosDe(s: TipoServico): TipoDocumentoTecnico[] {
  if (s.documentos) return s.documentos;
  const chave = Object.keys(DOCUMENTOS_POR_SERVICO).find(k => semAcento(k) === semAcento(s.nome));
  return chave ? DOCUMENTOS_POR_SERVICO[chave] : [];
}

export function ServicosEditor({ podeEditar }: { podeEditar: boolean }) {
  const [, setVersao] = useState(0);
  useEffect(() => onStorageChange(() => setVersao(v => v + 1)), []);
  const [editando, setEditando] = useState<TipoServico | null>(null);
  const [salvando, setSalvando] = useState(false);
  const catalogo = catalogoDeServicos();
  const gravados = servicosDaEmpresa().servicos;

  async function gravar(servico: TipoServico | null, removerId?: string) {
    let lista = gravados.filter(s => s.id !== removerId);
    if (servico) {
      const { personalizado: _p, ...limpo } = servico;
      lista = lista.some(s => s.id === servico.id) ? lista.map(s => s.id === servico.id ? limpo : s) : [...lista, limpo];
    }
    setSalvando(true);
    try {
      await salvarServicosDaEmpresa({ servicos: lista });
      return true;
    } catch {
      toast.error('Não foi possível salvar os serviços. Tente de novo.');
      return false;
    } finally {
      setSalvando(false);
    }
  }

  async function alternarOculto(s: TipoServico) {
    if (await gravar({ ...s, oculto: !s.oculto })) toast.success(s.oculto ? `"${s.nome}" voltou para a lista.` : `"${s.nome}" saiu da lista de novo trabalho. Os trabalhos que já usam continuam iguais.`);
  }

  function duplicar(s: TipoServico) {
    setEditando({ ...copia(s), id: novoId('servico'), nome: `${s.nome} (cópia)`, documentos: documentosDe(s), nomesAnteriores: undefined, oculto: false, personalizado: true });
  }

  function novo() {
    setEditando({ ...copia(TIPO_GENERICO), id: novoId('servico'), nome: '', personalizado: true });
  }

  if (editando) {
    return <EditorServico inicial={editando} catalogo={catalogo} salvando={salvando} podeEditar={podeEditar}
      onCancelar={() => setEditando(null)}
      onRestaurar={async id => { if (await gravar(null, id)) { toast.success('Serviço voltou ao padrão.'); setEditando(null); } }}
      onSalvar={async s => { if (await gravar(s)) { toast.success('Serviço salvo.'); setEditando(null); } }} />;
  }

  return (
    <div>
      {catalogo.map(s => {
        const alterado = !s.personalizado && gravados.some(g => g.id === s.id);
        return (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[13px] border-t border-divider first:border-t-0">
            <span className="flex flex-col gap-0.5 min-w-0">
              <span className={cn('font-semibold text-[15px]', s.oculto && 'text-muted-foreground')}>{s.nome}</span>
              <span className="text-[13px] text-muted-foreground">{s.etapas.map(e => e.nome).join(' → ')}</span>
            </span>
            <span className="flex flex-wrap items-center gap-2">
              {s.personalizado ? <StatusChip tone="blue">Seu</StatusChip> : alterado ? <StatusChip tone="yellow">Ajustado</StatusChip> : <StatusChip tone="gray">Padrão</StatusChip>}
              {s.oculto && <StatusChip tone="gray">Fora da lista</StatusChip>}
              <button onClick={() => setEditando(copia({ ...s, documentos: documentosDe(s) }))} className={BOTAO}>{podeEditar ? 'Editar' : 'Ver'}</button>
              {podeEditar && <button onClick={() => duplicar(s)} className={BOTAO}>Duplicar</button>}
              {podeEditar && <button onClick={() => alternarOculto(s)} disabled={salvando} className={BOTAO}>{s.oculto ? 'Mostrar' : 'Tirar da lista'}</button>}
            </span>
          </div>
        );
      })}
      {podeEditar && (
        <div className="px-[22px] py-4 border-t border-divider">
          <button onClick={novo} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[14px] font-medium inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Novo serviço</button>
        </div>
      )}
    </div>
  );
}

function EditorServico({ inicial, catalogo, salvando, podeEditar, onCancelar, onSalvar, onRestaurar }: {
  inicial: TipoServico;
  catalogo: TipoServico[];
  salvando: boolean;
  podeEditar: boolean;
  onCancelar: () => void;
  onSalvar: (s: TipoServico) => void;
  onRestaurar: (id: string) => void;
}) {
  const [s, setS] = useState<TipoServico>(inicial);
  const ehPadrao = TIPOS_SERVICO_PADRAO.some(p => p.id === s.id);
  const jaGravado = servicosDaEmpresa().servicos.some(g => g.id === s.id);
  const so = !podeEditar;

  const mudarEtapa = (i: number, parcial: Partial<EtapaServico>) => setS(x => ({ ...x, etapas: x.etapas.map((e, j) => j === i ? { ...e, ...parcial } : e) }));
  const moverEtapa = (i: number, d: -1 | 1) => setS(x => {
    const etapas = [...x.etapas];
    [etapas[i], etapas[i + d]] = [etapas[i + d], etapas[i]];
    return { ...x, etapas };
  });
  const documentos = s.documentos ?? [];
  /** Etapas com item de checklist que este documento marca sozinho, ex.: "3 · Projeto e documentos". */
  const etapasDoDocumento = (slug: TipoDocumentoTecnico) => s.etapas.flatMap((e, i) =>
    e.checklist.some(it => it.auto?.tipo === 'documento' && it.auto.slug === slug) ? [`${i + 1} · ${e.nome || 'Etapa'}`] : []);

  function salvar() {
    const nome = s.nome.trim();
    if (!nome) { toast.error('Dê um nome ao serviço.'); return; }
    if (catalogo.some(c => c.id !== s.id && semAcento(c.nome) === semAcento(nome))) { toast.error('Já existe um serviço com esse nome.'); return; }
    const etapas = s.etapas
      .map(e => ({ ...e, nome: e.nome.trim(), checklist: e.checklist.map(it => ({ ...it, label: it.label.trim() })).filter(it => it.label) }))
      .filter(e => e.nome);
    if (!etapas.length) { toast.error('O serviço precisa de pelo menos uma etapa.'); return; }
    // Trabalhos gravados com o nome antigo continuam achando o serviço.
    const nomeAntes = inicial.nome.trim();
    const nomesAnteriores = nomeAntes && semAcento(nomeAntes) !== semAcento(nome)
      ? [...new Set([...(s.nomesAnteriores || []), nomeAntes])]
      : s.nomesAnteriores;
    onSalvar({ ...s, nome, etapas, nomesAnteriores });
  }

  return (
    <div className="flex flex-col gap-5 p-[22px]">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[#33404F]">
        Nome do serviço
        <input className={CAMPO} value={s.nome} disabled={so} onChange={e => setS({ ...s, nome: e.target.value })} placeholder="Ex.: Alvará de construção" autoFocus />
      </label>

      {/* Prévia: como o trabalho deste serviço aparece para quem usa (barra de etapas do trabalho). */}
      <div className="flex flex-col gap-2 rounded-[12px] bg-[#F4F6F9] p-3.5">
        <span className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground">Como o trabalho vai aparecer</span>
        <div className="flex gap-3 overflow-x-auto">
          {s.etapas.map((e, i) => (
            <div key={e.id} className="flex-[1_1_0] min-w-[96px] flex flex-col gap-1.5">
              <div className={cn('h-1 rounded-full', i === 0 ? 'bg-blue' : 'bg-[#D5DCE6]')} />
              <span className={cn('text-[12.5px] font-semibold', i === 0 && 'text-blue')}>{i + 1} · {e.nome || 'Etapa'}</span>
              <span className="text-[11.5px] text-muted-foreground">{e.checklist.length === 1 ? '1 item' : `${e.checklist.length} itens`}{i === s.etapas.length - 1 ? ' · termina aqui' : ''}</span>
            </div>
          ))}
        </div>
        <span className="text-[12px] text-muted-foreground">Cada etapa abre o checklist dela no trabalho. Quando a última termina, o trabalho é concluído. Serviço que para antes (ex.: só o alvará)? Deixe só as etapas que você faz.</span>
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-[13px] font-semibold text-[#33404F]">Etapas, na ordem</span>
        {s.etapas.map((etapa, i) => (
          <div key={etapa.id} className="rounded-[12px] border border-border p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#E3E8EF] text-[12px] font-bold grid place-items-center">{i + 1}</span>
              <input className={cn(CAMPO, 'flex-1 min-w-[160px] font-semibold')} value={etapa.nome} disabled={so} onChange={e => mudarEtapa(i, { nome: e.target.value })} placeholder="Nome da etapa" />
              <select className={CAMPO} value={etapa.kanban ?? ''} disabled={so} title="Coluna do quadro de trabalhos" onChange={e => mudarEtapa(i, { kanban: (e.target.value || undefined) as TrabalhoEtapa | undefined })}>
                {COLUNAS.map(c => <option key={c.rotulo} value={c.valor}>{c.rotulo}</option>)}
              </select>
              {!so && (
                <span className="flex gap-1">
                  <button type="button" aria-label="Subir etapa" disabled={i === 0} onClick={() => moverEtapa(i, -1)} className={BOTAO}><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label="Descer etapa" disabled={i === s.etapas.length - 1} onClick={() => moverEtapa(i, 1)} className={BOTAO}><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label="Tirar etapa" onClick={() => setS(x => ({ ...x, etapas: x.etapas.filter((_, j) => j !== i) }))} className={cn(BOTAO, 'text-destructive')}><Trash2 className="w-3.5 h-3.5" /></button>
                </span>
              )}
            </div>
            {etapa.checklist.map((item, k) => (
              <div key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-8">
                <input className={cn(CAMPO, 'flex-1 min-w-[180px] min-h-9')} value={item.label} disabled={so}
                  onChange={e => mudarEtapa(i, { checklist: etapa.checklist.map((it, m) => m === k ? { ...it, label: e.target.value } : it) })} placeholder="Item do checklist" />
                <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" disabled={so} checked={!!item.doCliente} onChange={e => mudarEtapa(i, { checklist: etapa.checklist.map((it, m) => m === k ? { ...it, doCliente: e.target.checked } : it) })} />Depende do cliente</label>
                <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" disabled={so} checked={item.obrigatorio !== false} onChange={e => mudarEtapa(i, { checklist: etapa.checklist.map((it, m) => m === k ? { ...it, obrigatorio: e.target.checked } : it) })} />Obrigatório</label>
                {item.auto && <StatusChip tone="green">Marca sozinho</StatusChip>}
                {!so && <button type="button" aria-label="Tirar item" onClick={() => mudarEtapa(i, { checklist: etapa.checklist.filter((_, m) => m !== k) })} className={cn(BOTAO, 'text-destructive')}><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ))}
            {!so && <button type="button" onClick={() => mudarEtapa(i, { checklist: [...etapa.checklist, { id: novoId('item'), label: '' }] })} className="self-start pl-8 text-[13px] font-semibold text-blue">+ Item</button>}
          </div>
        ))}
        {!so && <button type="button" onClick={() => setS(x => ({ ...x, etapas: [...x.etapas, { id: novoId('etapa'), nome: '', kanban: 'Elaboração', checklist: [] }] }))} className="self-start text-[14px] font-semibold text-blue">+ Etapa</button>}
        <span className="text-[13px] text-muted-foreground">Itens obrigatórios travam o "Avançar etapa". "Marca sozinho" acontece quando o documento é aprovado ou concluído (rascunho não conta), ou quando o protocolo, a matrícula ou o pagamento é registrado. Ao terminar a última etapa, o trabalho vai para Concluídos.</span>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#33404F]">Documentos que você gera neste serviço</span>
          <span className="text-[13px] text-muted-foreground">Marque os que o serviço quase sempre precisa. Eles entram na aba Documentos do trabalho e, até ficarem prontos, em "Documentos aguardando" no Início. Não travam etapa: quem trava é o checklist acima.</span>
        </div>
        <div className="grid gap-x-4 gap-y-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))' }}>
          {DOCUMENT_REGISTRY.filter(d => d.disponivel).map(d => (
            <label key={d.slug} className="flex items-start gap-2 text-[14px]">
              <input type="checkbox" className="mt-1 flex-none" disabled={so} checked={documentos.includes(d.slug)}
                onChange={e => setS(x => ({ ...x, documentos: e.target.checked ? [...documentos, d.slug] : documentos.filter(v => v !== d.slug) }))} />
              <span className="flex flex-col min-w-0">
                {d.label}
                {etapasDoDocumento(d.slug).map(e => <span key={e} className="text-[12px] text-tone-green-fg">Marca sozinho na etapa {e}</span>)}
              </span>
            </label>
          ))}
        </div>
        <span className="text-[13px] text-muted-foreground">Vale para os trabalhos novos e para os que já existem. Em cada trabalho dá para tirar ou acrescentar. Papéis que vêm de fora (matrícula, IPTU, ART) ficam no checklist das etapas.</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-divider">
        <span>{!so && ehPadrao && jaGravado && <button type="button" onClick={() => onRestaurar(s.id)} disabled={salvando} className={BOTAO}>Voltar ao padrão</button>}</span>
        <span className="flex gap-2">
          <button type="button" onClick={onCancelar} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">{so ? 'Fechar' : 'Cancelar'}</button>
          {!so && <button type="button" onClick={salvar} disabled={salvando} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[14px] font-medium disabled:opacity-60">{salvando ? 'Salvando…' : 'Salvar serviço'}</button>}
        </span>
      </div>
    </div>
  );
}
