import { useEffect, useState } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Client, Contrato, EstadoCivil, RequerenteAdicional } from '@/lib/types';
import { getClients, getProcesses, getPropostas, getTransactions, updateContrato, updateProcess, registrarEvento } from '@/lib/storage';
import { cobrancasAParte, impedimentoDasParcelas, sincronizarParcelas } from '@/lib/comercial/fluxo';
import { lerValor } from '@/lib/novoServico';
import { CAMPO } from '@/components/hbs/SideDrawer';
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
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar contrato {contrato.codigo}</DialogTitle></DialogHeader>

        <div className="space-y-4">
          <label className="flex flex-col gap-1.5 sm:max-w-[220px]">
            <span className="text-[14px] font-semibold">Valor do contrato</span>
            <CampoDinheiro nativo className={CAMPO} value={valor} onChange={v => mudarValor(v)} />
          </label>
          <ParcelasEditor linhas={linhas} onChange={setLinhas} total={total} trocarForma={!temRecebida} />
          {contrato.trabalhoId && (
            <p className="text-[13px] text-muted-foreground">
              {cobrancasAParte(contrato)
                ? 'Este trabalho tem cobranças criadas à parte. Elas não mudam por aqui: ajuste em Valores e pagamentos.'
                : 'As cobranças no Financeiro acompanham: mudam de valor e data, e são criadas ou retiradas junto com as parcelas.'}
            </p>
          )}
        </div>

        <div className="space-y-2.5 pt-3 border-t border-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <Label>Outros contratantes</Label>
              <p className="text-[12.5px] text-muted-foreground mt-0.5">Mais de uma pessoa assina este contrato? Todas entram no texto e respondem solidariamente. Cobrança e financeiro continuam em {principal?.nome || 'o cliente principal'}.</p>
            </div>
            <button type="button" onClick={() => setAdicionais(prev => [...prev, { nome: '' }])} className="text-[12.5px] font-medium text-accent flex items-center gap-1 flex-none">
              <Plus className="w-3.5 h-3.5" /> Pessoa
            </button>
          </div>

          {donosSugeridos.length > 0 && (
            <div className="rounded-lg bg-surface-2 p-3 space-y-2 text-[13px]">
              <p>{juntarNomes(donosSugeridos.map(d => d.nome))} também {donosSugeridos.length > 1 ? 'são donos' : 'consta como dono(a)'} do imóvel. Inclua só quem contrata e responde pelo pagamento.</p>
              <div className="flex flex-wrap gap-2">
                {donosSugeridos.map(d => (
                  <Button key={d.cpf || d.nome} type="button" variant="outline" size="sm" onClick={() => setAdicionais(prev => [...prev, donoComoContratante(d)])}>
                    <Plus className="w-3.5 h-3.5 mr-1" /> Incluir {d.nome}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {clientesDisponiveis.length > 0 && (
            <Select value={clienteParaAdicionar} onValueChange={adicionarClienteCadastrado}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Adicionar um cliente já cadastrado…" /></SelectTrigger>
              <SelectContent>{clientesDisponiveis.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
            </Select>
          )}

          {adicionais.map((a, i) => (
            <div key={i} className="rounded-lg border border-3 bg-surface-2 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[12.5px] uppercase tracking-[.07em] text-mute-2">Contratante {i + 2}</div>
                <button type="button" onClick={() => setAdicionais(prev => prev.filter((_, idx) => idx !== i))} className="text-mute-3 hover:text-destructive transition-colors" title="Remover">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid gap-2" style={{ gridTemplateColumns: '2fr 1fr' }}>
                <Input value={a.nome} onChange={e => updateAdicional(i, { nome: e.target.value })} placeholder="Nome completo" className="h-8 text-xs" />
                <Input value={a.documento || ''} onChange={e => updateAdicional(i, { documento: e.target.value })} placeholder="CPF/CNPJ" className="h-8 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input value={a.nacionalidade || ''} onChange={e => updateAdicional(i, { nacionalidade: e.target.value })} placeholder="Nacionalidade (ex.: brasileiro)" className="h-8 text-xs" />
                <Input value={a.rg || ''} onChange={e => updateAdicional(i, { rg: e.target.value })} placeholder="RG (opcional)" className="h-8 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Select value={a.estadoCivil || ''} onValueChange={v => updateAdicional(i, { estadoCivil: v as EstadoCivil })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Estado civil" /></SelectTrigger>
                  <SelectContent>{ESTADOS_CIVIS.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
                </Select>
                <Input value={a.profissao || ''} onChange={e => updateAdicional(i, { profissao: e.target.value })} placeholder="Profissão" className="h-8 text-xs" />
              </div>
              {precisaQualificarConjuge(a.estadoCivil) && (
                <Input value={a.conjugeNome || ''} onChange={e => updateAdicional(i, { conjugeNome: e.target.value })} placeholder="Nome do cônjuge" className="h-8 text-xs" />
              )}
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
