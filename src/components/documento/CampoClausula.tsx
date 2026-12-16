import { useState } from 'react';
import { Botao } from '@/components/hbs/Botao';
import { paragrafosDigitados } from '@/lib/producao/convencaoClausulas';

export const botaoLinha = 'inline-flex items-center gap-1 min-h-7 px-2 rounded border border-border bg-card text-[12px] text-foreground hover:bg-bg-header max-md:min-h-11';

/** Caixa de digitação de uma cláusula, aberta no lugar dela na folha. Não sai na impressão. */
export function CampoClausula({ titulo, inicial, placeholder, dica, onSalvar, onCancelar }: {
  titulo: string;
  inicial: string;
  placeholder: string;
  dica: string;
  /** Um item por parágrafo, sem linhas vazias. */
  onSalvar: (paragrafos: string[]) => void;
  onCancelar: () => void;
}) {
  const [texto, setTexto] = useState(inicial);
  return (
    <div className="no-print my-3 flex flex-col gap-2 rounded-lg border border-border bg-bg-header p-3 font-sans">
      <label className="text-[13px] font-semibold text-foreground" htmlFor="clausula-texto">{titulo}</label>
      <textarea
        id="clausula-texto"
        autoFocus
        value={texto}
        placeholder={placeholder}
        onChange={e => setTexto(e.target.value)}
        rows={Math.min(14, Math.max(5, Math.ceil(texto.length / 80)))}
        className="w-full rounded-lg border border-input-border bg-card p-2.5 text-[14px] leading-relaxed text-foreground"
      />
      <span className="text-[12px] text-muted-foreground">{dica}</span>
      <div className="flex gap-2">
        <Botao pequeno variante="primario" disabled={!texto.trim()} onClick={() => onSalvar(paragrafosDigitados(texto))}>Salvar cláusula</Botao>
        <Botao pequeno onClick={onCancelar}>Cancelar</Botao>
      </div>
    </div>
  );
}
