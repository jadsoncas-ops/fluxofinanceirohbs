import { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Divide } from 'lucide-react';
import { Process, Unidade, ProprietarioGeral, EstadoCivil } from '@/lib/types';
import { getClients, updateProcess } from '@/lib/storage';
import { outrosDonos } from '@/lib/clientes/proprietarios';
import { clienteComoDono, completarDonos, mesmoDono } from '@/lib/producao/proprietarios';
import { ATOS_REGISTRAIS_OPCOES } from '@/lib/producao/requerimento';
import { compoemMedidas, temQualificacaoInline } from '@/lib/producao/documentoShared';
import { distribuirIgualmente } from '@/lib/producao/fracaoIdeal';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { cn } from '@/lib/utils';

type CampoArea = 'areaPrivativa' | 'areaGaragem' | 'areaComum';
const CAMPO_LABEL: Record<CampoArea, string> = { areaPrivativa: 'Privativa', areaGaragem: 'Garagem', areaComum: 'Comum' };
const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

const soDigitos = (v?: string) => (v || '').replace(/\D/g, '');

function novaUnidade(): Unidade {
  return { id: crypto.randomUUID(), pavimento: '', nome: '', tipo: 'Apartamento', banheiros: 1, areaPrivativa: 0, areaGaragem: 0, areaComum: 0, autonoma: true };
}

/** Editor dos dados técnicos do trabalho (Process.tecnico) — unidades, terreno, matrícula, proprietários, atos registrais. Persiste direto via updateProcess a cada alteração. */
export function DadosTecnicosForm({ trabalho, onChange }: { trabalho: Process; onChange: () => void }) {
  // Sempre começa aberto: fechar por padrão quando já havia dado salvo dava a impressão de que
  // os campos preenchidos antes tinham sumido (só a linha-resumo aparecia, sem os valores).
  const [aberto, setAberto] = useState(true);
  const [unidadeExpandida, setUnidadeExpandida] = useState<string | null>(null);
  const [divCampo, setDivCampo] = useState<CampoArea>('areaPrivativa');
  const [divTotal, setDivTotal] = useState('');
  const tecnico = trabalho.tecnico || { units: [] };
  const proprietariosGerais = tecnico.proprietariosGerais || [];
  const atos = tecnico.atosRegistraisRequerimento || [];

  function salvar(patch: Partial<NonNullable<Process['tecnico']>>) {
    updateProcess({ ...trabalho, tecnico: { ...tecnico, ...patch } });
    onChange();
  }

  function salvarEndereco(endereco: string) {
    updateProcess({ ...trabalho, endereco });
    onChange();
  }

  function addUnidade() {
    salvar({ units: [...tecnico.units, novaUnidade()] });
  }

  function updateUnidade(id: string, patch: Partial<Unidade>) {
    salvar({ units: tecnico.units.map(u => (u.id === id ? { ...u, ...patch } : u)) });
  }

  function removeUnidade(id: string) {
    salvar({ units: tecnico.units.filter(u => u.id !== id) });
  }

  const unidadesAutonomas = tecnico.units.filter(u => u.autonoma !== false);

  function aplicarDivisaoIgual() {
    const total = parseFloat(divTotal.replace(',', '.'));
    if (!total || total <= 0 || unidadesAutonomas.length === 0) return;
    const valores = distribuirIgualmente(total, unidadesAutonomas.length);
    let i = 0;
    salvar({ units: tecnico.units.map(u => (u.autonoma === false ? u : { ...u, [divCampo]: valores[i++] })) });
    setDivTotal('');
  }

  const cliente = getClients().find(c => c.id === trabalho.clienteId);
  const doCadastro = cliente ? [clienteComoDono(cliente), ...outrosDonos(cliente)] : [];
  // Com a lista vazia o cliente já vale como dono: ao incluir outra pessoa ele entra junto, para não sumir dos documentos.
  const base = proprietariosGerais.length ? proprietariosGerais : doCadastro.slice(0, 1);
  const faltam = doCadastro.filter(d => !base.some(p => mesmoDono(p, d)));
  const completos = completarDonos(proprietariosGerais, doCadastro);
  const daParaCompletar = JSON.stringify(completos) !== JSON.stringify(proprietariosGerais);

  function addProprietario() {
    salvar({ proprietariosGerais: [...base, { nome: '', cpf: '' }] });
  }

  function updateProprietario(idx: number, patch: Partial<ProprietarioGeral>) {
    salvar({ proprietariosGerais: proprietariosGerais.map((p, i) => (i === idx ? { ...p, ...patch } : p)) });
  }

  function removeProprietario(idx: number) {
    salvar({ proprietariosGerais: proprietariosGerais.filter((_, i) => i !== idx) });
  }

  function moverProprietario(idx: number, direcao: -1 | 1) {
    const alvo = idx + direcao;
    if (alvo < 0 || alvo >= proprietariosGerais.length) return;
    const nova = [...proprietariosGerais];
    [nova[idx], nova[alvo]] = [nova[alvo], nova[idx]];
    salvar({ proprietariosGerais: nova });
  }

  function toggleAto(key: string) {
    const has = atos.includes(key as never);
    salvar({ atosRegistraisRequerimento: has ? atos.filter(a => a !== key) : [...atos, key as typeof atos[number]] });
  }

  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={() => setAberto(a => !a)} className="w-full flex items-center justify-between px-[18px] py-[15px] border-b border-3 text-left">
        <div>
          <div className="text-[13.5px] font-semibold">Dados técnicos do trabalho</div>
          <div className="text-[12.5px] text-mute-2 mt-0.5">{tecnico.units.length} unidade{tecnico.units.length === 1 ? '' : 's'} cadastrada{tecnico.units.length === 1 ? '' : 's'} · usado pelos geradores de documento</div>
        </div>
        {aberto ? <ChevronUp className="w-4 h-4 text-mute-2" /> : <ChevronDown className="w-4 h-4 text-mute-2" />}
      </button>

      {aberto && (
        <div className="px-[18px] py-[15px] space-y-4">
          <Field label="Endereço do imóvel">
            <input value={trabalho.endereco || ''} onChange={e => salvarEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade - UF" className={CAMPO} />
          </Field>

          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
            <Field label="Matrícula do imóvel">
              <input value={tecnico.matricula || ''} onChange={e => salvar({ matricula: e.target.value })} placeholder="Ex: 12.345" className={CAMPO} />
            </Field>
            <Field label="ART / RRT">
              <input value={tecnico.art || ''} onChange={e => salvar({ art: e.target.value })} placeholder="Ex: BA20260012345" className={CAMPO} />
            </Field>
            <Field label="Área do terreno (m²)">
              <input type="number" value={tecnico.terreno ?? ''} onChange={e => salvar({ terreno: parseFloat(e.target.value) || 0 })} placeholder="0,00" className={CAMPO} />
            </Field>
          </div>

          <div>
            <div className="text-[14px] font-semibold text-foreground mb-1">Formato do terreno</div>
            <select
              value={tecnico.formatoTerreno || 'irregular'}
              onChange={e => salvar({ formatoTerreno: e.target.value as 'regular' | 'irregular' })}
              className={cn(CAMPO, 'w-full max-w-[420px]')}
            >
              <option value="irregular">Irregular — texto livre (linhas quebradas, ângulos, arcos)</option>
              <option value="regular">Regular — 4 lados retos, um valor cada</option>
            </select>
          </div>

          {tecnico.formatoTerreno === 'regular' ? (
            <div className="space-y-2">
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
                <Field label="Frente (m)"><input type="number" step="0.01" value={tecnico.frente ?? ''} onChange={e => salvar({ frente: parseFloat(e.target.value) || undefined })} className={CAMPO} /></Field>
                <Field label="Fundo (m)"><input type="number" step="0.01" value={tecnico.fundo ?? ''} onChange={e => salvar({ fundo: parseFloat(e.target.value) || undefined })} className={CAMPO} /></Field>
                <Field label="Lado direito (m)"><input type="number" step="0.01" value={tecnico.lateralDireita ?? ''} onChange={e => salvar({ lateralDireita: parseFloat(e.target.value) || undefined })} className={CAMPO} /></Field>
                <Field label="Lado esquerdo (m)"><input type="number" step="0.01" value={tecnico.lateralEsquerda ?? ''} onChange={e => salvar({ lateralEsquerda: parseFloat(e.target.value) || undefined })} className={CAMPO} /></Field>
              </div>
              <div className="bg-surface-2 rounded-lg px-3 py-2.5 text-[12.5px] text-mute-2">
                Texto que vai pro documento: <span className="text-foreground font-medium">{compoemMedidas(tecnico.frente, tecnico.fundo, tecnico.lateralDireita, tecnico.lateralEsquerda) || '—'}</span>
              </div>
            </div>
          ) : (
            <Field label="Medidas do terreno (texto para o documento)">
              <input value={tecnico.medidas || ''} onChange={e => salvar({ medidas: e.target.value })} placeholder="Ex: 23,79m de frente; 5,90m + 12,04m de fundo..." className={CAMPO} />
            </Field>
          )}

          <Field label="Áreas comuns (itens específicos, opcional — some ao texto padrão)">
            <input value={tecnico.areasComuns || ''} onChange={e => salvar({ areasComuns: e.target.value })} placeholder="Ex: playground, salão de festas, piscina" className={CAMPO} />
          </Field>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2.5 min-h-10 text-[14px] cursor-pointer w-fit">
              <input type="checkbox" checked={!!tecnico.semFracao} onChange={e => salvar({ semFracao: e.target.checked })} className="w-5 h-5 accent-primary" />
              Sem fração ideal (documento cita só área total, sem % de condomínio)
            </label>
            <label className="flex items-center gap-2.5 min-h-10 text-[14px] cursor-pointer w-fit">
              <input type="checkbox" checked={!!tecnico.condominioDuasUnidades} onChange={e => salvar({ condominioDuasUnidades: e.target.checked })} className="w-5 h-5 accent-primary" />
              Condomínio com 2 unidades (regras específicas na Convenção)
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[14px] font-semibold text-foreground">Proprietários (quando há mais de um)</span>
              <button onClick={addProprietario} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border text-[12.5px] font-medium hover:border-hover transition-colors flex items-center gap-1">
                <Plus className="w-3 h-3" /> Proprietário
              </button>
            </div>
            {(faltam.length > 0 || daParaCompletar) && (
              <div className="flex flex-wrap items-center gap-2 mb-2 rounded-lg bg-surface-2 px-3 py-2 text-[12px]">
                <span>Do cadastro do cliente:</span>
                {faltam.length > 1 && <button onClick={() => salvar({ proprietariosGerais: [...base, ...faltam] })} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border bg-card font-semibold hover:border-hover">Trazer todos</button>}
                {faltam.map(d => (
                  <button key={d.cpf || d.nome} onClick={() => salvar({ proprietariosGerais: [...base, d] })} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border bg-card font-medium hover:border-hover flex items-center gap-1"><Plus className="w-3 h-3" /> {d.nome}</button>
                ))}
                {daParaCompletar && <button onClick={() => salvar({ proprietariosGerais: completos })} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border bg-card font-medium hover:border-hover">Completar o que está em branco</button>}
              </div>
            )}
            {proprietariosGerais.length === 0 ? (
              <div className="text-[14px] text-muted-foreground py-1.5">Nenhum adicionado — os documentos usam o cliente do trabalho como único proprietário.</div>
            ) : (
              <div className="space-y-2">
                {proprietariosGerais.map((p, i) => {
                  const precisaConjuge = p.estadoCivil === 'Casado(a)' || p.estadoCivil === 'União Estável';
                  return (
                    <div key={i} className="border border-3 rounded-lg p-2.5 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-mono-hbs text-mute-2 w-4 flex-none text-center">{i + 1}º</span>
                        <div className="flex flex-col gap-0.5 flex-none">
                          <button
                            onClick={() => moverProprietario(i, -1)}
                            disabled={i === 0}
                            title="Mover pra cima (ordem na assinatura)"
                            className="h-6 w-8 grid place-items-center rounded-md border border-input-border text-mute-2 hover:border-hover disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <ChevronUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moverProprietario(i, 1)}
                            disabled={i === proprietariosGerais.length - 1}
                            title="Mover pra baixo (ordem na assinatura)"
                            className="h-6 w-8 grid place-items-center rounded-md border border-input-border text-mute-2 hover:border-hover disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>
                        <input value={p.nome} onChange={e => updateProprietario(i, { nome: e.target.value })} placeholder="Nome completo" className={cn(CAMPO, 'flex-[1.5]')} />
                        <input value={p.cpf} onChange={e => updateProprietario(i, { cpf: e.target.value })} placeholder="CPF/CNPJ" className={cn(CAMPO, 'flex-1')} />
                        <button onClick={() => removeProprietario(i)} className="w-10 h-10 flex-none grid place-items-center rounded-[10px] border border-input-border text-destructive hover:border-destructive transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {cliente && !!p.cpf && mesmoDono(p, clienteComoDono(cliente)) && !temQualificacaoInline(p) && (
                        <div className="text-[12.5px] text-mute-2">É o cliente: em branco aqui, os documentos usam a qualificação da ficha dele.</div>
                      )}
                      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
                        <MiniField label="Nacionalidade">
                          <input value={p.nacionalidade || ''} onChange={e => updateProprietario(i, { nacionalidade: e.target.value })} placeholder="Brasileiro(a)" className={CAMPO} />
                        </MiniField>
                        <MiniField label="Estado civil">
                          <select
                            value={p.estadoCivil || ''}
                            onChange={e => updateProprietario(i, { estadoCivil: (e.target.value || undefined) as EstadoCivil | undefined })}
                            className={cn(CAMPO, 'w-full')}
                          >
                            <option value="">Selecione</option>
                            {ESTADOS_CIVIS.map(ec => <option key={ec} value={ec}>{ec}</option>)}
                          </select>
                        </MiniField>
                        <MiniField label="Profissão">
                          <input value={p.profissao || ''} onChange={e => updateProprietario(i, { profissao: e.target.value })} className={CAMPO} />
                        </MiniField>
                        <MiniField label="RG">
                          <input value={p.rg || ''} onChange={e => updateProprietario(i, { rg: e.target.value })} className={CAMPO} />
                        </MiniField>
                      </div>
                      {precisaConjuge && (
                        <MiniField label="Cônjuge (nome)">
                          <input value={p.conjugeNome || ''} onChange={e => updateProprietario(i, { conjugeNome: e.target.value })} placeholder="Nome completo do cônjuge" className={CAMPO} />
                        </MiniField>
                      )}
                      <MiniField label="Endereço (residente e domiciliado em...)">
                        <input value={p.endereco || ''} onChange={e => updateProprietario(i, { endereco: e.target.value })} placeholder="Endereço completo" className={CAMPO} />
                      </MiniField>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <span className="text-[14px] font-semibold text-foreground block mb-2">Atos registrais a requerer (usado pelo Requerimento)</span>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              {ATOS_REGISTRAIS_OPCOES.map(o => (
                <label key={o.key} className="flex items-center gap-2.5 min-h-10 text-[14px] cursor-pointer">
                  <input type="checkbox" checked={atos.includes(o.key as never)} onChange={() => toggleAto(o.key)} className="w-5 h-5 accent-primary flex-none" />
                  {o.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[14px] font-semibold text-foreground">Unidades</span>
              <button onClick={addUnidade} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border text-[12.5px] font-medium hover:border-hover transition-colors flex items-center gap-1">
                <Plus className="w-3 h-3" /> Unidade
              </button>
            </div>

            {unidadesAutonomas.length >= 2 && (
              <div className="flex flex-wrap items-end gap-2 bg-surface-2 border border-3 rounded-lg p-2.5 mb-2.5">
                <MiniField label="Dividir área total entre as unidades">
                  <select value={divCampo} onChange={e => setDivCampo(e.target.value as CampoArea)} className={CAMPO}>
                    {(Object.keys(CAMPO_LABEL) as CampoArea[]).map(c => <option key={c} value={c}>{CAMPO_LABEL[c]}</option>)}
                  </select>
                </MiniField>
                <MiniField label="Total (m²)">
                  <input type="number" value={divTotal} onChange={e => setDivTotal(e.target.value)} placeholder="0,0000" className={cn(CAMPO, 'w-[110px]')} />
                </MiniField>
                <button onClick={aplicarDivisaoIgual} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] bg-action text-action-foreground text-[12.5px] font-medium flex items-center gap-1.5">
                  <Divide className="w-3 h-3" /> Dividir entre {unidadesAutonomas.length} unidades
                </button>
                <span className="text-[12px] text-mute-2 basis-full">A soma sempre fecha exata com o total — sem precisar ajustar 0,0001 na mão.</span>
              </div>
            )}

            {tecnico.units.length === 0 ? (
              <div className="text-[14px] text-muted-foreground py-3">Nenhuma unidade ainda — adicione ao menos uma para gerar os documentos.</div>
            ) : (
              <div className="space-y-2">
                {tecnico.units.map(u => (
                  <div key={u.id} className="border border-3 rounded-lg p-2.5 space-y-2">
                    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))' }}>
                      <MiniField label="Pavimento"><input value={u.pavimento} onChange={e => updateUnidade(u.id, { pavimento: e.target.value })} placeholder="Térreo" className={CAMPO} /></MiniField>
                      <MiniField label="Nome/Unid."><input value={u.nome} onChange={e => updateUnidade(u.id, { nome: e.target.value })} placeholder="Apto 101" className={CAMPO} /></MiniField>
                      <MiniField label="Tipo/Destinação"><input value={u.tipo} onChange={e => updateUnidade(u.id, { tipo: e.target.value })} placeholder="Apartamento, Loja, Sala..." className={CAMPO} /></MiniField>
                      <MiniField label="Banheiros"><input type="number" value={u.banheiros} onChange={e => updateUnidade(u.id, { banheiros: parseInt(e.target.value) || 0 })} className={CAMPO} /></MiniField>
                      <MiniField label="Privativa m²"><input type="number" value={u.areaPrivativa} onChange={e => updateUnidade(u.id, { areaPrivativa: parseFloat(e.target.value) || 0 })} className={CAMPO} /></MiniField>
                      <MiniField label="Garagem m²"><input type="number" value={u.areaGaragem} onChange={e => updateUnidade(u.id, { areaGaragem: parseFloat(e.target.value) || 0 })} className={CAMPO} /></MiniField>
                      <MiniField label="Comum m²"><input type="number" value={u.areaComum} onChange={e => updateUnidade(u.id, { areaComum: parseFloat(e.target.value) || 0 })} className={CAMPO} /></MiniField>
                    </div>
                    {(proprietariosGerais.length > 0 || !!u.proprietarioCpf) && (
                      <MiniField label="Proprietário desta unidade (define a assinatura)">
                        <select
                          value={soDigitos(u.proprietarioCpf)}
                          onChange={e => updateUnidade(u.id, { proprietarioCpf: proprietariosGerais.find(p => soDigitos(p.cpf) === e.target.value)?.cpf ?? '' })}
                          className={cn(CAMPO, 'w-full max-w-[420px]')}
                        >
                          <option value="">{proprietariosGerais.length > 1 ? 'Não definido' : 'Único proprietário'}</option>
                          {proprietariosGerais.map((p, i) => (
                            <option key={i} value={soDigitos(p.cpf) || `sem-cpf-${i}`} disabled={!soDigitos(p.cpf)}>{p.nome || `${i + 1}º proprietário`}{soDigitos(p.cpf) ? '' : ' (preencha o CPF acima)'}</option>
                          ))}
                          {soDigitos(u.proprietarioCpf) && !proprietariosGerais.some(p => soDigitos(p.cpf) === soDigitos(u.proprietarioCpf)) && (
                            <option value={soDigitos(u.proprietarioCpf)}>CPF {u.proprietarioCpf} (fora da lista de proprietários)</option>
                          )}
                        </select>
                      </MiniField>
                    )}
                    <div className="flex items-center gap-3">
                      <input value={u.comodos || ''} onChange={e => updateUnidade(u.id, { comodos: e.target.value })} placeholder="Cômodos (ex: sala, 2 quartos, cozinha, banheiro)" className={cn(CAMPO, 'flex-1')} />
                      <label className="flex items-center gap-1.5 text-[12.5px] text-mute-2 whitespace-nowrap">
                        <input type="checkbox" checked={u.autonoma !== false} onChange={e => updateUnidade(u.id, { autonoma: e.target.checked })} className="w-3 h-3 accent-primary" /> Autônoma
                      </label>
                      <button onClick={() => setUnidadeExpandida(id => (id === u.id ? null : u.id))} className="min-h-[34px] max-md:min-h-11 px-3 rounded-[10px] border border-input-border text-[12px] font-medium hover:border-hover transition-colors whitespace-nowrap">
                        {unidadeExpandida === u.id ? 'Menos campos' : 'Mais campos'}
                      </button>
                      <button onClick={() => removeUnidade(u.id)} className="w-10 h-10 flex-none grid place-items-center rounded-[10px] border border-input-border text-destructive hover:border-destructive transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {unidadeExpandida === u.id && (
                      <div className="grid gap-2 pt-2 border-t border-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                        <MiniField label="Inscrição municipal"><input value={u.inscricao || ''} onChange={e => updateUnidade(u.id, { inscricao: e.target.value })} className={CAMPO} /></MiniField>
                        <MiniField label="Matrícula individual"><input value={u.matriculaIndividual || ''} onChange={e => updateUnidade(u.id, { matriculaIndividual: e.target.value })} className={CAMPO} /></MiniField>
                        <MiniField label="Origem de aquisição"><input value={u.origemAquisicao || ''} onChange={e => updateUnidade(u.id, { origemAquisicao: e.target.value })} placeholder="Ex: por compra e venda" className={CAMPO} /></MiniField>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[14px] font-semibold text-foreground mb-1.5">{label}</div>
      {children}
    </div>
  );
}

function MiniField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[13px] font-semibold text-foreground mb-1">{label}</div>
      {children}
    </div>
  );
}
