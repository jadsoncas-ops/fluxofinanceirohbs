import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { CampoDescricaoMemorial, DocumentoComDescricao, Process, Unidade } from '@/lib/types';
import { CASAS_DESCRICAO_PADRAO, formatarLinhaDescricao, LinhaFracao, QuadroFracaoOverrides } from '@/lib/producao/fracaoIdeal';
import { updateProcess } from '@/lib/storage';
import { cn } from '@/lib/utils';

/** Controles da "Descrição dos pavimentos" (casas decimais do texto e o que aparece em cada
 *  unidade), compartilhados por Memorial, Instituição e Convenção. Cada documento guarda a sua
 *  escolha: o Memorial em memorialCasasDescricao / unidade.memorialOcultar (como sempre foi); os
 *  outros em casasDescricaoDoc[doc] / unidade.descricaoOcultar[doc]. */
export type DocDescricao = 'memorial' | DocumentoComDescricao;

export const CAMPOS_DESCRICAO: { campo: CampoDescricaoMemorial; label: string }[] = [
  { campo: 'areaComum', label: 'Comum' },
  { campo: 'areaGaragem', label: 'Garagem' },
  { campo: 'areaPrivativa', label: 'Privativa' },
  { campo: 'soma', label: 'Total' },
  { campo: 'fracaoPct', label: 'Fração %' },
];

// Instituição e Convenção sempre saíram com 2 casas em tudo — sem escolha, continuam assim.
const CASAS_PROSA: Record<CampoDescricaoMemorial, number> = { areaComum: 2, areaGaragem: 2, areaPrivativa: 2, soma: 2, fracaoPct: 2 };

/** Campos que de fato aparecem na frase desta unidade (sem valor = nem adianta oferecer o botão). */
export function camposDaUnidade(u: Unidade, semFracao: boolean, incluirFracao = true): CampoDescricaoMemorial[] {
  if (semFracao) return ['soma'];
  return CAMPOS_DESCRICAO.map(c => c.campo).filter(c =>
    c === 'areaComum' ? u.areaComum > 0
      : c === 'areaGaragem' ? u.areaGaragem > 0 && u.garagemNoPavimento !== false
        : c === 'areaPrivativa' ? u.areaPrivativa > 0
          : c === 'fracaoPct' ? incluirFracao
            : true
  );
}

export function useDescricaoPavimentos(doc: DocDescricao, trabalho: Process | undefined, onSaved?: () => void, overrides?: QuadroFracaoOverrides) {
  const tecnico = trabalho?.tecnico;
  const padrao = doc === 'memorial' ? CASAS_DESCRICAO_PADRAO : CASAS_PROSA;
  const casas = (doc === 'memorial' ? tecnico?.memorialCasasDescricao : tecnico?.casasDescricaoDoc?.[doc]) || {};
  const casasEfetivas = Object.fromEntries(CAMPOS_DESCRICAO.map(({ campo }) => [campo, casas[campo] ?? padrao[campo]])) as Record<CampoDescricaoMemorial, number>;

  const ocultos = (u: Unidade): CampoDescricaoMemorial[] => (doc === 'memorial' ? u.memorialOcultar : u.descricaoOcultar?.[doc]) || [];

  function salvarCasas(novas: Partial<Record<CampoDescricaoMemorial, number>>) {
    if (!trabalho?.tecnico) return;
    const t = trabalho.tecnico;
    updateProcess({
      ...trabalho,
      tecnico: doc === 'memorial'
        ? { ...t, memorialCasasDescricao: novas }
        : { ...t, casasDescricaoDoc: { ...(t.casasDescricaoDoc || {}), [doc]: novas } },
    });
    onSaved?.();
  }

  return {
    editavel: !!tecnico,
    casas: casasEfetivas,
    personalizado: Object.keys(casas).length > 0,
    ocultos,
    /** Valores da linha formatados com as casas escolhidas deste documento. */
    formatar: (p: Omit<LinhaFracao, 'fracaoM2'> & { fracaoM2?: number }) =>
      formatarLinhaDescricao({ ...p, fracaoM2: p.fracaoM2 ?? 0 }, casasEfetivas, overrides),
    ajustarCasas(campo: CampoDescricaoMemorial, delta: number) {
      salvarCasas({ ...casas, [campo]: Math.max(0, Math.min(6, casasEfetivas[campo] + delta)) });
    },
    restaurar: () => salvarCasas({}),
    alternar(unidadeId: string, campo: CampoDescricaoMemorial) {
      if (!trabalho?.tecnico) return;
      const units = trabalho.tecnico.units.map(u => {
        if (u.id !== unidadeId) return u;
        const atuais = ocultos(u);
        const novos = atuais.includes(campo) ? atuais.filter(c => c !== campo) : [...atuais, campo];
        return doc === 'memorial' ? { ...u, memorialOcultar: novos } : { ...u, descricaoOcultar: { ...(u.descricaoOcultar || {}), [doc]: novos } };
      });
      updateProcess({ ...trabalho, tecnico: { ...trabalho.tecnico, units } });
      onSaved?.();
    },
  };
}

type Controle = ReturnType<typeof useDescricaoPavimentos>;

export function BarraCasasDescricao({ controle, semFracao, rotuloRestaurar, nota }: { controle: Controle; semFracao: boolean; rotuloRestaurar: string; nota: string }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-3 px-2.5 py-2 rounded-lg bg-surface-2 border border-3 text-[11px] text-mute-2 font-sans">
      <span className="font-medium text-foreground">Casas decimais no texto:</span>
      {CAMPOS_DESCRICAO.filter(c => !semFracao || c.campo === 'soma').map(({ campo, label }) => {
        const n = controle.casas[campo];
        return (
          <span key={campo} className="flex items-center gap-0.5">
            {label}
            <button onClick={() => controle.ajustarCasas(campo, -1)} disabled={n <= 0} title={`Menos casas em ${label}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
              <ChevronLeft className="w-3 h-3" />
            </button>
            <span className="font-mono-hbs text-foreground w-3 text-center">{n}</span>
            <button onClick={() => controle.ajustarCasas(campo, 1)} disabled={n >= 6} title={`Mais casas em ${label}`} className="w-4 h-4 grid place-items-center rounded hover:bg-surface-3 hover:text-foreground disabled:opacity-30">
              <ChevronRight className="w-3 h-3" />
            </button>
          </span>
        );
      })}
      {controle.personalizado && (
        <button onClick={controle.restaurar} className="flex items-center gap-1 hover:text-foreground">
          <RotateCcw className="w-3 h-3" /> {rotuloRestaurar}
        </button>
      )}
      <span className="basis-full text-[10.5px]">{nota}</span>
    </div>
  );
}

export function BotoesNoTexto({ controle, unidade, campos, ondeFica }: { controle: Controle; unidade: Unidade; campos: CampoDescricaoMemorial[]; ondeFica: string }) {
  if (campos.length === 0) return null;
  return (
    <div className="no-print flex flex-wrap items-center gap-1 -mt-1.5 mb-3 text-[10.5px] font-sans">
      <span className="text-mute-3 mr-0.5">No texto:</span>
      {campos.map(campo => {
        const oculto = controle.ocultos(unidade).includes(campo);
        const label = CAMPOS_DESCRICAO.find(c => c.campo === campo)!.label;
        return (
          <button
            key={campo}
            onClick={() => controle.alternar(unidade.id, campo)}
            title={oculto ? `${label}: ${ondeFica} — clique para voltar ao texto` : `${label}: aparece no texto — clique para tirar`}
            className={cn('h-5 px-1.5 rounded border transition-colors', oculto ? 'border-dashed border-border text-mute-3 line-through' : 'border-accent/40 bg-accent-soft text-accent')}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
