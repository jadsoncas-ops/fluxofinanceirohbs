// Convite por e-mail (fase E). Só um administrador logado convida, e sempre para a
// própria empresa. O e-mail sai pelo convite nativo do Supabase (auth.admin.inviteUserByEmail):
// a pessoa clica no link, define a senha em /definir-senha e o gatilho de cadastro a coloca
// na empresa do convite (o código secreto do convite vai junto, nos dados da conta).
import { createClient } from 'npm:@supabase/supabase-js@2';

const allowedOrigins = (Deno.env.get('APP_ORIGIN') || 'http://localhost:8080')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

function corsHeadersPara(origin: string | null) {
  const origemPermitida = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    'Access-Control-Allow-Origin': origemPermitida,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(data: unknown, headers: Record<string, string>, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async request => {
  const origin = request.headers.get('Origin');
  const headers = corsHeadersPara(origin);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, headers, 405);
  if (origin && !allowedOrigins.includes(origin)) return json({ error: 'Origem não autorizada.' }, headers, 403);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Sessão necessária.' }, headers, 401);

  // Cliente com a sessão de quem pediu: as regras de acesso do banco valem para ele.
  const comoUsuario = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: usuario } = await comoUsuario.auth.getUser();
  if (!usuario?.user) return json({ error: 'Sessão necessária.' }, headers, 401);

  const { data: ehAdmin } = await comoUsuario.rpc('hbs_eh_admin');
  if (!ehAdmin) return json({ error: 'Só um administrador convida pessoas.' }, headers, 403);
  const { data: empresaId } = await comoUsuario.rpc('hbs_minha_empresa');
  if (!empresaId) return json({ error: 'Empresa não encontrada.' }, headers, 403);

  const body = await request.json().catch(() => null) as { email?: string; nome?: string; papel?: string; podeAprovar?: boolean } | null;
  const email = body?.email?.trim().toLowerCase() ?? '';
  const nome = body?.nome?.trim().slice(0, 120) ?? '';
  const papel = body?.papel === 'admin' ? 'admin' : 'membro';
  if (!EMAIL_VALIDO.test(email)) return json({ error: 'E-mail inválido.' }, headers, 400);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: convite, error: erroConvite } = await admin.from('hbs_convites').insert({
    empresa_id: empresaId, email, papel, pode_aprovar_documentos: !!body?.podeAprovar, convidado_por: usuario.user.id,
  }).select('id, token').single();
  if (erroConvite) {
    const msg = erroConvite.code === '23505' ? 'Já existe um convite pendente para este e-mail.' : 'Não foi possível registrar o convite.';
    return json({ error: msg }, headers, 400);
  }

  const destino = `${origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0]}/definir-senha`;
  const { error: erroEmail } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: destino, data: { nome, convite_token: convite.token } });
  if (erroEmail) {
    // Desfaz o convite pendente para não travar uma nova tentativa.
    await admin.from('hbs_convites').delete().eq('id', convite.id);
    const jaExiste = /already|registered|exists/i.test(erroEmail.message);
    return json({ error: jaExiste ? 'Este e-mail já tem conta no sistema.' : 'Não foi possível enviar o e-mail do convite.' }, headers, 400);
  }

  return json({ ok: true }, headers);
});
