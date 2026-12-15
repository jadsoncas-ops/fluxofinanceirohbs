import { useState } from 'react';
import { toast } from 'sonner';
import { Process, ProcuracaoData, EstadoCivil, Client } from '@/lib/types';
import { getCompanyConfig, getParticipantes, getPessoas, updateProcess } from '@/lib/storage';
import { coproprietarios } from '@/lib/producao/proprietarios';
import { OutrosProprietarios } from './OutrosProprietarios';
import { dadosIniciaisProcuracao, montarProcuracao } from '@/lib/producao/procuracao';
import { CampoEdicao, campoInputCls } from './CampoEdicao';
import { CabecalhoDocumento, estiloDaMarca } from './FolhaPadrao';
import { TextoModelo } from './TextoModelo';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

export function DocumentoProcuracao({ trabalho, cliente, onSaved }: { trabalho: Process; cliente: Client | undefined; onSaved?: () => void }) {
  const [data, setData] = useState<ProcuracaoData>(() => dadosIniciaisProcuracao(trabalho, cliente));
  const sugeridos = coproprietarios(trabalho, cliente, getParticipantes(), getPessoas());
  const config = getCompanyConfig();
  const dados = montarProcuracao(data, config);
  const valoresEmpresa = {
    'empresa.nome': config.nomeFantasia || config.razaoSocial,
    'responsavel.nome': config.responsavelNome,
    'responsavel.titulo': config.responsavelTitulo,
    'responsavel.registro': config.responsavelCrea,
  };
  const valores = { ...valoresEmpresa, 'outorgado.qualificacao': dados.outorgadoQualificacaoCompleta, 'imovel.objeto': dados.objeto, plural: dados.plural ? 'sim' : '' };

  function set<K extends keyof ProcuracaoData>(key: K, value: ProcuracaoData[K]) {
    setData(d => ({ ...d, [key]: value }));
  }

  function salvar() {
    updateProcess({ ...trabalho, procuracao: data });
    toast.success('Dados da procuração salvos no trabalho.');
    onSaved?.();
  }

  return (
    <div className="documento-folha" style={estiloDaMarca(config)}>
      <div className="no-print" style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12, border: '1px solid var(--doc-line)', borderRadius: 10, padding: 16, background: '#fafafa' }}>
        <div className="text-[12.5px] font-semibold">Dados do outorgante (proprietário)</div>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: '2fr 1fr' }}>
          <CampoEdicao label="Nome completo"><input className={campoInputCls} value={data.outorganteNome || ''} onChange={e => set('outorganteNome', e.target.value)} /></CampoEdicao>
          <CampoEdicao label="Nacionalidade"><input className={campoInputCls} value={data.outorganteNacionalidade || ''} onChange={e => set('outorganteNacionalidade', e.target.value)} placeholder="Brasileiro(a)" /></CampoEdicao>
        </div>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <CampoEdicao label="Estado civil">
            <select className={campoInputCls} value={data.outorganteEstadoCivil || ''} onChange={e => set('outorganteEstadoCivil', e.target.value as EstadoCivil)}>
              <option value="">Selecione</option>
              {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </CampoEdicao>
          <CampoEdicao label="Profissão"><input className={campoInputCls} value={data.outorganteProfissao || ''} onChange={e => set('outorganteProfissao', e.target.value)} /></CampoEdicao>
          <CampoEdicao label="RG"><input className={campoInputCls} value={data.outorganteRg || ''} onChange={e => set('outorganteRg', e.target.value)} /></CampoEdicao>
        </div>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: '1fr 2fr' }}>
          <CampoEdicao label="CPF"><input className={campoInputCls} value={data.outorganteCpf || ''} onChange={e => set('outorganteCpf', e.target.value)} /></CampoEdicao>
          <CampoEdicao label="Endereço"><input className={campoInputCls} value={data.outorganteEndereco || ''} onChange={e => set('outorganteEndereco', e.target.value)} /></CampoEdicao>
        </div>
        <div className="text-[12.5px] font-semibold">Outros proprietários (se o imóvel tiver mais de um dono)</div>
        <OutrosProprietarios lista={data.outorgantesExtras ?? []} onChange={l => set('outorgantesExtras', l)} sugeridos={sugeridos} />
        <CampoEdicao label="Objeto do processo (endereço ou inscrição imobiliária do imóvel)">
          <input className={campoInputCls} value={data.objetoProcesso || ''} onChange={e => set('objetoProcesso', e.target.value)} />
        </CampoEdicao>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: '2fr 1fr' }}>
          <CampoEdicao label="Cidade"><input className={campoInputCls} value={data.cidade || ''} onChange={e => set('cidade', e.target.value)} /></CampoEdicao>
          <CampoEdicao label="Data"><input type="date" className={campoInputCls} value={data.dataDocumento || ''} onChange={e => set('dataDocumento', e.target.value)} /></CampoEdicao>
        </div>
        <button onClick={salvar} className="self-start h-8 px-3 rounded-lg bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary-hover transition-colors">
          Salvar dados
        </button>
      </div>

      <CabecalhoDocumento config={config} direita={dados.data}>
          <h1>Procuração</h1>
          <div className="sub">Representação perante a Prefeitura Municipal</div>
      </CabecalhoDocumento>

      <div className="documento-section-title"><div className="n">1</div><div className="t">{dados.plural ? 'Outorgantes' : 'Outorgante'}</div></div>
      {dados.outorgantes.map((o, i) => <p key={i} className="documento-p">{o.qualificacao}</p>)}

      <div className="documento-section-title"><div className="n">2</div><div className="t">Outorgado</div></div>
      <TextoModelo slug="procuracao" trecho="outorgado" valores={valores} />

      <div className="documento-section-title"><div className="n">3</div><div className="t">Poderes</div></div>
      <TextoModelo slug="procuracao" trecho="poderes" valores={valores} />
      <TextoModelo slug="procuracao" trecho="validade" valores={valores} />

      <div className="documento-assinaturas">
        <p className="documento-p" style={{ marginTop: '2rem' }}>{dados.cidade}, {dados.data}.</p>
        <div className={dados.plural ? 'documento-sign-grid documento-sign-grid--compacto' : 'documento-sign-grid'}>
          {dados.outorgantes.map((o, i) => (
            <div key={i}>
              <div className="linha">{o.nome || '(preencha o outorgante)'}</div>
              <div className="papel">CPF: {o.cpf || '(não informado)'}</div>
            </div>
          ))}
        </div>
      </div>

      {dados.outorgadoEndereco && (
        <div className="documento-footer">
          <div>{dados.outorgadoEndereco}</div>
        </div>
      )}
    </div>
  );
}
