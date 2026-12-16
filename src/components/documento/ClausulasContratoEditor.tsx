import { useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Botao } from '@/components/hbs/Botao';
import type { AjustesClausulas } from '@/lib/types';
import {
  acrescentarAbaixo, acrescentarNoFim, editarLinha, proximoNumero, removerClausula, removerLinha, temAjustes,
  type GrupoContrato, type LinhaContrato,
} from '@/lib/comercial/contratoAjustes';
import { botaoLinha, CampoClausula } from './CampoClausula';

const DICA = 'Cada linha vira um parágrafo. Linha que começa com número romano e traço (“IX – …”) vira título.';
const ONDE_MUDA = { servico: 'Muda em “Ajustar texto do contrato”, acima.', pagamento: 'Muda em “Valor e pagamento”, acima.' };

/** `id` identifica a linha aberta para edição; nas automáticas sem chave não há o que abrir. */
const idDe = (l: LinhaContrato) => `${l.chave}|${l.extra ?? ''}`;

/** Cláusulas do contrato na folha. Com `onMudar`, dá para editar, acrescentar e remover só neste contrato;
 *  os controles são `no-print`. */
export function ClausulasContratoEditor({ grupos, ajustes = {}, onMudar }: {
  grupos: GrupoContrato[];
  ajustes?: AjustesClausulas;
  onMudar?: (novos: AjustesClausulas | undefined, aviso: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [aberta, setAberta] = useState<{ id: string; modo: 'editar' | 'abaixo' } | null>(null);
  const alterado = temAjustes(ajustes);

  function mudar(novos: AjustesClausulas | undefined, aviso: string) {
    setAberta(null);
    onMudar?.(novos, aviso);
  }

  function controles(l: LinhaContrato, g: GrupoContrato) {
    if (!editando) return null;
    const id = idDe(l);
    if (l.chave && aberta?.id === id) {
      const editar = aberta.modo === 'editar';
      return (
        <CampoClausula
          key={`${id}-${aberta.modo}`}
          titulo={editar ? 'Alterar cláusula' : 'Nova cláusula'}
          inicial={editar ? l.texto : ''}
          placeholder="Escreva ou cole a cláusula"
          dica={DICA}
          onSalvar={ps => mudar(editar ? editarLinha(ajustes, l, ps) : acrescentarAbaixo(ajustes, l, ps), editar ? 'Cláusula alterada.' : 'Cláusula acrescentada.')}
          onCancelar={() => setAberta(null)}
        />
      );
    }
    const livre = l.chave && !(l.auto && l.extra === undefined);
    return (
      <div className="no-print -mt-1 mb-3 flex flex-wrap items-center gap-1.5 font-sans">
        {livre && <button type="button" className={botaoLinha} onClick={() => setAberta({ id, modo: 'editar' })}><Pencil className="w-3 h-3" /> Editar</button>}
        {l.chave && <button type="button" className={botaoLinha} onClick={() => setAberta({ id, modo: 'abaixo' })}><Plus className="w-3 h-3" /> Acrescentar abaixo</button>}
        {l.titulo
          ? <button type="button" className={botaoLinha} onClick={() => mudar(removerClausula(ajustes, g), 'Cláusula removida.')}><Trash2 className="w-3 h-3" /> Remover cláusula inteira</button>
          : livre && <button type="button" className={botaoLinha} onClick={() => mudar(removerLinha(ajustes, l), 'Trecho removido.')}><Trash2 className="w-3 h-3" /> Remover</button>}
        {!livre && l.auto && <span className="text-[12px] text-muted-foreground">{ONDE_MUDA[l.auto]}</span>}
      </div>
    );
  }

  return (
    <>
      {onMudar && (
        <div className="no-print my-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-header p-3 font-sans text-[13px] text-foreground">
          <Botao pequeno onClick={() => { setEditando(!editando); setAberta(null); }}>
            {editando ? 'Concluir edição' : <><Pencil className="w-3.5 h-3.5" /> Editar cláusulas</>}
          </Botao>
          {editando && <Botao pequeno onClick={() => setAberta({ id: 'fim', modo: 'abaixo' })}><Plus className="w-3.5 h-3.5" /> Acrescentar no fim</Botao>}
          {editando && alterado && <Botao pequeno onClick={() => mudar(undefined, 'Cláusulas padrão de volta.')}><RotateCcw className="w-3.5 h-3.5" /> Voltar às cláusulas padrão</Botao>}
          <span className="text-muted-foreground">
            {editando ? 'Vale só para este contrato. A numeração não muda sozinha.' : alterado ? 'Cláusulas alteradas neste contrato.' : 'Cláusulas padrão.'}
          </span>
        </div>
      )}
      {grupos.map((g, i) => (
        // Editando, a última cláusula fica maior que a página com os botões; a regra só interessa impressa.
        <div key={i} className={i === grupos.length - 1 ? 'sd-com-assinatura' : undefined}>
          {g.titulo && <><p className="sd-subtitulo"><strong>{g.titulo.texto}</strong></p>{controles(g.titulo, g)}</>}
          {g.linhas.map((l, j) => (
            <div key={j}>
              <p className={l.recuo ? 'sd-recuo' : undefined}>{l.texto}</p>
              {controles(l, g)}
            </div>
          ))}
        </div>
      ))}
      {editando && aberta?.id === 'fim' && (
        <CampoClausula
          titulo="Nova cláusula"
          inicial=""
          placeholder={`${proximoNumero(grupos)} – TÍTULO DA CLÁUSULA\nTexto da cláusula`}
          dica={DICA}
          onSalvar={ps => mudar(acrescentarNoFim(ajustes, ps), 'Cláusula acrescentada.')}
          onCancelar={() => setAberta(null)}
        />
      )}
    </>
  );
}
