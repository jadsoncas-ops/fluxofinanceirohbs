import { InstituicaoSimplificadaData } from '@/lib/producao/instituicaoSimplificada';
import { descricaoAreas, TEXTO_ATIPICIDADE_SIMPLIFICADA } from '@/lib/producao/documentoShared';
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
      <p>
        {dados.areasComunsBoilerplate}{dados.areasComunsTexto ? ` Especialmente: ${dados.areasComunsTexto.trim().replace(/\.+$/, '')}.` : ''}
      </p>
      </Secao>

      <Secao n="7" titulo="Do requerimento">
      <p>Requer(em) o registro da presente especificação simplificada de condomínio, para que produza seus efeitos jurídicos e legais.</p>
      </Secao>
    </DocumentoPadrao>
  );
}
