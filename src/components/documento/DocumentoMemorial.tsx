import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { MemorialData } from '@/lib/producao/memorial';
import { descricaoAreas } from '@/lib/producao/documentoShared';
import { fmtProsa, formatarLinhaDescricao, CASAS_DESCRICAO_PADRAO } from '@/lib/producao/fracaoIdeal';
import { Process, Unidade, CampoDescricaoMemorial } from '@/lib/types';
import { updateProcess } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { AssinaturaTitular } from './AssinaturaTitular';
import { QuadroFracaoIdeal } from './QuadroFracaoIdeal';
import logoJadsonCastro from '@/assets/logo-jadson-castro.png';

const CAMPOS_DESCRICAO: { campo: CampoDescricaoMemorial; label: string }[] = [
  { campo: 'areaComum', label: 'Comum' },
  { campo: 'areaGaragem', label: 'Garagem' },
  { campo: 'areaPrivativa', label: 'Privativa' },
  { campo: 'soma', label: 'Total' },
  { campo: 'fracaoPct', label: 'Fração %' },
];

/** Campos que de fato aparecem na frase desta unidade (sem valor = nem adianta oferecer o botão). */
function camposDaUnidade(u: Unidade, semFracao: boolean): CampoDescricaoMemorial[] {
  if (semFracao) return ['soma'];
  return CAMPOS_DESCRICAO.map(c => c.campo).filter(c =>
    c === 'areaComum' ? u.areaComum > 0
      : c === 'areaGaragem' ? u.areaGaragem > 0 && u.garagemNoPavimento !== false
        : c === 'areaPrivativa' ? u.areaPrivativa > 0
          : true
  );
}

export function DocumentoMemorial({ dados, trabalho, onSaved }: { dados: MemorialData; trabalho?: Process; onSaved?: () => void }) {
  const hoje = new Date().toLocaleDateString('pt-BR');
  // Mesmos valores (mesmos ajustes manuais) do Quadro de Fração Ideal; as CASAS DECIMAIS do texto são
  // próprias (memorialCasasDescricao) — sem escolha, seguem as das linhas do quadro.
  const overrides = trabalho?.tecnico?.quadroFracaoOverrides;
  const casasDescricao = trabalho?.tecnico?.memorialCasasDescricao || {};
  const formatadoPorId = new Map(dados.quadro.map(l => [l.unidade.id, formatarLinhaDescricao(l, casasDescricao, overrides)]));
  const editavel = !!trabalho?.tecnico;

  function ajustarCasas(campo: CampoDescricaoMemorial, delta: number) {
    if (!trabalho?.tecnico) return;
    const atual = casasDescricao[campo] ?? CASAS_DESCRICAO_PADRAO[campo];
    const nova = Math.max(0, Math.min(6, atual + delta));
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico, memorialCasasDescricao: { ...casasDescricao, [campo]: nova } } });
    onSaved?.();
  }

  function restaurarCasas() {
    if (!trabalho?.tecnico) return;
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico, memorialCasasDescricao: {} } });
    onSaved?.();
  }

  function alternarCampo(unidadeId: string, campo: CampoDescricaoMemorial) {
    if (!trabalho?.tecnico) return;
    const units = trabalho.tecnico.units.map(u => {
      if (u.id !== unidadeId) return u;
      const ocultos = u.memorialOcultar || [];
      return { ...u, memorialOcultar: ocultos.includes(campo) ? ocultos.filter(c => c !== campo) : [...ocultos, campo] };
    });
    updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico, units } });
    onSaved?.();
  }

  const casasPersonalizadas = Object.keys(casasDescricao).length > 0;

  return (
    <div className="documento-folha">
      <div className="documento-header">
        <img src={logoJadsonCastro} alt="Jadson Castro — Engenheiro Civil" className="documento-logo" />
        <div style={{ flex: 1, textAlign: 'center' }}>
          <h1>Memorial descritivo · fração ideal</h1>
          <div className="sub">Conforme levantamento cadastral e projeto arquitetônico apresentados à prefeitura municipal</div>
        </div>
        <div className="kicker">{hoje}</div>
      </div>

      <div className="documento-idbox">
        <div className="row">
          <div className="lbl">Profissional</div>
          <div className="val">
            {dados.responsavel.responsavelNome || '(configure em Configurações)'}
            {dados.responsavel.responsavelCrea ? ` — ${dados.responsavel.responsavelCrea}` : ''}
            {dados.art ? ` — ART Nº ${dados.art}` : ''}
          </div>
        </div>
        <div className="row">
          <div className="lbl">Proprietário(s)</div>
          <div className="val">
            {dados.proprietarios.length
              ? dados.proprietarios.map(p => (p.conjuge ? `${p.conjuge.nome} e cônjuge ${p.nome}` : p.nome)).join(', ')
              : '(a preencher)'}
          </div>
        </div>
        <div className="row">
          <div className="lbl">Endereço do imóvel</div>
          <div className="val">{dados.endereco || '(a preencher)'}</div>
        </div>
        <div className="row">
          <div className="lbl">Área do terreno</div>
          <div className="val">{fmtProsa(dados.terreno)} m²</div>
        </div>
        <div className="row">
          <div className="lbl">Medidas do lote</div>
          <div className="val">{dados.medidas || '(a preencher)'}</div>
        </div>
      </div>

      <div className="documento-section-title">
        <div className="n">1</div>
        <div className="t">Descrição dos pavimentos</div>
      </div>

      {editavel && dados.paragrafos.length > 0 && (
        <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-3 px-2.5 py-2 rounded-lg bg-surface-2 border border-3 text-[11px] text-mute-2 font-sans">
          <span className="font-medium text-foreground">Casas decimais no texto:</span>
          {CAMPOS_DESCRICAO.filter(c => !dados.semFracao || c.campo === 'soma').map(({ campo, label }) => {
            const n = casasDescricao[campo] ?? CASAS_DESCRICAO_PADRAO[campo];
            return (
              <span key={campo} className="flex items-center gap-0.5">
                {label}
                <button onClick={() => ajustarCasas(campo, -1)} disabled={n <= 0} title={`Menos casas em ${label}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <span className="font-mono-hbs text-foreground w-3 text-center">{n}</span>
                <button onClick={() => ajustarCasas(campo, 1)} disabled={n >= 6} title={`Mais casas em ${label}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
                  <ChevronRight className="w-3 h-3" />
                </button>
              </span>
            );
          })}
          {casasPersonalizadas && (
            <button onClick={restaurarCasas} className="flex items-center gap-1 hover:text-foreground">
              <RotateCcw className="w-3 h-3" /> Igual ao quadro
            </button>
          )}
          <span className="basis-full text-[10.5px]">Só muda o texto da descrição — o quadro de fração continua com as casas dele. Abaixo de cada pavimento, clique no que deve sair do texto.</span>
        </div>
      )}

      {dados.paragrafos.length === 0 && (
        <p className="documento-p">(nenhuma unidade cadastrada ainda — adicione unidades para compor esta seção)</p>
      )}

      {dados.paragrafos.map(p =>
        p.unidade.autonoma === false ? (
          <p key={p.unidade.id} className="documento-p">
            <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
            Área de uso comum a todas as unidades, constituída por {p.unidade.comodos || '(descreva o que compõe esta área comum ao editar a unidade)'}.
          </p>
        ) : (
          <div key={p.unidade.id}>
            <p className="documento-p">
              <strong>{p.pavimento.toUpperCase()} ({p.unidade.nome}):</strong>{' '}
              {(() => {
                const areas = descricaoAreas(p, dados.semFracao, true, formatadoPorId.get(p.unidade.id), p.unidade.memorialOcultar);
                return areas ? `${areas}. ` : '';
              })()}
              É constituído por {p.unidade.comodos || '(descreva os cômodos ao editar a unidade)'}.
            </p>
            {editavel && (
              <div className="no-print flex flex-wrap items-center gap-1 -mt-1.5 mb-3 text-[10.5px] font-sans">
                <span className="text-mute-3 mr-0.5">No texto:</span>
                {camposDaUnidade(p.unidade, dados.semFracao).map(campo => {
                  const oculto = (p.unidade.memorialOcultar || []).includes(campo);
                  const label = CAMPOS_DESCRICAO.find(c => c.campo === campo)!.label;
                  return (
                    <button
                      key={campo}
                      onClick={() => alternarCampo(p.unidade.id, campo)}
                      title={oculto ? `${label}: só no quadro — clique para voltar ao texto` : `${label}: aparece no texto — clique para tirar`}
                      className={cn('h-5 px-1.5 rounded border transition-colors', oculto ? 'border-dashed border-border text-mute-3 line-through' : 'border-accent/40 bg-accent-soft text-accent')}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}

      {!dados.semFracao && dados.quadro.length > 0 && (
        <>
          <div className="documento-section-title">
            <div className="n">2</div>
            <div className="t">Quadro de fração ideal</div>
          </div>
          <QuadroFracaoIdeal linhas={dados.quadro} trabalho={trabalho} onSaved={onSaved} />
        </>
      )}

      {dados.temAreaComum && (
        <>
          <div className="documento-section-title">
            <div className="n">3</div>
            <div className="t">Áreas comuns</div>
          </div>
          <p className="documento-p">
            As áreas comuns descritas na tabela referem-se aos espaços de uso coletivo dos condôminos, que garantem a funcionalidade, segurança e conforto do edifício.
            Elas são compostas pelos seguintes elementos: <strong>{dados.areasComunsTexto || '(descreva os elementos que compõem a área comum)'}</strong>.
            Esses espaços são indispensáveis para o pleno funcionamento do condomínio e são proporcionalmente compartilhados entre todos os proprietários, conforme a fração
            ideal de cada unidade. São de propriedade comum, indivisíveis e inalienáveis.
          </p>
        </>
      )}

      <div className="documento-assinaturas">
        <div className="documento-section-title">
          <div className="n">4</div>
          <div className="t">Responsáveis</div>
        </div>
        <div className="documento-sign-grid">
          <div>
            <div className="linha">{dados.responsavel.responsavelNome || '(configure em Configurações)'}</div>
            <div className="papel">
              {dados.responsavel.responsavelTitulo || ''}
              {dados.responsavel.responsavelCrea ? ` — ${dados.responsavel.responsavelCrea}` : ''}
              {dados.art ? ` — ART Nº ${dados.art}` : ''}
            </div>
          </div>
        </div>
        <div className="documento-sign-grid">
          {dados.proprietarios.length ? (
            dados.proprietarios.map((p, i) => (
              <AssinaturaTitular key={i} nome={p.nome || '(preencha o proprietário)'} conjuge={p.conjuge} secundaria={<>{p.cpf ? `CPF/CNPJ: ${p.cpf}` : '(CPF/CNPJ não informado)'}{p.unidadesRef ? ` — ${p.unidadesRef}` : ''}</>} />
            ))
          ) : (
            <div>
              <div className="linha">(preencha o proprietário)</div>
              <div className="papel">(CPF/CNPJ não informado)</div>
            </div>
          )}
        </div>
      </div>

      <div className="documento-footer">
        <div>{dados.responsavel.endereco || 'HBS Engenharia'}</div>
        <div>{[dados.responsavel.telefone, dados.responsavel.email].filter(Boolean).join(' | ')}</div>
      </div>
    </div>
  );
}
