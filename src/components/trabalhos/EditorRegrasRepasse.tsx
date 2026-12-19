import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import type { Partner, RegraRepasse } from '@/lib/types';
import { addPartner, getPartners } from '@/lib/storage';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { CAMPO, Campo } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { descreverRegra } from '@/lib/financeiro/repasseRegra';
import { lerValor } from '@/lib/novoServico';
import { cn } from '@/lib/utils';

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const NOVO = '__novo__';

/**
 * Lista de parceiros do trabalho e quanto cada um recebe. Controlado: quem usa decide quando gravar.
 * O parceiro novo é cadastrado aqui mesmo (só o nome é obrigatório), sem sair da tela.
 * "Mudar valor" troca o combinado sem tirar o parceiro: o que já foi pago fica, e a diferença
 * entra (ou sai) nas parcelas que ainda faltam receber.
 */
export function EditorRegrasRepasse({ regras, onRegras, totalTrabalho, temParcelaAReceber = true }: {
  regras: RegraRepasse[];
  onRegras: (r: RegraRepasse[]) => void;
  /** Valor do trabalho, para mostrar quanto o parceiro recebe no total. */
  totalTrabalho?: number;
  /** Sem parcela a receber, mudar o valor não cria repasse novo: avisa antes. */
  temParcelaAReceber?: boolean;
}) {
  const [parceiros, setParceiros] = useState<Partner[]>(() => getPartners());
  const [adicionando, setAdicionando] = useState(regras.length === 0);
  const [partnerId, setPartnerId] = useState('');
  const [nomeNovo, setNomeNovo] = useState('');
  const [contatoNovo, setContatoNovo] = useState('');
  const [modo, setModo] = useState<RegraRepasse['modo']>('percentual');
  const [valor, setValor] = useState('');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const editando = editandoId ? regras.find(r => r.id === editandoId) : undefined;

  const disponiveis = useMemo(() => parceiros.filter(p => !regras.some(r => r.partnerId === p.id)), [parceiros, regras]);
  const escolhaAtual = partnerId || (disponiveis.length === 0 ? NOVO : '');
  const numero = modo === 'percentual' ? lerValor(valor) : Number(valor) || 0;
  const nomeDe = (id: string) => parceiros.find(p => p.id === id)?.nome ?? 'Parceiro';
  const totalDe = (r: Pick<RegraRepasse, 'modo' | 'valor'>) => r.modo === 'valor' ? r.valor : totalTrabalho ? (totalTrabalho * r.valor) / 100 : null;

  function limpar() {
    setPartnerId(''); setNomeNovo(''); setContatoNovo(''); setValor(''); setModo('percentual'); setEditandoId(null);
  }

  function abrirMudanca(r: RegraRepasse) {
    limpar();
    setEditandoId(r.id);
    setModo(r.modo);
    setValor(r.modo === 'percentual' ? r.valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : String(r.valor));
    setAdicionando(true);
  }

  function adicionar() {
    if (numero <= 0) { toast.error(modo === 'percentual' ? 'Informe a porcentagem.' : 'Informe o valor.'); return; }
    if (modo === 'percentual' && numero > 100) { toast.error('A porcentagem passa de 100%.'); return; }
    if (editando) {
      if (editando.modo === modo && editando.valor === numero) { limpar(); setAdicionando(false); return; }
      onRegras(regras.map(r => r.id === editando.id ? { ...r, modo, valor: numero } : r));
      limpar();
      setAdicionando(false);
      return;
    }
    let id = escolhaAtual;
    if (id === NOVO) {
      if (!nomeNovo.trim()) { toast.error('Escreva o nome do parceiro.'); return; }
      const p: Partner = { id: crypto.randomUUID(), nome: nomeNovo.trim(), contato: contatoNovo.trim() || null, createdAt: Date.now() };
      addPartner(p);
      setParceiros(ps => [...ps, p]);
      id = p.id;
    }
    if (!id) { toast.error('Escolha o parceiro.'); return; }
    onRegras([...regras, { id: crypto.randomUUID(), partnerId: id, modo, valor: numero }]);
    limpar();
    setAdicionando(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {regras.map(r => {
        const total = totalDe(r);
        return (
          <div key={r.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-border px-3.5 py-2.5 text-[14px]">
            <span className="min-w-0">
              <strong className="font-semibold">{nomeDe(r.partnerId)}</strong> recebe {descreverRegra(r)}
              {total !== null && r.modo === 'percentual' && <span className="text-muted-foreground"> · {reais(total)} no total</span>}
            </span>
            <span className="flex items-center gap-1 flex-none">
              <button onClick={() => abrirMudanca(r)} aria-label={`Mudar o valor de ${nomeDe(r.partnerId)}`} title="Mudar valor"
                className="min-h-8 px-2.5 flex items-center gap-1.5 rounded-[8px] text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                <Pencil className="w-3.5 h-3.5" /> Mudar valor
              </button>
              <button onClick={() => onRegras(regras.filter(x => x.id !== r.id))} aria-label={`Tirar ${nomeDe(r.partnerId)}`} title="Tirar este parceiro"
                className="w-8 h-8 grid place-items-center rounded-[8px] text-muted-foreground hover:bg-destructive-soft hover:text-destructive">
                <Trash2 className="w-4 h-4" />
              </button>
            </span>
          </div>
        );
      })}

      {adicionando ? (
        <div className="flex flex-col gap-3 rounded-[10px] border border-border bg-bg-header p-3.5">
          {editando ? (
            <p className="text-[14px]">Mudar o valor de <strong className="font-semibold">{nomeDe(editando.partnerId)}</strong></p>
          ) : (
          <Campo rotulo="Parceiro">
            <select className={CAMPO} value={escolhaAtual} onChange={e => setPartnerId(e.target.value)}>
              <option value="" disabled>Escolha</option>
              {disponiveis.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
              <option value={NOVO}>+ Cadastrar parceiro novo</option>
            </select>
          </Campo>
          )}
          {!editando && escolhaAtual === NOVO && (
            <div className="grid sm:grid-cols-2 gap-3">
              <Campo rotulo="Nome do parceiro" obrigatorio><input className={CAMPO} value={nomeNovo} onChange={e => setNomeNovo(e.target.value)} placeholder="Ex.: João Despachante" autoFocus /></Campo>
              <Campo rotulo="WhatsApp ou Pix"><input className={CAMPO} value={contatoNovo} onChange={e => setContatoNovo(e.target.value)} placeholder="Opcional" /></Campo>
            </div>
          )}
          <div className="flex gap-1 p-1 rounded-[10px] bg-muted w-fit" role="radiogroup" aria-label="Como o parceiro recebe">
            {([['percentual', '% de cada parcela'], ['valor', 'Valor fixo no total']] as const).map(([m, rotulo]) => (
              <button key={m} role="radio" aria-checked={modo === m} onClick={() => { setModo(m); setValor(''); }}
                className={cn('min-h-8 px-3 rounded-[8px] text-[13px]', modo === m ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground font-medium')}>{rotulo}</button>
            ))}
          </div>
          {modo === 'percentual' ? (
            <Campo rotulo="Porcentagem">
              <div className="relative w-36">
                <input className={cn(CAMPO, 'pr-8')} inputMode="decimal" value={valor} onChange={e => setValor(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="10" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none">%</span>
              </div>
            </Campo>
          ) : (
            <Campo rotulo="Quanto o parceiro recebe no total"><CampoDinheiro nativo className={cn(CAMPO, 'w-48')} value={valor} onChange={setValor} /></Campo>
          )}
          {numero > 0 && (
            <p className="text-[13px] text-muted-foreground">
              {modo === 'percentual'
                ? `A cada parcela recebida, ${numero.toLocaleString('pt-BR')}% vai para o parceiro${totalTrabalho ? ` (${reais(totalTrabalho * numero / 100)} no total)` : ''}.`
                : 'O valor é dividido entre as parcelas, na proporção de cada uma.'}
            </p>
          )}
          {editando && (
            <p className="text-[13px] text-muted-foreground">
              {temParcelaAReceber
                ? 'O que já foi pago a este parceiro continua. A diferença entra no repasse da parcela que ainda falta receber; se você já pagou, registre o pagamento dela no Financeiro.'
                : 'Todas as parcelas deste trabalho já foram recebidas: mudar o valor só muda o combinado e não cria repasse novo.'}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            {regras.length > 0 && <Botao pequeno onClick={() => { limpar(); setAdicionando(false); }}>Cancelar</Botao>}
            <Botao pequeno variante="primario" onClick={adicionar}>{editando ? 'Salvar valor' : <><Plus className="w-4 h-4" /> Adicionar parceiro</>}</Botao>
          </div>
        </div>
      ) : (
        <div><Botao pequeno onClick={() => { limpar(); setAdicionando(true); }}><UserPlus className="w-4 h-4" /> Outro parceiro</Botao></div>
      )}
    </div>
  );
}
