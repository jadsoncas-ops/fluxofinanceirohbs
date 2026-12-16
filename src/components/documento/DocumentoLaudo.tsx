import { useState } from 'react';
import { Process, Client, CompanyConfig } from '@/lib/types';
import { montarLaudo } from '@/lib/producao/laudo';
import { TextoModelo } from './TextoModelo';
import { cidadePadrao } from '@/lib/empresa';
import { DocumentoPadrao, PainelEdicao, Pessoa, assinaturaResponsavel, linhaImovel, linhaResponsavel, rotuloProprietarios } from './FolhaPadrao';
import { Secao } from './DocumentoBase';
import { localEData } from '@/lib/documentos/localData';

export function DocumentoLaudo({ trabalho, cliente, clientes, config }: { trabalho: Process; cliente: Client | undefined; clientes: Client[]; config: CompanyConfig }) {
  const [inadequacoes, setInadequacoes] = useState('');
  const [construidoAntes2015, setConstruidoAntes2015] = useState(false);
  const [omitirDescricaoUnidades, setOmitirDescricaoUnidades] = useState(false);
  const dados = montarLaudo(trabalho, cliente, config, inadequacoes, construidoAntes2015, omitirDescricaoUnidades, clientes);
  const hoje = new Date().toLocaleDateString('pt-BR');
  const r = dados.responsavel;
  const valores = { 'empresa.nome': r.nomeFantasia || r.razaoSocial, 'responsavel.nome': r.responsavelNome, 'responsavel.titulo': r.responsavelTitulo, 'responsavel.registro': r.responsavelCrea, cidade: cidadePadrao() };

  return (
    <>
      <PainelEdicao>
        <label style={{ fontSize: '11px', fontWeight: 500, color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif' }}>
          Inadequações constatadas na vistoria (deixe em branco se não houver)
        </label>
        <textarea
          value={inadequacoes}
          onChange={e => setInadequacoes(e.target.value)}
          placeholder="Ex: iluminação natural insuficiente no dormitório 2, ausência de ventilação cruzada na cozinha"
          rows={2}
          style={{ borderRadius: '8px', border: '1px solid var(--doc-line)', padding: '8px 10px', fontSize: '13px', fontFamily: 'system-ui, sans-serif', outline: 'none' }}
        />
        <p style={{ fontSize: '11px', color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif', margin: 0 }}>Preenche aqui antes de imprimir — não fica salvo separadamente.</p>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontFamily: 'system-ui, sans-serif', color: 'var(--doc-ink)', marginTop: '4px', cursor: 'pointer' }}>
          <input type="checkbox" checked={construidoAntes2015} onChange={e => setConstruidoAntes2015(e.target.checked)} />
          Construção executada antes de 2015 (anterior ao atual Código de Obras)
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontFamily: 'system-ui, sans-serif', color: 'var(--doc-ink)', marginTop: '4px', cursor: 'pointer' }}>
          <input type="checkbox" checked={omitirDescricaoUnidades} onChange={e => setOmitirDescricaoUnidades(e.target.checked)} />
          Não descrever os ambientes das unidades no texto
        </label>
      </PainelEdicao>

      <DocumentoPadrao
        config={config}
        titulo="Relatório de vistoria e laudo de habitabilidade"
        subtitulo="Conforme vistoria técnica realizada no imóvel"
        identificacao={[
          { rotulo: rotuloProprietarios(dados.qualificacoes.length), conteudo: dados.qualificacoes.length ? dados.qualificacoes.map((q, i) => <Pessoa key={i} qualificacao={q} />) : dados.nomesProprietarios },
          linhaImovel(dados.endereco, trabalho.tecnico?.matricula),
          linhaResponsavel(config, dados.art),
        ]}
        localData={localEData(cidadePadrao(), hoje)}
        signatarios={[assinaturaResponsavel(config, dados.art)]}
        numeroSecaoAssinaturas="3"
      >
      <TextoModelo slug="laudo" trecho="abertura" valores={valores} />

      <Secao n="1" titulo="Procedimentos adotados">
      <TextoModelo slug="laudo" trecho="procedimentos" valores={valores} />
      <p>Trata-se de imóvel residencial{dados.descricaoAmbientes ? ` com ${dados.descricaoAmbientes}` : ''}. {dados.fraseInadequacoes}{dados.fraseEpocaConstrucao ? ` ${dados.fraseEpocaConstrucao}` : ''}</p>
      </Secao>

      <Secao n="2" titulo="Declaração de conformidade">
      <TextoModelo slug="laudo" trecho="conformidade" valores={valores} />
      </Secao>

      </DocumentoPadrao>
    </>
  );
}
