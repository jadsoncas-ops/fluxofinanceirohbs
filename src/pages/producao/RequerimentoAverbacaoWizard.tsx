import { useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Printer, Save, AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AverbacaoData, Client, DocumentRecord, EstadoCivil, Process, RequerenteAdicional } from '@/lib/types';
import { addDocument, getDocuments, registrarEvento, updateDocument, updateProcess } from '@/lib/storage';
import {
  CampoFaltante,
  TIPOS_ATO,
  dadosIniciaisAverbacao,
  mesmoProprietario,
  montarRequerimentoAverbacao,
  proprietariosAdicionaisDoTrabalho,
  trabalhoPareceCondominio,
  validarAverbacao,
} from '@/lib/producao/requerimentoAverbacao';
import { precisaQualificarConjuge } from '@/lib/producao/documentoShared';
import { DocumentoRequerimentoAverbacao } from '@/components/documento/DocumentoRequerimentoAverbacao';
import { IdentificacaoDocumento } from '@/components/documento/FolhaPadrao';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { cn } from '@/lib/utils';
import { usePrintTitle } from '@/hooks/use-print-title';
import { toast } from 'sonner';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];
const STEPS = ['Requerente', 'Imóvel', 'Construção', 'Documentação', 'Conferência'];

interface Props {
  trabalho: Process;
  cliente: Client | undefined;
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[14px] font-semibold text-foreground">{label}</div>
      {children}
      {error && <div className="text-[13px] text-destructive">{error}</div>}
    </div>
  );
}

export function RequerimentoAverbacaoWizard({ trabalho, cliente }: Props) {
  const navigate = useNavigate();
  const existenteInicial = useMemo(
    () => getDocuments().find(d => d.processId === trabalho.id && d.tipoTecnico === 'requerimento_averbacao'),
    [trabalho.id]
  );
  const [step, setStep] = useState(existenteInicial ? STEPS.length - 1 : 0);
  const [data, setData] = useState<AverbacaoData>(() => dadosIniciaisAverbacao(trabalho, cliente));
  const [erros, setErros] = useState<CampoFaltante[]>([]);
  const [versaoSalva, setVersaoSalva] = useState<string | null>(existenteInicial?.versao || null);

  // Lido a cada render: salvar muda versaoSalva e traz o número e a versão novos para o documento.
  const docSalvo = getDocuments().find(d => d.processId === trabalho.id && d.tipoTecnico === 'requerimento_averbacao');

  usePrintTitle(`Requerimento de Averbação - ${cliente?.nome || trabalho.objeto}`);

  const isPJ = cliente?.tipo === 'Pessoa jurídica';
  const avisoCondominio = trabalhoPareceCondominio(trabalho, cliente);
  const documentoPreview = useMemo(() => montarRequerimentoAverbacao(data, cliente), [data, cliente]);

  function set<K extends keyof AverbacaoData>(key: K, value: AverbacaoData[K]) {
    setData(d => ({ ...d, [key]: value }));
    setErros(e => e.filter(er => er.campo !== key));
  }

  function erroDe(campo: string) {
    return erros.find(e => e.campo === campo)?.mensagem;
  }

  const coRequerentes = data.coRequerentes || [];
  // Proprietários já cadastrados em Dados técnicos que ainda não estão neste requerimento.
  const paraImportar = useMemo(
    () => proprietariosAdicionaisDoTrabalho(trabalho, { nome: data.requerenteNome, documento: data.requerenteDocumento })
      .filter(c => !coRequerentes.some(x => mesmoProprietario({ nome: x.nome, documento: x.documento }, c))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trabalho, data.requerenteNome, data.requerenteDocumento, data.coRequerentes]
  );

  function addCoRequerente() {
    set('coRequerentes', [...coRequerentes, { nome: '' }]);
  }
  function updateCoRequerente(i: number, patch: Partial<RequerenteAdicional>) {
    set('coRequerentes', coRequerentes.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeCoRequerente(i: number) {
    set('coRequerentes', coRequerentes.filter((_, idx) => idx !== i));
  }
  function importarProprietarios() {
    set('coRequerentes', [...coRequerentes, ...paraImportar]);
    toast.success(`${paraImportar.length} proprietário${paraImportar.length > 1 ? 's' : ''} importado${paraImportar.length > 1 ? 's' : ''} dos Dados técnicos.`);
  }

  function gerarDocumento() {
    // Linha de proprietário adicional sem nome é só rascunho esquecido — não vai pro documento nem pro banco.
    const preenchidos = coRequerentes.filter(r => r.nome.trim());
    const dataFinal: AverbacaoData = { ...data, coRequerentes: preenchidos.length > 0 ? preenchidos : undefined };
    const validacao = validarAverbacao(dataFinal);
    if (validacao.length > 0) {
      setErros(validacao);
      toast.error(validacao[0].mensagem);
      return;
    }
    setErros([]);
    setData(dataFinal);
    updateProcess({ ...trabalho, averbacao: dataFinal });

    const existente = getDocuments().find(d => d.processId === trabalho.id && d.tipoTecnico === 'requerimento_averbacao');
    if (existente) {
      const proximaVersao = String((parseInt(existente.versao || '1', 10) || 1) + 1);
      updateDocument({ ...existente, versao: proximaVersao, situacao: 'Concluído', updatedAt: Date.now() });
      registrarEvento({ modulo: 'Produção Técnica', texto: `Requerimento de Averbação atualizado (v${proximaVersao})`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
      setVersaoSalva(proximaVersao);
      toast.success(`Requerimento atualizado para a versão ${proximaVersao}.`);
    } else {
      const doc: DocumentRecord = {
        id: crypto.randomUUID(),
        nome: `Requerimento de Averbação — ${trabalho.objeto}`,
        clienteId: trabalho.clienteId,
        processId: trabalho.id,
        tipoTecnico: 'requerimento_averbacao',
        versao: '1',
        situacao: 'Concluído',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      addDocument(doc);
      registrarEvento({ modulo: 'Produção Técnica', texto: 'Requerimento de Averbação gerado', clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
      setVersaoSalva('1');
      toast.success('Requerimento gerado e salvo no trabalho.');
    }
  }

  const inputCls = CAMPO;

  return (
    <div className="flex flex-col gap-[18px] pb-10 print:pb-0 animate-hbs-in">
      <div className="no-print flex flex-col gap-[18px]">
        <button onClick={() => navigate(`/trabalhos/${trabalho.id}`)} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 w-fit">
          <ArrowLeft className="w-3 h-3" /> {trabalho.objeto}
        </button>

        <div>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-[20px] font-semibold -tracking-[.02em]">Requerimento de Averbação</h1>
              <p className="text-[12.5px] text-muted-foreground mt-1 max-w-[560px]">Requerimento para averbação de construção, ampliação ou regularização da edificação.</p>
            </div>
            {versaoSalva && <span className="text-[12.5px] text-success font-medium flex-none">✓ Salvo no trabalho · v{versaoSalva}</span>}
          </div>

          {avisoCondominio && (
            <div className="flex items-start gap-2.5 bg-warning-soft text-warning rounded-lg px-3 py-2.5 mt-3.5 text-[12px]">
              <AlertTriangle className="w-3.5 h-3.5 flex-none mt-[1px]" />
              <span>Este trabalho está configurado como condomínio. Verifique se o Requerimento de Averbação é o documento adequado ou utilize os documentos de Instituição de Condomínio.</span>
            </div>
          )}

          <div className="flex items-center gap-2.5 mt-4">
            {STEPS.map((s, i) => (
              <button key={s} onClick={() => setStep(i)} className="flex items-center gap-2.5 group">
                <span className={cn('w-2 h-2 rounded-full transition-colors', i === step ? 'bg-primary' : i < step ? 'bg-accent' : 'bg-border group-hover:bg-mute-3')} />
                {i < STEPS.length - 1 && <span className={cn('w-6 h-px', i < step ? 'bg-accent' : 'bg-border')} />}
              </button>
            ))}
            <span className="text-[12.5px] font-mono-hbs text-mute-2 ml-1.5">{step + 1} de {STEPS.length} · {STEPS[step]}</span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-[18px]">
          {step === 0 && (
            <div className="space-y-4">
              <div className="text-[13.5px] font-semibold">Requerente</div>
              <Field label="Nome completo / razão social" error={erroDe('requerenteNome')}>
                <input value={data.requerenteNome || ''} onChange={e => set('requerenteNome', e.target.value)} className={inputCls} placeholder="Nome do requerente" />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={isPJ ? 'CNPJ' : 'CPF'} error={erroDe('requerenteDocumento')}>
                  <input value={data.requerenteDocumento || ''} onChange={e => set('requerenteDocumento', e.target.value)} className={inputCls} placeholder={isPJ ? '00.000.000/0001-00' : '000.000.000-00'} />
                </Field>
                {!isPJ && (
                  <Field label="Estado civil">
                    <select value={data.requerenteEstadoCivil || ''} onChange={e => set('requerenteEstadoCivil', (e.target.value || undefined) as EstadoCivil)} className={inputCls}>
                      <option value="">Escolha</option>
                      {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
                    </select>
                  </Field>
                )}
              </div>

              {!isPJ ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Profissão">
                    <input value={data.requerenteProfissao || ''} onChange={e => set('requerenteProfissao', e.target.value)} className={inputCls} placeholder="Ex: Engenheiro civil" />
                  </Field>
                  <Field label="Cônjuge (quando aplicável)">
                    <input value={data.requerenteConjugeNome || ''} onChange={e => set('requerenteConjugeNome', e.target.value)} className={inputCls} placeholder="Nome do cônjuge" />
                  </Field>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Representante legal">
                    <input value={data.representanteNome || ''} onChange={e => set('representanteNome', e.target.value)} className={inputCls} placeholder="Nome do representante" />
                  </Field>
                  <Field label="CPF do representante">
                    <input value={data.representanteCpf || ''} onChange={e => set('representanteCpf', e.target.value)} className={inputCls} placeholder="000.000.000-00" />
                  </Field>
                  <Field label="Qualificação do representante">
                    <input value={data.representanteQualificacao || ''} onChange={e => set('representanteQualificacao', e.target.value)} className={inputCls} placeholder="Ex: sócio-administrador" />
                  </Field>
                </div>
              )}

              <Field label="Endereço">
                <input value={data.requerenteEndereco || ''} onChange={e => set('requerenteEndereco', e.target.value)} className={inputCls} placeholder="Endereço completo do requerente" />
              </Field>

              <div className="pt-4 mt-1 border-t border-3 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-[13.5px] font-semibold">Outros proprietários</div>
                    <div className="text-[12.5px] text-mute-2 mt-0.5">Imóvel com mais de um dono (ex.: divorciados que seguem donos juntos, herdeiros)? Todos entram no texto e na assinatura.</div>
                  </div>
                  <div className="flex items-center gap-3 flex-none">
                    {paraImportar.length > 0 && (
                      <button type="button" onClick={importarProprietarios} className="text-[12.5px] font-medium text-accent">
                        Importar dos Dados técnicos ({paraImportar.length})
                      </button>
                    )}
                    <button type="button" onClick={addCoRequerente} className="text-[12.5px] font-medium text-accent flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> Proprietário
                    </button>
                  </div>
                </div>

                {erroDe('coRequerentes') && <div className="text-[12.5px] text-destructive">{erroDe('coRequerentes')}</div>}

                {coRequerentes.map((r, i) => (
                  <div key={i} className="rounded-lg border border-3 bg-surface-2 p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[12.5px] text-mute-2">Proprietário {i + 2}</div>
                      <button type="button" onClick={() => removeCoRequerente(i)} className="text-mute-3 hover:text-destructive transition-colors" title="Remover">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-3">
                      <Field label="Nome completo">
                        <input value={r.nome} onChange={e => updateCoRequerente(i, { nome: e.target.value })} className={inputCls} placeholder="Nome do proprietário" />
                      </Field>
                      <Field label="CPF">
                        <input value={r.documento || ''} onChange={e => updateCoRequerente(i, { documento: e.target.value })} className={inputCls} placeholder="000.000.000-00" />
                      </Field>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Estado civil">
                        <select value={r.estadoCivil || ''} onChange={e => updateCoRequerente(i, { estadoCivil: (e.target.value || undefined) as EstadoCivil | undefined })} className={inputCls}>
                          <option value="">Escolha</option>
                          {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
                        </select>
                      </Field>
                      <Field label="Profissão">
                        <input value={r.profissao || ''} onChange={e => updateCoRequerente(i, { profissao: e.target.value })} className={inputCls} placeholder="Ex: Do lar" />
                      </Field>
                    </div>
                    {precisaQualificarConjuge(r.estadoCivil) && (
                      <Field label="Cônjuge">
                        <input value={r.conjugeNome || ''} onChange={e => updateCoRequerente(i, { conjugeNome: e.target.value })} className={inputCls} placeholder="Nome do cônjuge" />
                      </Field>
                    )}
                    <Field label="Endereço">
                      <input value={r.endereco || ''} onChange={e => updateCoRequerente(i, { endereco: e.target.value })} className={inputCls} placeholder="Endereço completo deste proprietário" />
                    </Field>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="text-[13.5px] font-semibold">Imóvel</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Matrícula" error={erroDe('matricula')}>
                  <input value={data.matricula || ''} onChange={e => set('matricula', e.target.value)} className={inputCls} placeholder="Nº da matrícula" />
                </Field>
                <Field label="Cartório de Registro de Imóveis">
                  <input value={data.cartorio || ''} onChange={e => set('cartorio', e.target.value)} className={inputCls} placeholder="Ex: 1º Ofício de Registro de Imóveis" />
                </Field>
              </div>
              <Field label="Endereço do imóvel" error={erroDe('imovelEndereco')}>
                <input value={data.imovelEndereco || ''} onChange={e => set('imovelEndereco', e.target.value)} className={inputCls} placeholder="Rua/Avenida" />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-3">
                <Field label="Número">
                  <input value={data.imovelNumero || ''} onChange={e => set('imovelNumero', e.target.value)} className={inputCls} />
                </Field>
                <Field label="Complemento">
                  <input value={data.imovelComplemento || ''} onChange={e => set('imovelComplemento', e.target.value)} className={inputCls} />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[2fr_2fr_1fr] gap-3">
                <Field label="Bairro">
                  <input value={data.imovelBairro || ''} onChange={e => set('imovelBairro', e.target.value)} className={inputCls} />
                </Field>
                <Field label="Cidade">
                  <input value={data.imovelCidade || ''} onChange={e => set('imovelCidade', e.target.value)} className={inputCls} />
                </Field>
                <Field label="UF">
                  <input value={data.imovelEstado || ''} onChange={e => set('imovelEstado', e.target.value.toUpperCase())} maxLength={2} className={cn(inputCls, 'uppercase')} />
                </Field>
              </div>
              <Field label="Inscrição municipal">
                <input value={data.inscricaoMunicipal || ''} onChange={e => set('inscricaoMunicipal', e.target.value)} className={inputCls} placeholder="Se disponível" />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-[13.5px] font-semibold">Construção</div>
              <Field label="Tipo de ato" error={erroDe('tipoAto')}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TIPOS_ATO.map(t => (
                    <button
                      key={t.key}
                      onClick={() => set('tipoAto', t.key)}
                      className={cn(
                        'text-left px-3 py-2.5 rounded-lg border-2 text-[12.5px] font-medium transition-colors',
                        data.tipoAto === t.key ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground hover:border-hover'
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Área construída (m²)" error={erroDe('areaConstruida')}>
                  <input type="number" value={data.areaConstruida ?? ''} onChange={e => set('areaConstruida', e.target.value ? parseFloat(e.target.value) : undefined)} className={inputCls} placeholder="0,00" />
                </Field>
                <Field label="Número de pavimentos">
                  <input type="number" value={data.pavimentos ?? ''} onChange={e => set('pavimentos', e.target.value ? parseInt(e.target.value, 10) : undefined)} className={inputCls} placeholder="1" />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-3">
                <Field label="Finalidade">
                  <input value={data.finalidade || ''} onChange={e => set('finalidade', e.target.value)} className={inputCls} placeholder="Ex: residencial unifamiliar" />
                </Field>
                <Field label="Data/ano da construção">
                  <input value={data.anoConstrucao || ''} onChange={e => set('anoConstrucao', e.target.value)} className={inputCls} placeholder="Se conhecida" />
                </Field>
              </div>
              <Field label="Valor atribuído à construção" error={erroDe('valorConstrucao')}>
                <CampoDinheiro value={data.valorConstrucao ?? ''} onChange={v => set('valorConstrucao', v ? parseFloat(v) : undefined)} className={inputCls} />
                <div className="text-[12.5px] text-mute-2 mt-1">Valor atribuído à construção/obra para fins registrais — não é o valor do terreno nem o valor de mercado do imóvel. Edição manual; sem cálculo automático.</div>
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="text-[13.5px] font-semibold">Documentação</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {([
                  ['temAlvara', 'Alvará'],
                  ['temHabiteSe', 'Habite-se / documento municipal equivalente'],
                  ['temArt', 'ART'],
                  ['temRrt', 'RRT'],
                  ['temTrt', 'TRT'],
                  ['temCertidao', 'Certidão'],
                  ['temPlantasAprovadas', 'Plantas Aprovadas pela Prefeitura'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2.5 min-h-10 text-[14px] cursor-pointer">
                    <input type="checkbox" checked={!!data[key]} onChange={e => set(key, e.target.checked)} className="w-5 h-5 accent-action" />
                    {label}
                  </label>
                ))}
              </div>
              <Field label="Outros documentos">
                <textarea value={data.outrosDocumentos || ''} onChange={e => set('outrosDocumentos', e.target.value)} placeholder="Descreva outros documentos apresentados" rows={3} className={cn(CAMPO, 'py-3')} />
              </Field>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="text-[13.5px] font-semibold">Conferência</div>
              {erros.length > 0 && (
                <div className="bg-destructive-soft text-destructive rounded-lg px-3 py-2.5 text-[12px] space-y-1">
                  {erros.map(e => <div key={e.campo}>{e.mensagem}</div>)}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-[12.5px]">
                <div><span className="text-mute-2">Requerente:</span> {data.requerenteNome || '—'}</div>
                <div><span className="text-mute-2">CPF/CNPJ:</span> {data.requerenteDocumento || '—'}</div>
                {coRequerentes.some(r => r.nome.trim()) && (
                  <div className="col-span-2"><span className="text-mute-2">Outros proprietários:</span> {coRequerentes.filter(r => r.nome.trim()).map(r => `${r.nome.trim()}${r.documento ? ` (CPF ${r.documento})` : ''}`).join('; ')}</div>
                )}
                <div><span className="text-mute-2">Matrícula:</span> {data.matricula || '—'}</div>
                <div><span className="text-mute-2">Cartório:</span> {data.cartorio || '—'}</div>
                <div className="col-span-2"><span className="text-mute-2">Endereço do imóvel:</span> {[data.imovelEndereco, data.imovelNumero, data.imovelBairro, data.imovelCidade, data.imovelEstado].filter(Boolean).join(', ') || '—'}</div>
                <div><span className="text-mute-2">Tipo de ato:</span> {TIPOS_ATO.find(t => t.key === data.tipoAto)?.label || '—'}</div>
                <div><span className="text-mute-2">Área construída:</span> {data.areaConstruida ? `${data.areaConstruida} m²` : '—'}</div>
                <div><span className="text-mute-2">Valor da construção:</span> {data.valorConstrucao ? `R$ ${data.valorConstrucao.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}</div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button onClick={gerarDocumento} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" /> {versaoSalva ? 'Salvar alterações / regenerar' : 'Gerar documento'}
                </button>
                {versaoSalva && (
                  <button onClick={() => window.print()} className="h-9 px-3.5 border-2 rounded-lg text-[12.5px] font-medium hover:border-hover transition-colors flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5" /> Imprimir / Baixar PDF
                  </button>
                )}
                <button onClick={() => setStep(0)} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5" /> Editar do início
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mt-5 pt-4 border-t border-3">
            <button onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0} className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-0 flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Voltar
            </button>
            {step < STEPS.length - 1 && (
              <button onClick={() => setStep(s => Math.min(STEPS.length - 1, s + 1))} className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
                Avançar <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {step === 4 && (
        <div className="overflow-x-auto print:overflow-visible">
          <IdentificacaoDocumento.Provider value={docSalvo ? { numero: docSalvo.numero, versao: docSalvo.versao } : undefined}>
            <DocumentoRequerimentoAverbacao dados={documentoPreview} />
          </IdentificacaoDocumento.Provider>
        </div>
      )}
    </div>
  );
}
