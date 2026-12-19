import { supabase } from '@/integrations/supabase/client';
import { emDemonstracao, sairDaDemonstracao } from '@/lib/demo/modo';
import type { Database } from '@/integrations/supabase/types';
import { dadosDoAceite, LEGAL } from '@/lib/legal';

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function checkInviteCode(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('hbs_check_invite_code', { code });
  if (error) throw error;
  return !!data;
}

/** Cria a conta. Com `empresaNome`, abre uma empresa nova (a pessoa vira administradora);
 *  com `inviteCode`, entra na empresa dona do código. Quem decide o acesso é o banco
 *  (gatilho hbs_criar_perfil_no_cadastro), não esta tela. */
export async function signUp(email: string, password: string, nome: string, opcoes: { inviteCode?: string; empresaNome?: string }) {
  const inviteCode = opcoes.inviteCode?.trim() ?? '';
  const empresaNome = opcoes.empresaNome?.trim() ?? '';
  if (!empresaNome) {
    const valido = await checkInviteCode(inviteCode);
    if (!valido) throw new Error('Código de convite inválido.');
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { ...(empresaNome ? { nome, empresa_nome: empresaNome } : { nome, convite: inviteCode }), ...dadosDoAceite() },
      emailRedirectTo: `${window.location.origin}/`,
    },
  });
  if (error) throw error;
}

/** Envia o e-mail com o link para criar uma senha nova. */
export async function pedirNovaSenha(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/definir-senha` });
  if (error) throw error;
}

/** Grava a senha nova de quem chegou pelo link do e-mail (recuperação ou convite). */
export async function definirSenha(password: string, aceitouTermos = false) {
  const { error } = await supabase.auth.updateUser(aceitouTermos ? { password, data: dadosDoAceite() } : { password });
  if (error) throw error;
}

export interface MinhaEmpresa { id: string; nome: string; primeiro_acesso_concluido: boolean; plano?: string; teste_ate?: string | null; pago_ate?: string | null }

/** Empresa de quem está logado. Antes da migração da fase E não há a coluna de primeiro
 *  acesso; aí trata como concluído para não prender ninguém na tela de configuração. */
export async function minhaEmpresa(): Promise<MinhaEmpresa | null> {
  const { data, error } = await supabase.from('hbs_empresas').select('id, nome, primeiro_acesso_concluido, plano, teste_ate, pago_ate').maybeSingle();
  if (!error && data) return data;
  // Antes da migração de planos as colunas não existem: lê só o básico.
  const basico = await supabase.from('hbs_empresas').select('id, nome, primeiro_acesso_concluido').maybeSingle();
  return basico.data ?? null;
}

export async function concluirPrimeiroAcesso() {
  const { error } = await supabase.rpc('hbs_concluir_primeiro_acesso');
  if (error) throw error;
}

export async function renomearEmpresa(nome: string) {
  const { error } = await supabase.rpc('hbs_renomear_empresa', { nome });
  if (error) throw error;
}

export interface ConvitePendente { id: string; email: string; papel: string; pode_aprovar_documentos: boolean; criado_em: string; aceito_em: string | null }

/** Só administradores: manda o convite por e-mail (função do servidor convidar-membro). */
export async function convidarPorEmail(email: string, papel: 'admin' | 'membro', podeAprovar: boolean, nome?: string) {
  const { data, error } = await supabase.functions.invoke('convidar-membro', { body: { email, papel, podeAprovar, nome } });
  if (error) {
    const corpo = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(corpo?.error || 'Não foi possível enviar o convite.');
  }
  if (data?.error) throw new Error(data.error);
}

/** Só administradores: convites da empresa ainda não aceitos. */
export async function listarConvites(): Promise<ConvitePendente[]> {
  const { data, error } = await supabase.from('hbs_convites')
    .select('id, email, papel, pode_aprovar_documentos, criado_em, aceito_em').is('aceito_em', null).order('criado_em', { ascending: false });
  if (error) return [];
  return data ?? [];
}

/** Só administradores: cancela um convite que ainda não foi aceito. */
export async function cancelarConvite(id: string) {
  const { error } = await supabase.from('hbs_convites').delete().eq('id', id);
  if (error) throw error;
}

export async function signOut() {
  if (emDemonstracao()) return sairDaDemonstracao();
  // Só este aparelho: o padrão (global) desconectava também o celular e os outros computadores.
  await supabase.auth.signOut({ scope: 'local' });
  // Recarrega a página: os dados ficam em memória e não podem passar para quem entrar depois
  // (outra pessoa ou outra empresa) na mesma aba.
  window.location.replace('/login');
}

/** Membros da equipe (só membros conseguem ler). */
export async function listarEquipe(): Promise<{ id: string; nome: string | null; role: string; pode_aprovar_documentos: boolean }[]> {
  const { data, error } = await supabase.from('hbs_profiles').select('id, nome, role, pode_aprovar_documentos').order('created_at');
  if (error) throw error;
  return data ?? [];
}

/** Só administradores: muda o papel de outra pessoa. */
export async function definirPapel(usuario: string, papel: 'admin' | 'membro') {
  const { error } = await supabase.rpc('hbs_definir_papel', { usuario, papel });
  if (error) throw error;
}

/** Só administradores: liga ou desliga quem aprova documentos. */
export async function definirAprovador(usuario: string, pode: boolean) {
  const { error } = await supabase.rpc('hbs_definir_aprovador', { usuario, pode });
  if (error) throw error;
}

/** Só administradores: código de convite atual. */
export async function verConvite(): Promise<string> {
  const { data, error } = await supabase.rpc('hbs_ver_convite');
  if (error) throw error;
  return data ?? '';
}

/** Só administradores: troca o código de convite (o anterior deixa de valer). */
export async function gerarConvite(): Promise<string> {
  const { data, error } = await supabase.rpc('hbs_gerar_convite');
  if (error) throw error;
  return data ?? '';
}

/** Quantidade de contas já cadastradas — usado só pra esconder o link de cadastro. */
export async function countProfiles(): Promise<number> {
  const { data, error } = await supabase.rpc('hbs_profiles_count');
  if (error) throw error;
  return data ?? 0;
}

/** true se a pessoa ainda não aceitou a versão atual dos termos (convidado, ou termos mudaram). */
export function precisaAceitarTermos(metadados: Record<string, unknown> | undefined): boolean {
  return metadados?.termos_versao !== LEGAL.versao;
}

// ── Plataforma (só o dono da plataforma) ─────────────────────────────────────

export async function souDonoDaPlataforma(): Promise<boolean> {
  const { data, error } = await supabase.rpc('hbs_sou_dono_da_plataforma');
  return !error && !!data;
}

export type EmpresaDaPlataforma = Database['public']['Functions']['hbs_plataforma_empresas']['Returns'][number];

export async function empresasDaPlataforma(): Promise<EmpresaDaPlataforma[]> {
  const { data, error } = await supabase.rpc('hbs_plataforma_empresas');
  if (error) throw error;
  return data ?? [];
}

export async function definirPlanoDaEmpresa(empresa: string, plano: string, pagoAte: string | null, obs?: string) {
  const { error } = await supabase.rpc('hbs_plataforma_definir_plano', { empresa, novo_plano: plano, novo_pago_ate: pagoAte, obs: obs ?? null });
  if (error) throw error;
}

/** Regra da senha nova (a mesma conferida na tela). Devolve o problema, ou null se estiver boa. */
export function problemaNaSenhaNova(atual: string, nova: string, confirmacao: string): string | null {
  if (nova.length < 8) return 'A senha nova precisa ter pelo menos 8 caracteres.';
  if (nova === atual) return 'A senha nova precisa ser diferente da atual.';
  if (nova !== confirmacao) return 'A confirmação não é igual à senha nova.';
  return null;
}

/** Troca a senha de quem está logado: confere a atual entrando de novo e só então grava a nova. */
export async function trocarSenha(atual: string, nova: string) {
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) throw new Error('Sua sessão expirou. Entre de novo para trocar a senha.');
  const { error: erroAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
  if (erroAtual) throw new Error('A senha atual não confere.');
  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) throw error;
}
