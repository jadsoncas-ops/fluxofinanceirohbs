/** Id fixo da HBS, a primeira empresa do banco (migração 20261215180000_multiempresa.sql). */
export const EMPRESA_HBS_ID = '00000000-0000-4000-8000-000000000001';

/** As logos que vêm no código (src/assets) são da HBS: só ela as usa como padrão quando não
 *  enviou uma logo em Configurações. Outra empresa sem logo mostra o próprio nome. */
export function usaMarcaPadraoHbs(empresaId: string | null | undefined): boolean {
  return empresaId === EMPRESA_HBS_ID;
}

/** Marca, na aba atual, que o administrador escolheu "Terminar depois" no Primeiro acesso. */
export const ADIAR_PRIMEIRO_ACESSO = 'hbs_primeiro_acesso_depois';

let empresaAtual: string | null = null;

/** Gravado pelo storage ao carregar os dados (id da empresa de quem está logado). */
export function definirEmpresaAtual(id: string | null | undefined) {
  empresaAtual = id ?? null;
}

export function empresaAtualEhHbs(): boolean {
  return usaMarcaPadraoHbs(empresaAtual);
}

let cidadeDaEmpresa = '';
let nomeDaEmpresaAtual = '';
let nomeFantasiaAtual = '';
let pixDaEmpresa: { chave: string; nome: string } | null = null;

/** Gravado pelo storage sempre que a configuração da empresa carrega ou muda. */
export function definirConfigDaEmpresa(config: { cidade?: string; nomeFantasia?: string; razaoSocial?: string; chavePix?: string }) {
  cidadeDaEmpresa = config.cidade?.trim() ?? '';
  nomeFantasiaAtual = config.nomeFantasia?.trim() ?? '';
  nomeDaEmpresaAtual = (config.nomeFantasia || config.razaoSocial || '').trim();
  // O nome no Pix deve ser o do titular da conta: razão social primeiro.
  pixDaEmpresa = config.chavePix?.trim() ? { chave: config.chavePix.trim(), nome: (config.razaoSocial || config.nomeFantasia || '').trim() } : null;
}

/** Chave Pix e titular, se a empresa cadastrou a chave em Configurações. */
export function chavePixDaEmpresa(): { chave: string; nome: string; cidade: string } | null {
  return pixDaEmpresa ? { ...pixDaEmpresa, cidade: cidadePadrao() } : null;
}

/** Nome que assina mensagens a clientes: o de Configurações; sem ele, "HBS Engenharia" só para a HBS. */
export function nomeDaEmpresa(): string {
  // A HBS sempre assinou 'HBS Engenharia'; sem nome fantasia, continua assim em vez da razão social.
  if (empresaAtualEhHbs()) return nomeFantasiaAtual || 'HBS Engenharia';
  return nomeDaEmpresaAtual || 'nossa equipe';
}

/** Cidade usada como padrão nos documentos: a de Configurações › Empresa; sem ela, Itabuna só
 *  para a HBS (onde sempre foi o padrão) e vazio para as outras empresas. */
export function cidadePadrao(): string {
  return cidadeDaEmpresa || (empresaAtualEhHbs() ? 'Itabuna' : '');
}
