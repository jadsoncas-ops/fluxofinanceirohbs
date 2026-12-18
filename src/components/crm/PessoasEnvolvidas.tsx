import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PapelParticipante } from '@/lib/types';
import type { DonoDraft } from '@/lib/clientes/proprietarios';
import { Botao } from '@/components/hbs/Botao';
import { ProprietariosEditor } from './ProprietariosEditor';
import { ParticipantesEditor, type ParticipanteDraft } from './ParticipantesEditor';

/** O que "+ Pessoa" pergunta primeiro. Dono abre a qualificação completa (vai para os documentos);
 *  os outros papéis só pedem nome e CPF. */
const ESCOLHAS: { rotulo: string; dica: string; papel: PapelParticipante | 'dono' }[] = [
  { rotulo: 'Dono do imóvel', dica: 'Também dono, como o cônjuge ou um herdeiro', papel: 'dono' },
  { rotulo: 'Procurador ou representante', dica: 'Assina pelo cliente, ou síndico do condomínio', papel: 'Representante' },
  { rotulo: 'Paga o serviço', dica: 'Quem recebe as cobranças', papel: 'Responsável financeiro' },
  { rotulo: 'Assina os documentos', dica: 'Testemunha, anuente', papel: 'Assinante' },
  { rotulo: 'Outro', dica: 'Escolha o papel em seguida', papel: 'Participante' },
];

/** Pessoas envolvidas (item 10 da auditoria): donos do imóvel e demais participantes numa lista só,
 *  com um só "+ Pessoa". Os dados continuam onde estavam: donos com qualificação, os outros com papéis. */
export function PessoasEnvolvidas({ donos, participantes, principal, enderecoPrincipal, onSalvarDono, onRemoverDono, onPendente, onAddParticipante, onRemoverParticipante }: {
  donos: DonoDraft[];
  participantes: ParticipanteDraft[];
  principal: { nome: string; cpf?: string | null };
  enderecoPrincipal?: string;
  onSalvarDono: (d: DonoDraft) => void;
  onRemoverDono: (key: string) => void;
  onPendente?: (p: boolean) => void;
  onAddParticipante: (d: ParticipanteDraft) => void;
  onRemoverParticipante: (key: string) => void;
}) {
  const [escolhendo, setEscolhendo] = useState(false);
  const [novoDono, setNovoDono] = useState(0);
  const [novoOutro, setNovoOutro] = useState<{ n: number; papel?: PapelParticipante }>({ n: 0 });

  function escolher(papel: PapelParticipante | 'dono') {
    setEscolhendo(false);
    if (papel === 'dono') setNovoDono(n => n + 1);
    else setNovoOutro(o => ({ n: o.n + 1, papel: papel === 'Participante' ? undefined : papel }));
  }

  return (
    <div className="flex flex-col gap-3">
      {donos.length === 0 && participantes.length === 0 && (
        <p className="text-[14px] text-muted-foreground">Só {principal.nome.trim() || 'o cliente'} por enquanto.</p>
      )}
      <ProprietariosEditor
        semBotao
        pedirNovo={novoDono}
        lista={donos}
        principal={principal}
        enderecoPrincipal={enderecoPrincipal}
        onSalvar={onSalvarDono}
        onRemover={onRemoverDono}
        onPendente={onPendente}
      />
      <ParticipantesEditor
        semBotao
        pedirNovo={novoOutro}
        ocultar={['Proprietário', 'Coproprietário']}
        items={participantes}
        onAdd={onAddParticipante}
        onRemove={onRemoverParticipante}
      />
      {escolhendo ? (
        <div role="group" aria-label="Papel da pessoa" className="border border-input-border rounded-[10px] p-2 flex flex-col">
          <span className="px-2 pt-1 pb-2 text-[14px] font-semibold">Quem é essa pessoa?</span>
          {ESCOLHAS.map(e => (
            <button key={e.rotulo} type="button" onClick={() => escolher(e.papel)} className="text-left px-2 py-2.5 rounded-lg hover:bg-bg-header min-h-11">
              <span className="block text-[15px] font-medium">{e.rotulo}</span>
              <span className="block text-[13px] text-muted-foreground">{e.dica}</span>
            </button>
          ))}
          <div className="px-2 pt-1"><Botao pequeno onClick={() => setEscolhendo(false)}>Cancelar</Botao></div>
        </div>
      ) : (
        <div><Botao pequeno onClick={() => setEscolhendo(true)}><Plus className="w-4 h-4" /> Pessoa</Botao></div>
      )}
    </div>
  );
}
