import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusChip } from '@/components/ui/StatusChip';
import { TextoModelo } from '@/components/documento/TextoModelo';
import { getCompanyConfig, onStorageChange, salvarModelosDaEmpresa } from '@/lib/storage';
import {
  CAMPOS, MODELOS, camposDesconhecidos, modelosDaEmpresa, textoDoTrecho, type ModeloDocumento, type TrechoModelo,
} from '@/lib/documentos/modelos';
import { cn } from '@/lib/utils';
import { qualificacaoOutorgado } from '@/lib/producao/procuracao';

/**
 * Configurações › Modelos de documento (fase F, 2ª parte): a empresa reescreve os trechos de
 * texto dos documentos, com campos que o sistema preenche ({{cliente.nome}}…). Vale para os
 * documentos gerados daqui em diante; documento já aprovado fica como foi aprovado.
 */

const BOTAO = 'min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium disabled:opacity-40';

/** Valores de exemplo para a prévia: os da empresa quando existem, senão o exemplo do campo. */
function valoresDeExemplo(): Record<string, string> {
  const c = getCompanyConfig();
  const reais: Record<string, string | undefined> = {
    'empresa.nome': c.nomeFantasia || c.razaoSocial,
    'responsavel.nome': c.responsavelNome,
    'responsavel.titulo': c.responsavelTitulo,
    'responsavel.registro': c.responsavelCrea,
    cidade: c.cidade,
    'outorgado.qualificacao': qualificacaoOutorgado(c).texto,
  };
  return Object.fromEntries(Object.values(CAMPOS).map(campo => [campo.chave, reais[campo.chave] || campo.exemplo]));
}

export function ModelosEditor({ podeEditar }: { podeEditar: boolean }) {
  const [, setVersao] = useState(0);
  useEffect(() => onStorageChange(() => setVersao(v => v + 1)), []);
  // ?modelo=procuracao (vindo do documento) abre direto o editor desse modelo.
  const [aberto, setAberto] = useState<ModeloDocumento | null>(() => {
    const slug = new URLSearchParams(window.location.search).get('modelo');
    return MODELOS.find(m => m.slug === slug) ?? null;
  });
  const proprios = modelosDaEmpresa();

  if (aberto) return <EditorModelo modelo={aberto} podeEditar={podeEditar} onFechar={() => setAberto(null)} />;

  return (
    <div>
      {MODELOS.map(m => {
        const ajustados = m.trechos.filter(t => proprios[m.slug]?.[t.id]?.trim()).length;
        return (
          <div key={m.slug} className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[13px] border-t border-divider first:border-t-0">
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold text-[15px]">{m.nome}</span>
              <span className="text-[13px] text-muted-foreground">{m.trechos.map(t => t.titulo).join(' · ')}</span>
            </span>
            <span className="flex items-center gap-2">
              {ajustados ? <StatusChip tone="yellow">{ajustados === 1 ? '1 trecho seu' : `${ajustados} trechos seus`}</StatusChip> : <StatusChip tone="gray">Padrão</StatusChip>}
              <button onClick={() => setAberto(m)} className={BOTAO}>{podeEditar ? 'Editar' : 'Ver'}</button>
            </span>
          </div>
        );
      })}
      <p className="px-[22px] py-4 border-t border-divider text-[13px] text-muted-foreground">
        Os outros documentos (memorial, quadro NBR, instituição, convenção e requerimentos) são montados a partir de cálculos e tabelas e ainda não têm texto editável.
      </p>
    </div>
  );
}

function EditorModelo({ modelo, podeEditar, onFechar }: { modelo: ModeloDocumento; podeEditar: boolean; onFechar: () => void }) {
  const [textos, setTextos] = useState<Record<string, string>>(() =>
    Object.fromEntries(modelo.trechos.map(t => [t.id, textoDoTrecho(modelo.slug, t.id)])));
  const [salvando, setSalvando] = useState(false);
  const exemplo = valoresDeExemplo();

  async function salvar() {
    for (const t of modelo.trechos) {
      const ruins = camposDesconhecidos(textos[t.id], t.campos);
      if (ruins.length) { toast.error(`"${t.titulo}" usa campo que não existe neste documento: ${ruins.map(c => `{{${c}}}`).join(', ')}`); return; }
    }
    // Só grava o que difere do padrão: assim uma melhoria futura no texto padrão chega aos trechos não mexidos.
    const doc: Record<string, string> = {};
    modelo.trechos.forEach(t => { if (textos[t.id].trim() && textos[t.id].trim() !== t.padrao.trim()) doc[t.id] = textos[t.id]; });
    const todos = { ...modelosDaEmpresa() };
    if (Object.keys(doc).length) todos[modelo.slug] = doc; else delete todos[modelo.slug];
    setSalvando(true);
    try {
      await salvarModelosDaEmpresa(todos);
      toast.success('Modelo salvo. Vale para os próximos documentos.');
      onFechar();
    } catch {
      toast.error('Não foi possível salvar o modelo. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-[22px]">
      <div className="flex flex-col gap-1">
        <h3 className="text-[17px] font-bold">{modelo.nome}</h3>
        <span className="text-[13px] text-muted-foreground">Toque num campo para colocá-lo no texto. Linha em branco separa parágrafos; linhas começando com "1." ou "-" viram lista; **texto** sai em negrito; [[singular|plural]] escolhe a forma conforme o número de pessoas.</span>
      </div>
      {modelo.trechos.map(t => (
        <EditorTrecho key={t.id} slug={modelo.slug} trecho={t} texto={textos[t.id]} exemplo={exemplo} so={!podeEditar}
          onChange={v => setTextos(x => ({ ...x, [t.id]: v }))} />
      ))}
      <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-divider">
        <button type="button" onClick={onFechar} className="min-h-10 px-4 rounded-lg border border-border text-[14px] font-medium">{podeEditar ? 'Cancelar' : 'Fechar'}</button>
        {podeEditar && <button type="button" onClick={salvar} disabled={salvando} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[14px] font-medium disabled:opacity-60">{salvando ? 'Salvando…' : 'Salvar modelo'}</button>}
      </div>
    </div>
  );
}

function EditorTrecho({ slug, trecho, texto, exemplo, so, onChange }: {
  slug: string; trecho: TrechoModelo; texto: string; exemplo: Record<string, string>; so: boolean; onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const mudou = texto.trim() !== trecho.padrao.trim();

  function inserir(chave: string) {
    const el = ref.current;
    const marca = `{{${chave}}}`;
    if (!el) { onChange(texto + marca); return; }
    const ini = el.selectionStart ?? texto.length;
    const fim = el.selectionEnd ?? texto.length;
    onChange(texto.slice(0, ini) + marca + texto.slice(fim));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(ini + marca.length, ini + marca.length); });
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14px] font-semibold">{trecho.titulo}</span>
        {!so && mudou && <button type="button" onClick={() => onChange(trecho.padrao)} className={BOTAO}>Voltar ao texto padrão</button>}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <textarea ref={ref} value={texto} disabled={so} onChange={e => onChange(e.target.value)} rows={Math.min(14, Math.max(4, texto.split('\n').length + 2))}
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-[14px] leading-relaxed font-mono" />
          {!so && trecho.campos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {trecho.campos.map(c => (
                <button key={c} type="button" title={`{{${c}}}`} onClick={() => inserir(c)} className="min-h-7 px-2.5 rounded-full bg-accent-soft text-blue text-[12.5px] font-medium">
                  + {CAMPOS[c]?.descricao ?? c}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={cn('rounded-lg border border-border bg-white p-4 text-papel-tinta documento-previa', 'font-serif')}>
          <span className="block mb-2 font-sans text-[12.5px] font-semibold tracking-[.06em] uppercase text-muted-foreground">Prévia</span>
          <TextoModelo slug={slug} trecho={trecho.id} texto={texto} valores={exemplo} />
        </div>
      </div>
    </div>
  );
}
