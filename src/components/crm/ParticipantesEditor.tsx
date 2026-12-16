import { useState } from 'react';
import { Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PapelParticipante } from '@/lib/types';
import { addPessoa } from '@/lib/storage';
import {
  PAPEIS_PARTICIPANTE, buscarCorrespondenciaPorDocumento, pessoaIdDaCorrespondencia,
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
}

/** Editor de participantes (pessoas + papéis) reaproveitado pelo cadastro em etapas (ClientForm,
 *  etapa opcional "Participantes e relacionamentos") e pela ficha do cliente — mesma busca por
 *  correspondência antes de criar pessoa nova (nunca duplica silenciosamente), mesmos 7 papéis
 *  reais (`PAPEIS_PARTICIPANTE`), uma pessoa pode acumular vários ao mesmo tempo. */
export function ParticipantesEditor({ items, onAdd, onRemove, ocultar = [] }: Props) {
  const [adicionando, setAdicionando] = useState(false);
  const [nome, setNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [papeis, setPapeis] = useState<PapelParticipante[]>([]);
  const [match, setMatch] = useState<MatchParticipante | null>(null);
  const [matchRecusado, setMatchRecusado] = useState(false);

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
    if (!nome.trim()) { toast.error('Informe o nome do participante.'); return; }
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
    <div className="space-y-2.5">
      {items.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {items.map(it => (
            <div key={it.key} className="flex items-center justify-between gap-2 bg-surface-2 border border-3 rounded-lg px-3 py-2">
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium truncate">{it.nome}</div>
                <div className="text-[10.5px] text-mute-2 truncate">{it.papeis.join(' · ')}</div>
              </div>
              <button onClick={() => onRemove(it.key)} className="flex-none text-mute-3 hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      )}

      {!adicionando ? (
        <button type="button" onClick={() => setAdicionando(true)} className="text-[12px] font-medium text-accent flex items-center gap-1">
          <Plus className="w-3.5 h-3.5" /> Adicionar participante
        </button>
      ) : (
        <div className="border border-3 rounded-lg bg-surface-2 p-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Nome</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome completo" className="h-8 text-xs" autoFocus />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">CPF/CNPJ (opcional)</Label>
              <div className="relative">
                <Input value={documento} onChange={e => setDocumento(e.target.value)} onBlur={buscar} placeholder="000.000.000-00" className="h-8 text-xs pr-7" />
                <Search className="w-3 h-3 text-mute-3 absolute right-2 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {match && !matchRecusado && (
            <div className="flex items-center justify-between gap-2 bg-accent-soft border border-accent/25 rounded-lg px-2.5 py-2">
              <div className="min-w-0 text-[11.5px] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-accent flex-none" />
                <span className="truncate">Já existe cadastro pra esse documento: <strong>{nomeDaCorrespondencia(match)}</strong> — usar este?</span>
              </div>
              <div className="flex gap-1.5 flex-none">
                <button type="button" onClick={usarCorrespondencia} className="h-6 px-2 rounded-md bg-accent text-accent-foreground text-[10.5px] font-medium">Usar este</button>
                <button type="button" onClick={() => setMatchRecusado(true)} className="h-6 px-2 rounded-md border-2 text-[10.5px] font-medium">É outra pessoa</button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-[11px]">Papel (pode marcar mais de um)</Label>
            <div className="flex flex-wrap gap-1.5">
              {PAPEIS_PARTICIPANTE.filter(p => !ocultar.includes(p)).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePapel(p)}
                  className={cn('h-7 px-2.5 rounded-full text-[11px] font-medium border transition-colors', papeis.includes(p) ? 'bg-primary text-primary-foreground border-primary' : 'border-2 text-muted-foreground hover:border-hover')}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={resetForm} className="h-7 px-2.5 rounded-md text-[11.5px] text-muted-foreground">Cancelar</button>
            <button type="button" onClick={confirmarAdicao} className="h-7 px-3 bg-primary text-primary-foreground rounded-md text-[11.5px] font-medium">Adicionar</button>
          </div>
        </div>
      )}
    </div>
  );
}
