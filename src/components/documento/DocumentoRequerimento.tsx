import { RequerimentoData } from '@/lib/producao/requerimento';
import { DocumentoPadrao, assinaturasTitulares, linhaImovel, listaTitulares, rotuloRequerentes } from './FolhaPadrao';
import { localEData } from '@/lib/documentos/localData';

export function DocumentoRequerimento({ dados }: { dados: RequerimentoData }) {
  const umProprietario = dados.proprietarios.length === 1;
  const umaUnidade = dados.totalUnidades === 1;

  return (
    <DocumentoPadrao
      titulo="Requerimento de especificação simplificada"
      subtitulo={dados.nomeTrabalho}
      identificacao={[
        { rotulo: rotuloRequerentes(dados.proprietarios.length), conteudo: listaTitulares(dados.proprietarios) },
        linhaImovel(dados.endereco),
      ]}
      localData={localEData('Itabuna/BA', new Date())}
      signatarios={assinaturasTitulares(dados.proprietarios.map(p => ({ ...p, unidades: p.unidade })), 'Requerente')}
    >
      <p>
        Ao<br />1º Ofício de Registro de Imóveis<br />Av. Ilhéus, 345-B - Centro, Itabuna – BA
      </p>

      <p className="sd-centro">
        <strong>REQUERIMENTO DE ESPECIFICAÇÃO SIMPLIFICADA DE CONDOMÍNIO</strong>
      </p>

      <p>
        {umProprietario
          ? `O proprietário d${umaUnidade ? 'a unidade autônoma descrita' : 'as unidades autônomas descritas'} abaixo, por este instrumento particular, manifesta sua anuência e concordância`
          : 'Os proprietários das unidades autônomas descritas abaixo, por este instrumento particular, manifestam sua anuência e concordância'}
        {' '}à especificação do condomínio simplificado do Edifício &quot;{dados.nomeTrabalho.toUpperCase()}&quot; sito à {dados.endereco || '(endereço a preencher)'}, cadastro municipal: {dados.inscricoes || '(a preencher)'}.
      </p>

      {dados.qualificacoes.length > 0 && (
        <>
          <p className="sd-subtitulo"><strong>QUALIFICAÇÃO {umProprietario ? 'DO REQUERENTE' : 'DOS REQUERENTES'}:</strong></p>
          {dados.qualificacoes.map((q, i) => <p key={i}>{q}</p>)}
        </>
      )}

      <p>
        Declaramos, para os devidos fins, estarmos cientes de que o empreendimento se encontra em situação atípica perante o município, não possuindo &quot;habite-se&quot; (certificado de conclusão de obra), tampouco certidão de área construída emitida pela Prefeitura, impossibilitando, por ora, a averbação convencional da edificação.
      </p>
      <p>
        Por esta razão, requer-se que o procedimento de especificação se dê de forma simplificada, nos termos da legislação vigente, com o compromisso de atender aos requisitos documentais que forem solicitados por esse respeitável Cartório.
      </p>

      <p className="sd-subtitulo"><strong>DOS REQUERIMENTOS</strong></p>
      <p>Diante do exposto, {umProprietario ? 'requer' : 'requerem'}:</p>

      {dados.pedidos.length === 0 ? (
        <p className="sd-recuo">(nenhum ato registral selecionado ainda — marque em Dados técnicos)</p>
      ) : (
        dados.pedidos.map((pedido, i) => (
          <p key={i} className="sd-recuo">{String.fromCharCode(97 + i)}) {pedido}</p>
        ))
      )}

      <p>Nestes termos,<br />Pedimos deferimento.</p>
    </DocumentoPadrao>
  );
}
