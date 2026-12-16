import { InstituicaoData } from '@/lib/producao/instituicao';
import { descricaoAreas } from '@/lib/producao/documentoShared';
import { fmtProsa } from '@/lib/producao/fracaoIdeal';
import { DocumentoPadrao, assinaturasTitulares, linhaImovel, listaTitulares, rotuloProprietarios } from './FolhaPadrao';
import { Secao } from './DocumentoBase';
import { localEData } from '@/lib/documentos/localData';
import { Process } from '@/lib/types';
import { useDescricaoPavimentos, BarraCasasDescricao, BotoesNoTexto, camposDaUnidade } from './DescricaoPavimentosControles';

export function DocumentoInstituicao({ dados, trabalho, onSaved }: { dados: InstituicaoData; trabalho?: Process; onSaved?: () => void }) {
  const desc = useDescricaoPavimentos('instituicao', trabalho, onSaved);
  const medidasBruto = dados.medidas || '(medidas do lote a preencher)';
  const jaTemArea = /totalizando|área total/i.test(medidasBruto);
  const medidasTexto = medidasBruto.replace(/\.\s*$/, '');

  return (
    <DocumentoPadrao
      titulo="Instituição de condomínio · finalidade residencial"
      subtitulo={dados.nomeTrabalho}
      identificacao={[
        { rotulo: rotuloProprietarios(dados.proprietariosAssinatura.length), conteudo: listaTitulares(dados.proprietariosAssinatura) },
        linhaImovel(dados.endereco, dados.matricula),
      ]}
      localData={localEData('Itabuna/BA', new Date())}
      signatarios={assinaturasTitulares(dados.proprietariosAssinatura.map(p => ({ ...p, unidades: p.unidadesRef })), 'Proprietário(a)')}
      numeroSecaoAssinaturas="6"
    >
      <Secao n="1" titulo="Proprietário(s)">
      {dados.qualificacoes.length === 0 && <p>(a preencher)</p>}
      {dados.qualificacoes.map((q, i) => <p key={i}>{q}</p>)}

      <p>
        <strong>TERRENO:</strong> {medidasTexto}{jaTemArea ? '' : ` totalizando ${fmtProsa(dados.terreno)}m²`}, situado {dados.endereco}, cadastrado na Prefeitura Municipal sob nº {dados.inscricoes || '(inscrições a preencher por unidade)'}.
      </p>
      <p>
        <strong>ORIGEM E DISPONIBILIDADE:</strong> Adquirido pelo(s) proprietário(s) acima, nos termos da transcrição do registro na matrícula {dados.matricula || '(a preencher)'}, estando livre de ônus reais, fiscais, judiciais e extrajudiciais, sendo declarado por todos na forma da lei.
      </p>

      </Secao>

      <Secao n="2" titulo="Instituição de condomínio">
      <p>
        O(s) proprietário(s) acima nomeado(s) e qualificado(s), tendo edificado sobre o terreno em tela o empreendimento abaixo caracterizado, submete(m) ao regime do Condomínio Edilício nos termos dos arts. 1.331 e seguintes do Código Civil e da Lei nº 4.591/1964, instituindo em condomínio especial e individualizando as unidades autônomas, tudo como segue, conforme projeto aprovado pela Prefeitura Municipal.
      </p>

      {desc.editavel && dados.paragrafos.length > 0 && (
        <BarraCasasDescricao controle={desc} semFracao={dados.semFracao} rotuloRestaurar="Voltar ao padrão (2 casas)" nota="Vale só para a Instituição — o Memorial e a Convenção têm a escolha deles. Abaixo de cada pavimento, clique no que deve sair do texto." />
      )}

      {dados.paragrafos.map(p => {
        const incluirFracao = p.unidade.autonoma !== false;
        const areas = descricaoAreas(p, dados.semFracao, incluirFracao, desc.personalizado ? desc.formatar(p) : undefined, desc.ocultos(p.unidade));
        return (
          <div key={p.unidade.id}>
            <p>
              <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
              {areas ? `${areas}, é constituído por` : 'É constituído por'} {p.unidade.comodos || '(cômodos a preencher)'}.
            </p>
            {desc.editavel && <BotoesNoTexto controle={desc} unidade={p.unidade} campos={camposDaUnidade(p.unidade, dados.semFracao, incluirFracao)} ondeFica="fora do texto" />}
          </div>
        );
      })}

      <p>
        EDIFÍCIO &quot;{dados.nomeTrabalho.toUpperCase()}&quot; é constituído das unidades autônomas acima descritas, totalizando área edificada de {fmtProsa(dados.somaTotal)}m².
      </p>

      </Secao>

      <Secao n="3" titulo="Documentação exigida por lei">
      <p>Integram o presente memorial os documentos exigidos em lei.</p>
      </Secao>

      {dados.areasComunsTexto && (
        <Secao n="4" titulo="Das áreas comuns">
          <p>
            São áreas e partes comuns do edifício, indivisíveis e inalienáveis: o terreno sobre o qual foram edificadas as unidades autônomas, bem como as fundações, colunas e vigas de sustentação, paredes externas e, enfim, tudo o mais que se destine a servir indistintamente todas as unidades, especialmente: <strong>{dados.areasComunsTexto}</strong>.
          </p>
        </Secao>
      )}

      <Secao n="5" titulo="Requerimento">
      <p>Conforme exposto, o(s) requerente(s) solicita(m) o registro da presente Instituição de Condomínio, para que produza seus jurídicos e legais efeitos.</p>
      </Secao>
    </DocumentoPadrao>
  );
}
