import { useState } from 'react';
import { Pencil, Check, X, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { LinhaFracao, ColunaFracaoIdeal, ColunaCasas, QuadroFracaoOverrides, VERIFICACAO_KEY, CASAS_PADRAO, formatarQuadroFracao } from '@/lib/producao/fracaoIdeal';
import { Process } from '@/lib/types';
import { updateProcess } from '@/lib/storage';
import { Input } from '@/components/ui/input';

const ROTULO: Record<ColunaFracaoIdeal, string> = {
  areaGaragem: 'Garagem', areaPrivativa: 'Privat.', areaComum: 'Comum', soma: 'Σ', fracaoM2: 'Fração m²', fracaoPct: 'Fração %',
};
const CAMPOS_GARAGEM_PRIMEIRO: ColunaFracaoIdeal[] = ['areaGaragem', 'areaPrivativa', 'areaComum', 'soma', 'fracaoM2', 'fracaoPct'];
const CAMPOS_PRIVATIVA_PRIMEIRO: ColunaFracaoIdeal[] = ['areaPrivativa', 'areaGaragem', 'areaComum', 'soma', 'fracaoM2', 'fracaoPct'];

interface Props {
  linhas: LinhaFracao[];
  /** Presente quando a tabela deve permitir edição (casas decimais da Verificação, ajuste manual de
   *  célula e da própria Verificação), persistida em `trabalho.tecnico`. Sem isso, a tabela é só leitura. */
  trabalho?: Process;
  onSaved?: () => void;
}

/** Tabela do Quadro de Fração Ideal, compartilhada entre Memorial e Instituição Simplificada. As LINHAS
 *  sempre usam a precisão padrão de cada coluna (estável, não editável). Só a VERIFICAÇÃO tem casas
 *  decimais ajustáveis, célula a célula, com setinhas ‹ › (igual ao botão de aumentar/diminuir casas
 *  decimais de uma planilha) — ela soma os valores reais das linhas e aproxima pro tamanho escolhido,
 *  sem forçar a soma visual das linhas a bater ao centavo. Quando `trabalho` é passado, também permite
 *  editar manualmente qualquer célula (linhas ou a própria Verificação) para os casos em que o cartório
 *  exige um valor específico — o ajuste fica salvo no trabalho até ser editado de novo ou restaurado ao
 *  automático. */
export function QuadroFracaoIdeal({ linhas, trabalho, onSaved }: Props) {
  const [editando, setEditando] = useState(false);
  const [valores, setValores] = useState<Record<string, Partial<Record<ColunaFracaoIdeal, string>>>>({});

  if (linhas.length === 0) return null;

  const overridesAtuais: QuadroFracaoOverrides = trabalho?.tecnico?.quadroFracaoOverrides || {};
  const casasAtuais: ColunaCasas = trabalho?.tecnico?.quadroFracaoCasas || {};
  const casasLinhas: ColunaCasas = trabalho?.tecnico?.quadroFracaoCasasLinhas || {};
  const CAMPOS_EDITAVEIS = trabalho?.tecnico?.quadroFracaoPrivativaPrimeiro ? CAMPOS_PRIVATIVA_PRIMEIRO : CAMPOS_GARAGEM_PRIMEIRO;
  const CABECALHO = ['Pavimento', 'Unid.', 'Banh.', ...CAMPOS_EDITAVEIS.map(c => ROTULO[c])];
  const ocultarNota = !!trabalho?.tecnico?.quadroFracaoOcultarNota;
  const temOverride = Object.values(overridesAtuais).some(o => o && Object.keys(o).length > 0);
  const { linhas: fmt, verificacao } = formatarQuadroFracao(linhas, casasAtuais, overridesAtuais, casasLinhas);
  const totalBanheiros = linhas.reduce((s, l) => s + (l.unidade.banheiros || 0), 0);

  function ajustarCasas(campo: ColunaFracaoIdeal, delta: number) {
    if (!trabalho) return;
    const atual = casasAtuais[campo] ?? CASAS_PADRAO[campo];
    const nova = Math.max(0, Math.min(6, atual + delta));
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico!, quadroFracaoCasas: { ...casasAtuais, [campo]: nova } } });
    onSaved?.();
  }

  function ajustarCasasLinhas(campo: ColunaFracaoIdeal, delta: number) {
    if (!trabalho) return;
    const atual = casasLinhas[campo] ?? CASAS_PADRAO[campo];
    const nova = Math.max(0, Math.min(6, atual + delta));
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico!, quadroFracaoCasasLinhas: { ...casasLinhas, [campo]: nova } } });
    onSaved?.();
  }

  function alternarOpcao(opcao: 'quadroFracaoPrivativaPrimeiro' | 'quadroFracaoOcultarNota') {
    if (!trabalho) return;
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico!, [opcao]: !trabalho.tecnico?.[opcao] } });
    onSaved?.();
  }

  function iniciarEdicao() {
    const inicial: Record<string, Partial<Record<ColunaFracaoIdeal, string>>> = { [VERIFICACAO_KEY]: {} };
    linhas.forEach((l, i) => {
      inicial[l.unidade.id] = {};
      CAMPOS_EDITAVEIS.forEach(campo => {
        inicial[l.unidade.id][campo] = fmt[i][campo];
      });
    });
    CAMPOS_EDITAVEIS.forEach(campo => {
      inicial[VERIFICACAO_KEY][campo] = verificacao[campo];
    });
    setValores(inicial);
    setEditando(true);
  }

  function salvar() {
    if (!trabalho) return;
    const automatico = formatarQuadroFracao(linhas, casasAtuais, undefined, casasLinhas); // sem overrides, pra comparar o que realmente mudou
    const novosOverrides: QuadroFracaoOverrides = {};

    linhas.forEach((l, i) => {
      CAMPOS_EDITAVEIS.forEach(campo => {
        const digitado = parseFloat((valores[l.unidade.id]?.[campo] || '').replace(',', '.'));
        const auto = parseFloat(automatico.linhas[i][campo].replace(',', '.'));
        if (!isNaN(digitado) && Math.abs(digitado - auto) > 1e-9) {
          novosOverrides[l.unidade.id] = { ...novosOverrides[l.unidade.id], [campo]: digitado };
        }
      });
    });

    CAMPOS_EDITAVEIS.forEach(campo => {
      const digitado = parseFloat((valores[VERIFICACAO_KEY]?.[campo] || '').replace(',', '.'));
      const auto = parseFloat(automatico.verificacao[campo].replace(',', '.'));
      if (!isNaN(digitado) && Math.abs(digitado - auto) > 1e-9) {
        novosOverrides[VERIFICACAO_KEY] = { ...novosOverrides[VERIFICACAO_KEY], [campo]: digitado };
      }
    });

    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico!, quadroFracaoOverrides: novosOverrides } });
    setEditando(false);
    onSaved?.();
  }

  function restaurarAutomatico() {
    if (!trabalho) return;
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico!, quadroFracaoOverrides: {} } });
    setEditando(false);
    onSaved?.();
  }

  return (
    <div>
      {trabalho && (
        <div className="no-print flex flex-wrap items-center gap-2 mb-2">
          {!editando ? (
            <>
              <button onClick={iniciarEdicao} className="h-7 px-2.5 rounded-lg border-2 text-[11px] font-medium hover:border-hover transition-colors flex items-center gap-1.5">
                <Pencil className="w-3 h-3" /> Editar valores
              </button>
              {temOverride && (
                <button onClick={restaurarAutomatico} className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-mute-2 hover:text-foreground transition-colors flex items-center gap-1.5">
                  <RotateCcw className="w-3 h-3" /> Restaurar automático
                </button>
              )}
              {temOverride && <span className="text-[10.5px] text-warning">valores ajustados manualmente</span>}
              <label className="flex items-center gap-1.5 text-[11px] text-mute-2 cursor-pointer ml-1">
                <input type="checkbox" checked={!!trabalho.tecnico?.quadroFracaoPrivativaPrimeiro} onChange={() => alternarOpcao('quadroFracaoPrivativaPrimeiro')} className="w-3 h-3 accent-primary" />
                Privat. antes de Garagem
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-mute-2 cursor-pointer">
                <input type="checkbox" checked={!ocultarNota} onChange={() => alternarOpcao('quadroFracaoOcultarNota')} className="w-3 h-3 accent-primary" />
                Nota técnica
              </label>
              <div className="basis-full flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute-2">
                <span className="font-medium text-foreground">Casas decimais das linhas:</span>
                {CAMPOS_EDITAVEIS.map(campo => {
                  const n = casasLinhas[campo] ?? CASAS_PADRAO[campo];
                  return (
                    <span key={campo} className="flex items-center gap-0.5">
                      {ROTULO[campo]}
                      <button onClick={() => ajustarCasasLinhas(campo, -1)} disabled={n <= 0} title={`Menos casas em ${ROTULO[campo]}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <span className="font-mono-hbs text-foreground w-3 text-center">{n}</span>
                      <button onClick={() => ajustarCasasLinhas(campo, 1)} disabled={n >= 6} title={`Mais casas em ${ROTULO[campo]}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
                <span className="text-[10.5px]">· a linha Verificação tem as setinhas próprias</span>
              </div>
            </>
          ) : (
            <>
              <button onClick={salvar} className="h-7 px-2.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-medium flex items-center gap-1.5">
                <Check className="w-3 h-3" /> Salvar
              </button>
              <button onClick={() => setEditando(false)} className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-mute-2 hover:text-foreground transition-colors flex items-center gap-1.5">
                <X className="w-3 h-3" /> Cancelar
              </button>
            </>
          )}
        </div>
      )}

      <table className="sd-tabela">
        <thead>
          <tr>{CABECALHO.map(h => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={l.unidade.id}>
              <td>{l.unidade.pavimento}</td>
              <td>{l.unidade.nome}</td>
              <td className="c">{l.unidade.banheiros}</td>
              {CAMPOS_EDITAVEIS.map(campo => (
                <td key={campo} className="n">
                  {editando ? (
                    <Input
                      value={valores[l.unidade.id]?.[campo] ?? ''}
                      onChange={e => setValores(v => ({ ...v, [l.unidade.id]: { ...v[l.unidade.id], [campo]: e.target.value } }))}
                      className="h-7 text-[11px] w-[76px] px-1.5 no-print"
                    />
                  ) : (
                    <>
                      {fmt[i][campo]}
                      {campo === 'fracaoPct' && '%'}
                      {overridesAtuais[l.unidade.id]?.[campo] !== undefined && <span title="Ajustado manualmente" style={{ color: 'var(--doc-accent)' }}> *</span>}
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
          <tr className="sd-total">
            <td>Verificação</td>
            <td></td>
            <td className="c">{totalBanheiros}</td>
            {CAMPOS_EDITAVEIS.map(campo => (
              <td key={campo} className="n">
                {editando ? (
                  <Input
                    value={valores[VERIFICACAO_KEY]?.[campo] ?? ''}
                    onChange={e => setValores(v => ({ ...v, [VERIFICACAO_KEY]: { ...v[VERIFICACAO_KEY], [campo]: e.target.value } }))}
                    className="h-7 text-[11px] w-[76px] px-1.5 no-print"
                  />
                ) : (
                  <span className="inline-flex items-center gap-[3px]">
                    {trabalho && (
                      <button onClick={() => ajustarCasas(campo, -1)} title="Menos casas decimais" className="no-print w-[13px] h-[13px] grid place-items-center rounded-sm hover:bg-surface-3 text-mute-3 hover:text-foreground flex-none">
                        <ChevronLeft className="w-2.5 h-2.5" />
                      </button>
                    )}
                    <span>
                      {verificacao[campo]}
                      {campo === 'fracaoPct' && '%'}
                      {overridesAtuais[VERIFICACAO_KEY]?.[campo] !== undefined && <span title="Ajustado manualmente" style={{ color: 'var(--doc-accent)' }}> *</span>}
                    </span>
                    {trabalho && (
                      <button onClick={() => ajustarCasas(campo, 1)} title="Mais casas decimais" className="no-print w-[13px] h-[13px] grid place-items-center rounded-sm hover:bg-surface-3 text-mute-3 hover:text-foreground flex-none">
                        <ChevronRight className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </span>
                )}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      {!editando && !ocultarNota && (
        <div className="sd-nota">
            <b>Nota técnica:</b> os valores deste quadro foram arredondados conforme a precisão decimal configurada para cada coluna. Pequenas variações entre
            a soma das linhas e a Verificação podem ocorrer nas colunas de menor precisão (ex.: percentuais), sendo tecnicamente normais e sem alteração
            da área real da unidade ou do empreendimento.{temOverride && <> Valores assinalados com <strong>*</strong> foram ajustados manualmente.</>}
        </div>
      )}
    </div>
  );
}
