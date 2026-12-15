/**
 * Dados da plataforma usados nos Termos de uso e na Política de privacidade (fase H).
 * RASCUNHO: os textos precisam ser revisados por um advogado antes de vender o sistema.
 * Dados de quem opera a plataforma, confirmados em 15/12/2026.
 */
export const LEGAL = {
  /** Muda sempre que o texto dos termos ou da política mudar; quem aceitou uma versão antiga aceita de novo. */
  versao: '2026-12-15',
  produto: 'Portal de Gestão HBS',
  operador: 'HBS Construção Civil LTDA',
  cnpj: '47.032.384/0001-98',
  endereco: 'Rua Francisco Benício, 140, Sala 01, Térreo, Alto Maron, Itabuna/BA',
  email: 'hbsengenhariacivil@gmail.com',
  foro: 'Itabuna/BA',
};

/** Gravado nos dados da conta quando a pessoa aceita os termos (sem migração: vai no cadastro do Supabase Auth). */
export function dadosDoAceite(): { termos_versao: string; termos_aceitos_em: string } {
  return { termos_versao: LEGAL.versao, termos_aceitos_em: new Date().toISOString() };
}
