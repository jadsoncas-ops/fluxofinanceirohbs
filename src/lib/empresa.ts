/** Id fixo da HBS, a primeira empresa do banco (migração 20261215180000_multiempresa.sql). */
export const EMPRESA_HBS_ID = '00000000-0000-4000-8000-000000000001';

/** As logos que vêm no código (src/assets) são da HBS: só ela as usa como padrão quando não
 *  enviou uma logo em Configurações. Outra empresa sem logo mostra o próprio nome. */
export function usaMarcaPadraoHbs(empresaId: string | null | undefined): boolean {
  return empresaId === EMPRESA_HBS_ID;
}

/** Marca, na aba atual, que o administrador escolheu "Terminar depois" no Primeiro acesso. */
export const ADIAR_PRIMEIRO_ACESSO = 'hbs_primeiro_acesso_depois';
