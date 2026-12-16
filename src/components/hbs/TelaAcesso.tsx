import type { ReactNode } from 'react';
import { BRAND_NAME, LOGO_FUNDO_ESCURO } from '@/lib/marca';

/** Etapas desenhadas na linha de cota do painel (ilustração; não são as etapas reais de um trabalho). */
const ETAPAS_COTA = ['Contrato', 'Levant.', 'Projeto', 'Prefeitura', 'Cartório', 'Entrega'];

/** Moldura das telas Entrar, Criar conta, Esqueci a senha e Definir senha (identidade visual,
 *  docs/design/identidade/Identidade-Entrar.dc.html e Identidade-EntrarCelular.dc.html).
 *  Computador: painel azul-marinho com grade de planta à esquerda e formulário à direita.
 *  Celular: grade no topo e o formulário numa folha branca com cantos de 24 px. */
export function TelaAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-white">
      <div className="min-h-full flex flex-col md:flex-row">
        <section className="grade-escura text-white flex-none md:flex-[1.25_1_560px] px-6 pt-7 pb-14 md:px-14 md:py-12 flex flex-col md:justify-between gap-8 md:gap-12">
          <img src={LOGO_FUNDO_ESCURO} alt={BRAND_NAME} className="h-8 md:h-10 w-auto self-start" />

          <div className="flex flex-col gap-2.5 md:gap-[22px] max-w-[600px] md:mt-0 mt-2">
            <span className="font-mono-hbs text-[11px] md:text-[12px] tracking-[.12em] text-brand">
              <span className="md:hidden">ENGENHARIA E ARQUITETURA</span>
              <span className="hidden md:inline">GESTÃO PARA ESCRITÓRIOS DE ENGENHARIA E ARQUITETURA</span>
            </span>
            <h1 className="font-display text-[30px] md:text-[38px] lg:text-[48px] leading-[1.1] font-extrabold -tracking-[.025em]">
              <span className="md:hidden">Seu escritório em ordem.</span>
              <span className="hidden md:inline">Seu escritório em ordem, do croqui à entrega.</span>
            </h1>
            <p className="text-[15px] md:text-[17px] leading-[1.55] text-on-dark-2 max-w-[500px]">
              <span className="md:hidden">Do croqui à entrega, na palma da mão.</span>
              <span className="hidden md:inline">Você abre e já vê o que fazer hoje: o que cobrar, o que gerar e o que destravar.</span>
            </p>
          </div>

          <div className="hidden lg:flex flex-col gap-3.5 max-w-[640px]" aria-hidden>
            <div className="flex items-center gap-2.5">
              <span className="w-px h-3 bg-on-dark-3/60" />
              <span className="flex-1 h-px bg-on-dark-3/60" />
              <span className="font-mono-hbs text-[11px] tracking-[.1em] text-on-dark-3">6 ETAPAS POR TRABALHO</span>
              <span className="flex-1 h-px bg-on-dark-3/60" />
              <span className="w-px h-3 bg-on-dark-3/60" />
            </div>
            <div className="relative flex">
              <span className="absolute left-[8%] right-[8%] top-[5px] h-0.5 bg-brand/55" />
              {ETAPAS_COTA.map((e, i) => (
                <div key={e} className="relative flex-1 flex flex-col items-center gap-2.5">
                  <i className={i === ETAPAS_COTA.length - 1 ? 'block w-3 h-3 rounded-full border-2 border-brand bg-brand' : 'block w-3 h-3 rounded-full border-2 border-brand bg-navy-950'} />
                  <span className={i === ETAPAS_COTA.length - 1 ? 'font-mono-hbs text-[10.5px] tracking-[.06em] uppercase text-white' : 'font-mono-hbs text-[10.5px] tracking-[.06em] uppercase text-on-dark-3'}>{e}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden md:grid self-end grid-cols-[auto_auto] border border-on-dark-3/40 font-mono-hbs text-[10.5px] tracking-[.08em] text-on-dark-3" aria-hidden>
            <span className="px-2.5 py-1.5 border-r border-b border-on-dark-3/40">FOLHA</span>
            <span className="px-2.5 py-1.5 border-b border-on-dark-3/40 text-white">01 / 01</span>
            <span className="px-2.5 py-1.5 border-r border-on-dark-3/40">ESCALA</span>
            <span className="px-2.5 py-1.5 text-white">1 : 1</span>
          </div>
        </section>

        <section className="relative -mt-6 md:mt-0 flex-1 md:flex-[1_1_440px] bg-white rounded-t-[24px] md:rounded-none flex md:items-center justify-center px-6 pt-7 pb-10 md:px-8 md:py-12">
          <div className="w-full max-w-[400px] flex flex-col gap-6">{children}</div>
        </section>
      </div>
    </div>
  );
}

export const CAMPO_ACESSO = 'flex flex-col gap-1.5 text-[14px] font-semibold text-foreground';
/** Botão principal das telas de entrada: 48 px no computador e 52 px no celular. */
export const BOTAO_ACESSO = 'w-full min-h-12 max-md:min-h-[52px] rounded-[12px] text-[15px]';
/** Título das telas de entrada. */
export const TITULO_ACESSO = 'font-display text-[24px] md:text-[30px] font-bold -tracking-[.02em] text-foreground';
