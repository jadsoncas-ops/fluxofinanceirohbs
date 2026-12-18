import type { KeyboardEvent } from 'react';

/** Linha ou cartão clicável que não é um <button> (tem botões dentro): também abre pelo teclado,
 *  com Tab até ela e Enter ou espaço. Teclas apertadas em botões de dentro não disparam a linha. */
export function clicavel(acao: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick: acao,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); acao(); }
    },
  };
}
