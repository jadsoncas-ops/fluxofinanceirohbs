import { InstituicaoSimplificadaData } from '@/lib/producao/instituicaoSimplificada';
import { useState } from 'react';
import { Pencil, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { descricaoAreas, TEXTO_ATIPICIDADE_SIMPLIFICADA } from '@/lib/producao/documentoShared';
import { getProcesses, updateProcess } from '@/lib/storage';
import { Botao } from '@/components/hbs/Botao';
import { CampoClausula } from './CampoClausula';
import { fmtProsa, formatarQuadroFracao } from '@/lib/producao/fracaoIdeal';
import { Process } from '@/lib/types';
import { DocumentoPadrao, assinaturasTitulares, linhaImovel, listaTitulares, rotuloProprietarios } from './FolhaPadrao';
import { Secao } from './DocumentoBase';
import { localEData } from '@/lib/documentos/localData';
import { QuadroFracaoIdeal } from './QuadroFracaoIdeal';

export function DocumentoInstituicaoSimplificada({ dados, trabalho, onSaved }: { dados: InstituicaoSimplificadaData; trabalho?: Process; onSaved?: () => void }) {
  const medidasBruto = dados.medidas || '(medidas do lote a preencher)';
  const jaTemArea = /totalizando|área total/i.test(medidasBruto);
  const medidasTexto = medidasBruto.replace(/\.\s*$/, '');
  const overrides = trabalho?.tecnico?.quadroFracaoOverrides;
  const casasPorColuna = trabalho?.tecnico?.quadroFracaoCasas;
  const formatadoPorId = new Map(formatarQuadroFracao(dados.quadro, casasPorColuna, overrides).linhas.map((f, i) => [dados.quadro[i].unidade.id, f]));

  return (
    <DocumentoPadrao
      titulo="Especificação simplificada de condomínio"
      subtitulo={dados.nomeTrabalho}
      identificacao={[
        { rotulo: rotuloProprietarios(dados.qualificacoes.length), conteudo: listaTitulares(dados.qualificacoes) },
        linhaImovel(dados.endereco, dados.matriculaMae),
      ]}
      localData={localEData('Itabuna/BA', new Date())}
      signatarios={assinaturasTitulares(dados.qualificacoes.map(q => ({ ...q, unidades: q.unidadesRef })), 'Proprietário(a)')}
      numeroSecaoAssinaturas="8"
    >
      <p className="sd-centro">
        <strong>INSTRUMENTO PARTICULAR DE ESPECIFICAÇÃO SIMPLIFICADA DE CONDOMÍNIO EDILÍCIO &quot;{dados.nomeTrabalho.toUpperCase()}&quot;</strong>
      </p>

      <Secao n="1" titulo="Dos proprietários">
      {dados.qualificacoes.length === 0 && <p>(a preencher)</p>}
      {dados.qualificacoes.map((q, i) => <p key={i}>{q.texto}</p>)}
      </Secao>

      <Secao n="2" titulo="Da origem registral">
      <p>As unidades descritas neste instrumento são oriundas da matrícula-mãe nº {dados.matriculaMae || '(a preencher)'}.</p>
      </Secao>

      <Secao n="3" titulo="Da área total do terreno">
      <p>{medidasTexto}{jaTemArea ? '' : ` totalizando ${fmtProsa(dados.terreno)}m²`}, situado {dados.endereco}.</p>
      </Secao>

      <Secao n="4" titulo="Da caracterização do prédio">
      <p>{TEXTO_ATIPICIDADE_SIMPLIFICADA}</p>
      <p>
        O empreendimento está situado {dados.endereco}, e possui {new Set(dados.paragrafos.map(p => p.pavimento)).size} pavimento(s) e {dados.paragrafos.length} unidade(s) autônoma(s), com as seguintes descrições:
      </p>

      {dados.paragrafos.map(p => (
        <p key={p.unidade.id}>
          <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
          {descricaoAreas(p, dados.semFracao, p.unidade.autonoma !== false, formatadoPorId.get(p.unidade.id))}, com as seguintes características: {p.unidade.comodos || '(cômodos a preencher)'}.{' '}
          {p.unidade.inscricao ? `Inscrição municipal: ${p.unidade.inscricao}.` : ''}
        </p>
      ))}

      {!dados.semFracao && dados.quadro.length > 0 && <QuadroFracaoIdeal linhas={dados.quadro} trabalho={trabalho} onSaved={onSaved} />}
      </Secao>

      <Secao n="5" titulo="Do uso das unidades autônomas">
      <p>
        {dados.paragrafos.map(p => `A unidade ${p.pavimento.toLowerCase()} (${p.unidade.nome}) tem destinação ${p.unidade.tipo.toLowerCase()}`).join('; ')}.
      </p>
      </Secao>

      <Secao n="6" titulo="Das áreas e coisas de uso comum">
      <AreasComunsEditavel dados={dados} trabalho={trabalho} onSaved={onSaved} />
      </Secao>

      <Secao n="7" titulo="Do requerimento">
      <p>Requer(em) o registro da presente especificação simplificada de condomínio, para que produza seus efeitos jurídicos e legais.</p>
      </Secao>
    </DocumentoPadrao>
  );
}

/** Texto padrão da seção 6: o parágrafo geral (fundações, colunas, instalações…) e, no fim, os elementos
 *  que o Memorial Descritivo dá como área comum deste trabalho. */
export function textoPadraoAreasComuns(dados: Pick<InstituicaoSimplificadaData, 'areasComunsBoilerplate' | 'areasComunsTexto'>): string {
  return `${dados.areasComunsBoilerplate}${dados.areasComunsTexto ? ` Especialmente: ${dados.areasComunsTexto}.` : ''}`;
}

/** Seção 6 com edição que vale só para este trabalho, no mesmo jeito das cláusulas da Convenção.
 *  Os controles são `no-print`; na folha fica só o texto. */
function AreasComunsEditavel({ dados, trabalho, onSaved }: { dados: InstituicaoSimplificadaData; trabalho?: Process; onSaved?: () => void }) {
  const [editando, setEditando] = useState(false);
  const proprio = trabalho?.tecnico?.areasComunsSimplificada;
  const alterado = !!proprio && proprio.length > 0;
  const paragrafos = alterado ? proprio! : [textoPadraoAreasComuns(dados)];

  function gravar(novos: string[] | undefined, aviso: string) {
    // Lê o trabalho de novo: o "Desfazer" pode ser clicado depois de outra mudança no trabalho.
    const atual = getProcesses().find(p => p.id === trabalho?.id);
    if (!atual?.tecnico) return;
    const antes = atual.tecnico.areasComunsSimplificada;
    updateProcess({ ...atual, tecnico: { ...atual.tecnico, areasComunsSimplificada: novos } });
    setEditando(false);
    onSaved?.();
    toast.success(aviso, {
      duration: 10000,
      action: {
        label: 'Desfazer',
        onClick: () => {
          const agora = getProcesses().find(p => p.id === trabalho?.id);
          if (!agora?.tecnico) return;
          updateProcess({ ...agora, tecnico: { ...agora.tecnico, areasComunsSimplificada: antes } });
          onSaved?.();
        },
      },
    });
  }

  return (
    <>
      {paragrafos.map((t, i) => <p key={i}>{t}</p>)}
      {trabalho?.tecnico && (editando ? (
        <CampoClausula
          titulo="Áreas e coisas de uso comum"
          inicial={paragrafos.join('\n')}
          placeholder="Escreva o texto desta seção"
          dica="Vale só para este trabalho. Cada linha vira um parágrafo."
          onSalvar={novos => gravar(novos, 'Texto das áreas comuns salvo.')}
          onCancelar={() => setEditando(false)}
        />
      ) : (
        <div className="no-print -mt-1 mb-3 flex flex-wrap items-center gap-2 font-sans text-[12px] text-muted-foreground">
          <Botao pequeno onClick={() => setEditando(true)}><Pencil className="w-3.5 h-3.5" /> Editar texto</Botao>
          {alterado && <Botao pequeno onClick={() => gravar(undefined, 'Texto padrão de volta.')}><RotateCcw className="w-3.5 h-3.5" /> Voltar ao texto padrão</Botao>}
          <span>{alterado ? 'Texto alterado neste trabalho.' : dados.areasComunsTexto ? 'Elementos puxados do Memorial Descritivo.' : 'Sem área comum descrita no trabalho: só o texto geral.'}</span>
        </div>
      ))}
    </>
  );
}
