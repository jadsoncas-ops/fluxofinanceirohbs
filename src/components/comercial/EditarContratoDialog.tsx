import { useEffect, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Botao } from '@/components/hbs/Botao';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Client, Contrato, EstadoCivil, RequerenteAdicional } from '@/lib/types';
import { getClients, getProcesses, getPropostas, getTransactions, updateContrato, updateProcess, registrarEvento } from '@/lib/storage';
import { cobrancasAParte, impedimentoDasParcelas, sincronizarParcelas } from '@/lib/comercial/fluxo';
import { lerValor } from '@/lib/novoServico';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { faltaNasParcelas, linhaDaParcela, parcelaDaLinha, ParcelasEditor, redividir, type LinhaParcela } from './ParcelasEditor';
import { donosForaDoContrato } from '@/lib/clientes/proprietarios';
import { donoComoContratante, juntarNomes, mesmoDono } from '@/lib/producao/proprietarios';
import { precisaQualificarConjuge } from '@/lib/producao/documentoShared';
import { formatBRL } from '@/lib/comercial/precificacao';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

/** Foto da qualificação de um cliente cadastrado, para entrar como contratante adicional. */
function contratanteDoCliente(c: Client): RequerenteAdicional {
  const e = c.endereco;
  return {
    nome: c.nome,
    nacionalidade: c.qualificacao?.nacionalidade,
    rg: c.qualificacao?.rg,
    documento: c.documento || undefined,
    estadoCivil: c.qualificacao?.estadoCivil,
    profissao: c.qualificacao?.profissao,
    conjugeNome: c.qualificacao?.conjuge?.nome,
    endereco: e ? [e.rua, e.numero, e.bairro, e.cidade, e.estado].filter(Boolean).join(', ') || undefined : undefined,
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  contrato: Contrato | null;
}

/** Edita valor, forma de pagamento e contratantes de um contrato já gerado. O Contrato é o número
 *  "oficial": as cobranças ligadas às parcelas mudam junto no Financeiro (ver sincronizarParcelas) e,
 *  se há trabalho, o valorContrato dele também, que é o usado nos cálculos de lucro. */
export function EditarContratoDialog({ open, onClose, onSaved, contrato }: Props) {
  const [valor, setValor] = useState('');
  const [linhas, setLinhas] = useState<LinhaParcela[]>([]);
  const [adicionais, setAdicionais] = useState<RequerenteAdicional[]>([]);
  const [clienteParaAdicionar, setClienteParaAdicionar] = useState('');

  useEffect(() => {
    if (!open || !contrato) return;
    // Sem trabalho ainda, as condições são as da proposta, se fecham com o valor do contrato.
    const daProposta = getPropostas().find(p => p.id === contrato.propostaId)?.parcelasPagamento || [];
    const fecha = Math.abs(daProposta.reduce((s, p) => s + p.valor, 0) - contrato.valor) < 0.01;
    setValor(contrato.valor.toFixed(2).replace('.', ','));
    setLinhas(contrato.parcelas.length ? contrato.parcelas.map(linhaDaParcela) : (fecha ? daProposta : [{ descricao: 'Pagamento único', valor: contrato.valor }]).map(linhaDaParcela));
    setAdicionais((contrato.contratantesAdicionais || []).map(a => ({ ...a })));
    setClienteParaAdicionar('');
    // Só ao abrir: dado que chega do banco não apaga o que está sendo digitado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contrato?.id]);

  if (!contrato) return null;

  const total = lerValor(valor);
  const ligadas = new Set(contrato.parcelas.map(p => p.transactionId).filter(Boolean));
  const temRecebida = getTransactions().some(t => ligadas.has(t.id) && t.status !== 'Pendente');

  function mudarValor(texto: string) {
    setValor(texto);
    if (!temRecebida) setLinhas(ls => redividir(ls, total, lerValor(texto)));
  }

  const clientes = getClients();
  const principal = clientes.find(c => c.id === contrato.clienteId);
  const donosSugeridos = donosForaDoContrato(contrato).filter(d => !adicionais.some(a => mesmoDono({ nome: a.nome, cpf: a.documento }, d)));
  const jaNoContrato = new Set([contrato.clienteId, ...adicionais.map(a => clientes.find(c => c.nome === a.nome && (c.documento || undefined) === a.documento)?.id).filter(Boolean) as string[]]);
  const clientesDisponiveis = clientes.filter(c => !jaNoContrato.has(c.id));

  function updateAdicional(i: number, patch: Partial<RequerenteAdicional>) {
    setAdicionais(prev => prev.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  }

  function adicionarClienteCadastrado(id: string) {
    const c = clientes.find(x => x.id === id);
    if (!c) return;
    setAdicionais(prev => [...prev, contratanteDoCliente(c)]);
    setClienteParaAdicionar('');
  }

  function handleSave() {
    // Linha sem nome é só rascunho esquecido; quem entra no contrato precisa de CPF/CNPJ.
    const finais = adicionais.filter(a => a.nome.trim());
    const semDocumento = finais.find(a => !a.documento?.trim());
    if (semDocumento) { toast.error(`Informe o CPF/CNPJ de ${semDocumento.nome.trim()}.`); return; }
    const contratantesMudaram = JSON.stringify(finais) !== JSON.stringify(contrato.contratantesAdicionais || []);
    // Sem contratantes adicionais (e sem ter tido antes) fica undefined: o contrato grava como sempre gravou.
    const contratantesAdicionais = finais.length > 0 ? finais : (contrato.contratantesAdicionais?.length ? [] : undefined);

    const novoValor = total;
    if (!(novoValor > 0)) { toast.error('O valor do contrato precisa ser maior que zero.'); return; }
    const novas = linhas.map(l => ({ ...parcelaDaLinha(l), id: l.id || crypto.randomUUID(), ...(l.transactionId ? { transactionId: l.transactionId } : {}) }));
    if (novas.some(p => !p.descricao || !(p.valor > 0))) { toast.error('Preencha a descrição e o valor de cada parcela.'); return; }
    if (contrato.trabalhoId && novas.some(p => !p.vencimento)) { toast.error('Informe a data de cada parcela. Nas que vencem por etapa, ela é só uma previsão.'); return; }
    if (faltaNasParcelas(linhas, novoValor) !== 0) { toast.error('As parcelas precisam somar o valor do contrato.'); return; }
    const impedimento = impedimentoDasParcelas(contrato, novas);
    if (impedimento) { toast.error(impedimento); return; }
    const parcelas = sincronizarParcelas(contrato, novas);

    updateContrato({ ...contrato, valor: novoValor, parcelas, contratantesAdicionais, updatedAt: Date.now() });

    if (contrato.trabalhoId) {
      const trabalho = getProcesses().find(p => p.id === contrato.trabalhoId);
      if (trabalho) updateProcess({ ...trabalho, valorContrato: novoValor, updatedAt: Date.now() });
    }

    registrarEvento({
      modulo: 'Comercial',
      texto: `Contrato ${contrato.codigo} editado — novo valor ${formatBRL(novoValor)}${contratantesMudaram ? ` · ${finais.length ? `${finais.length + 1} contratantes` : 'contratante único'}` : ''}`,
      clienteId: contrato.clienteId,
      contratoId: contrato.id,
      trabalhoId: contrato.trabalhoId || undefined,
    });

    toast.success('Contrato atualizado.');
    onSaved();
    onClose();
  }

  return (
    <SideDrawer open={open} onClose={onClose} rotulo="Contrato" titulo={`Editar contrato ${contrato.codigo}`} descricao="Valor, forma de pagamento e quem assina." largura={720}
      rodape={<><Botao onClick={onClose}>Cancelar</Botao><Botao variante="primario" onClick={handleSave}>Salvar contrato</Botao></>}>
      <div className="flex flex-col gap-5">
        <BlocoPainel titulo="Valor e parcelas">
          <div className="flex flex-col gap-4">
            <Campo rotulo="Valor do contrato">
              <CampoDinheiro nativo className={cn(CAMPO, 'sm:max-w-[240px]')} value={valor} onChange={v => mudarValor(v)} />
            </Campo>
            <ParcelasEditor linhas={linhas} onChange={setLinhas} total={total} trocarForma={!temRecebida} />
            {contrato.trabalhoId && (
              <p className="text-[13.5px] text-muted-foreground">
                {cobrancasAParte(contrato)
                  ? 'Este trabalho tem cobranças criadas à parte. Elas não mudam por aqui: ajuste em Valores e pagamentos.'
                  : 'As cobranças no Financeiro acompanham: mudam de valor e data, e são criadas ou retiradas junto com as parcelas.'}
              </p>
            )}
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Outros contratantes">
          <div className="flex flex-col gap-3">
            <p className="text-[13.5px] text-muted-foreground">Mais de uma pessoa assina este contrato? Todas entram no texto e respondem juntas. Cobrança e financeiro continuam em {principal?.nome || 'o cliente principal'}.</p>

            {donosSugeridos.length > 0 && (
              <div className="rounded-lg bg-surface-2 p-3 flex flex-col gap-2 text-[14px]">
                <p>{juntarNomes(donosSugeridos.map(d => d.nome))} também {donosSugeridos.length > 1 ? 'são donos' : 'consta como dono(a)'} do imóvel. Inclua só quem contrata e responde pelo pagamento.</p>
                <div className="flex flex-wrap gap-2">
                  {donosSugeridos.map(d => (
                    <Botao key={d.cpf || d.nome} pequeno onClick={() => setAdicionais(prev => [...prev, donoComoContratante(d)])}>
                      <Plus className="w-4 h-4" /> Incluir {d.nome}
                    </Botao>
                  ))}
                </div>
              </div>
            )}

            {adicionais.map((a, i) => (
              <div key={i} className="rounded-lg border border-3 bg-surface-2 p-3 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="text-[14px] font-semibold">Contratante {i + 2}</div>
                  <Botao pequeno variante="claro" onClick={() => setAdicionais(prev => prev.filter((_, idx) => idx !== i))} aria-label={`Tirar contratante ${i + 2}`}>
                    <Trash2 className="w-4 h-4" /> Tirar
                  </Botao>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-3">
                  <Campo rotulo="Nome completo"><input value={a.nome} onChange={e => updateAdicional(i, { nome: e.target.value })} className={CAMPO} /></Campo>
                  <Campo rotulo="CPF ou CNPJ"><input value={a.documento || ''} onChange={e => updateAdicional(i, { documento: e.target.value })} inputMode="numeric" className={CAMPO} /></Campo>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Campo rotulo="Nacionalidade"><input value={a.nacionalidade || ''} onChange={e => updateAdicional(i, { nacionalidade: e.target.value })} placeholder="Ex.: brasileiro" className={CAMPO} /></Campo>
                  <Campo rotulo="RG" dica="Opcional."><input value={a.rg || ''} onChange={e => updateAdicional(i, { rg: e.target.value })} className={CAMPO} /></Campo>
                  <Campo rotulo="Estado civil">
                    <select value={a.estadoCivil || ''} onChange={e => updateAdicional(i, { estadoCivil: (e.target.value || undefined) as EstadoCivil | undefined })} className={CAMPO}>
                      <option value="">Escolha</option>
                      {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
                    </select>
                  </Campo>
                  <Campo rotulo="Profissão"><input value={a.profissao || ''} onChange={e => updateAdicional(i, { profissao: e.target.value })} className={CAMPO} /></Campo>
                </div>
                {precisaQualificarConjuge(a.estadoCivil) && (
                  <Campo rotulo="Nome do cônjuge"><input value={a.conjugeNome || ''} onChange={e => updateAdicional(i, { conjugeNome: e.target.value })} className={CAMPO} /></Campo>
                )}
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <Botao pequeno onClick={() => setAdicionais(prev => [...prev, { nome: '' }])}><Plus className="w-4 h-4" /> Outra pessoa</Botao>
              {clientesDisponiveis.length > 0 && (
                <select value={clienteParaAdicionar} onChange={e => adicionarClienteCadastrado(e.target.value)} aria-label="Adicionar um cliente já cadastrado" className={cn(CAMPO, 'w-auto flex-[1_1_240px]')}>
                  <option value="">Ou escolha um cliente já cadastrado…</option>
                  {clientesDisponiveis.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              )}
            </div>
          </div>
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}
