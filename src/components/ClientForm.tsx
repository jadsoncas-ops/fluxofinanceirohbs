import { useState, useEffect } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { Client, ClientTipo, EstadoCivil, RegimeBens, Participante } from '@/lib/types';
import { addClient, updateClient, getParticipantes, addParticipante, removeParticipante, getPessoa } from '@/lib/storage';
import { ParticipantesEditor, type ParticipanteDraft } from '@/components/crm/ParticipantesEditor';
import { ProprietariosEditor } from '@/components/crm/ProprietariosEditor';
import { donosEmEdicao, sincronizarDonos, type DonoDraft } from '@/lib/clientes/proprietarios';
import { ehPapelDeDono, enderecoEmTexto } from '@/lib/producao/proprietarios';
import { cn } from '@/lib/utils';
import { buscarEmpresaPorCnpj, formatarTelefone, telefoneDeTexto, telefoneEmTexto } from '@/lib/clientes/contato';
import { toast } from 'sonner';

// "Participantes e relacionamentos" é a 5ª etapa (acrescentada na Fase 1 do CRM — participantes
// reutilizáveis) — fica no fim, opcional, sem reordenar as 4 etapas que já existiam.
// HBS v2: no máximo 3 passos (especificação, seção 1). Os mesmos campos de antes, reagrupados.
const PASSOS = ['Identificação', 'Endereço e qualificação', 'Participantes'] as const;

const TIPOS: ClientTipo[] = ['Pessoa física', 'Pessoa jurídica', 'Condomínio'];
const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];
const REGIMES_BENS: RegimeBens[] = ['Comunhão Parcial de Bens', 'Comunhão Universal de Bens', 'Separação Total de Bens', 'Participação Final nos Aquestos'];
const ESTADOS_BR = [
  ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'],
  ['DF', 'Distrito Federal'], ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'],
  ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'], ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'],
  ['PE', 'Pernambuco'], ['PI', 'Piauí'], ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'], ['SE', 'Sergipe'], ['TO', 'Tocantins'],
] as const;

function formatCep(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

function formatDocumento(raw: string, tipo: ClientTipo): string {
  const d = raw.replace(/\D/g, '');
  if (tipo === 'Pessoa física') {
    const p = d.slice(0, 11);
    if (p.length > 9) return `${p.slice(0, 3)}.${p.slice(3, 6)}.${p.slice(6, 9)}-${p.slice(9)}`;
    if (p.length > 6) return `${p.slice(0, 3)}.${p.slice(3, 6)}.${p.slice(6)}`;
    if (p.length > 3) return `${p.slice(0, 3)}.${p.slice(3)}`;
    return p;
  }
  const p = d.slice(0, 14);
  if (p.length > 12) return `${p.slice(0, 2)}.${p.slice(2, 5)}.${p.slice(5, 8)}/${p.slice(8, 12)}-${p.slice(12)}`;
  if (p.length > 8) return `${p.slice(0, 2)}.${p.slice(2, 5)}.${p.slice(5, 8)}/${p.slice(8)}`;
  if (p.length > 5) return `${p.slice(0, 2)}.${p.slice(2, 5)}.${p.slice(5)}`;
  if (p.length > 2) return `${p.slice(0, 2)}.${p.slice(2)}`;
  return p;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (client?: Client) => void;
  editItem?: Client | null;
  /** Só para cliente novo: já abre com dados preenchidos (ex.: interessado de um orçamento sem
   *  cadastro, ou extraído pelo Cérebro de um pedido em texto livre). */
  inicial?: { nome?: string; documento?: string; telefone?: { ddd: string; numero: string }; bairro?: string };
}

export function ClientForm({ open, onClose, onSave, editItem, inicial }: Props) {
  // Cadastro em etapas (HBS 2.0 — Fase 1 do CRM) — mesmos campos e mesmo estado de sempre, só a
  // navegação virou um wizard de 4 passos em vez de um formulário longo só. Só "Nome" é obrigatório
  // pra avançar do passo 1; dá pra salvar com dado parcial a partir daí ("Salvar e sair").
  const [step, setStep] = useState(0);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<ClientTipo>('Pessoa física');
  const [documento, setDocumento] = useState('');
  const [telefone, setTelefone] = useState('');
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  // Dois níveis (item 9 da auditoria): cliente novo abre no cadastro rápido (nome, documento e
  // WhatsApp); "Completar o cadastro" abre os passos com endereço, qualificação e outros donos.
  const [completo, setCompleto] = useState(false);
  const [cep, setCep] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [rua, setRua] = useState('');
  const [numEnd, setNumEnd] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [descricao, setDescricao] = useState('');
  const [nacionalidade, setNacionalidade] = useState('');
  const [estadoCivil, setEstadoCivil] = useState<EstadoCivil | ''>('');
  const [regimeBens, setRegimeBens] = useState<RegimeBens | ''>('');
  const [profissao, setProfissao] = useState('');
  const [rg, setRg] = useState('');
  const [filiacao, setFiliacao] = useState('');
  const [conjugeNome, setConjugeNome] = useState('');
  const [conjugeCpf, setConjugeCpf] = useState('');
  const [conjugeProfissao, setConjugeProfissao] = useState('');
  const [conjugeAssina, setConjugeAssina] = useState(false);
  // Participantes e relacionamentos (etapa 5) — rascunho local; só vira Participante de verdade no
  // banco quando o cliente é salvo (reconciliado contra `participantesOriginais` em handleSave, pra
  // não perder nem duplicar nada ao editar um cliente que já tinha participantes).
  const [participantesDraft, setParticipantesDraft] = useState<ParticipanteDraft[]>([]);
  const [participantesOriginais, setParticipantesOriginais] = useState<Participante[]>([]);

  // Outros donos: gravados no cadastro junto com o cliente (ver sincronizarDonos).
  const [donos, setDonos] = useState<DonoDraft[]>([]);
  const [donoPendente, setDonoPendente] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const precisaConjuge = estadoCivil === 'Casado(a)' || estadoCivil === 'União Estável';

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setSalvando(false);
    setCompleto(!!editItem);
    setDonos(editItem ? donosEmEdicao(editItem.id) : []);
    if (editItem) {
      const originais = getParticipantes('cliente', editItem.id).filter(p => !p.papeis.some(ehPapelDeDono));
      setParticipantesOriginais(originais);
      setParticipantesDraft(originais.map(p => ({
        key: p.id, pessoaId: p.pessoaId, nome: getPessoa(p.pessoaId)?.nome || 'Pessoa', papeis: p.papeis,
      })));
      setNome(editItem.nome);
      setTipo(editItem.tipo || 'Pessoa física');
      setDocumento(editItem.documento || '');
      setTelefone(telefoneEmTexto(editItem.telefone));
      setCep('');
      setRua(editItem.endereco?.rua || '');
      setNumEnd(editItem.endereco?.numero || '');
      setBairro(editItem.endereco?.bairro || '');
      setCidade(editItem.endereco?.cidade || '');
      setEstado(editItem.endereco?.estado || '');
      setDescricao(editItem.descricao || '');
      const q = editItem.qualificacao;
      setNacionalidade(q?.nacionalidade || '');
      setEstadoCivil(q?.estadoCivil || '');
      setRegimeBens(q?.regimeBens || '');
      setProfissao(q?.profissao || '');
      setRg(q?.rg || '');
      setFiliacao(q?.filiacao || '');
      setConjugeNome(q?.conjuge?.nome || '');
      setConjugeCpf(q?.conjuge?.cpf || '');
      setConjugeProfissao(q?.conjuge?.profissao || '');
      setConjugeAssina(q?.conjuge?.assina || false);
    } else {
      // 14 dígitos = CNPJ; qualquer outra coisa continua como pessoa física (o padrão de sempre).
      const tipoInicial: ClientTipo = (inicial?.documento || '').replace(/\D/g, '').length > 11 ? 'Pessoa jurídica' : 'Pessoa física';
      setNome(inicial?.nome || ''); setTipo(tipoInicial); setDocumento(formatDocumento(inicial?.documento || '', tipoInicial));
      setTelefone(telefoneEmTexto(inicial?.telefone));
      setCep(''); setRua(''); setNumEnd(''); setBairro(inicial?.bairro || ''); setCidade(''); setEstado('BA'); setDescricao('');
      setNacionalidade(''); setEstadoCivil(''); setRegimeBens(''); setProfissao(''); setRg(''); setFiliacao('');
      setConjugeNome(''); setConjugeCpf(''); setConjugeProfissao(''); setConjugeAssina(false);
      setParticipantesOriginais([]); setParticipantesDraft([]);
    }
  }, [editItem, open, inicial?.nome, inicial?.documento, inicial?.telefone?.ddd, inicial?.telefone?.numero, inicial?.bairro]);

  function handleTipoChange(novoTipo: ClientTipo) {
    setTipo(novoTipo);
    setDocumento(prev => formatDocumento(prev, novoTipo));
  }

  async function buscarCep() {
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (data.erro) { toast.error('CEP não encontrado. Preencha o endereço manualmente.'); return; }
      setRua(data.logradouro || '');
      setBairro(data.bairro || '');
      setCidade(data.localidade || '');
      setEstado(data.uf || '');
    } catch {
      toast.error('Não deu pra buscar o CEP agora. Preencha o endereço manualmente.');
    } finally {
      setCepLoading(false);
    }
  }

  // CNPJ completo: busca na Receita (BrasilAPI) e preenche só o que ainda está vazio.
  async function buscarCnpj() {
    if (tipo === 'Pessoa física' || documento.replace(/\D/g, '').length !== 14) return;
    setBuscandoCnpj(true);
    try {
      const e = await buscarEmpresaPorCnpj(documento);
      if (!e) { toast.error('Não achei esse CNPJ na Receita. Confira os números.'); return; }
      const preenchidos: string[] = [];
      if (!nome.trim() && (e.razaoSocial || e.nomeFantasia)) { setNome(e.razaoSocial || e.nomeFantasia); preenchidos.push('nome'); }
      if (!telefone && e.telefone) { setTelefone(e.telefone); preenchidos.push('telefone'); }
      if (!rua && !cidade && (e.rua || e.cidade)) {
        setCep(e.cep); setRua(e.rua); setNumEnd(e.numero); setBairro(e.bairro); setCidade(e.cidade); setEstado(e.uf);
        preenchidos.push('endereço');
      }
      toast.success(`Achei: ${e.razaoSocial || e.nomeFantasia}`, {
        description: preenchidos.length ? `Preenchi ${preenchidos.join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : 'O que você já digitou foi mantido.',
      });
    } catch {
      toast.error('Não deu para buscar o CNPJ agora. Preencha à mão.');
    } finally {
      setBuscandoCnpj(false);
    }
  }

  function donoPorAdicionar() {
    if (donoPendente) toast.error('Falta adicionar o proprietário que você digitou.', { description: 'Toque em "Adicionar proprietário" ou cancele.' });
    return donoPendente;
  }

  async function handleSave() {
    if (salvando || donoPorAdicionar()) return;
    if (!nome) {
      toast.error('Preencha pelo menos o nome do cliente.');
      return;
    }

    const temQualificacao = nacionalidade || estadoCivil || regimeBens || profissao || rg || filiacao || conjugeNome;

    const clientData: Client = {
      id: editItem ? editItem.id : crypto.randomUUID(),
      nome,
      tipo,
      documento: documento || null,
      telefone: telefoneDeTexto(telefone),
      endereco: (rua || numEnd || bairro || cidade || estado) ? { rua, numero: numEnd, bairro, cidade, estado } : null,
      descricao: descricao || null,
      qualificacao: temQualificacao ? {
        nacionalidade: nacionalidade || undefined,
        estadoCivil: estadoCivil || undefined,
        regimeBens: precisaConjuge ? (regimeBens || undefined) : undefined,
        profissao: profissao || undefined,
        rg: rg || undefined,
        filiacao: filiacao || undefined,
        conjuge: precisaConjuge && conjugeNome ? {
          nome: conjugeNome,
          cpf: conjugeCpf || undefined,
          profissao: conjugeProfissao || undefined,
          assina: conjugeAssina,
        } : null,
      } : undefined,
      foto: editItem?.foto ?? null,
      createdAt: editItem ? editItem.createdAt : Date.now()
    };

    if (editItem) {
      updateClient(clientData);
      toast.success('Cliente atualizado com sucesso.');
    } else {
      addClient(clientData);
      toast.success('Cliente cadastrado com sucesso.');
    }

    // Participantes — reconcilia o rascunho da etapa 5 contra o que já existia no banco: quem
    // continua com a mesma "key" (id original) não muda, quem sumiu da lista é removido, e as
    // chaves novas (geradas pelo ParticipantesEditor ao adicionar) viram Participante de verdade
    // agora que o cliente tem um id definitivo.
    const idsOriginais = new Set(participantesOriginais.map(p => p.id));
    const keysAtuais = new Set(participantesDraft.map(d => d.key));
    participantesOriginais.forEach(orig => { if (!keysAtuais.has(orig.id)) removeParticipante(orig.id); });
    participantesDraft.forEach(draft => {
      if (!idsOriginais.has(draft.key)) {
        addParticipante({ id: crypto.randomUUID(), pessoaId: draft.pessoaId, contextoTipo: 'cliente', contextoId: clientData.id, papeis: draft.papeis, createdAt: Date.now() });
      }
    });
    setSalvando(true);
    try {
      await sincronizarDonos(clientData.id, donos, clientData.endereco);
    } finally {
      setSalvando(false);
    }
    onSave(clientData);
    onClose();
  }

  function proximoPasso() {
    if (step === 0 && !nome.trim()) {
      toast.error('Preencha pelo menos o nome do cliente.');
      return;
    }
    if (donoPorAdicionar()) return;
    setStep(s => Math.min(PASSOS.length - 1, s + 1));
  }

  const ultimoPasso = step === PASSOS.length - 1;

  const campoDocumento = (
    <Campo rotulo={tipo === 'Pessoa física' ? 'CPF' : 'CNPJ'} dica={tipo === 'Pessoa física' ? undefined : 'Com o CNPJ, o nome e o endereço vêm da Receita'}>
      <div className="relative">
        <input className={cn(CAMPO, 'pr-9')} inputMode="numeric" value={documento} onChange={e => setDocumento(formatDocumento(e.target.value, tipo))} onBlur={buscarCnpj} placeholder={tipo === 'Pessoa física' ? '000.000.000-00' : '00.000.000/0001-00'} />
        {buscandoCnpj && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />}
      </div>
    </Campo>
  );
  const blocoQuem = (
    <BlocoPainel titulo="Quem é o cliente">
      <div className="grid sm:grid-cols-2 gap-3">
        <Campo rotulo="Tipo">
          <select className={CAMPO} value={tipo} onChange={e => handleTipoChange(e.target.value as ClientTipo)}>
            {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </Campo>
        {campoDocumento}
      </div>
      <Campo rotulo="Nome ou empresa" obrigatorio>
        <input className={CAMPO} value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: João Silva ou Construtora B" autoFocus />
      </Campo>
    </BlocoPainel>
  );
  const blocoContato = (
    <BlocoPainel titulo="Contato" descricao="O WhatsApp é usado nos lembretes de pagamento e de documentos.">
      <Campo rotulo="Celular / WhatsApp">
        <input className={CAMPO} inputMode="tel" autoComplete="tel" value={telefone} onChange={e => setTelefone(formatarTelefone(e.target.value))} placeholder="(73) 99999-9999" />
      </Campo>
    </BlocoPainel>
  );

  if (!completo) {
    return (
      <SideDrawer
        open={open}
        onClose={onClose}
        rotulo="Clientes"
        titulo="Novo cliente"
        descricao="Nome e WhatsApp já bastam. Endereço e dados para documentos podem vir agora ou depois, na ficha do cliente."
        rodape={<>
          <Botao onClick={onClose}>Cancelar</Botao>
          <Botao variante="primario" disabled={salvando || !nome.trim()} onClick={handleSave}>Cadastrar cliente</Botao>
        </>}
      >
        <div className="max-w-[640px] flex flex-col gap-5">
          {blocoQuem}
          {blocoContato}
          <button
            type="button"
            onClick={() => { setCompleto(true); setStep(0); }}
            className="flex items-center gap-3 text-left px-5 py-4 rounded-[14px] border border-dashed border-border bg-card hover:bg-bg-header transition-colors"
          >
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold">Completar o cadastro agora</span>
              <span className="block text-[13px] text-muted-foreground">Endereço, dados para documentos (RG, estado civil, cônjuge), outros donos e participantes</span>
            </span>
            <ChevronRight className="w-4 h-4 text-muted-foreground flex-none" />
          </button>
        </div>
      </SideDrawer>
    );
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Clientes"
      titulo={editItem ? 'Editar cliente' : 'Novo cliente'}
      descricao="Pessoa, empresa ou condomínio. Só o nome é obrigatório; o resto pode ser preenchido aos poucos."
      passos={PASSOS}
      passoAtual={step}
      onPasso={s => { if (!donoPorAdicionar()) setStep(s); }}
      rodape={<>
        <div className="flex gap-2">
          {step > 0 ? <Botao onClick={() => setStep(s => s - 1)}>Voltar</Botao> : <Botao onClick={onClose}>Cancelar</Botao>}
          {!ultimoPasso && nome.trim() && <Botao disabled={salvando} onClick={handleSave}>Salvar agora</Botao>}
        </div>
        {ultimoPasso
          ? <Botao variante="primario" disabled={salvando} onClick={handleSave}>{editItem ? 'Salvar alterações' : 'Cadastrar cliente'}</Botao>
          : <Botao variante="primario" onClick={proximoPasso}>Continuar</Botao>}
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        {step === 0 && (
          <>
            {blocoQuem}
            {blocoContato}
            <BlocoPainel titulo="Outros proprietários" descricao="O imóvel tem mais de um dono? O cliente já conta como o 1º. Se o cônjuge também é dono, adicione aqui.">
              <ProprietariosEditor
                lista={donos}
                principal={{ nome, cpf: documento }}
                enderecoPrincipal={enderecoEmTexto({ rua, numero: numEnd, bairro, cidade, estado: rua || cidade ? estado : '' })}
                onSalvar={d => setDonos(l => l.some(x => x.key === d.key) ? l.map(x => (x.key === d.key ? d : x)) : [...l, d])}
                onRemover={key => setDonos(l => l.filter(x => x.key !== key))}
                onPendente={setDonoPendente}
              />
            </BlocoPainel>
          </>
        )}

        {step === 1 && (
          <>
            <BlocoPainel titulo="Endereço" descricao="Digite o CEP para preencher rua, bairro e cidade.">
              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="CEP">
                  <div className="relative">
                    <input className={cn(CAMPO, 'pr-9')} inputMode="numeric" value={cep} onChange={e => setCep(formatCep(e.target.value))} onBlur={buscarCep} placeholder="00000-000" />
                    {cepLoading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />}
                  </div>
                </Campo>
                <Campo rotulo="Número"><input className={CAMPO} value={numEnd} onChange={e => setNumEnd(e.target.value)} /></Campo>
              </div>
              <Campo rotulo="Rua / Avenida"><input className={CAMPO} value={rua} onChange={e => setRua(e.target.value)} /></Campo>
              <div className="grid sm:grid-cols-[1fr_1fr_120px] gap-3">
                <Campo rotulo="Bairro"><input className={CAMPO} value={bairro} onChange={e => setBairro(e.target.value)} /></Campo>
                <Campo rotulo="Cidade"><input className={CAMPO} value={cidade} onChange={e => setCidade(e.target.value)} /></Campo>
                <Campo rotulo="UF">
                  <select className={CAMPO} value={estado} onChange={e => setEstado(e.target.value)}>
                    <option value="">UF</option>
                    {ESTADOS_BR.map(([uf, n]) => <option key={uf} value={uf} title={n}>{uf}</option>)}
                  </select>
                </Campo>
              </div>
            </BlocoPainel>
            <BlocoPainel titulo="Qualificação" descricao="Entra pronta nos documentos técnicos e jurídicos. Tudo opcional.">
              <div className="grid sm:grid-cols-2 gap-3">
                <Campo rotulo="Nacionalidade"><input className={CAMPO} value={nacionalidade} onChange={e => setNacionalidade(e.target.value)} /></Campo>
                <Campo rotulo="Profissão"><input className={CAMPO} value={profissao} onChange={e => setProfissao(e.target.value)} /></Campo>
                <Campo rotulo="RG"><input className={CAMPO} value={rg} onChange={e => setRg(e.target.value)} /></Campo>
                <Campo rotulo="Estado civil">
                  <select className={CAMPO} value={estadoCivil} onChange={e => setEstadoCivil(e.target.value as EstadoCivil)}>
                    <option value="">Não informado</option>
                    {ESTADOS_CIVIS.map(x => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Campo>
              </div>
              <Campo rotulo="Filiação"><input className={CAMPO} value={filiacao} onChange={e => setFiliacao(e.target.value)} placeholder="Ex.: filho de Fulano e Sicrana" /></Campo>
              {precisaConjuge && (
                <div className="flex flex-col gap-3 border-t border-divider pt-4">
                  <span className="text-[15px] font-semibold">Cônjuge</span>
                  <Campo rotulo="Regime de bens">
                    <select className={CAMPO} value={regimeBens} onChange={e => setRegimeBens(e.target.value as RegimeBens)}>
                      <option value="">Não informado</option>
                      {REGIMES_BENS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </Campo>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Campo rotulo="Nome do cônjuge"><input className={CAMPO} value={conjugeNome} onChange={e => setConjugeNome(e.target.value)} /></Campo>
                    <Campo rotulo="CPF do cônjuge"><input className={CAMPO} value={conjugeCpf} onChange={e => setConjugeCpf(e.target.value)} /></Campo>
                  </div>
                  <Campo rotulo="Profissão do cônjuge"><input className={CAMPO} value={conjugeProfissao} onChange={e => setConjugeProfissao(e.target.value)} /></Campo>
                  <label className="flex items-center gap-2.5 text-[14px] cursor-pointer">
                    <input type="checkbox" checked={conjugeAssina} onChange={e => setConjugeAssina(e.target.checked)} className="w-5 h-5 accent-action" />
                    Cônjuge também assina os documentos
                  </label>
                </div>
              )}
            </BlocoPainel>
          </>
        )}

        {step === 2 && (
          <>
            <BlocoPainel titulo="Participantes" descricao="Representante, assinante, sócio ou responsável financeiro. Os donos do imóvel ficam no 1º passo.">
              <ParticipantesEditor
                ocultar={['Proprietário', 'Coproprietário']}
                items={participantesDraft}
                onAdd={d => setParticipantesDraft(cur => [...cur, d])}
                onRemove={key => setParticipantesDraft(cur => cur.filter(d => d.key !== key))}
              />
            </BlocoPainel>
            <BlocoPainel titulo="Observações">
              <Campo rotulo="Anotação sobre o cliente"><input className={CAMPO} value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: obra no bairro Y, indicado por Z" /></Campo>
            </BlocoPainel>
          </>
        )}
      </div>
    </SideDrawer>
  );
}
