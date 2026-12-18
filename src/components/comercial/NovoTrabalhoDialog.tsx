import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Contrato, Proposta } from '@/lib/types';
import { criarTrabalhoDoContrato, ParcelaInput } from '@/lib/comercial/fluxo';
import { getClients } from '@/lib/storage';
import { outrosDonos } from '@/lib/clientes/proprietarios';
import { clienteComoDono, donosParaOTrabalho } from '@/lib/producao/proprietarios';
import { nomesDeServicos } from '@/lib/trabalhos/tiposServico';


function enderecoDoCliente(clienteId: string | undefined): string {
  const cliente = clienteId ? getClients().find(c => c.id === clienteId) : undefined;
  if (!cliente?.endereco) return '';
  return [cliente.endereco.rua, cliente.endereco.numero, cliente.endereco.bairro, cliente.endereco.cidade, cliente.endereco.estado]
    .filter(Boolean).join(', ');
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (trabalhoId: string) => void;
  contrato: Contrato | null;
  proposta: Proposta | null;
}

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function NovoTrabalhoDialog({ open, onClose, onCreated, contrato, proposta }: Props) {
  const TIPOS_TRABALHO = nomesDeServicos();
  const [tipoTrabalho, setTipoTrabalho] = useState(TIPOS_TRABALHO[0]);
  const [endereco, setEndereco] = useState('');
  const [prazo, setPrazo] = useState(todayPlus(30));
  const [parcelas, setParcelas] = useState<ParcelaInput[]>([]);
  const [usarEnderecoCliente, setUsarEnderecoCliente] = useState(false);

  const [fora, setFora] = useState<number[]>([]);
  const cliente = getClients().find(c => c.id === contrato?.clienteId);
  const outros = outrosDonos(cliente);
  const donos = cliente ? [clienteComoDono(cliente), ...outros] : [];
  const escolhidos = donos.filter((_, i) => !fora.includes(i));

  const enderecoCliente = enderecoDoCliente(proposta?.clienteId);

  useEffect(() => {
    if (usarEnderecoCliente && enderecoCliente) setEndereco(enderecoCliente);
  }, [usarEnderecoCliente, enderecoCliente]);

  // A proposta já vem com as parcelas que o cliente negociou (descrição + valor,
  // sem data — isso só se define na hora de virar trabalho). Antes o usuário tinha
  // que redigitar tudo aqui do zero; agora só ajusta as datas se precisar.
  useEffect(() => {
    if (!open) return;
    const condicoes = contrato?.parcelas.length ? contrato.parcelas : proposta?.parcelasPagamento ?? [];
    if (condicoes.length > 0) {
      setParcelas(condicoes.map((p, i) => ({ descricao: p.descricao, valor: p.valor, vencimento: p.vencimento || todayPlus(30 * (i + 1)), ...(p.marco ? { marco: true } : {}) })));
    } else {
      setParcelas([]);
    }
    setFora([]);
    setEndereco('');
    setUsarEnderecoCliente(false);
  }, [open, proposta, contrato]);

  if (!contrato || !proposta) return null;

  const totalParcelas = parcelas.reduce((s, p) => s + p.valor, 0);
  const diferenca = Math.round((contrato.valor - totalParcelas) * 100) / 100;

  function addParcela() {
    const n = parcelas.length + 1;
    setParcelas(prev => [...prev, { descricao: n === 1 ? 'Entrada' : `Parcela ${n}`, valor: 0, vencimento: todayPlus(30 * n) }]);
  }

  function updateParcela(i: number, patch: Partial<ParcelaInput>) {
    setParcelas(prev => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  }

  function removeParcela(i: number) {
    setParcelas(prev => prev.filter((_, idx) => idx !== i));
  }

  function preencherIgualmente() {
    if (parcelas.length === 0) return;
    const cada = Math.round((contrato.valor / parcelas.length) * 100) / 100;
    setParcelas(prev => prev.map((p, i) => ({ ...p, valor: i === prev.length - 1 ? Math.round((contrato.valor - cada * (prev.length - 1)) * 100) / 100 : cada })));
  }

  function handleCreate() {
    if (donos.length > 0 && escolhidos.length === 0) { toast.error('Marque pelo menos um dono do imóvel.'); return; }
    if (parcelas.length === 0) {
      toast.error('Defina ao menos uma parcela (pode ser o valor cheio à vista).');
      return;
    }
    if (Math.abs(diferenca) > 0.01) {
      toast.error(`As parcelas somam R$ ${totalParcelas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, mas o contrato é de R$ ${contrato.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`);
      return;
    }
    const trabalho = criarTrabalhoDoContrato(contrato.id, proposta, { tipoTrabalho, endereco: endereco || undefined, prazo, parcelas, proprietarios: cliente ? donosParaOTrabalho(escolhidos, cliente) : undefined });
    toast.success(`Trabalho "${trabalho.objeto}" criado.`);
    onCreated(trabalho.id);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Criar trabalho a partir do contrato {contrato.codigo}</DialogTitle></DialogHeader>

        <div className="space-y-4 py-1">
          <div className="rounded-lg bg-surface-2 border border-3 p-3 text-[12.5px]">
            <div className="font-medium">{proposta.titulo}</div>
            <div className="text-mute-2 mt-0.5">Valor do contrato: <span className="font-mono-hbs">R$ {contrato.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Tipo do trabalho</Label>
              <Select value={tipoTrabalho} onValueChange={setTipoTrabalho}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_TRABALHO.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prazo de entrega</Label>
              <Input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Endereço (opcional)</Label>
            <Input value={endereco} onChange={e => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" />
            {enderecoCliente && (
              <label className="flex items-center gap-2 text-[12.5px] text-muted-foreground bg-surface-2 border border-3 rounded-lg px-2.5 py-2 cursor-pointer">
                <input type="checkbox" checked={usarEnderecoCliente} onChange={e => setUsarEnderecoCliente(e.target.checked)} className="w-3.5 h-3.5 accent-primary" />
                Usar o endereço já cadastrado do cliente ({enderecoCliente})
              </label>
            )}
          </div>

          {outros.length > 0 && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Quem são os donos deste imóvel?</legend>
              {donos.map((d, i) => (
                <label key={i} className="flex items-center gap-2.5 min-h-9 text-[14px] cursor-pointer">
                  <input type="checkbox" checked={!fora.includes(i)} onChange={e => setFora(f => e.target.checked ? f.filter(x => x !== i) : [...f, i])} className="w-5 h-5 accent-action" />
                  {d.nome}
                </label>
              ))}
            </fieldset>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Condições de pagamento</Label>
              <div className="flex gap-2">
                {parcelas.length > 1 && <button onClick={preencherIgualmente} className="text-[12.5px] text-accent font-medium">Dividir igualmente</button>}
                <button onClick={addParcela} className="text-[12.5px] text-accent font-medium flex items-center gap-1"><Plus className="w-3 h-3" /> Parcela</button>
              </div>
            </div>
            <div className="space-y-2">
              {parcelas.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <Input value={p.descricao} onChange={e => updateParcela(i, { descricao: e.target.value })} placeholder="Descrição" className="flex-1 h-8 text-xs" />
                  <CampoDinheiro value={p.valor || ''} onChange={v => updateParcela(i, { valor: Number(v) || 0 })} placeholder="Valor" className="w-24 h-8 text-xs" />
                  <Input type="date" value={p.vencimento} onChange={e => updateParcela(i, { vencimento: e.target.value })} className="w-36 h-8 text-xs" />
                  <button onClick={() => removeParcela(i)} className="text-destructive p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
              {parcelas.some(p => p.marco) && <p className="text-xs text-muted-foreground">Nas parcelas que vencem por etapa (assinatura, protocolo…), a data é só uma previsão.</p>}
              {parcelas.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma parcela definida ainda.</p>}
            </div>
            <div className={`text-xs mt-2 font-mono-hbs ${Math.abs(diferenca) > 0.01 ? 'text-destructive' : 'text-success'}`}>
              Total: R$ {totalParcelas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {Math.abs(diferenca) > 0.01 && `(faltam R$ ${diferenca.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleCreate}>Criar trabalho</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
