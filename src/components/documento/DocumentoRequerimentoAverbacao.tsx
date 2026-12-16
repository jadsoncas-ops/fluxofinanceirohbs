import { RequerimentoAverbacaoDoc } from '@/lib/producao/requerimentoAverbacao';
import { DocumentoPadrao, assinaturasTitulares, linhaImovel, listaTitulares, rotuloRequerentes } from './FolhaPadrao';
import { localEData } from '@/lib/documentos/localData';

export function DocumentoRequerimentoAverbacao({ dados }: { dados: RequerimentoAverbacaoDoc }) {
  const plural = dados.qualificacoes.length > 1;
  const titulares = dados.assinaturas.map(a => ({ nome: a.nome, cpf: a.documento }));

  return (
    <DocumentoPadrao
      titulo="Requerimento de Averbação"
      subtitulo={dados.tituloAto}
      identificacao={[
        { rotulo: rotuloRequerentes(titulares.length), conteudo: listaTitulares(titulares) },
        linhaImovel(dados.enderecoImovel, dados.matricula),
      ]}
      localData={localEData(dados.municipio, dados.data)}
      signatarios={assinaturasTitulares(titulares, 'Requerente')}
    >
      <p>
        Ao(À) Oficial(a) do<br />{dados.cartorio}
      </p>

      <p className="sd-centro">
        <strong>REQUERIMENTO DE AVERBAÇÃO</strong>
      </p>

      {plural ? (
        <>
          <p className="sd-subtitulo"><strong>QUALIFICAÇÃO DOS REQUERENTES:</strong></p>
          {dados.qualificacoes.map((q, i) => <p key={i}>{q}.</p>)}
          <p>
            Os requerentes acima qualificados, na qualidade de proprietários/interessados do imóvel objeto da matrícula nº {dados.matricula}, vêm respeitosamente requerer a V.Sa. a AVERBAÇÃO da {dados.tipoAtoTexto}, existente no imóvel situado à {dados.enderecoImovel}, conforme documentação emitida pelo órgão competente.
          </p>
        </>
      ) : (
        <p>
          {dados.qualificacoes[0]}, na qualidade de proprietário/interessado do imóvel objeto da matrícula nº {dados.matricula}, vem respeitosamente requerer a V.Sa. a AVERBAÇÃO da {dados.tipoAtoTexto}, existente no imóvel situado à {dados.enderecoImovel}, conforme documentação emitida pelo órgão competente.
        </p>
      )}

      <p>
        A edificação possui área construída de {dados.area}, destinada a {dados.finalidade}, com {dados.pavimentos} pavimento(s), conforme documentação técnica e municipal apresentada.
      </p>

      <p>
        Para fins registrais, atribui-se à construção/obra o valor de {dados.valor}.
      </p>

      <p>
        {plural ? 'Os requerentes apresentam' : 'O requerente apresenta'}, para instrução do presente pedido, a documentação pertinente, incluindo {dados.documentos}.
      </p>

      <p>
        Diante do exposto, {plural ? 'requerem' : 'requer'} a V.Sa. que seja procedida a competente averbação na matrícula do imóvel.
      </p>
    </DocumentoPadrao>
  );
}
