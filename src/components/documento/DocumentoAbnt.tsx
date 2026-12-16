import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AbntData, Unidade, CompanyConfig, Process } from '@/lib/types';
import { updateProcess } from '@/lib/storage';
import { calcularQuadroAbnt, dadosIniciaisAbnt, fmtMoeda } from '@/lib/producao/abnt';
import { fmt } from '@/lib/producao/fracaoIdeal';
import { ConjugeAssinatura } from '@/lib/producao/documentoShared';
import { DocumentoPadrao, PainelEdicao, Pessoa, assinaturaResponsavel, assinaturasTitulares, linhaImovel, linhaResponsavel, rotuloProprietarios } from './FolhaPadrao';
import { Nota, Secao, TabelaTecnica } from './DocumentoBase';
import { localEData } from '@/lib/documentos/localData';
import { cidadePadrao } from '@/lib/empresa';

function justificativaCub(valorNum: number, referencia: string) {
  return `O presente cálculo foi elaborado com base no Custo Unitário Básico da Construção Civil (CUB/m²)${
    valorNum ? `, no valor de R$ ${fmtMoeda(valorNum)}/m²,` : ''
  } referente ao mês de ${
    referencia || '[mês/ano de referência]'
  }, divulgado pelo Sindicato da Indústria da Construção Civil do Estado da Bahia — SINDUSCON-BA, em conformidade com os critérios estabelecidos pela ABNT NBR 12721:2006. Os valores atribuídos às unidades autônomas no Quadro IV-A destinam-se exclusivamente à instrução do processo de instituição de condomínio edilício, não constituindo avaliação mercadológica do imóvel.`;
}

function justificativaEspecifico(valorNum: number, referencia: string) {
  const valorTexto = valorNum ? `R$ ${fmtMoeda(valorNum)}/m²` : '[valor]';
  const referenciaTexto = referencia || '[mês/ano de referência]';
  return `Para fins deste levantamento, foi adotado o valor unitário de referência de ${valorTexto}, com referência temporal em ${referenciaTexto}, considerando as características construtivas observadas, o padrão da edificação e o período de sua construção.\n\nO valor adotado constitui parâmetro técnico específico para a composição dos custos da edificação, não correspondendo a CUB oficial. Para a composição dos custos das unidades autônomas, foram aplicados os critérios de área equivalente e proporcionalidade previstos na ABNT NBR 12721:2006.\n\nO valor resultante destina-se exclusivamente à composição dos custos de construção para os fins deste documento, não constituindo avaliação de valor de mercado, valor venal ou preço de comercialização do imóvel.`;
}

export function DocumentoAbnt({
  trabalho,
  units,
  responsavel,
  art,
  proprietarios,
  qualificacoes,
  onSaved,
}: {
  trabalho: Process;
  units: Unidade[];
  responsavel: CompanyConfig;
  art: string;
  proprietarios: { nome: string; cpf?: string; conjuge?: ConjugeAssinatura; unidadesRef?: string }[];
  /** Uma qualificação por proprietário, para o bloco de identificação. */
  qualificacoes: string[];
  onSaved?: () => void;
}) {
  const [data, setData] = useState<AbntData>(() => dadosIniciaisAbnt(trabalho));
  const { tipoReferencia = 'cub', valor = '', referencia = '', justificativaComplemento = '' } = data;

  function set<K extends keyof AbntData>(key: K, value: AbntData[K]) {
    setData(d => ({ ...d, [key]: value }));
  }

  function salvar() {
    updateProcess({ ...trabalho, abnt: data });
    toast.success('Dados do Quadro ABNT salvos no trabalho.');
    onSaved?.();
  }

  const valorNum = parseFloat(valor.replace(',', '.')) || 0;

  const { linhas, totais, somaTotal } = useMemo(() => calcularQuadroAbnt(units, valorNum), [units, valorNum]);

  const ehCub = tipoReferencia === 'cub';
  const rotuloValor = ehCub ? 'CUB (R$/m²)' : 'Valor unitário de referência (R$/m²)';
  const rotuloMesAno = ehCub ? 'Mês/ano de referência (SINDUSCON-BA)' : 'Mês/ano de referência';
  const justificativa = ehCub ? justificativaCub(valorNum, referencia) : justificativaEspecifico(valorNum, referencia);
  const justificativaCompleta = !ehCub && justificativaComplemento.trim() ? `${justificativa}\n\n${justificativaComplemento.trim()}` : justificativa;

  return (
    <>
      <PainelEdicao>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '11px', fontWeight: 500, color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif' }}>Tipo de referência</label>
          <div style={{ display: 'inline-flex', width: 'fit-content', border: '1px solid var(--doc-line)', borderRadius: '8px', padding: '3px' }}>
            <button type="button" onClick={() => set('tipoReferencia', 'cub')} className={tipoReferenciaBtnCls(ehCub)}>CUB</button>
            <button type="button" onClick={() => set('tipoReferencia', 'adotado')} className={tipoReferenciaBtnCls(!ehCub)}>Valor unitário de referência específico</button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: 500, color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif' }}>{rotuloValor}</label>
            <input value={valor} onChange={e => set('valor', e.target.value)} placeholder={ehCub ? 'Ex: 2150,00' : 'Ex: 860,00'} style={inputStyle} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: 500, color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif' }}>{rotuloMesAno}</label>
            <input value={referencia} onChange={e => set('referencia', e.target.value)} placeholder={ehCub ? 'Ex: agosto/2026' : 'Ex: agosto de 1988'} style={{ ...inputStyle, width: '210px' }} />
          </div>
        </div>

        {!ehCub && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: 500, color: 'var(--doc-muted)', fontFamily: 'system-ui, sans-serif' }}>Complemento à justificativa (some ao texto padrão abaixo, no documento)</label>
            <textarea value={justificativaComplemento} onChange={e => set('justificativaComplemento', e.target.value)} rows={4} placeholder="Ex: Edificação construída originalmente em 1988, apresentando padrão construtivo inferior às referências atuais..." style={{ ...inputStyle, width: '100%' }} />
          </div>
        )}

        <button type="button" onClick={salvar} style={{ alignSelf: 'flex-start', height: 32, padding: '0 12px', borderRadius: 8, background: 'var(--doc-accent, #1e293b)', color: '#fff', fontSize: 12, fontWeight: 500, fontFamily: 'system-ui, sans-serif', border: 'none', cursor: 'pointer' }}>
          Salvar dados
        </button>
      </PainelEdicao>

      <DocumentoPadrao
        config={responsavel}
        kicker="Conforme ABNT NBR 12721:2006"
        titulo="Quadros IV-A e IV-B"
        identificacao={[
          { rotulo: rotuloProprietarios(qualificacoes.length), conteudo: qualificacoes.length ? qualificacoes.map((q, i) => <Pessoa key={i} qualificacao={q} />) : '(preencha o proprietário)' },
          linhaImovel(trabalho.endereco, trabalho.tecnico?.matricula),
          linhaResponsavel(responsavel, art),
          { rotulo: 'Tipo de referência', conteudo: ehCub ? 'CUB' : 'Valor unitário de referência específico' },
          {
            rotulo: ehCub ? 'CUB de referência' : 'Valor unitário de referência',
            conteudo: `${valorNum ? `R$ ${fmtMoeda(valorNum)}/m²` : '(a preencher)'}${referencia ? ` — ${ehCub ? '' : 'referência temporal: '}${referencia}` : ''}`,
          },
        ]}
        localData={localEData(cidadePadrao(), new Date())}
        dataAutomatica
        signatarios={[
          ...assinaturasTitulares(proprietarios.map(p => ({ ...p, unidades: p.unidadesRef })), 'Proprietário(a)'),
          assinaturaResponsavel(responsavel, art),
        ]}
        numeroSecaoAssinaturas="C"
      >
        <Secao n="A" titulo="Quadro IV-A — Custo de construção da unidade autônoma">
          <TabelaTecnica
            colunas={[
              { titulo: 'Designação da unidade' },
              { titulo: 'Área equivalente', detalhe: 'em área de custo padrão das unidades', alinhar: 'dir' },
              { titulo: 'Custo', alinhar: 'dir' },
              { titulo: 'Coeficiente de proporcionalidade', detalhe: '(para rateio do custo de construção)', alinhar: 'dir' },
              { titulo: 'Total', detalhe: '(total de unidades idênticas sub-rogadas ou não)', alinhar: 'centro' },
              { titulo: 'Unidades sub-rogadas', alinhar: 'centro' },
              { titulo: 'Diferença', detalhe: '(unidades que suportam o custo da edificação)', alinhar: 'centro' },
            ]}
            linhas={linhas.map(l => [l.label, fmt(l.privativaTotal), `R$ ${fmtMoeda(l.custo)}`, fmt(l.coefCusto, 5), '1', '—', '1'])}
            total={['TOTAIS', fmt(totais.privativaTotal), `R$ ${fmtMoeda(totais.custo)}`, '1,00000', linhas.length, '—', linhas.length]}
          />
          <Nota>{justificativaCompleta.split('\n\n')}</Nota>
        </Secao>

        <Secao n="B" titulo="Quadro IV-B — Áreas reais">
          <TabelaTecnica
            colunas={[
              { titulo: 'Designação da unidade' },
              { titulo: 'Área privativa', detalhe: '(principal)', alinhar: 'dir' },
              { titulo: 'Outras áreas privativas', detalhe: '(acessórias)', alinhar: 'dir' },
              { titulo: 'Área privativa total', alinhar: 'dir' },
              { titulo: 'Área de uso comum', alinhar: 'dir' },
              { titulo: 'Área real total', alinhar: 'dir' },
              { titulo: 'Coeficiente de proporcionalidade', alinhar: 'dir' },
              { titulo: 'Quantitativo', detalhe: '(número de unidades idênticas)', alinhar: 'centro' },
            ]}
            linhas={linhas.map(l => [l.label, fmt(l.privativa), fmt(l.garagem), fmt(l.privativaTotal), fmt(l.comum), fmt(l.areaReal), fmt(l.coefArea, 5), '1'])}
            total={['TOTAL', fmt(totais.privativa), fmt(totais.garagem), fmt(totais.privativaTotal), fmt(totais.comum), fmt(totais.areaReal), fmt(somaTotal ? totais.areaReal / somaTotal : 0, 5), linhas.length]}
          />
        </Secao>
      </DocumentoPadrao>
    </>
  );
}

const inputStyle: React.CSSProperties = {
  width: '190px',
  borderRadius: '8px',
  border: '1px solid var(--doc-line)',
  padding: '8px 10px',
  fontSize: '13px',
  fontFamily: 'system-ui, sans-serif',
  outline: 'none',
};

function tipoReferenciaBtnCls(active: boolean) {
  return active ? 'documento-abnt-tab documento-abnt-tab--active' : 'documento-abnt-tab';
}
