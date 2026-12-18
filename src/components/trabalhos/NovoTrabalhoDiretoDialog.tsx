import { nomesDeServicos } from '@/lib/trabalhos/tiposServico';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { useState, useEffect } from 'react';
import { SideDrawer, Campo, CAMPO, BlocoPainel } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getClients, getPartners, updateProcess, registrarEvento, addTransactions } from '@/lib/storage';
import { Client, Process, Transaction } from '@/lib/types';
import { comecarNaPrimeiraEtapa } from '@/lib/trabalhos/fluxo';
import { categoriaDoTrabalho } from '@/lib/financeiro/categorias';

import { cn } from '@/lib/utils';

function fmt(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface RepasseInput {
  partnerId: string;
  valor: string;
}

/** Lista fixa antiga, mantida para quem ainda importa. As telas usam nomesDeServicos(). */
export const TIPOS_TRABALHO = [
  'Regularização de imóvel', 'Instituição de condomínio', 'Convenção de condomínio',
  'Projeto arquitetônico', 'As Built', 'Vistoria', 'Consultoria', 'Serviço técnico',
];

function enderecoDoCliente(cliente: Client | undefined): string {
  if (!cliente?.endereco) return '';
  return [cliente.endereco.rua, cliente.endereco.numero, cliente.endereco.bairro, cliente.endereco.cidade, cliente.endereco.estado]
    .filter(Boolean).join(', ');
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
  /** Quando informado, o diálogo edita esse trabalho em vez de criar um novo. */
  trabalho?: Process;
  /** Pré-seleciona o cliente ao criar (ex.: logo após cadastrar um cliente novo). Ignorado ao editar. */
  clienteIdInicial?: string;
  /** Rascunho guiado pelo Cérebro (AssistenteHbs) — objeto/tipo/prazo já extraídos do pedido em
   *  texto livre. Ignorados ao editar, igual a clienteIdInicial. */
  objetoInicial?: string;
  tipoTrabalhoInicial?: string;
  prazoInicial?: string;
}

export function NovoTrabalhoDiretoDialog({ open, onClose, onCreated, trabalho, clienteIdInicial, objetoInicial, tipoTrabalhoInicial, prazoInicial }: Props) {
  const clients = getClients();
  const partners = getPartners();
  const editando = !!trabalho;
  const [clienteId, setClienteId] = useState('');
  const [objeto, setObjeto] = useState('');
  const tiposDisponiveis = nomesDeServicos();
  const [tipoTrabalho, setTipoTrabalho] = useState(tiposDisponiveis[0]);
  const [endereco, setEndereco] = useState('');
  const [valorContrato, setValorContrato] = useState('');
  const [prazo, setPrazo] = useState('');
  const [usarEnderecoCliente, setUsarEnderecoCliente] = useState(false);
  const [repasses, setRepasses] = useState<RepasseInput[]>([]);

  useEffect(() => {
    if (!open) return;
    if (trabalho) {
      setClienteId(trabalho.clienteId);
      setObjeto(trabalho.objeto);
      setTipoTrabalho(trabalho.tipoTrabalho || tiposDisponiveis[0]);
      setEndereco(trabalho.endereco || '');
      setValorContrato(trabalho.valorContrato != null ? String(trabalho.valorContrato) : '');
      setPrazo(trabalho.prazo || '');
    } else {
      setClienteId(clienteIdInicial || '');
      setObjeto(objetoInicial || '');
      setTipoTrabalho(tipoTrabalhoInicial && tiposDisponiveis.includes(tipoTrabalhoInicial) ? tipoTrabalhoInicial : tiposDisponiveis[0]);
      setEndereco(''); setValorContrato(''); setPrazo(prazoInicial || '');
    }
    setUsarEnderecoCliente(false);
    setRepasses([]);
  }, [open, trabalho, clienteIdInicial, objetoInicial, tipoTrabalhoInicial, prazoInicial]);

  const clienteSelecionado = clients.find(c => c.id === clienteId);
  const enderecoCliente = enderecoDoCliente(clienteSelecionado);

  useEffect(() => {
    if (usarEnderecoCliente && enderecoCliente) setEndereco(enderecoCliente);
  }, [usarEnderecoCliente, enderecoCliente]);

  function addRepasseRow() {
    setRepasses(prev => [...prev, { partnerId: '', valor: '' }]);
  }
  function updateRepasseRow(i: number, patch: Partial<RepasseInput>) {
    setRepasses(prev => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeRepasseRow(i: number) {
    setRepasses(prev => prev.filter((_, idx) => idx !== i));
  }

  const valorContratoNum = Number(valorContrato) || 0;
  const totalRepasses = repasses.reduce((s, r) => s + (Number(r.valor) || 0), 0);
  const lucroPrevisto = valorContratoNum - totalRepasses;

  function handleSave() {
    if (!clienteId) { toast.error('Selecione o cliente.'); return; }
    if (!objeto.trim()) { toast.error('Descreva o trabalho.'); return; }
    const now = Date.now();
    const dados: Process = {
      ...(trabalho ?? { id: crypto.randomUUID(), status: 'Levantamento', etapa: 'Elaboração', notas: [], createdAt: now }),
      clienteId,
      objeto: objeto.trim(),
      tipoTrabalho,
      endereco: endereco.trim() || undefined,
      valorContrato: valorContrato ? Number(valorContrato) : undefined,
      prazo: prazo || undefined,
      updatedAt: now,
    };
    const salvo = editando ? dados : comecarNaPrimeiraEtapa(dados, new Date().toISOString().slice(0, 10));
    updateProcess(salvo);
    registrarEvento({
      modulo: 'Trabalhos',
      texto: editando ? `Trabalho "${salvo.objeto}" editado` : `Trabalho "${salvo.objeto}" criado`,
      clienteId, trabalhoId: salvo.id,
    });

    const avisos: string[] = [];

    // Só na criação: o valor do contrato e os repasses viram lançamentos reais na hora, em vez
    // de precisar de uma segunda visita ao Trabalho pra "Registrar como a receber"/"Novo repasse".
    // a Vista, com vencimento no prazo informado (ou hoje, se não tiver prazo) — quem precisar de
    // parcelamento de verdade ainda usa "Registrar recebimento" depois, isso aqui só cobre o caso
    // simples (a maioria).
    if (!editando) {
      const dataLancamento = prazo || new Date().toISOString().slice(0, 10);
      const novasTransacoes: Transaction[] = [];

      if (valorContratoNum > 0) {
        novasTransacoes.push({
          id: crypto.randomUUID(),
          data: dataLancamento,
          tipo: 'A Receber',
          categoria: categoriaDoTrabalho(salvo.tipoTrabalho),
          descricao: salvo.objeto,
          valor: valorContratoNum,
          status: 'Pendente',
          isRepasse: false,
          clienteId,
          processId: salvo.id,
        });
        registrarEvento({
          modulo: 'Financeiro',
          texto: `Recebimento previsto para ${clienteSelecionado?.nome || 'cliente'} — ${fmt(valorContratoNum)}`,
          clienteId, trabalhoId: salvo.id,
        });
        avisos.push(`${fmt(valorContratoNum)} a receber`);
      }

      const repassesValidos = repasses.filter(r => r.partnerId && Number(r.valor) > 0);
      repassesValidos.forEach(r => {
        const valorRepasse = Number(r.valor);
        const partner = partners.find(p => p.id === r.partnerId);
        novasTransacoes.push({
          id: crypto.randomUUID(),
          data: dataLancamento,
          tipo: 'A Pagar',
          categoria: 'Comissão',
          descricao: `Repasse — ${partner?.nome || 'Parceiro'} — ${salvo.objeto}`,
          valor: valorRepasse,
          status: 'Pendente',
          isRepasse: true,
          partnerId: r.partnerId,
          clienteId,
          processId: salvo.id,
        });
        registrarEvento({
          modulo: 'Financeiro',
          texto: `Repasse previsto para ${partner?.nome || 'parceiro'} — ${fmt(valorRepasse)}`,
          clienteId, trabalhoId: salvo.id,
        });
      });
      if (repassesValidos.length > 0) avisos.push(`${fmt(totalRepasses)} repassado${repassesValidos.length > 1 ? 's' : ''}`);

      if (novasTransacoes.length > 0) addTransactions(novasTransacoes);
    }

    toast.success(editando ? 'Trabalho atualizado.' : 'Trabalho criado.', editando ? undefined : {
      description: avisos.length > 0
        ? `Já registrado: ${avisos.join(' · ')}.`
        : 'Agora você pode acompanhar a execução, gerar documentos técnicos e organizar o financeiro dele.',
    });
    onCreated(salvo.id);
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Trabalhos"
      titulo={editando ? 'Editar trabalho' : 'Novo trabalho'}
      descricao={editando ? 'Mude os dados do trabalho. Cobranças e documentos continuam como estão.' : 'Trabalho é o serviço técnico que você presta para este cliente.'}
      largura={720}
      rodape={<>
        <Botao onClick={onClose}>Cancelar</Botao>
        <Botao variante="primario" onClick={handleSave}>{editando ? 'Salvar alterações' : 'Criar trabalho'}</Botao>
      </>}
    >
      <div className="max-w-[640px] flex flex-col gap-5">
        <BlocoPainel titulo="Trabalho">
          <Campo rotulo="Cliente" obrigatorio>
            {editando
              ? <input className={CAMPO} disabled value={clients.find(c => c.id === clienteId)?.nome || '—'} />
              : (
                <select className={CAMPO} value={clienteId} onChange={e => setClienteId(e.target.value)}>
                  <option value="">Selecione um cliente</option>
                  {[...clients].sort((a, b) => a.nome.localeCompare(b.nome)).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              )}
          </Campo>
          <Campo rotulo="Tipo de serviço">
            <select className={CAMPO} value={tipoTrabalho} onChange={e => setTipoTrabalho(e.target.value)}>
              {(tiposDisponiveis.includes(tipoTrabalho) ? tiposDisponiveis : [tipoTrabalho, ...tiposDisponiveis]).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Nome do trabalho" obrigatorio>
            <input className={CAMPO} value={objeto} onChange={e => setObjeto(e.target.value)} placeholder="Ex.: Regularização da Rua Ipê 320" />
          </Campo>
          <Campo rotulo="Endereço do imóvel">
            <input className={CAMPO} value={endereco} onChange={e => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade - UF" />
          </Campo>
          {enderecoCliente && (
            <label className="flex items-center gap-2.5 text-[14px] text-muted-foreground cursor-pointer -mt-1">
              <input type="checkbox" checked={usarEnderecoCliente} onChange={e => setUsarEnderecoCliente(e.target.checked)} className="w-5 h-5 accent-action" />
              Usar o endereço do cliente ({enderecoCliente})
            </label>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo rotulo="Valor contratado" dica={!editando && valorContratoNum > 0 ? `Já vira cobrança com vencimento ${prazo ? new Date(prazo + 'T12:00:00').toLocaleDateString('pt-BR') : 'hoje'}.` : undefined}>
              <CampoDinheiro nativo className={cn(CAMPO, 'font-mono-hbs')} value={valorContrato} onChange={v => setValorContrato(v)} />
            </Campo>
            <Campo rotulo="Prazo final"><input className={CAMPO} type="date" value={prazo} onChange={e => setPrazo(e.target.value)} /></Campo>
          </div>
        </BlocoPainel>

        {!editando && partners.length > 0 && (
          <BlocoPainel titulo="Repasse a parceiro" descricao="Opcional. Fica como conta a pagar ligada a este trabalho.">
            {repasses.map((r, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select className={cn(CAMPO, 'flex-1')} value={r.partnerId} onChange={e => updateRepasseRow(i, { partnerId: e.target.value })} aria-label="Parceiro">
                  <option value="">Parceiro</option>
                  {partners.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
                <CampoDinheiro nativo className={cn(CAMPO, 'w-[130px] font-mono-hbs')} value={r.valor} onChange={v => updateRepasseRow(i, { valor: v })} placeholder="Valor" aria-label="Valor do repasse" />
                <button type="button" onClick={() => removeRepasseRow(i)} aria-label="Remover repasse" className="w-10 h-10 grid place-items-center rounded-[9px] text-muted-foreground hover:bg-tone-red-bg hover:text-tone-red-fg flex-none"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Botao pequeno onClick={addRepasseRow}><Plus className="w-4 h-4" /> Repasse</Botao>
              {(valorContratoNum > 0 || totalRepasses > 0) && (
                <span className="text-[14px] text-muted-foreground">Lucro líquido previsto <strong className={cn('font-mono-hbs', lucroPrevisto < 0 ? 'text-tone-red-fg' : 'text-tone-green-fg')}>{fmt(lucroPrevisto)}</strong></span>
              )}
            </div>
          </BlocoPainel>
        )}
      </div>
    </SideDrawer>
  );
}
