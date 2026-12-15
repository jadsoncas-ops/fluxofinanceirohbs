/**
 * Dados da plataforma usados nos Termos de uso e na Política de privacidade (fase H).
 * RASCUNHO: os textos precisam ser revisados por um advogado antes de vender o sistema.
 * Preencha os campos entre colchetes com os dados de quem opera a plataforma.
 */
export const LEGAL = {
  /** Muda sempre que o texto dos termos ou da política mudar; quem aceitou uma versão antiga aceita de novo. */
  versao: '2026-12-15',
  produto: 'Portal de Gestão HBS',
  operador: 'HBS Construção Civil LTDA',
  cnpj: '[CNPJ]',
  endereco: 'Rua Francisco Benício, 140, Sala 01, Térreo, Alto Maron, Itabuna/BA',
  email: 'hbsengenhariacivil@gmail.com',
  foro: '[Cidade/UF do foro]',
};

/** Gravado nos dados da conta quando a pessoa aceita os termos (sem migração: vai no cadastro do Supabase Auth). */
export function dadosDoAceite(): { termos_versao: string; termos_aceitos_em: string } {
  return { termos_versao: LEGAL.versao, termos_aceitos_em: new Date().toISOString() };
}
