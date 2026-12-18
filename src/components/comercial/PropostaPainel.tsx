import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Calculator, Check } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { addProposta, getClients, getNextPropostaCodigo, getPrecificacaoConfig, getProcesses, getTransactions, registrarEvento, updateProposta } from '@/lib/storage';
import { ETAPAS_PADRAO, GRUPOS, TIPOS_PROCESSO, encontrarTipoProcesso, formatBRL } from '@/lib/comercial/precificacao';
import { cobrancasBatem, cobrancasDoTrabalho, escopoSugerido, lerItens, parcelasIniciais } from '@/lib/comercial/propostaDoTrabalho';
import { calcularPeloCusto, itensComTempos, resultadoDaProposta, temposIniciais, type Tempos } from '@/lib/comercial/calculoProposta';
import { formasDePagamento } from '@/lib/comercial/formasPagamento';
import { hojeIso, lerValor } from '@/lib/novoServico';
import type { Process, Proposta, PropostaProspect } from '@/lib/types';
import { faltaNasParcelas, linhaDaParcela, parcelaDaLinha, ParcelasEditor, redividir, type LinhaParcela } from './ParcelasEditor';

const paraTexto = (v: number) => (v > 0 ? v.toFixed(2).replace('.', ',') : '');
const numero = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

const NOTA_PARCEIRO_SUGERIDA =
  'O valor total desta proposta já inclui os honorários do parceiro responsável pelo despacho/trâmite junto aos órgãos competentes. Esse valor é repassado integralmente a ele, que atua de forma independente — respondemos exclusivamente pelos serviços técnicos de engenharia aqui descritos. Os pagamentos referentes a esta proposta devem ser feitos diretamente a nós.';

/** Rascunho vindo de fora (ex.: pedido em texto livre): cliente, tipo de serviço e prazo já escolhidos. */
export interface RascunhoProposta {
  clienteId?: string | null;
  tipoProcesso?: string;
  prazoDias?: number;
}

/**
 * A proposta, num lugar só: de um trabalho que já existe ou do Comercial (cliente cadastrado ou
 * alguém que ainda não é cliente). Começa pelo valor combinado; "Calcular pelo custo" é uma ajuda
 * opcional para chegar nele (horas, margem, impostos e comissão).
 */
export function PropostaPainel({ open, onClose, onSaved, trabalho, proposta, clienteIdInicial, rascunho }: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Proposta de um trabalho que já existe. */
  trabalho?: Process | null;
  /** Editar uma proposta salva. */
  proposta?: Proposta | null;
  clienteIdInicial?: string;
  rascunho?: RascunhoProposta;
}) {
  const config = useMemo(() => getPrecificacaoConfig(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const clientes = useMemo(() => (open ? [...getClients()].sort((a, b) => a.nome.localeCompare(b.nome)) : []), [open]);

  const [clienteId, setClienteId] = useState('');
  const [semCadastro, setSemCadastro] = useState(false);
  const [prospect, setProspect] = useState<PropostaProspect>({ nome: '' });
  const [modelo, setModelo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [etapas, setEtapas] = useState<string[]>([]);
  const [outros, setOutros] = useState('');
  const [valor, setValor] = useState('');
  const [prazoDias, setPrazoDias] = useState('15');
  const [protocolos, setProtocolos] = useState({ art: false, assinatura: false });
  const [parcelas, setParcelas] = useState<LinhaParcela[]>([]);
  const [calcAberto, setCalcAberto] = useState(false);
  const [tempos, setTempos] = useState<Tempos>(() => temposIniciais());
  const [percentuais, setPercentuais] = useState({ lucro: '0', impostos: '0', comissao: '0' });
  const [temParceiro, setTemParceiro] = useState(false);
  const [notaParceiro, setNotaParceiro] = useState('');

  const trabalhoId = trabalho?.id || proposta?.trabalhoId || '';
  const doComercial = !trabalhoId;
  const cobrancas = useMemo(() => (open && trabalhoId ? cobrancasDoTrabalho(getTransactions(), trabalhoId) : []), [open, trabalhoId]);

  // Só ao abrir: um dado que chega do banco com o painel aberto não apaga o que está sendo digitado.
  useEffect(() => {
    if (!open) return;
    const t = trabalho || getProcesses().find(p => p.id === trabalhoId);
    const tipo = !proposta && rascunho?.tipoProcesso ? encontrarTipoProcesso(rascunho.tipoProcesso) : undefined;
    const servico = tipo?.titulo || t?.tipoTrabalho || t?.objeto || '';
    const escopo = proposta ? lerItens(proposta.itens) : tipo ? { etapas: tipo.etapasSugeridas, outros: [] } : escopoSugerido(servico);
    const preco = proposta?.resultado.precoVenda ?? t?.valorContrato ?? 0;
    const condicoes = proposta?.parcelasPagamento?.length ? proposta.parcelasPagamento : parcelasIniciais(cobrancas, preco, hojeIso(), formasDePagamento()[0]);
    setClienteId(proposta?.clienteId || t?.clienteId || rascunho?.clienteId || clienteIdInicial || '');
    setSemCadastro(!!proposta && !proposta.clienteId && !!proposta.prospect);
    setProspect(proposta?.prospect || { nome: '' });
    setModelo(tipo?.id || '');
    setTitulo(proposta?.titulo || servico);
    setEtapas(escopo.etapas);
    setOutros(escopo.outros.join('\n'));
    setValor(paraTexto(preco));
    setPrazoDias(String(proposta?.prazoDias ?? rascunho?.prazoDias ?? 15));
    setProtocolos(proposta?.custosProtocolo || { art: false, assinatura: false });
    setParcelas(condicoes.map(p => ({ ...linhaDaParcela(p), vencimento: p.vencimento || hojeIso() })));
    // Proposta antiga feita pelo cálculo: abre com o cálculo à vista, do jeito que foi feita.
    setCalcAberto(!!proposta && !proposta.resultado.valorFechado);
    setTempos(temposIniciais(proposta?.itens));
    setPercentuais({
      lucro: String(proposta?.lucroPercent || config.lucroPercentPadrao),
      impostos: String(proposta?.impostosPercent || config.impostosPercentPadrao),
      comissao: String(proposta?.comissaoPercent || config.comissaoPercentPadrao),
    });
    setTemParceiro(!!proposta?.observacaoParceiro);
    setNotaParceiro(proposta?.observacaoParceiro || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, proposta?.id, trabalhoId]);

  const preco = lerValor(valor);
  const condicoes = parcelas.map(parcelaDaLinha);
  const diferenca = faltaNasParcelas(parcelas, preco);
  const cobrancaDiferente = cobrancas.length > 0 && diferenca === 0 && !cobrancasBatem(condicoes, cobrancas);
  const calculo = calcAberto
    ? calcularPeloCusto({ etapas, tempos, protocolos, lucroPercent: numero(percentuais.lucro), impostosPercent: numero(percentuais.impostos), comissaoPercent: numero(percentuais.comissao) }, config)
    : null;

  function mudarValor(texto: string) {
    setValor(texto);
    setParcelas(ps => redividir(ps, preco, lerValor(texto)));
  }

  function aplicarModelo(id: string) {
    setModelo(id);
    const tipo = TIPOS_PROCESSO.find(t => t.id === id);
    if (!tipo) return;
    setTitulo(tipo.titulo);
    setEtapas(tipo.etapasSugeridas);
  }

  function mudarTempo(id: string, campo: 'v' | 'h', texto: string) {
    setTempos(t => ({ ...t, [id]: { ...(t[id] || { v: 0, h: 0 }), [campo]: numero(texto) } }));
  }

  function salvar() {
    const itens = itensComTempos(etapas, outros.split('\n'), tempos);
    if (doComercial) {
      if (semCadastro ? !prospect.nome.trim() : !clienteId) { toast.error(semCadastro ? 'Informe o nome de quem vai receber a proposta.' : 'Escolha o cliente.'); return; }
    }
    if (!titulo.trim()) { toast.error('Informe o serviço da proposta.'); return; }
    if (itens.length === 0) { toast.error('Marque ou escreva ao menos um serviço incluído.'); return; }
    if (!(preco > 0)) { toast.error(calcAberto ? 'Informe o valor (use o sugerido pelo cálculo, se quiser).' : 'Informe o valor combinado.'); return; }
    if (condicoes.some(p => !p.descricao || !(p.valor > 0) || !p.vencimento)) { toast.error('Preencha descrição, valor e data de cada parcela.'); return; }
    if (diferenca !== 0) { toast.error(`As parcelas somam ${formatBRL(preco - diferenca)}, mas a proposta é de ${formatBRL(preco)}.`); return; }

    const campos = {
      titulo: titulo.trim(), itens,
      custosProtocolo: protocolos,
      resultado: resultadoDaProposta(preco, calculo),
      custoHoraBase: calculo?.custoHora ?? proposta?.custoHoraBase ?? 0,
      lucroPercent: calculo ? numero(percentuais.lucro) : proposta?.lucroPercent ?? 0,
      impostosPercent: calculo ? numero(percentuais.impostos) : proposta?.impostosPercent ?? 0,
      comissaoPercent: calculo ? numero(percentuais.comissao) : proposta?.comissaoPercent ?? 0,
      prazoDias: Math.max(1, Math.round(Number(prazoDias)) || 15),
      parcelasPagamento: condicoes,
      observacaoParceiro: temParceiro && notaParceiro.trim() ? notaParceiro.trim() : undefined,
    };
    const paraQuem = doComercial
      ? semCadastro
        ? { clienteId: null, prospect: { nome: prospect.nome.trim(), documento: prospect.documento?.trim() || undefined, contato: prospect.contato?.trim() || undefined } }
        : { clienteId, prospect: undefined }
      : {};

    if (proposta) {
      updateProposta({ ...proposta, ...campos, ...paraQuem, updatedAt: Date.now() });
      toast.success(`Proposta ${proposta.codigo} atualizada.`);
    } else {
      const agora = Date.now();
      const nova: Proposta = {
        id: crypto.randomUUID(), codigo: getNextPropostaCodigo(),
        clienteId: trabalho?.clienteId ?? null, trabalhoId: trabalho?.id ?? null,
        ...campos, ...paraQuem,
        status: 'Rascunho', origem: rascunho ? 'cerebro' : 'manual', createdAt: agora, updatedAt: agora,
      };
      addProposta(nova);
      registrarEvento({ modulo: 'Comercial', texto: `Proposta ${nova.codigo} criada — ${formatBRL(preco)}`, clienteId: nova.clienteId ?? undefined, trabalhoId: nova.trabalhoId ?? undefined, propostaId: nova.id });
      toast.success(`Proposta ${nova.codigo} criada.`);
    }
    onSaved();
    onClose();
  }

  const etapasMarcadas = ETAPAS_PADRAO.filter(e => etapas.includes(e.id));

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo={doComercial ? 'Comercial' : 'Proposta e contrato'}
      titulo={proposta ? `Editar proposta ${proposta.codigo}` : 'Nova proposta'}
      descricao="Comece pelo valor que você quer cobrar. Se precisar chegar nele, use Calcular pelo custo. Quando o cliente aprovar, a proposta vira contrato."
      rodape={<>
        <Botao onClick={onClose}>Cancelar</Botao>
        <Botao variante="primario" onClick={salvar}><Check className="w-4 h-4" /> {proposta ? 'Salvar proposta' : 'Criar proposta'}</Botao>
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        {doComercial && (
          <BlocoPainel titulo="Para quem">
            {semCadastro ? (
              <>
                <Campo rotulo="Nome" obrigatorio><input className={CAMPO} value={prospect.nome} onChange={e => setProspect(p => ({ ...p, nome: e.target.value }))} placeholder="Quem vai receber a proposta" /></Campo>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Campo rotulo="CPF ou CNPJ"><input className={CAMPO} value={prospect.documento || ''} onChange={e => setProspect(p => ({ ...p, documento: e.target.value }))} /></Campo>
                  <Campo rotulo="WhatsApp ou e-mail"><input className={CAMPO} value={prospect.contato || ''} onChange={e => setProspect(p => ({ ...p, contato: e.target.value }))} /></Campo>
                </div>
                <p className="text-[13px] text-muted-foreground">Não precisa cadastrar agora. Se a proposta for aprovada, o cadastro abre já com esses dados.</p>
              </>
            ) : (
              <Campo rotulo="Cliente" obrigatorio>
                <select className={CAMPO} value={clienteId} onChange={e => setClienteId(e.target.value)}>
                  <option value="">Escolha o cliente</option>
                  {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </Campo>
            )}
            {/* Proposta já ligada a um cliente não volta a ser "sem cadastro" (pode já ter contrato). */}
            {!(proposta && proposta.clienteId) && (
              <div>
                <Botao pequeno onClick={() => setSemCadastro(v => !v)}>{semCadastro ? 'Escolher um cliente cadastrado' : 'Ainda não é cliente'}</Botao>
              </div>
            )}
          </BlocoPainel>
        )}

        <BlocoPainel titulo="Serviço e valor">
          {!proposta && (
            <Campo rotulo="Tipo de serviço" dica="Preenche o nome e os serviços incluídos. Dá para mudar tudo depois.">
              <select className={CAMPO} value={modelo} onChange={e => aplicarModelo(e.target.value)}>
                <option value="">Escolha, se quiser</option>
                {TIPOS_PROCESSO.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Campo>
          )}
          <Campo rotulo="Serviço" obrigatorio dica="Aparece na capa da proposta e no objeto do contrato."><input className={CAMPO} value={titulo} onChange={e => setTitulo(e.target.value)} /></Campo>
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo="Valor" obrigatorio><CampoDinheiro nativo className={CAMPO} value={valor} onChange={v => mudarValor(v)} /></Campo>
            <Campo rotulo="Prazo (dias)"><input className={CAMPO} inputMode="numeric" value={prazoDias} onChange={e => setPrazoDias(e.target.value.replace(/\D/g, ''))} /></Campo>
          </div>
          {!calcAberto && (
            <div><Botao pequeno onClick={() => setCalcAberto(true)}><Calculator className="w-4 h-4" /> Calcular pelo custo</Botao></div>
          )}
        </BlocoPainel>

        <BlocoPainel titulo="Serviços incluídos" descricao="Já vêm marcados os mais comuns deste tipo de serviço. Deixe só o que você combinou.">
          {GRUPOS.map(g => (
            <fieldset key={g} className="flex flex-col gap-1.5">
              <legend className="text-[13px] font-semibold text-muted-foreground mb-1">{g}</legend>
              {ETAPAS_PADRAO.filter(e => e.grupo === g).map(e => (
                <label key={e.id} className="flex items-start gap-2.5 text-[14px] cursor-pointer min-h-8">
                  <input type="checkbox" className="w-4 h-4 mt-0.5 accent-action" checked={etapas.includes(e.id)} onChange={ev => { const marcado = ev.target.checked; setEtapas(a => (marcado ? [...a, e.id] : a.filter(x => x !== e.id))); }} />
                  <span>{e.nome}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <Campo rotulo="Outros serviços" dica="Um por linha."><textarea className={`${CAMPO} min-h-[72px] py-2`} value={outros} onChange={e => setOutros(e.target.value)} /></Campo>
          <label className="flex items-center gap-2.5 text-[14px] cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-action" checked={protocolos.art} onChange={e => setProtocolos(p => ({ ...p, art: e.target.checked }))} /> A taxa da ART/RRT está incluída no valor
          </label>
        </BlocoPainel>

        {calcAberto && calculo && (
          <BlocoPainel titulo="Calcular pelo custo" descricao={`Horas de cada serviço × o custo/hora do escritório (${formatBRL(calculo.custoHora)}), mais margem, impostos e comissão. Uma visita conta 8 horas.`}>
            {etapasMarcadas.length === 0 ? (
              <p className="text-[14px] text-muted-foreground">Marque os serviços incluídos para calcular.</p>
            ) : (
              <div className="flex flex-col">
                <div className="grid grid-cols-[1fr_72px_72px] gap-2 text-[13px] font-semibold text-muted-foreground pb-1.5">
                  <span>Serviço</span><span>Visitas</span><span>Horas</span>
                </div>
                {etapasMarcadas.map(e => (
                  <div key={e.id} className="grid grid-cols-[1fr_72px_72px] gap-2 items-center py-1.5 border-t border-divider">
                    <span className="text-[14px] min-w-0">{e.nome}</span>
                    <input aria-label={`Visitas: ${e.nome}`} className={`${CAMPO} min-h-10 px-2.5`} inputMode="numeric" value={String(tempos[e.id]?.v ?? 0)} onChange={ev => mudarTempo(e.id, 'v', ev.target.value)} />
                    <input aria-label={`Horas: ${e.nome}`} className={`${CAMPO} min-h-10 px-2.5`} inputMode="decimal" value={String(tempos[e.id]?.h ?? 0)} onChange={ev => mudarTempo(e.id, 'h', ev.target.value)} />
                  </div>
                ))}
              </div>
            )}
            <label className="flex items-center gap-2.5 text-[14px] cursor-pointer">
              <input type="checkbox" className="w-4 h-4 accent-action" checked={protocolos.assinatura} onChange={e => setProtocolos(p => ({ ...p, assinatura: e.target.checked }))} /> Somar assinatura técnica ({formatBRL(config.custosProtocolo.assinatura)})
            </label>
            <div className="grid grid-cols-3 gap-3">
              <Campo rotulo="Margem (%)"><input className={CAMPO} inputMode="decimal" value={percentuais.lucro} onChange={e => setPercentuais(p => ({ ...p, lucro: e.target.value }))} /></Campo>
              <Campo rotulo="Impostos (%)"><input className={CAMPO} inputMode="decimal" value={percentuais.impostos} onChange={e => setPercentuais(p => ({ ...p, impostos: e.target.value }))} /></Campo>
              <Campo rotulo="Comissão (%)"><input className={CAMPO} inputMode="decimal" value={percentuais.comissao} onChange={e => setPercentuais(p => ({ ...p, comissao: e.target.value }))} /></Campo>
            </div>
            <div className="rounded-[10px] bg-muted px-4 py-3 flex flex-col gap-1 text-[14px]">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Custo técnico ({calculo.horas.toLocaleString('pt-BR')} h)</span><span className="font-mono-hbs">{formatBRL(calculo.custoTecnico)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Protocolos</span><span className="font-mono-hbs">{formatBRL(calculo.custoProtocolos)}</span></div>
              <div className="flex justify-between gap-3 pt-1.5 mt-0.5 border-t border-divider font-semibold"><span>Valor sugerido</span><span className="font-mono-hbs">{formatBRL(calculo.precoVenda)}</span></div>
              {preco > 0 && Math.abs(preco - calculo.precoVenda) > 0.005 && (
                <div className="flex justify-between gap-3 text-[13px] text-muted-foreground"><span>Com o valor de {formatBRL(preco)}, sobra de margem</span><span className="font-mono-hbs">{(preco > 0 ? ((preco - calculo.custoTotal) / preco) * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span></div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {calculo.precoVenda > 0 && Math.abs(preco - calculo.precoVenda) > 0.005 && (
                <Botao pequeno variante="primario" onClick={() => mudarValor(paraTexto(calculo.precoVenda))}>Usar {formatBRL(calculo.precoVenda)} como valor</Botao>
              )}
              <Botao pequeno onClick={() => setCalcAberto(false)}>Fechar o cálculo</Botao>
            </div>
          </BlocoPainel>
        )}

        <BlocoPainel titulo="Pagamento" descricao="As parcelas precisam somar o valor da proposta.">
          <ParcelasEditor linhas={parcelas} onChange={setParcelas} total={preco} />
          {cobrancaDiferente && (
            <p className="rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3.5 py-3 text-[13.5px]">
              Este trabalho já tem {cobrancas.length === 1 ? 'uma cobrança lançada' : `${cobrancas.length} cobranças lançadas`}, com valores ou datas diferentes. Elas não mudam por aqui: ajuste depois em Valores e pagamentos.
            </p>
          )}
          <label className="flex items-center gap-2.5 text-[14px] cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-action" checked={temParceiro} onChange={e => { setTemParceiro(e.target.checked); if (e.target.checked && !notaParceiro) setNotaParceiro(NOTA_PARCEIRO_SUGERIDA); }} />
            O valor inclui honorários de um parceiro (ex.: despachante)
          </label>
          {temParceiro && (
            <Campo rotulo="Texto sobre o parceiro" dica="Aparece na proposta impressa, perto das condições de pagamento. É só uma sugestão: edite à vontade.">
              <textarea className={`${CAMPO} min-h-[110px] py-2 text-[14px]`} value={notaParceiro} onChange={e => setNotaParceiro(e.target.value)} />
            </Campo>
          )}
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}
