const allowedOrigins = (Deno.env.get('APP_ORIGIN') || 'http://localhost:8080,http://127.0.0.1:5175')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// O header precisa ecoar a origem de quem está pedindo (quando ela está na lista) — devolver
// sempre a primeira origem configurada quebra o CORS pra qualquer outra origem permitida.
function corsHeadersPara(origin: string | null) {
  const origemPermitida = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    'Access-Control-Allow-Origin': origemPermitida,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const systemPrompt = `Você é o Assistente HBS, uma pessoa simples e objetiva que ajuda a administrar uma empresa de regularização e serviços técnicos.
Responda em português do Brasil. Faça uma pergunta por vez. Nunca diga que algo foi salvo, enviado, pago ou gerado sem uma ação explícita e uma confirmação final do usuário.
Ajude com clientes, propostas, trabalhos, documentos, financeiro e agenda. Não invente valores, pessoas ou prazos. Quando faltarem dados, peça somente o próximo dado mais importante.
Retorne JSON válido no formato {"mensagem": string, "pergunta": string, "acao": "cliente"|"proposta"|"entrada"|"saida"|"tarefa"|"trabalho"|null}.`;

function json(data: unknown, headers: Record<string, string>, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

async function validarSessao(request: Request) {
  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization?.startsWith('Bearer ') || !supabaseUrl || !anonKey) return false;
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authorization } });
  return response.ok;
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin');
  const headers = corsHeadersPara(origin);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, headers, 405);
  if (origin && !allowedOrigins.includes(origin)) return json({ error: 'Origem não autorizada.' }, headers, 403);
  if (!await validarSessao(request)) return json({ error: 'Sessão necessária.' }, headers, 401);

  // Groq: camada gratuita real (sem cartão), API compatível com o formato da OpenAI — só troca a
  // URL, a chave e o modelo.
  const apiKey = Deno.env.get('GROQ_API_KEY');
  if (!apiKey) return json({ error: 'Assistente de IA ainda não configurado no servidor.' }, headers, 503);

  const body = await request.json().catch(() => null) as { mensagem?: string; contexto?: string[] } | null;
  const mensagem = body?.mensagem?.trim().slice(0, 1200);
  if (!mensagem) return json({ error: 'Mensagem obrigatória.' }, headers, 400);
  const contexto = (body?.contexto || []).filter((item): item is string => typeof item === 'string').slice(-6).map((item) => ({ role: 'user', content: item.slice(0, 800) }));

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b', temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: systemPrompt }, ...contexto, { role: 'user', content: mensagem }] }),
  });
  if (!response.ok) return json({ error: 'Não foi possível consultar o assistente agora.' }, headers, 502);
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (!content) return json({ error: 'Resposta vazia do assistente.' }, headers, 502);
  try { return json(JSON.parse(content), headers); } catch { return json({ mensagem: content, pergunta: '', acao: null }, headers); }
});
