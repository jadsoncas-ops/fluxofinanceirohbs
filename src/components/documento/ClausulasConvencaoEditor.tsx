import { Fragment, useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Botao } from '@/components/hbs/Botao';
import { getProcesses, updateProcess } from '@/lib/storage';
import { ClausulasConvencao, Process } from '@/lib/types';
import { alterarClausulas, clausulasDoTrabalho, paragrafosDigitados, posicaoAbaixo, proximoArtigo, type ParteClausulas } from '@/lib/producao/convencaoClausulas';
import { TituloSecao } from './DocumentoBase';

interface Edicao { linha: number; parte: ParteClausulas; indice: number; remover: 0 | 1; texto: string }

const botaoLinha = 'inline-flex items-center gap-1 min-h-7 px-2 rounded border border-border bg-card text-[12px] text-foreground hover:bg-bg-header max-md:min-h-11';

/** Capítulos II em diante da Convenção, com edição que vale só para este trabalho. Os controles e o
 *  campo de digitação são `no-print`; a cláusula salva continua na folha enquanto se digita. */
export function ClausulasConvencaoEditor({ trabalho, onSaved }: { trabalho?: Process; onSaved?: () => void }) {
  const [editando, setEditando] = useState(false);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const tecnico = trabalho?.tecnico;
  const clausulas = clausulasDoTrabalho(tecnico);
  const alterada = Object.keys(tecnico?.convencaoClausulas ?? {}).length > 0;

  function gravar(novas: ClausulasConvencao | undefined) {
    // Lê o trabalho de novo: o "Desfazer" pode ser clicado depois de outra mudança no trabalho.
    const atual = getProcesses().find(p => p.id === trabalho?.id);
    if (!atual?.tecnico) return;
    updateProcess({ ...atual, tecnico: { ...atual.tecnico, convencaoClausulas: novas } });
    onSaved?.();
  }

  function gravarComDesfazer(novas: ClausulasConvencao | undefined, aviso: string) {
    const antes = tecnico?.convencaoClausulas;
    gravar(novas);
    setEdicao(null);
    toast.success(aviso, { duration: 10000, action: { label: 'Desfazer', onClick: () => { setEdicao(null); gravar(antes); } } });
  }

  function salvarEdicao() {
    if (!edicao) return;
    const novos = paragrafosDigitados(edicao.texto);
    if (novos.length === 0) return;
    gravarComDesfazer(alterarClausulas(tecnico, edicao.parte, edicao.indice, edicao.remover, novos), edicao.remover ? 'Cláusula alterada.' : 'Cláusula acrescentada.');
  }

  function acrescentarNoFim() {
    const indice = clausulas.filter(c => c.parte === 'final').length;
    setEdicao({ linha: clausulas.length, parte: 'final', indice, remover: 0, texto: '' });
  }

  const campo = edicao && (
    <div className="no-print my-3 flex flex-col gap-2 rounded-lg border border-border bg-bg-header p-3 font-sans">
      <label className="text-[13px] font-semibold text-foreground" htmlFor="clausula-texto">{edicao.remover ? 'Alterar cláusula' : 'Nova cláusula'}</label>
      <textarea
        id="clausula-texto"
        autoFocus
        value={edicao.texto}
        placeholder={edicao.parte === 'final' ? `ART. ${proximoArtigo(clausulas)}º – Escreva ou cole a cláusula` : 'Escreva ou cole a cláusula'}
        onChange={e => setEdicao({ ...edicao, texto: e.target.value })}
        rows={Math.min(14, Math.max(5, Math.ceil(edicao.texto.length / 80)))}
        className="w-full rounded-lg border border-input-border bg-card p-2.5 text-[14px] leading-relaxed text-foreground"
      />
      <span className="text-[12px] text-muted-foreground">Cada linha vira um parágrafo. Linha que começa com “CAPÍTULO” vira título.</span>
      <div className="flex gap-2">
        <Botao pequeno variante="primario" disabled={!edicao.texto.trim()} onClick={salvarEdicao}>Salvar cláusula</Botao>
        <Botao pequeno onClick={() => setEdicao(null)}>Cancelar</Botao>
      </div>
    </div>
  );

  return (
    <>
      {tecnico && (
        <div className="no-print my-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-header p-3 font-sans text-[13px] text-foreground">
          <Botao pequeno onClick={() => { setEditando(!editando); setEdicao(null); }}>
            {editando ? 'Concluir edição' : <><Pencil className="w-3.5 h-3.5" /> Editar cláusulas</>}
          </Botao>
          {editando && <Botao pequeno onClick={acrescentarNoFim}><Plus className="w-3.5 h-3.5" /> Acrescentar no fim</Botao>}
          {editando && alterada && <Botao pequeno onClick={() => gravarComDesfazer(undefined, 'Texto padrão de volta.')}><RotateCcw className="w-3.5 h-3.5" /> Voltar ao texto padrão</Botao>}
          <span className="text-muted-foreground">
            {editando ? 'Vale só para este trabalho. A numeração não muda sozinha.' : alterada ? 'Cláusulas alteradas neste trabalho.' : 'Texto padrão.'}
          </span>
        </div>
      )}
      {clausulas.map((c, i) => (
        <Fragment key={`${c.parte}-${c.indice}`}>
          {/^CAP[IÍ]TULO/i.test(c.texto) ? <TituloSecao n="§" titulo={c.texto} /> : <p>{c.texto}</p>}
          {editando && edicao?.linha !== i && (
            <div className="no-print -mt-1 mb-3 flex flex-wrap gap-1.5 font-sans">
              <button type="button" className={botaoLinha} onClick={() => setEdicao({ linha: i, parte: c.parte, indice: c.indice, remover: 1, texto: c.texto })}><Pencil className="w-3 h-3" /> Editar</button>
              <button type="button" className={botaoLinha} onClick={() => setEdicao({ linha: i, ...posicaoAbaixo(clausulas, i), remover: 0, texto: '' })}><Plus className="w-3 h-3" /> Acrescentar abaixo</button>
              <button type="button" className={botaoLinha} onClick={() => gravarComDesfazer(alterarClausulas(tecnico, c.parte, c.indice, 1, []), 'Cláusula removida.')}><Trash2 className="w-3 h-3" /> Remover</button>
            </div>
          )}
          {editando && edicao?.linha === i && campo}
        </Fragment>
      ))}
      {editando && edicao?.linha === clausulas.length && campo}
    </>
  );
}
