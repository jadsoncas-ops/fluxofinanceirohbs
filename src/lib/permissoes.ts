export type PapelUsuario = 'admin' | 'membro' | string | null | undefined;

export const PERMISSOES = {
  configuracoes: (papel: PapelUsuario) => papel === 'admin',
  financeiroCompleto: (papel: PapelUsuario) => papel === 'admin',
  podeAdministrarEquipe: (papel: PapelUsuario) => papel === 'admin',
  podeOperar: (_papel: PapelUsuario) => true,
} as const;

export function nomeDoPapel(papel: PapelUsuario) {
  return papel === 'admin' ? 'Administrador' : 'Membro da equipe';
}
