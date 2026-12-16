import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { addProposta, getNextPropostaCodigo, getProcesses, getTransactions, registrarEvento, updateProposta } from '@/lib/storage';
import { ETAPAS_PADRAO, GRUPOS, formatBRL } from '@/lib/comercial/precificacao';
import { cobrancasBatem, cobrancasDoTrabalho, escopoSugerido, lerItens, montarItens, parcelasIniciais } from '@/lib/comercial/propostaDoTrabalho';
import { dividirParcelas, hojeIso, lerValor } from '@/lib/novoServico';
import type { Process, Proposta } from '@/lib/types';

interface LinhaParcela { descricao: string; valor: string; vencimento: string }

const paraTexto = (v: number) => (v > 0 ? v.toFixed(2).replace('.', ',') : '');

/** Monta (ou edita) a proposta de um trabalho que já existe, com o valor combinado com o cliente. */
export function PropostaDoTrabalhoPainel({ open, onClose, onSaved, trabalho, proposta }: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Obrigatório para criar; na edição vem da própria proposta. */
  trabalho?: Process | null;
  proposta?: Proposta | null;
}) {
  const [titulo, setTitulo] = useState('');
  const [etapas, setEtapas] = useState<string[]>([]);
  const [outros, setOutros] = useState('');
  const [valor, setValor] = useState('');
  const [prazoDias, setPrazoDias] = useState('15');
  const [incluiArt, setIncluiArt] = useState(false);
  const [parcelas, setParcelas] = useState<LinhaParcela[]>([]);

  const trabalhoId = trabalho?.id || proposta?.trabalhoId || '';
  const cobrancas = useMemo(() => (open && trabalhoId ? cobrancasDoTrabalho(getTransactions(), trabalhoId) : []), [open, trabalhoId]);

  // Só ao abrir: um dado que chega do banco com o painel aberto não apaga o que está sendo digitado.
  useEffect(() => {
    if (!open) return;
    const t = trabalho || getProcesses().find(p => p.id === trabalhoId);
    const servico = t?.tipoTrabalho || t?.objeto || '';
    const escopo = proposta ? lerItens(proposta.itens) : escopoSugerido(servico);
    const preco = proposta?.resultado.precoVenda ?? t?.valorContrato ?? 0;
    const condicoes = proposta?.parcelasPagamento?.length ? proposta.parcelasPagamento : parcelasIniciais(cobrancas, preco, hojeIso());
    setTitulo(proposta?.titulo || servico);
    setEtapas(escopo.etapas);
    setOutros(escopo.outros.join('\n'));
    setValor(paraTexto(preco));
    setPrazoDias(String(proposta?.prazoDias ?? 15));
    setIncluiArt(!!proposta?.custosProtocolo?.art);
    setParcelas(condicoes.map(p => ({ descricao: p.descricao, valor: paraTexto(p.valor), vencimento: p.vencimento || hojeIso() })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, proposta?.id, trabalhoId]);

  const preco = lerValor(valor);
  const condicoes = parcelas.map(p => ({ descricao: p.descricao.trim(), valor: lerValor(p.valor), vencimento: p.vencimento }));
  const soma = condicoes.reduce((s, p) => s + p.valor, 0);
  const diferenca = Math.round((preco - soma) * 100) / 100;
  const cobrancaDiferente = cobrancas.length > 0 && diferenca === 0 && !cobrancasBatem(condicoes, cobrancas);

  function mudarValor(texto: string) {
    setValor(texto);
    // Com uma parcela só, ela é sempre o valor todo.
    setParcelas(ps => (ps.length === 1 ? [{ ...ps[0], valor: paraTexto(lerValor(texto)) }] : ps));
  }

  function mudarParcela(i: number, parte: Partial<LinhaParcela>) {
    setParcelas(ps => ps.map((p, idx) => (idx === i ? { ...p, ...parte } : p)));
  }

  function dividir(n: number) {
    const base = parcelas[0]?.vencimento || hojeIso();
    setParcelas(dividirParcelas(preco, n, base).map((p, i) => ({
      descricao: n === 1 ? 'Pagamento único' : `Parcela ${i + 1} de ${n}`, valor: paraTexto(p.valor), vencimento: p.data,
    })));
  }

  function salvar() {
    const itens = montarItens(etapas, outros.split('\n'));
    if (!titulo.trim()) { toast.error('Informe o serviço da proposta.'); return; }
    if (itens.length === 0) { toast.error('Marque ou escreva ao menos um serviço incluído.'); return; }
    if (!(preco > 0)) { toast.error('Informe o valor combinado.'); return; }
    if (condicoes.some(p => !p.descricao || !(p.valor > 0) || !p.vencimento)) { toast.error('Preencha descrição, valor e vencimento de cada parcela.'); return; }
    if (diferenca !== 0) { toast.error(`As parcelas somam ${formatBRL(soma)}, mas a proposta é de ${formatBRL(preco)}.`); return; }

    const campos = {
      titulo: titulo.trim(), itens,
      custosProtocolo: { art: incluiArt, assinatura: false },
      resultado: { custoTecnico: 0, custoProtocolos: 0, custoTotal: 0, lucro: 0, imposto: 0, comissao: 0, precoVenda: preco, margem: 0, valorFechado: true },
      prazoDias: Math.max(1, Math.round(Number(prazoDias)) || 15),
      parcelasPagamento: condicoes,
    };
    if (proposta) {
      updateProposta({ ...proposta, ...campos });
      toast.success(`Proposta ${proposta.codigo} atualizada.`);
    } else if (trabalho) {
      const agora = Date.now();
      const nova: Proposta = {
        id: crypto.randomUUID(), codigo: getNextPropostaCodigo(), clienteId: trabalho.clienteId, trabalhoId: trabalho.id,
        custoHoraBase: 0, lucroPercent: 0, impostosPercent: 0, comissaoPercent: 0,
        ...campos, status: 'Rascunho', origem: 'manual', createdAt: agora, updatedAt: agora,
      };
      addProposta(nova);
      registrarEvento({ modulo: 'Comercial', texto: `Proposta ${nova.codigo} criada — ${formatBRL(preco)}`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id, propostaId: nova.id });
      toast.success(`Proposta ${nova.codigo} criada.`);
    }
    onSaved();
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Proposta e contrato"
      titulo={proposta ? `Editar proposta ${proposta.codigo}` : 'Gerar proposta'}
      descricao="O valor é o que você combinou com o cliente. Quando ele aprovar, a proposta vira contrato."
      rodape={<>
        <Botao onClick={onClose}>Cancelar</Botao>
        <Botao variante="primario" onClick={salvar}><Check className="w-4 h-4" /> {proposta ? 'Salvar proposta' : 'Criar proposta'}</Botao>
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        <BlocoPainel titulo="Serviço e valor">
          <Campo rotulo="Serviço" obrigatorio dica="Aparece na capa da proposta e no objeto do contrato."><input className={CAMPO} value={titulo} onChange={e => setTitulo(e.target.value)} /></Campo>
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo="Valor combinado" obrigatorio><input className={CAMPO} inputMode="decimal" value={valor} onChange={e => mudarValor(e.target.value)} placeholder="0,00" /></Campo>
            <Campo rotulo="Prazo (dias)"><input className={CAMPO} type="number" min={1} value={prazoDias} onChange={e => setPrazoDias(e.target.value)} /></Campo>
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Pagamento" descricao="As parcelas precisam somar o valor combinado.">
          {parcelas.map((p, i) => (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_120px_160px_36px] gap-2 items-center">
              <input aria-label={`Descrição da parcela ${i + 1}`} className={CAMPO} value={p.descricao} onChange={e => mudarParcela(i, { descricao: e.target.value })} placeholder="Ex.: Entrada" />
              <input aria-label={`Valor da parcela ${i + 1}`} className={CAMPO} inputMode="decimal" value={p.valor} onChange={e => mudarParcela(i, { valor: e.target.value })} placeholder="0,00" />
              <input aria-label={`Vencimento da parcela ${i + 1}`} className={CAMPO} type="date" value={p.vencimento} onChange={e => mudarParcela(i, { vencimento: e.target.value })} />
              <button type="button" disabled={parcelas.length === 1} onClick={() => setParcelas(ps => ps.filter((_, idx) => idx !== i))} aria-label={`Remover parcela ${i + 1}`} className="w-9 h-9 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg disabled:opacity-30 disabled:pointer-events-none">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Botao pequeno onClick={() => setParcelas(ps => [...ps, { descricao: `Parcela ${ps.length + 1}`, valor: paraTexto(Math.max(0, diferenca)), vencimento: ps[ps.length - 1]?.vencimento || hojeIso() }])}><Plus className="w-4 h-4" /> Parcela</Botao>
            {preco > 0 && [1, 2, 3].map(n => <Botao key={n} pequeno onClick={() => dividir(n)}>{n === 1 ? 'À vista' : `${n}x iguais`}</Botao>)}
          </div>
          {diferenca !== 0 && <p role="alert" className="text-[13px] text-tone-red-fg">As parcelas somam {formatBRL(soma)}: {diferenca > 0 ? `faltam ${formatBRL(diferenca)}` : `sobram ${formatBRL(-diferenca)}`}.</p>}
          {cobrancaDiferente && (
            <p className="rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3.5 py-3 text-[13.5px]">
              Este trabalho já tem {cobrancas.length === 1 ? 'uma cobrança lançada' : `${cobrancas.length} cobranças lançadas`}, com valores ou datas diferentes. Elas não mudam por aqui: ajuste depois em Valores e pagamentos.
            </p>
          )}
        </BlocoPainel>

        <BlocoPainel titulo="Serviços incluídos" descricao="Já vêm marcados os mais comuns deste tipo de trabalho. Deixe só o que você combinou.">
          {GRUPOS.map(g => (
            <fieldset key={g} className="flex flex-col gap-1.5">
              <legend className="text-[13px] font-semibold text-muted-foreground mb-1">{g}</legend>
              {ETAPAS_PADRAO.filter(e => e.grupo === g).map(e => (
                <label key={e.id} className="flex items-start gap-2.5 text-[14px] cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 mt-0.5 accent-action" checked={etapas.includes(e.id)} onChange={ev => { const marcado = ev.target.checked; setEtapas(a => (marcado ? [...a, e.id] : a.filter(x => x !== e.id))); }} />
                  <span>{e.nome}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <Campo rotulo="Outros serviços" dica="Um por linha."><textarea className={`${CAMPO} min-h-[72px] py-2`} value={outros} onChange={e => setOutros(e.target.value)} /></Campo>
          <label className="flex items-center gap-2.5 text-[14px] cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-action" checked={incluiArt} onChange={e => setIncluiArt(e.target.checked)} /> A taxa da ART/RRT está incluída no valor
          </label>
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}
