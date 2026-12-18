import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Check, FileText, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { addClient, addTransactions, getClients, getPartners, registrarEvento, updateProcess } from '@/lib/storage';
import { Client, Process, RegraRepasse, Transaction } from '@/lib/types';
import { EditorRegrasRepasse } from '@/components/trabalhos/EditorRegrasRepasse';
import { descreverRegra } from '@/lib/financeiro/repasseRegra';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';

import { documentosPadraoDoServico } from '@/lib/producao/checklist';
import { DOCUMENT_REGISTRY } from '@/lib/producao/registry';
import { comecarNaPrimeiraEtapa } from '@/lib/trabalhos/fluxo';
import { tipoDoTrabalho } from '@/lib/trabalhos/tiposServico';
import { nomesDeServicos } from '@/lib/trabalhos/tiposServico';
import { DonosDoImovel } from '@/components/crm/DonosDoImovel';
import { donosEmEdicao, salvarDono, type DonoDraft } from '@/lib/clientes/proprietarios';
import { clienteComoDono, donosParaOTrabalho } from '@/lib/producao/proprietarios';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { cn } from '@/lib/utils';
import { dividirParcelas, hojeIso, lerValor } from '@/lib/novoServico';

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function semAcento(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function enderecoDoCliente(c?: Client) {
  // Só a cidade/estado não é endereço de imóvel — sem rua, deixa em branco pra você digitar.
  if (!c?.endereco?.rua) return '';
  return [c.endereco.rua, c.endereco.numero, c.endereco.bairro, c.endereco.cidade, c.endereco.estado].filter(Boolean).join(', ');
}

const dataBR = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR');
const PASSOS = ['Cliente', 'Trabalho', 'Conferir'] as const;

export interface InicialNovoTrabalho { clienteId?: string; objeto?: string; tipoTrabalho?: string; prazo?: string }

/** "Novo trabalho" do HBS v2, no painel lateral em 3 passos: escolhe (ou cadastra) o cliente,
 *  descreve o trabalho com valor e parcelas, confere e cria. No fim existem o cliente, o trabalho
 *  (com a lista de documentos do tipo de serviço) e as parcelas a receber. */
export function NovoServicoWizard({ open, onClose, onCreated, inicial }: {
  open: boolean;
  onClose: () => void;
  onCreated: (trabalhoId: string) => void;
  inicial?: InicialNovoTrabalho;
}) {
  const [passo, setPasso] = useState(0);
  const [busca, setBusca] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [novoCliente, setNovoCliente] = useState<{ nome: string; ddd: string; telefone: string } | null>(null);
  const TIPOS_TRABALHO = nomesDeServicos();
  const [tipo, setTipo] = useState(TIPOS_TRABALHO[0]);
  const [objeto, setObjeto] = useState('');
  const [endereco, setEndereco] = useState('');
  const [prazo, setPrazo] = useState('');
  const [valor, setValor] = useState('');
  const [nParcelas, setNParcelas] = useState(1);
  const [primeira, setPrimeira] = useState(hojeIso());

  // Donos deste imóvel: os do cadastro do cliente, menos quem você desmarcar.
  const [donos, setDonos] = useState<DonoDraft[]>([]);
  const [fora, setFora] = useState<string[]>([]);
  const [donoPendente, setDonoPendente] = useState(false);
  const [regras, setRegras] = useState<RegraRepasse[]>([]);
  const [comParceiro, setComParceiro] = useState(false);

  const clientes = useMemo(() => (open ? getClients() : []), [open]);

  useEffect(() => {
    if (!open) return;
    const c = inicial?.clienteId ? getClients().find(x => x.id === inicial.clienteId) : undefined;
    const t = inicial?.tipoTrabalho && TIPOS_TRABALHO.includes(inicial.tipoTrabalho) ? inicial.tipoTrabalho : TIPOS_TRABALHO[0];
    setPasso(c ? 1 : 0); setBusca(''); setClienteId(c?.id || ''); setNovoCliente(null);
    setTipo(t); setObjeto(inicial?.objeto || ''); setEndereco(enderecoDoCliente(c)); setPrazo(inicial?.prazo || '');
    setValor(''); setNParcelas(1); setPrimeira(hojeIso());
    setDonos(c ? donosEmEdicao(c.id) : []); setFora([]);
    setRegras([]); setComParceiro(false);
  }, [open, inicial]);

  const encontrados = useMemo(() => {
    const q = semAcento(busca.trim());
    const lista = q
      ? clientes.filter(c => semAcento(c.nome).includes(q) || (c.documento || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '#'))
      : [...clientes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return lista.slice(0, 8);
  }, [busca, clientes]);
  const cliente = clientes.find(c => c.id === clienteId);
  const principal = { nome: novoCliente?.nome.trim() || cliente?.nome || '', documento: novoCliente ? null : cliente?.documento };
  const escolhidos = [...(fora.includes('cliente') ? [] : [clienteComoDono(principal)]), ...donos.filter(d => !fora.includes(d.key)).map(d => d.dados)];
  const nomeCliente = novoCliente?.nome.trim() || cliente?.nome || '';

  const valorNum = lerValor(valor);
  const parcelas = valorNum > 0 ? dividirParcelas(valorNum, Math.max(1, nParcelas), primeira) : [];
  const documentos = documentosPadraoDoServico(tipo).map(slug => DOCUMENT_REGISTRY.find(t => t.slug === slug)?.label).filter(Boolean) as string[];
  const etapas = tipoDoTrabalho(tipo).etapas.map(e => e.nome);

  const podeSeguir = passo === 0 ? !!(clienteId || novoCliente?.nome.trim()) : passo === 1 ? !!objeto.trim() && escolhidos.length > 0 && !donoPendente : true;

  function escolherCliente(c: Client) {
    setClienteId(c.id);
    setNovoCliente(null);
    if (c.id !== clienteId) { setDonos(donosEmEdicao(c.id)); setFora([]); }
    setEndereco(e => e || enderecoDoCliente(c));
    setPasso(1);
  }

  function cadastrarNovo() {
    setClienteId('');
    setDonos([]); setFora([]);
    setNovoCliente({ nome: busca.trim(), ddd: '', telefone: '' });
  }

  function escolherTipo(t: string) {
    // A descrição sugerida acompanha o tipo enquanto você não escreveu outra.
    setObjeto(o => (!o || o === tipo ? t : o));
    setTipo(t);
  }

  function criar() {
    const agora = Date.now();
    let idCliente = clienteId;
    if (novoCliente) {
      const c: Client = {
        id: crypto.randomUUID(),
        nome: novoCliente.nome.trim(),
        telefone: novoCliente.telefone.trim() ? { ddd: novoCliente.ddd.replace(/\D/g, '') || null, numero: novoCliente.telefone.replace(/\D/g, '') } : null,
        createdAt: agora,
      };
      addClient(c);
      registrarEvento({ modulo: 'Clientes', texto: `Cliente ${c.nome} cadastrado`, clienteId: c.id });
      idCliente = c.id;
    }

    const doImovel = donosParaOTrabalho(escolhidos, principal);
    const trabalho: Process = comecarNaPrimeiraEtapa({
      id: crypto.randomUUID(),
      status: 'Levantamento',
      etapa: 'Elaboração',
      notas: [],
      createdAt: agora,
      updatedAt: agora,
      clienteId: idCliente,
      objeto: objeto.trim(),
      tipoTrabalho: tipo,
      endereco: endereco.trim() || undefined,
      valorContrato: valorNum > 0 ? valorNum : undefined,
      prazo: prazo || undefined,
      // Com parceiro, a regra vai junto: as parcelas criadas logo abaixo já ganham o repasse delas.
      ...(regras.length ? { repasses: regras } : {}),
      ...(doImovel ? { tecnico: { units: [], proprietariosGerais: doImovel } } : {}),
    } as Process, hojeIso());
    updateProcess(trabalho);
    // Quem foi digitado aqui também fica no cadastro do cliente, para os próximos trabalhos.
    if (idCliente) void (async () => { for (const d of donos.filter(x => x.pessoaId || !fora.includes(x.key))) await salvarDono(idCliente, d, cliente?.endereco); })();
    registrarEvento({ modulo: 'Trabalhos', texto: `Trabalho "${trabalho.objeto}" criado`, clienteId: idCliente, trabalhoId: trabalho.id });

    if (parcelas.length > 0) {
      const parcelado = parcelas.length > 1;
      const txs: Transaction[] = parcelas.map((p, i) => ({
        id: crypto.randomUUID(),
        data: p.data,
        tipo: 'A Receber',
        categoria: categoriaDoTrabalho(trabalho.tipoTrabalho),
        descricao: parcelado ? `${trabalho.objeto} — Parcela ${i + 1}/${parcelas.length}` : trabalho.objeto,
        valor: p.valor,
        status: 'Pendente',
        isRepasse: false,
        clienteId: idCliente,
        processId: trabalho.id,
      }));
      addTransactions(txs);
      registrarEvento({
        modulo: 'Financeiro',
        texto: parcelado ? `${parcelas.length} parcelas previstas para ${nomeCliente} — total de ${fmt(valorNum)}` : `Recebimento previsto para ${nomeCliente} — ${fmt(valorNum)}`,
        clienteId: idCliente, trabalhoId: trabalho.id,
      });
    }

    toast.success('Trabalho criado.', {
      description: [novoCliente && 'cliente cadastrado', 'trabalho aberto', parcelas.length > 0 && `${fmt(valorNum)} a receber`].filter(Boolean).join(' · '),
    });
    onCreated(trabalho.id);
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Trabalhos"
      titulo="Novo trabalho"
      descricao="Cliente, trabalho e valor. No fim o trabalho e as cobranças já ficam criados."
      passos={PASSOS}
      passoAtual={passo}
      onPasso={setPasso}
      rodape={<>
        {passo > 0 ? <Botao onClick={() => setPasso(p => p - 1)}>Voltar</Botao> : <Botao onClick={onClose}>Cancelar</Botao>}
        {passo < 2
          ? <Botao variante="primario" disabled={!podeSeguir} onClick={() => setPasso(p => p + 1)}>Continuar</Botao>
          : <Botao variante="primario" onClick={criar}><Check className="w-4 h-4" /> Criar trabalho</Botao>}
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        {passo === 0 && (
          novoCliente ? (
            <BlocoPainel titulo="Cliente novo" descricao="CPF, endereço e o resto você completa depois, na ficha do cliente.">
              <Campo rotulo="Nome" obrigatorio><input autoFocus className={CAMPO} value={novoCliente.nome} onChange={e => setNovoCliente({ ...novoCliente, nome: e.target.value })} /></Campo>
              <div className="grid grid-cols-[90px_1fr] gap-3">
                <Campo rotulo="DDD"><input className={CAMPO} inputMode="numeric" value={novoCliente.ddd} onChange={e => setNovoCliente({ ...novoCliente, ddd: e.target.value })} placeholder="73" /></Campo>
                <Campo rotulo="WhatsApp" dica="Opcional"><input className={CAMPO} inputMode="tel" value={novoCliente.telefone} onChange={e => setNovoCliente({ ...novoCliente, telefone: e.target.value })} placeholder="99999-9999" /></Campo>
              </div>
              <div><Botao pequeno onClick={() => setNovoCliente(null)}>Escolher um cliente que já existe</Botao></div>
            </BlocoPainel>
          ) : (
            <BlocoPainel titulo="Para quem é o trabalho?" descricao="Busque pelo nome ou CPF, ou cadastre um cliente novo.">
              <label className="flex items-center gap-2.5 min-h-11 px-3.5 border border-input-border rounded-[10px] bg-card text-muted-foreground focus-within:ring-2 focus-within:ring-blue/25 focus-within:border-blue">
                <Search className="w-[18px] h-[18px] flex-none" />
                <span className="sr-only">Buscar cliente</span>
                <input autoFocus value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome ou CPF do cliente" className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground-2" />
              </label>
              <ul className="-mx-5 border-t border-divider">
                {encontrados.map(c => (
                  <li key={c.id} className="border-b border-divider last:border-b-0">
                    <button onClick={() => escolherCliente(c)} className={cn('w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-bg-header', c.id === clienteId && 'bg-tone-blue-bg')}>
                      <span className="text-[15px] font-semibold text-foreground truncate">{c.nome}</span>
                      {c.documento && <span className="text-[13px] font-mono-hbs text-muted-foreground flex-none">{c.documento}</span>}
                    </button>
                  </li>
                ))}
                {busca.trim() && encontrados.length === 0 && <li className="px-5 py-3 text-[14px] text-muted-foreground">Nenhum cliente com esse nome.</li>}
              </ul>
              <div>
                <Botao onClick={cadastrarNovo}><UserPlus className="w-4 h-4" /> {busca.trim() ? `Cadastrar "${busca.trim()}"` : 'Cadastrar cliente novo'}</Botao>
              </div>
            </BlocoPainel>
          )
        )}

        {passo === 1 && (
          <>
            <BlocoPainel titulo="Tipo de serviço" descricao={nomeCliente ? `Trabalho para ${nomeCliente}.` : undefined}>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de serviço">
                {TIPOS_TRABALHO.map(t => (
                  <button key={t} role="radio" aria-checked={t === tipo} onClick={() => escolherTipo(t)}
                    className={cn('min-h-9 px-3.5 rounded-full border text-[14px] transition-colors', t === tipo ? 'bg-navy border-navy text-white font-semibold' : 'bg-card border-input-border text-foreground font-medium hover:border-muted-foreground-2')}>
                    {t}
                  </button>
                ))}
              </div>
              <p className="text-[13px] text-muted-foreground">Etapas: {etapas.join(' → ')}</p>
            </BlocoPainel>
            <DonosDoImovel principal={principal} enderecoPrincipal={novoCliente ? undefined : cliente?.endereco} donos={donos} onDonos={setDonos} fora={fora} onFora={setFora} onPendente={setDonoPendente} />
            <BlocoPainel titulo="Dados do trabalho">
              <Campo rotulo="Nome do trabalho" obrigatorio dica="Como você chama este trabalho. Ex.: Edifício Sousa."><input className={CAMPO} value={objeto} onChange={e => setObjeto(e.target.value)} /></Campo>
              <Campo rotulo="Endereço do imóvel"><input className={CAMPO} value={endereco} onChange={e => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" /></Campo>
              <div className="grid sm:grid-cols-2 gap-3">
                <Campo rotulo="Valor do trabalho"><CampoDinheiro nativo className={CAMPO} value={valor} onChange={v => setValor(v)} /></Campo>
                <Campo rotulo="Prazo de entrega"><input className={CAMPO} type="date" value={prazo} onChange={e => setPrazo(e.target.value)} /></Campo>
              </div>
              {valorNum > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <Campo rotulo="Parcelas">
                    <select value={nParcelas} onChange={e => setNParcelas(Number(e.target.value))} className={CAMPO}>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? 'À vista' : `${n}x de ${fmt(dividirParcelas(valorNum, n, primeira)[0].valor)}`}</option>)}
                    </select>
                  </Campo>
                  <Campo rotulo={nParcelas === 1 ? 'Vencimento' : '1ª parcela'}><input className={CAMPO} type="date" value={primeira} onChange={e => setPrimeira(e.target.value || hojeIso())} /></Campo>
                </div>
              )}
            </BlocoPainel>
            <BlocoPainel titulo="Parceiro neste trabalho" descricao="Indicador, despachante ou outro profissional que recebe parte do valor. Opcional.">
              {comParceiro || regras.length > 0
                ? <EditorRegrasRepasse regras={regras} onRegras={setRegras} totalTrabalho={valorNum > 0 ? valorNum : undefined} />
                : <div><Botao pequeno onClick={() => setComParceiro(true)}><UserPlus className="w-4 h-4" /> Tem parceiro neste trabalho</Botao></div>}
            </BlocoPainel>
          </>
        )}

        {passo === 2 && (
          <>
            <BlocoPainel titulo="Confira antes de criar">
              <dl className="-mx-5 -mb-5">
                <Linha rotulo="Cliente" valor={`${nomeCliente}${novoCliente ? ' (novo)' : ''}`} />
                <Linha rotulo="Trabalho" valor={objeto.trim() === tipo ? tipo : `${tipo} · ${objeto.trim()}`} />
                {endereco.trim() && <Linha rotulo="Imóvel" valor={endereco.trim()} />}
                {escolhidos.length > 0 && donosParaOTrabalho(escolhidos, principal) && <Linha rotulo={escolhidos.length > 1 ? 'Donos do imóvel' : 'Dono do imóvel'} valor={escolhidos.map(d => d.nome).join(', ')} />}
                {prazo && <Linha rotulo="Prazo final" valor={dataBR(prazo)} />}
                <Linha rotulo="A receber" valor={parcelas.length === 0 ? 'Sem valor (você lança depois)' : parcelas.length === 1 ? `${fmt(valorNum)} em ${dataBR(primeira)}` : `${parcelas.length}x · total ${fmt(valorNum)}`} />
                {parcelas.length > 1 && parcelas.map((p, i) => <Linha key={i} rotulo={`${i + 1} de ${parcelas.length}`} valor={`${dataBR(p.data)} · ${fmt(p.valor)}`} sutil />)}
                {regras.map(r => <Linha key={r.id} rotulo="Repasse" valor={`${getPartners().find(p => p.id === r.partnerId)?.nome ?? 'Parceiro'}: ${descreverRegra(r)}`} />)}
              </dl>
            </BlocoPainel>
            <BlocoPainel titulo="O que já fica pronto">
              <div className="flex gap-2.5 text-[14px]"><FileText className="w-[18px] h-[18px] text-muted-foreground flex-none mt-0.5" /><span><strong className="font-semibold">Documentos:</strong> {documentos.length > 0 ? documentos.join(' · ') : 'nenhum padrão; você monta a lista dentro do trabalho.'}</span></div>
              <div className="flex gap-2.5 text-[14px]"><Check className="w-[18px] h-[18px] text-muted-foreground flex-none mt-0.5" /><span><strong className="font-semibold">Etapas:</strong> {etapas.join(' → ')}</span></div>
            </BlocoPainel>
          </>
        )}
      </div>
    </SideDrawer>
  );
}

function Linha({ rotulo, valor, sutil }: { rotulo: string; valor: string; sutil?: boolean }) {
  return (
    <div className="flex justify-between gap-4 px-5 py-3 border-t border-divider text-[14px]">
      <dt className="text-muted-foreground flex-none">{rotulo}</dt>
      <dd className={cn('text-right min-w-0', sutil ? 'text-muted-foreground font-mono-hbs' : 'font-semibold text-foreground')}>{valor}</dd>
    </div>
  );
}
