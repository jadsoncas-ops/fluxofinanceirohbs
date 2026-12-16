import { AvaliacaoAluguel } from '@/lib/types';
import { calcularResumoAvaliacao, fmtMoney, valorPorExtenso } from '@/lib/avaliacao/homogeneizacao';
import { localEData } from '@/lib/documentos/localData';
import { DocumentoBase, Secao, TituloSecao } from '@/components/documento/DocumentoBase';

function fmtDataHora(iso: string | undefined): string {
  if (!iso) return '(data não informada)';
  const d = new Date(iso);
  const data = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${data} às ${hora}`;
}

function fmtDataCurta(iso: string | undefined): string {
  if (!iso) return '(data)';
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR');
}

function agrupar<T>(itens: T[], tamanho: number): T[][] {
  const grupos: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) grupos.push(itens.slice(i, i + tamanho));
  return grupos;
}

export function DocumentoAvaliacao({ avaliacao }: { avaliacao: AvaliacaoAluguel }) {
  const resumo = calcularResumoAvaliacao(avaliacao);
  const a = avaliacao;

  const anexos = (
    <>
      <div className="sd-nova-pagina"><TituloSecao n="I" titulo="Anexo I — Tabela de grau de fundamentação" /></div>
      <p className="sd-miudo">Conforme ABNT NBR 14653-2 — quadro de referência no caso de utilização do tratamento por fatores.</p>
      <table className="sd-tabela">
        <thead>
          <tr>
            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Item</th>
            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Descrição</th>
            <th colSpan={3} style={{ textAlign: 'center' }}>Grau</th>
          </tr>
          <tr>
            <th style={{ textAlign: 'center' }}>III</th>
            <th style={{ textAlign: 'center' }}>II</th>
            <th style={{ textAlign: 'center' }}>I</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td>Caracterização do imóvel avaliando</td>
            <td>Completa quanto a todos os fatores analisados</td>
            <td>Completa quanto aos fatores utilizados no tratamento</td>
            <td>Adoção de situação paradigma</td>
          </tr>
          <tr>
            <td>2</td>
            <td>Quantidade mínima de dados de mercado, efetivamente utilizados</td>
            <td style={{ textAlign: 'center' }}>12</td>
            <td style={{ textAlign: 'center' }}>5</td>
            <td style={{ textAlign: 'center' }}>3</td>
          </tr>
          <tr>
            <td>3</td>
            <td>Identificação dos dados de mercado</td>
            <td>Apresentação de informações relativas a todas as características dos dados analisados, com foto e características observadas pelo autor do laudo</td>
            <td>Apresentação de informações relativas a todas as características dos dados analisados</td>
            <td>Apresentação de informações relativas a todas as características dos dados correspondentes aos fatores utilizados</td>
          </tr>
          <tr>
            <td>4</td>
            <td>Intervalo admissível de ajuste para o conjunto de fatores</td>
            <td style={{ textAlign: 'center' }}>0,80 a 1,25</td>
            <td style={{ textAlign: 'center' }}>0,50 a 2,00</td>
            <td style={{ textAlign: 'center' }}>0,40 a 2,50 (a)</td>
          </tr>
        </tbody>
      </table>
      <p className="sd-miudo">
        (a) No caso de utilização de menos de cinco dados de mercado, o intervalo admissível de ajuste é de 0,80 a 1,25,
        pois é desejável que, com um número menor de dados de mercado, a amostra seja menos heterogênea.
      </p>

      <div className="sd-nova-pagina"><TituloSecao n="II" titulo="Anexo II — Tabela de enquadramento do laudo" /></div>
      <p className="sd-miudo">Conforme ABNT NBR 14653-2 — enquadramento do laudo segundo seu grau de fundamentação, no caso de utilização de tratamento por fatores.</p>
      <table className="sd-tabela">
        <thead>
          <tr>
            <th>Graus</th>
            <th style={{ textAlign: 'center' }}>III</th>
            <th style={{ textAlign: 'center' }}>II</th>
            <th style={{ textAlign: 'center' }}>I</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Pontos mínimos</td>
            <td style={{ textAlign: 'center' }}>10</td>
            <td style={{ textAlign: 'center' }}>6</td>
            <td style={{ textAlign: 'center' }}>4</td>
          </tr>
          <tr>
            <td>Itens obrigatórios</td>
            <td>Itens 2 e 4 no grau III, com os demais no mínimo no grau II</td>
            <td>Itens 2 e 4 no mínimo no grau II e os demais no mínimo no grau I</td>
            <td>Todos, no mínimo no grau I</td>
          </tr>
        </tbody>
      </table>

      <div className="sd-nova-pagina"><TituloSecao n="III" titulo="Anexo III — Tabela de homogeneização de valores de imóveis" /></div>
      <p className="sd-miudo">Imóveis de referência</p>
      <table className="sd-tabela">
        <thead>
          <tr>
            <th>Nº</th>
            <th>Endereço</th>
            <th>Estado de conservação</th>
            <th>Área (m²)</th>
            <th>Anunciante</th>
            <th>Valor do aluguel</th>
            <th>Fator redutor ({a.fatorRedutorPercent}%)</th>
            <th>Valor aplicado</th>
            <th>Valor de mercado do m²</th>
          </tr>
        </thead>
        <tbody>
          {resumo.comparaveis.length === 0 ? (
            <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--doc-muted)' }}>Nenhum comparável cadastrado</td></tr>
          ) : (
            resumo.comparaveis.map((c, i) => (
              <tr key={c.id}>
                <td>{String(i + 1).padStart(2, '0')}</td>
                <td>{c.endereco || '—'}</td>
                <td>{c.estadoConservacao || '—'}</td>
                <td>{c.areaConstruida ?? '—'}</td>
                <td>{c.anunciante || '—'}</td>
                <td>{fmtMoney(c.valorAluguel)}</td>
                <td>{fmtMoney(c.valorFatorReducao)}</td>
                <td>{fmtMoney(c.valorAplicado)}</td>
                <td>{c.valorM2 != null ? fmtMoney(c.valorM2) : '—'}</td>
              </tr>
            ))
          )}
          <tr className="sd-total">
            <td colSpan={8}>TOTAL</td>
            <td>{fmtMoney(resumo.totalM2)}</td>
          </tr>
          <tr className="sd-total">
            <td colSpan={8}>MÉDIA DO M²</td>
            <td>{resumo.mediaM2 != null ? `${fmtMoney(resumo.mediaM2)}/m²` : '—'}</td>
          </tr>
        </tbody>
      </table>
      <p className="sd-miudo">Fonte: anúncios online de imobiliárias e corretores, pesquisa de mercado na data de referência.</p>

      {a.fotos.length > 0 && (
        <>
          <div className="sd-nova-pagina"><TituloSecao n="IV" titulo="Anexo IV — Registro fotográfico do imóvel" /></div>
          <p>
            O presente Anexo Fotográfico integra o Laudo Técnico de Avaliação de Bens, tendo por finalidade comprovar as
            condições físicas, o estado de conservação e as características dos ambientes do imóvel objeto da avaliação,
            conforme verificado durante a vistoria técnica realizada.
          </p>
          {agrupar(a.fotos, a.fotosPorPagina === '2' ? 2 : 4).map((grupo, gi) => (
            <div
              key={gi}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '14px',
                marginTop: gi === 0 ? '0.5rem' : 0,
                pageBreakBefore: gi > 0 ? 'always' : undefined,
                breakBefore: gi > 0 ? 'page' : undefined,
                pageBreakInside: 'avoid',
                breakInside: 'avoid',
              }}
            >
              {grupo.map(f => (
                <div key={f.id} style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
                  <div style={{ aspectRatio: a.fotosPorPagina === '2' ? '4 / 3' : '3 / 4', background: 'var(--doc-soft)', border: '1px solid var(--doc-line)', borderRadius: 4, overflow: 'hidden' }}>
                    <img src={f.url} alt={f.legenda || 'Foto da vistoria'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                  {f.legenda && (
                    <p style={{ fontFamily: 'system-ui, sans-serif', fontSize: 11, color: 'var(--doc-muted)', textAlign: 'center', margin: '4px 0 0' }}>{f.legenda}</p>
                  )}
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  );

  return (
    <DocumentoBase
      empresa={{ nome: a.entidadeSolicitante || '(entidade a preencher)', logoUrl: a.logoUrl }}
      kicker={[a.entidadeSolicitante, a.secretariaDestinataria].filter(Boolean).join(' · ')}
      titulo={a.tipoLaudo}
      emissao={new Date().toLocaleDateString('pt-BR')}
      identificacao={[
        { rotulo: 'Entidade solicitante', conteudo: a.entidadeSolicitante || '(a preencher)' },
        { rotulo: 'Secretaria solicitante', conteudo: a.secretariaSolicitante || '(a preencher)' },
        { rotulo: 'Secretaria destinatária', conteudo: a.secretariaDestinataria || '(a preencher)' },
        { rotulo: 'Finalidade', conteudo: a.finalidade },
        { rotulo: 'Endereço do imóvel', conteudo: a.enderecoImovel || '(a preencher)' },
        { rotulo: 'Município/UF', conteudo: a.municipioUf },
        { rotulo: 'Grau de fundamentação', conteudo: a.grauFundamentacao },
        { rotulo: 'Proprietário(a)', conteudo: a.proprietario || '(a preencher)' },
        { rotulo: 'Tipo de imóvel', conteudo: a.tipoImovel || '(a preencher)' },
        { rotulo: 'Área construída aproximada', conteudo: a.areaConstruida ? `Aprox. ${a.areaConstruida.toLocaleString('pt-BR')}m²` : '(a preencher)' },
        { rotulo: 'Metodologia aplicada', conteudo: a.metodologiaAplicada },
        { rotulo: 'Data e hora de referência', conteudo: fmtDataHora(a.dataReferencia) },
      ]}
      localData={localEData(a.cidadeAssinatura, fmtDataCurta(a.dataAssinatura))}
      signatarios={[{ nome: a.avaliadorNome || '(preencha o avaliador da Comissão)', papel: a.avaliadorRegistro || '' }]}
      numeroSecaoAssinaturas="11"
      anexos={anexos}
    >
      <Secao n="1" titulo="Objetivo da avaliação">
      <p>
        O presente Laudo Técnico tem como objetivo determinar o valor de aluguel de mercado do imóvel urbano identificado
        neste documento, para subsidiar processos administrativos internos entre Secretarias Municipais, visando instrução
        de contratação, renovação ou revisão de locação de imóvel pela Administração Pública.
      </p>
      </Secao>

      <Secao n="2" titulo="Identificação e caracterização do imóvel">
      <p>
        O imóvel objeto desta avaliação localiza-se à {a.enderecoImovel || '(endereço a preencher)'}, {a.municipioUf}, inserido em
        zona urbana consolidada, dotada de infraestrutura básica, acessibilidade e serviços públicos essenciais.
        {a.destinacaoUso ? ` A unidade será destinada ao ${a.destinacaoUso}.` : ''}
      </p>
      <p className="sd-subtitulo">2.1 Características gerais</p>
      <ul>
        <li>Uso predominante: {a.usoPredominante || '(a preencher)'}</li>
        <li>Tipologia: {a.tipologia || '(a preencher)'}</li>
        <li>Área construída aproximada: {a.areaConstruida ? `${a.areaConstruida.toLocaleString('pt-BR')} m²` : '(a preencher)'}</li>
        <li>Número de pavimentos: {a.numeroPavimentos ?? '(a preencher)'}</li>
        <li>Padrão construtivo: {a.padraoConstrutivo || '(a preencher)'}</li>
      </ul>
      {a.observacoesAdicionais && <p>{a.observacoesAdicionais}</p>}
      </Secao>

      <Secao n="3" titulo="Estado de conservação">
      <p>{a.estadoConservacao}</p>
      </Secao>

      <Secao n="4" titulo="Fundamentação normativa">
      <p>Este Laudo fundamenta-se no que estabelecem as normas técnicas da ABNT – Associação Brasileira de Normas Técnicas, em especial:</p>
      <ul>
        <li>NBR 14653-1:2019 – Avaliação de Bens – Parte 1: Procedimentos Gerais;</li>
        <li>NBR 14653-2:2011 – Avaliação de Bens – Parte 2: Imóveis Urbanos.</li>
      </ul>
      <p>A avaliação baseia-se na documentação fornecida referente ao imóvel, bem como em dados de mercado obtidos por meio de pesquisa específica.</p>
      </Secao>

      <Secao n="5" titulo="Metodologia de avaliação">
      <p>
        Para a determinação do valor locatício foi utilizado o {a.metodologiaAplicada}, conforme preconiza a NBR 14653,
        mediante análise de imóveis similares, considerando:
      </p>
      <ul>
        <li>Localização;</li>
        <li>Área construída;</li>
        <li>Padrão construtivo;</li>
        <li>Estado de conservação;</li>
        <li>Oferta e demanda do mercado local;</li>
        <li>Uso permitido.</li>
      </ul>
      </Secao>

      <Secao n="6" titulo="Pesquisa de mercado">
      <p>
        Foram consideradas amostras de imóveis disponíveis para locação em {a.municipioUf}, com características técnicas
        comparáveis em termos de área, tipologia, padrão construtivo e localização próxima, conforme tabela do Anexo III. Os
        valores extraídos refletem a realidade do mercado imobiliário na data de referência.
      </p>
      </Secao>

      <Secao n="7" titulo="Determinação do valor de aluguel">
      <p>Com base nos dados analisados e na metodologia aplicada, o valor de aluguel do imóvel avaliado situa-se no seguinte intervalo:</p>
      <ul>
        <li>Valor mínimo estimado: {fmtMoney(resumo.valorMinimo)}{resumo.valorMinimo != null && ` (${valorPorExtenso(resumo.valorMinimo)})`}</li>
        <li>Valor médio estimado: {fmtMoney(resumo.valorMedio)}{resumo.valorMedio != null && ` (${valorPorExtenso(resumo.valorMedio)})`}</li>
        <li>Valor máximo estimado: {fmtMoney(resumo.valorMaximo)}{resumo.valorMaximo != null && ` (${valorPorExtenso(resumo.valorMaximo)})`}</li>
      </ul>
      <p>Os valores apresentados refletem as condições de mercado vigentes à data de referência desta avaliação.</p>
      </Secao>

      <Secao n="8" titulo="Pressupostos, ressalvas e limitações">
      <ul>
        <li>O presente Laudo destina-se exclusivamente ao uso interno da Prefeitura Municipal, entre suas Secretarias e setores administrativos;</li>
        <li>Não se destina a fins judiciais, financeiros externos ou garantia real;</li>
        <li>Foi elaborado com base nas informações e documentos fornecidos pela Secretaria solicitante;</li>
        <li>Não foram realizadas análises jurídicas, ambientais ou estruturais aprofundadas;</li>
        <li>Alterações nas condições de mercado poderão impactar os valores apresentados.</li>
      </ul>
      </Secao>

      <Secao n="9" titulo="Responsabilidade técnica">
      <p>
        A vistoria técnica do imóvel, o levantamento de dados, a pesquisa de mercado e a elaboração da avaliação técnica
        foram realizados por {a.responsavelNome}, {a.responsavelRegistro}
        {a.colaboradorNome ? ` e ${a.colaboradorNome}, ${a.colaboradorRegistro || ''}, no exercício de atividades técnicas de apoio` : ''}.
      </p>
      <p>
        Ressalta-se que o presente Laudo tem caráter técnico subsidiário, sendo encaminhado à Comissão de Avaliação e
        Aluguel, cabendo ao avaliador designado integrante da referida Comissão a análise administrativa, validação e
        assinatura final do processo, conforme as normativas internas do órgão solicitante.
      </p>
      </Secao>

      <Secao n="10" titulo="Conclusão">
      <p>
        Diante dos elementos analisados, conclui-se que o valor locatício determinado representa, de forma técnica e
        fundamentada, o justo valor de mercado do imóvel avaliado, atendendo às normas vigentes e à finalidade proposta.
      </p>
      </Secao>
    </DocumentoBase>
  );
}
