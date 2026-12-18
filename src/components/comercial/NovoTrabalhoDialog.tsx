import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { Botao } from '@/components/hbs/Botao';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { cn } from '@/lib/utils';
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

  const reais = (n: number) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <SideDrawer open={open} onClose={onClose} rotulo={`Contrato ${contrato.codigo}`} titulo="Criar o trabalho" descricao={<>{proposta.titulo} · <strong className="text-foreground font-semibold">{reais(contrato.valor)}</strong></>} largura={720}
      rodape={<><Botao onClick={onClose}>Cancelar</Botao><Botao variante="primario" onClick={handleCreate}>Criar trabalho</Botao></>}>
      <div className="flex flex-col gap-5">
        <BlocoPainel titulo="O trabalho">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Campo rotulo="Tipo do trabalho">
                <select value={tipoTrabalho} onChange={e => setTipoTrabalho(e.target.value)} className={CAMPO}>
                  {TIPOS_TRABALHO.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Prazo de entrega"><input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} className={CAMPO} /></Campo>
            </div>
            <Campo rotulo="Endereço do imóvel" dica="Opcional.">
              <input value={endereco} onChange={e => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" className={CAMPO} />
            </Campo>
            {enderecoCliente && (
              <label className="flex items-center gap-2.5 min-h-11 text-[14px] text-muted-foreground bg-surface-2 border border-3 rounded-lg px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={usarEnderecoCliente} onChange={e => setUsarEnderecoCliente(e.target.checked)} className="w-5 h-5 accent-action flex-none" />
                Usar o endereço do cliente ({enderecoCliente})
              </label>
            )}
            {outros.length > 0 && (
              <fieldset className="flex flex-col gap-1">
                <legend className="text-[14px] font-semibold mb-1">Quem são os donos deste imóvel?</legend>
                {donos.map((d, i) => (
                  <label key={i} className="flex items-center gap-2.5 min-h-10 text-[14px] cursor-pointer">
                    <input type="checkbox" checked={!fora.includes(i)} onChange={e => setFora(f => e.target.checked ? f.filter(x => x !== i) : [...f, i])} className="w-5 h-5 accent-action" />
                    {d.nome}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        </BlocoPainel>

        <BlocoPainel titulo="Condições de pagamento" descricao="Cada parcela vira uma cobrança no Financeiro.">
          <div className="flex flex-col gap-3">
            {parcelas.map((p, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_150px_160px_auto] gap-2 items-end rounded-lg sm:rounded-none border sm:border-0 border-3 p-3 sm:p-0">
                <Campo rotulo={`Parcela ${i + 1}`}><input value={p.descricao} onChange={e => updateParcela(i, { descricao: e.target.value })} placeholder="Descrição" className={CAMPO} /></Campo>
                <Campo rotulo="Valor"><CampoDinheiro nativo value={p.valor || ''} onChange={v => updateParcela(i, { valor: Number(v) || 0 })} className={cn(CAMPO, 'font-mono-hbs')} /></Campo>
                <Campo rotulo="Vencimento"><input type="date" value={p.vencimento} onChange={e => updateParcela(i, { vencimento: e.target.value })} className={CAMPO} /></Campo>
                <Botao pequeno variante="claro" onClick={() => removeParcela(i)} aria-label={`Tirar parcela ${i + 1}`} className="min-h-11"><Trash2 className="w-4 h-4" /></Botao>
              </div>
            ))}
            {parcelas.some(p => p.marco) && <p className="text-[13.5px] text-muted-foreground">Nas parcelas que vencem por etapa (assinatura, protocolo…), a data é só uma previsão.</p>}
            {parcelas.length === 0 && <p className="text-[13.5px] text-muted-foreground">Nenhuma parcela definida ainda.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Botao pequeno onClick={addParcela}><Plus className="w-4 h-4" /> Parcela</Botao>
              {parcelas.length > 1 && <Botao pequeno variante="claro" onClick={preencherIgualmente}>Dividir igualmente</Botao>}
              <span className={cn('ml-auto text-[14px] font-mono-hbs', Math.abs(diferenca) > 0.01 ? 'text-destructive' : 'text-success')}>
                Total {reais(totalParcelas)}{Math.abs(diferenca) > 0.01 && ` · faltam ${reais(diferenca)}`}
              </span>
            </div>
          </div>
        </BlocoPainel>
      </div>
    </SideDrawer>
  );
}
