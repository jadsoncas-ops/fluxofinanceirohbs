import { MemorialData } from '@/lib/producao/memorial';
import { descricaoAreas } from '@/lib/producao/documentoShared';
import { fmtProsa } from '@/lib/producao/fracaoIdeal';
import { Process } from '@/lib/types';
import { QuadroFracaoIdeal } from './QuadroFracaoIdeal';
import { useDescricaoPavimentos, BarraCasasDescricao, BotoesNoTexto, camposDaUnidade } from './DescricaoPavimentosControles';
import { DocumentoPadrao, Pessoa, assinaturaResponsavel, assinaturasTitulares, linhaImovel, linhaResponsavel, rotuloProprietarios } from './FolhaPadrao';
import { Secao } from './DocumentoBase';
import { localEData } from '@/lib/documentos/localData';
import { cidadePadrao } from '@/lib/empresa';

export function DocumentoMemorial({ dados, trabalho, onSaved }: { dados: MemorialData; trabalho?: Process; onSaved?: () => void }) {
  // Mesmos valores (mesmos ajustes manuais) do Quadro de Fração Ideal; as CASAS DECIMAIS do texto são
  // próprias (memorialCasasDescricao) — sem escolha, seguem as das linhas do quadro.
  const desc = useDescricaoPavimentos('memorial', trabalho, onSaved, trabalho?.tecnico?.quadroFracaoOverrides);
  const formatadoPorId = new Map(dados.quadro.map(l => [l.unidade.id, desc.formatar(l)]));
  const editavel = desc.editavel;

  return (
    <DocumentoPadrao
      config={dados.responsavel}
      titulo="Memorial descritivo · fração ideal"
      subtitulo="Conforme levantamento cadastral e projeto arquitetônico apresentados à prefeitura municipal"
      identificacao={[
        { rotulo: rotuloProprietarios(dados.qualificacoes.length), conteudo: dados.qualificacoes.length ? dados.qualificacoes.map((q, i) => <Pessoa key={i} qualificacao={q} />) : '(a preencher)' },
        linhaImovel(dados.endereco, dados.matricula),
        { rotulo: 'Área do terreno', conteudo: `${fmtProsa(dados.terreno)} m²` },
        { rotulo: 'Medidas do lote', conteudo: dados.medidas || '(a preencher)' },
        linhaResponsavel(dados.responsavel, dados.art),
      ]}
      localData={localEData(cidadePadrao(), new Date())}
      dataAutomatica
      signatarios={[
        ...assinaturasTitulares(dados.proprietarios.map(p => ({ ...p, unidades: p.unidadesRef })), 'Proprietário(a)'),
        assinaturaResponsavel(dados.responsavel, dados.art),
      ]}
      numeroSecaoAssinaturas="4"
    >
      <Secao n="1" titulo="Descrição dos pavimentos">
      {editavel && dados.paragrafos.length > 0 && (
        <BarraCasasDescricao controle={desc} semFracao={dados.semFracao} rotuloRestaurar="Igual ao quadro" nota="Só muda o texto da descrição — o quadro de fração continua com as casas dele. Abaixo de cada pavimento, clique no que deve sair do texto." />
      )}

      {dados.paragrafos.length === 0 && (
        <p>(nenhuma unidade cadastrada ainda — adicione unidades para compor esta seção)</p>
      )}

      {dados.paragrafos.map(p =>
        p.unidade.autonoma === false ? (
          <p key={p.unidade.id}>
            <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
            Área de uso comum a todas as unidades, constituída por {p.unidade.comodos || '(descreva o que compõe esta área comum ao editar a unidade)'}.
          </p>
        ) : (
          <div key={p.unidade.id}>
            <p>
              <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
              {(() => {
                const areas = descricaoAreas(p, dados.semFracao, true, formatadoPorId.get(p.unidade.id), desc.ocultos(p.unidade));
                return areas ? `${areas}. ` : '';
              })()}
              É constituído por {p.unidade.comodos || '(descreva os cômodos ao editar a unidade)'}.
            </p>
            {editavel && <BotoesNoTexto controle={desc} unidade={p.unidade} campos={camposDaUnidade(p.unidade, dados.semFracao)} ondeFica="só no quadro" />}
          </div>
        )
      )}

      </Secao>

      {!dados.semFracao && dados.quadro.length > 0 && (
        <Secao n="2" titulo="Quadro de fração ideal">
          <QuadroFracaoIdeal linhas={dados.quadro} trabalho={trabalho} onSaved={onSaved} />
        </Secao>
      )}

      {dados.temAreaComum && (
        <Secao n="3" titulo="Áreas comuns">
          <p>
            As áreas comuns descritas na tabela referem-se aos espaços de uso coletivo dos condôminos, que garantem a funcionalidade, segurança e conforto do edifício.
            Elas são compostas pelos seguintes elementos: <strong>{dados.areasComunsTexto.trim().replace(/\.+$/, '') || '(descreva os elementos que compõem a área comum)'}</strong>.
            Esses espaços são indispensáveis para o pleno funcionamento do condomínio e são proporcionalmente compartilhados entre todos os proprietários, conforme a fração
            ideal de cada unidade. São de propriedade comum, indivisíveis e inalienáveis.
          </p>
        </Secao>
      )}
    </DocumentoPadrao>
  );
}
