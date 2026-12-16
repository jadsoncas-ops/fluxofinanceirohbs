import { ConvencaoData } from '@/lib/producao/convencao';
import { descricaoAreas } from '@/lib/producao/documentoShared';
import { fmtProsa } from '@/lib/producao/fracaoIdeal';
import { DocumentoPadrao, assinaturasTitulares, linhaImovel, listaTitulares } from './FolhaPadrao';
import { Secao } from './DocumentoBase';
import { ClausulasConvencaoEditor } from './ClausulasConvencaoEditor';
import { localEData } from '@/lib/documentos/localData';
import { Process } from '@/lib/types';
import { useDescricaoPavimentos, BarraCasasDescricao, BotoesNoTexto, camposDaUnidade } from './DescricaoPavimentosControles';

export function DocumentoConvencao({ dados, trabalho, onSaved }: { dados: ConvencaoData; trabalho?: Process; onSaved?: () => void }) {
  const desc = useDescricaoPavimentos('convencao', trabalho, onSaved);
  const plural = dados.proprietarios.length > 1;
  return (
    <DocumentoPadrao
      titulo="Convenção de condomínio"
      subtitulo={dados.nomeTrabalho}
      identificacao={[
        { rotulo: plural ? 'Condôminos' : 'Condômino(a)', conteudo: listaTitulares(dados.proprietarios) },
        linhaImovel(dados.endereco),
      ]}
      localData={localEData('Itabuna/BA', new Date())}
      signatarios={assinaturasTitulares(dados.proprietarios, 'Condômino(a)')}
    >
      <p>
        Convenção de Condomínio que entre si fazem os Condôminos do Edifício &quot;{dados.nomeTrabalho.toUpperCase()}&quot;, sito à {dados.endereco || '(endereço a preencher)'}, cadastro municipal: {dados.inscricoes || '(a preencher)'}.
      </p>

      <Secao n="1" titulo="Qualificação dos condôminos">
      {dados.qualificacoes.length === 0 && <p>(a preencher)</p>}
      {dados.qualificacoes.map((q, i) => <p key={i}>{q}</p>)}
      </Secao>

      <Secao n="2" titulo="Do objeto e destinação">
      <p>
        O Edifício &quot;{dados.nomeTrabalho.toUpperCase()}&quot; compõe-se de unidades de uso {dados.semFracao ? 'exclusivo' : 'autônomo'}, com área total de {fmtProsa(dados.somaTotal)}m², assim caracterizadas:
      </p>

      {desc.editavel && dados.paragrafos.length > 0 && (
        <BarraCasasDescricao controle={desc} semFracao={dados.semFracao} rotuloRestaurar="Voltar ao padrão (2 casas)" nota="Vale só para a Convenção — o Memorial e a Instituição têm a escolha deles. Abaixo de cada pavimento, clique no que deve sair do texto." />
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

      </Secao>

      <ClausulasConvencaoEditor trabalho={trabalho} onSaved={onSaved} />
    </DocumentoPadrao>
  );
}
