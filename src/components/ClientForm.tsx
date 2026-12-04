import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Check, Users, UserPlus, Sparkles } from 'lucide-react';
import { Client, ClientTipo, EstadoCivil, RegimeBens, Participante } from '@/lib/types';
import { addClient, updateClient, getParticipantes, addParticipante, removeParticipante, getPessoa } from '@/lib/storage';
import { ParticipantesEditor, type ParticipanteDraft } from '@/components/crm/ParticipantesEditor';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// "Participantes e relacionamentos" é a 5ª etapa (acrescentada na Fase 1 do CRM — participantes
// reutilizáveis) — fica no fim, opcional, sem reordenar as 4 etapas que já existiam.
const PASSOS = ['Identidade', 'Contato e endereço', 'Qualificação', 'Documentos', 'Proprietários e participantes'] as const;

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
  const [ddd, setDdd] = useState('');
  const [numero, setNumero] = useState('');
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

  const precisaConjuge = estadoCivil === 'Casado(a)' || estadoCivil === 'União Estável';

  useEffect(() => {
    if (!open) return;
    setStep(0);
    if (editItem) {
      const originais = getParticipantes('cliente', editItem.id);
      setParticipantesOriginais(originais);
      setParticipantesDraft(originais.map(p => ({
        key: p.id, pessoaId: p.pessoaId, nome: getPessoa(p.pessoaId)?.nome || 'Pessoa', papeis: p.papeis,
      })));
      setNome(editItem.nome);
      setTipo(editItem.tipo || 'Pessoa física');
      setDocumento(editItem.documento || '');
      setDdd(editItem.telefone?.ddd || '');
      setNumero(editItem.telefone?.numero || '');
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
      setDdd(inicial?.telefone?.ddd || ''); setNumero(inicial?.telefone?.numero || '');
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

  function handleSave() {
    if (!nome) {
      toast.error('Preencha pelo menos o nome do cliente.');
      return;
    }

    const clearNumber = (str: string) => str.replace(/\D/g, '');

    const temQualificacao = nacionalidade || estadoCivil || regimeBens || profissao || rg || filiacao || conjugeNome;

    const clientData: Client = {
      id: editItem ? editItem.id : crypto.randomUUID(),
      nome,
      tipo,
      documento: documento || null,
      telefone: (ddd || numero) ? { ddd: clearNumber(ddd), numero: clearNumber(numero) } : null,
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
    onSave(clientData);
    onClose();
  }

  function proximoPasso() {
    if (step === 0 && !nome.trim()) {
      toast.error('Preencha pelo menos o nome do cliente.');
      return;
    }
    setStep(s => Math.min(PASSOS.length - 1, s + 1));
  }

  const ultimoPasso = step === PASSOS.length - 1;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 rounded-2xl bg-accent-soft border border-accent/20 p-4">
            <span className="w-11 h-11 rounded-xl bg-accent text-accent-foreground grid place-items-center"><Users className="w-5 h-5" /></span>
            <div><DialogTitle className="text-lg font-semibold">{editItem ? 'Editar cadastro' : 'Cadastrar cliente'}</DialogTitle><p className="text-[12px] text-muted-foreground mt-0.5">Organize uma pessoa, empresa ou grupo de proprietários em um único cadastro.</p></div>
          </div>
        </DialogHeader>

        {/* Indicador de etapas — clicável só pra trás (ou pra frente, se o passo 1 já tem nome),
            pra não travar quem já sabe o que quer preencher. */}
        <div className="flex items-center gap-1.5 pt-1">
          {PASSOS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => (i <= step || nome.trim()) && setStep(i)}
              className="flex-1 flex flex-col items-center gap-1 group"
            >
              <span className={cn(
                'w-6 h-6 rounded-full grid place-items-center text-[11px] font-semibold transition-colors',
                i === step ? 'bg-primary text-primary-foreground' : i < step ? 'bg-success text-success-foreground' : 'bg-surface-2 text-mute-2 group-hover:bg-surface-3'
              )}>
                {i < step ? <Check className="w-3 h-3" /> : i + 1}
              </span>
              <span className={cn('text-[9.5px] text-center leading-tight', i === step ? 'text-foreground font-medium' : 'text-mute-3')}>{label}</span>
            </button>
          ))}
        </div>
        <div className="h-1 bg-surface-2 rounded-full overflow-hidden"><div className="h-full bg-accent transition-all" style={{ width: `${((step + 1) / PASSOS.length) * 100}%` }} /></div>

        <div className="space-y-4 pt-1 min-h-[280px]">
          {step === 0 && (
            <>
              <div className="flex items-center gap-2 text-[12px] text-mute-2 bg-surface-2 rounded-xl p-3"><Sparkles className="w-4 h-4 text-accent" /> Comece pelo nome. O restante pode ser preenchido aos poucos.</div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nome / Empresa *</Label>
                <Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex: João Silva ou Construtora B" autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Tipo</Label>
                  <Select value={tipo} onValueChange={v => handleTipoChange(v as ClientTipo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIPOS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{tipo === 'Pessoa física' ? 'CPF' : 'CNPJ'}</Label>
                  <Input value={documento} onChange={e => setDocumento(formatDocumento(e.target.value, tipo))} placeholder={tipo === 'Pessoa física' ? '000.000.000-00' : '00.000.000/0001-00'} />
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-1 space-y-1.5">
                  <Label className="text-xs">DDD</Label>
                  <Input value={ddd} onChange={e => setDdd(e.target.value)} placeholder="73" maxLength={2} />
                </div>
                <div className="col-span-3 space-y-1.5">
                  <Label className="text-xs">Celular / WhatsApp</Label>
                  <Input value={numero} onChange={e => setNumero(e.target.value)} placeholder="999999999" maxLength={10} />
                </div>
              </div>

              <div className="space-y-2 border border-3 p-3 rounded-lg bg-surface-2">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-mute-2">Endereço (opcional)</Label>
                <div className="grid grid-cols-4 gap-2 items-start">
                  <div className="col-span-2 relative">
                    <Input
                      value={cep}
                      onChange={e => setCep(formatCep(e.target.value))}
                      onBlur={buscarCep}
                      placeholder="CEP"
                      className="text-xs h-8 pr-7"
                    />
                    {cepLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-mute-2 absolute right-2 top-1/2 -translate-y-1/2" />}
                  </div>
                  <div className="col-span-2">
                    <Input value={numEnd} onChange={e => setNumEnd(e.target.value)} placeholder="Número" className="text-xs h-8" />
                  </div>
                </div>
                <Input value={rua} onChange={e => setRua(e.target.value)} placeholder="Rua / Avenida" className="text-xs h-8" />
                <div className="grid grid-cols-4 gap-2">
                  <div className="col-span-2">
                    <Input value={bairro} onChange={e => setBairro(e.target.value)} placeholder="Bairro" className="text-xs h-8" />
                  </div>
                  <div className="col-span-1">
                    <Input value={cidade} onChange={e => setCidade(e.target.value)} placeholder="Cidade" className="text-xs h-8" />
                  </div>
                  <div className="col-span-1">
                    <Select value={estado} onValueChange={setEstado}>
                      <SelectTrigger className="text-xs h-8"><SelectValue placeholder="UF" /></SelectTrigger>
                      <SelectContent>{ESTADOS_BR.map(([uf, nome]) => <SelectItem key={uf} value={uf}>{uf} — {nome}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-[11px] text-mute-2 -mt-1">Dados usados em documentos e instrumentos jurídicos — preenchidos aqui, já entram prontos na hora de gerar documentos técnicos. Tudo opcional.</p>
              <div className="grid grid-cols-2 gap-2">
                <Input value={nacionalidade} onChange={e => setNacionalidade(e.target.value)} placeholder="Nacionalidade" className="text-xs h-8" />
                <Input value={profissao} onChange={e => setProfissao(e.target.value)} placeholder="Profissão" className="text-xs h-8" />
              </div>
              <Select value={estadoCivil} onValueChange={v => setEstadoCivil(v as EstadoCivil)}>
                <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Estado civil" /></SelectTrigger>
                <SelectContent>{ESTADOS_CIVIS.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
              </Select>

              {precisaConjuge && (
                <div className="space-y-2 border border-3 bg-surface-2 rounded-lg p-3">
                  <Label className="text-[10.5px] font-semibold uppercase tracking-wider text-mute-2">Cônjuge</Label>
                  <Select value={regimeBens} onValueChange={v => setRegimeBens(v as RegimeBens)}>
                    <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Regime de bens" /></SelectTrigger>
                    <SelectContent>{REGIMES_BENS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={conjugeNome} onChange={e => setConjugeNome(e.target.value)} placeholder="Nome do cônjuge" className="text-xs h-8" />
                    <Input value={conjugeCpf} onChange={e => setConjugeCpf(e.target.value)} placeholder="CPF do cônjuge" className="text-xs h-8" />
                  </div>
                  <Input value={conjugeProfissao} onChange={e => setConjugeProfissao(e.target.value)} placeholder="Profissão do cônjuge" className="text-xs h-8" />
                  <label className="flex items-center gap-1.5 text-[11px] text-mute-2 cursor-pointer">
                    <input type="checkbox" checked={conjugeAssina} onChange={e => setConjugeAssina(e.target.checked)} className="w-3.5 h-3.5 accent-primary" />
                    Cônjuge também assina os documentos
                  </label>
                </div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">RG</Label>
                  <Input value={rg} onChange={e => setRg(e.target.value)} placeholder="RG" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Filiação</Label>
                  <Input value={filiacao} onChange={e => setFiliacao(e.target.value)} placeholder="Ex: filho de Fulano e Sicrana" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Observações / Descrição</Label>
                <Input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex: Obra no Bairro Y, Contrato Z" />
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex items-start gap-3 bg-accent-soft border border-accent/25 rounded-xl p-3.5"><UserPlus className="w-5 h-5 text-accent flex-none" /><div><div className="text-[12.5px] font-semibold">Mais de um proprietário ou responsável?</div><p className="text-[11.5px] text-muted-foreground mt-0.5 leading-[1.4]">Adicione cônjuge, sócio, coproprietário, representante, assinante ou responsável financeiro. Uma pessoa pode ter mais de um papel.</p></div></div>
              <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-[.08em] font-semibold text-mute-2">Pessoas vinculadas</span><span className="text-[11px] font-mono-hbs text-accent">{participantesDraft.length} adicionada{participantesDraft.length === 1 ? '' : 's'}</span></div>
              <ParticipantesEditor
                items={participantesDraft}
                onAdd={d => setParticipantesDraft(cur => [...cur, d])}
                onRemove={key => setParticipantesDraft(cur => cur.filter(d => d.key !== key))}
              />
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleSave}
            className="text-[11.5px] font-medium text-accent hover:underline"
          >
            Salvar e sair
          </button>
          <div className="flex gap-2">
            {step > 0 && <Button variant="outline" onClick={() => setStep(s => s - 1)}>Voltar</Button>}
            {ultimoPasso ? (
              <Button onClick={handleSave}>{editItem ? 'Salvar alterações' : 'Cadastrar cliente'}</Button>
            ) : (
              <Button onClick={proximoPasso}>Próximo</Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
