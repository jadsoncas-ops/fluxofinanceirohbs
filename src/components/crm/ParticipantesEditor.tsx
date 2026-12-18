import { useEffect, useState } from 'react';
import { Plus, Trash2, UserCheck } from 'lucide-react';
import { Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { PapelParticipante } from '@/lib/types';
import { addPessoa } from '@/lib/storage';
import {
  PAPEIS_PARTICIPANTE, rotuloDoPapel, buscarCorrespondenciaPorDocumento, pessoaIdDaCorrespondencia,
  nomeDaCorrespondencia, documentoDaCorrespondencia, type MatchParticipante,
} from '@/lib/clientes/participantes';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export interface ParticipanteDraft {
  key: string;
  pessoaId: string;
  nome: string;
  documento?: string | null;
  papeis: PapelParticipante[];
}

interface Props {
  items: ParticipanteDraft[];
  onAdd: (draft: ParticipanteDraft) => void;
  onRemove: (key: string) => void;
  /** Papéis cuidados em outro lugar (os donos têm o próprio "+ Proprietário"). */
  ocultar?: PapelParticipante[];
  /** O botão de adicionar fica com quem usa. */
  semBotao?: boolean;
  /** Muda de valor para abrir o formulário já com o papel escolhido. */
  pedirNovo?: { n: number; papel?: PapelParticipante };
}

/** Editor de participantes (pessoas + papéis) reaproveitado pelo cadastro em etapas (ClientForm,
 *  etapa opcional "Participantes e relacionamentos") e pela ficha do cliente — mesma busca por
 *  correspondência antes de criar pessoa nova (nunca duplica silenciosamente), mesmos 7 papéis
 *  reais (`PAPEIS_PARTICIPANTE`), uma pessoa pode acumular vários ao mesmo tempo. */
export function ParticipantesEditor({ items, onAdd, onRemove, ocultar = [], semBotao, pedirNovo }: Props) {
  const [adicionando, setAdicionando] = useState(false);
  const [nome, setNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [papeis, setPapeis] = useState<PapelParticipante[]>([]);
  const [match, setMatch] = useState<MatchParticipante | null>(null);
  const [matchRecusado, setMatchRecusado] = useState(false);

  useEffect(() => {
    if (!pedirNovo?.n) return;
    setAdicionando(true);
    setPapeis(pedirNovo.papel ? [pedirNovo.papel] : []);
  }, [pedirNovo]);

  function buscar() {
    if (!documento.trim()) { setMatch(null); return; }
    const encontrado = buscarCorrespondenciaPorDocumento(documento);
    setMatch(encontrado);
    setMatchRecusado(false);
    if (encontrado) setNome(nomeDaCorrespondencia(encontrado));
  }

  function usarCorrespondencia() {
    if (!match) return;
    setDocumento(documentoDaCorrespondencia(match) || documento);
  }

  function togglePapel(p: PapelParticipante) {
    setPapeis(cur => cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p]);
  }

  function resetForm() {
    setNome(''); setDocumento(''); setPapeis([]); setMatch(null); setMatchRecusado(false); setAdicionando(false);
  }

  async function confirmarAdicao() {
    if (!nome.trim()) { toast.error('Informe o nome da pessoa.'); return; }
    if (papeis.length === 0) { toast.error('Selecione pelo menos um papel.'); return; }

    const usandoCorrespondencia = !!match && !matchRecusado;
    let pessoaId: string;
    if (usandoCorrespondencia) {
      pessoaId = await pessoaIdDaCorrespondencia(match!);
    } else {
      pessoaId = crypto.randomUUID();
      const agora = Date.now();
      // Espera a pessoa ser gravada antes de criar o participante — hbs_participantes tem FK pra
      // hbs_pessoas, então criar as duas em paralelo arrisca o insert do participante chegar primeiro.
      await addPessoa({ id: pessoaId, nome: nome.trim(), documento: documento.trim() || null, createdAt: agora, updatedAt: agora });
    }

    onAdd({ key: crypto.randomUUID(), pessoaId, nome: nome.trim(), documento: documento.trim() || null, papeis });
    resetForm();
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map(it => (
        <div key={it.key} className="flex items-center justify-between gap-2 border border-border rounded-[10px] pl-3.5 pr-1.5 py-2">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold break-words">{it.nome}</div>
            <div className="text-[13px] text-muted-foreground">{it.papeis.map(rotuloDoPapel).join(' · ')}</div>
          </div>
          <button type="button" aria-label={`Remover ${it.nome}`} onClick={() => onRemove(it.key)} className="w-10 h-10 grid place-items-center rounded-lg text-muted-foreground hover:text-destructive flex-none"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}

      {!adicionando ? (semBotao ? null :
        <div><Botao pequeno onClick={() => setAdicionando(true)}><Plus className="w-4 h-4" /> Participante</Botao></div>
      ) : (
        <div role="group" aria-label="Dados da pessoa" className="border border-input-border rounded-[10px] p-4 flex flex-col gap-3">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
            <Campo rotulo="Nome completo" obrigatorio><input autoFocus className={CAMPO} value={nome} onChange={e => setNome(e.target.value)} /></Campo>
            <Campo rotulo="CPF ou CNPJ"><input className={CAMPO} inputMode="numeric" value={documento} onChange={e => setDocumento(e.target.value)} onBlur={buscar} placeholder="000.000.000-00" /></Campo>
          </div>

          {match && !matchRecusado && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-tone-blue-bg px-3.5 py-2.5 text-[14px]">
              <span className="flex items-center gap-2 min-w-0"><UserCheck className="w-4 h-4 flex-none" /><span>Esse documento já está cadastrado como <strong>{nomeDaCorrespondencia(match)}</strong>.</span></span>
              <span className="flex gap-2">
                <Botao pequeno onClick={usarCorrespondencia}>Usar esse cadastro</Botao>
                <Botao pequeno onClick={() => setMatchRecusado(true)}>É outra pessoa</Botao>
              </span>
            </div>
          )}

          <Campo rotulo="Papel (pode marcar mais de um)">
            <div className="flex flex-wrap gap-2">
              {PAPEIS_PARTICIPANTE.filter(p => !ocultar.includes(p)).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePapel(p)}
                  className={cn('min-h-9 px-3 rounded-full text-[14px] font-medium border transition-colors', papeis.includes(p) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-foreground/40')}
                >
                  {rotuloDoPapel(p)}
                </button>
              ))}
            </div>
          </Campo>

          <div className="flex justify-end gap-2">
            <Botao pequeno onClick={resetForm}>Cancelar</Botao>
            <Botao pequeno variante="primario" onClick={confirmarAdicao}>Adicionar pessoa</Botao>
          </div>
        </div>
      )}
    </div>
  );
}
