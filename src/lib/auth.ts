import { supabase } from '@/integrations/supabase/client';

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

export async function signUp(email: string, password: string, nome: string, inviteCode: string) {
  // O primeiro usuário é o administrador inicial da empresa e não pode depender
  // de um convite que ainda não existe. Depois que já houver contas, o convite
  // continua obrigatório para impedir cadastros abertos.
  const totalPerfis = await countProfiles();
  if (totalPerfis > 0) {
    const valido = await checkInviteCode(inviteCode);
    if (!valido) throw new Error('Código de convite inválido.');
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    // O convite vai junto: quem decide se a conta ganha acesso é o banco
    // (gatilho hbs_criar_perfil_no_cadastro), não esta tela.
    options: { data: { nome, convite: inviteCode } },
  });
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut();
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
