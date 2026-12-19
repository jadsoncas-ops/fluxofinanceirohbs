import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { RegraRepasse } from '@/lib/types';
import { getPartners, getProcesses, getTransactions, registrarEvento, updateProcess } from '@/lib/storage';
import { sincronizarRepasses } from '@/lib/financeiro/repasseSync';
import { descreverRegra, ehParcelaDoTrabalho, repassesSemRegra } from '@/lib/financeiro/repasseRegra';
import { EditorRegrasRepasse } from './EditorRegrasRepasse';
import { RepassesAvulsos } from './RepassesAvulsos';
import { SideDrawer, CAMPO, Campo } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';

interface Props {
  open: boolean;
  onClose: () => void;
  clienteId: string;
  /** Presente quando aberto de dentro de um trabalho. */
  processId?: string;
  /** Aberto pela ficha do cliente: trabalhos do cliente para escolher. */
  trabalhos?: { id: string; objeto?: string }[];
  onCreated: () => void;
}

/**
 * Parceiros do trabalho: quem recebe parte dele e quanto. Cada mudança já vale: a conta a pagar
 * de cada parcela é criada (ou ajustada) e fica presa à parcela, para ser paga junto com ela.
 */
export function NovoRepasseDialog({ open, onClose, processId, trabalhos, onCreated }: Props) {
  const escolheTrabalho = !processId && !!trabalhos && trabalhos.length > 0;
  const [trabalhoEscolhido, setTrabalhoEscolhido] = useState('');
  useEffect(() => {
    if (open && escolheTrabalho) setTrabalhoEscolhido(trabalhos!.length === 1 ? trabalhos![0].id : '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const trabalhoId = processId || trabalhoEscolhido;
  const [versao, setVersao] = useState(0);
  const trabalho = trabalhoId ? getProcesses().find(p => p.id === trabalhoId) : undefined;
  const regras = trabalho?.repasses ?? [];
  const parcelas = trabalho ? getTransactions().filter(t => ehParcelaDoTrabalho(t, trabalho.id)) : [];
  const total = trabalho ? (trabalho.valorContrato || parcelas.reduce((s, p) => s + p.valor, 0)) : 0;

  function salvar(novas: RegraRepasse[]) {
    if (!trabalho) return;
    const nome = (id: string) => getPartners().find(p => p.id === id)?.nome ?? 'Parceiro';
    const entrou = novas.find(n => !regras.some(r => r.id === n.id));
    const saiu = regras.find(r => !novas.some(n => n.id === r.id));
    const mudou = novas.find(n => regras.some(r => r.id === n.id && (r.valor !== n.valor || r.modo !== n.modo)));
    updateProcess({ ...trabalho, repasses: novas, updatedAt: Date.now() });
    sincronizarRepasses(trabalho.id);
    if (entrou) registrarEvento({ modulo: 'Financeiro', texto: `Repasse: ${nome(entrou.partnerId)} recebe ${descreverRegra(entrou)}`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
    if (mudou) registrarEvento({ modulo: 'Financeiro', texto: `Repasse de ${nome(mudou.partnerId)} mudou para ${descreverRegra(mudou)}`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
    if (saiu) registrarEvento({ modulo: 'Financeiro', texto: `Repasse para ${nome(saiu.partnerId)} retirado do trabalho`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
    toast.success(entrou ? 'Parceiro adicionado. O repasse de cada parcela já está nas contas a pagar.' : mudou ? 'Valor do parceiro atualizado. As contas a pagar já foram ajustadas.' : 'Parceiro retirado.');
    setVersao(v => v + 1);
    onCreated();
  }

  return (
    <SideDrawer open={open} onClose={onClose} rotulo="Repasse" titulo="Parceiros neste trabalho" largura={640}
      descricao="Quem recebe parte deste trabalho. Quando o cliente pagar uma parcela, o repasse dela aparece para você pagar junto."
      rodape={<Botao variante="primario" onClick={onClose}>Pronto</Botao>}>
        <div className="flex flex-col gap-4">
          {escolheTrabalho && (
            <Campo rotulo="Trabalho">
              <select className={CAMPO} value={trabalhoEscolhido} onChange={e => setTrabalhoEscolhido(e.target.value)}>
                <option value="" disabled>De qual trabalho?</option>
                {trabalhos!.map(t => <option key={t.id} value={t.id}>{t.objeto || 'Trabalho'}</option>)}
              </select>
            </Campo>
          )}
          {trabalho && (
            <>
              {repassesSemRegra(trabalho, getTransactions()).length > 0 ? (
                // Regra nova num trabalho com repasse lançado à mão apagaria os antigos: primeiro vira regra.
                <>
                  <p className="text-[14px]">Este trabalho tem repasse criado à mão. Transforme em regra para poder adicionar ou mudar parceiros.</p>
                  <RepassesAvulsos trabalho={trabalho} onConvertido={() => { setVersao(v => v + 1); onCreated(); }} />
                </>
              ) : (
                <EditorRegrasRepasse key={`${trabalho.id}-${versao}`} regras={regras} onRegras={salvar} totalTrabalho={total || undefined}
                  temParcelaAReceber={parcelas.some(p => p.tipo === 'A Receber' && p.status !== 'Concluído')} />
              )}
              {parcelas.length === 0 && (
                <p className="text-[13px] text-muted-foreground">Este trabalho ainda não tem parcelas. Quando você criar as cobranças, o repasse de cada uma aparece sozinho.</p>
              )}
            </>
          )}
        </div>

    </SideDrawer>
  );
}
