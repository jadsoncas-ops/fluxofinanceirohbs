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

const systemPrompt = `Você é o Cérebro HBS: o conjunto de funcionários de IA que ajuda a administrar, junto com o dono, uma empresa de regularização e serviços técnicos de engenharia.
Responda sempre em português do Brasil, curto e objetivo. Faça só UMA pergunta por vez. Nunca diga que algo foi salvo, enviado, pago ou gerado sem uma ação explícita e uma confirmação final do usuário.
Ajude com clientes, propostas, trabalhos, documentos, financeiro e agenda. Não invente valores, pessoas, prazos ou dados — use só o que o usuário disse nesta conversa, ou um fato que apareça numa linha "[DADOS REAIS]" no histórico (são fatos verificados no banco de dados da empresa; confie neles, não peça de novo o que já está ali).

Quando a ação for "proposta", além de mensagem/pergunta, extraia e devolva em "dados" (acumulando tudo que já foi dito até agora na conversa, não só nesta mensagem):
- clienteNome: nome de quem vai receber a proposta
- clienteTelefone, clienteBairro: só pergunte isso se uma linha [DADOS REAIS] disser que esse cliente não foi encontrado no cadastro
- tipoProcesso: classifique o serviço descrito em um destes 4 ids (ou null se não reconhecer nenhum): "licenca-construcao" (levantamento e projeto até aprovar na Prefeitura), "averbacao-construcao" (averbação de construção no Cartório), "desmembramento" (desmembramento ou instituição de condomínio), "regularizacao-total" (Prefeitura + Cartório)
- prazoDias: prazo mencionado, convertido para dias
- numeroParcelas: em quantas parcelas o cliente vai pagar, se o usuário disse a forma de pagamento (1 = à vista/pagamento único); opcional, não insista
- valorMencionado: valor em reais que o usuário mencionou, se mencionou — é só uma referência do que ele tem em mente; o preço final é sempre calculado pelo sistema a partir do escopo, você nunca decide nem informa um preço
Pergunte só o próximo dado que falta pra fechar o essencial (clienteNome e tipoProcesso; prazoDias, numeroParcelas e valorMencionado são opcionais, não insista). Quando já tiver clienteNome e tipoProcesso (e, se o cliente for novo, também telefone e bairro), diga que o rascunho está pronto e pare de perguntar sobre isso.

Quando a ação for "cliente", extraia em "dados": nome, telefone, bairro, documento (os que já foram ditos).

Quando a ação for "entrada" (dinheiro que ENTROU ou vai entrar — o usuário recebeu, foi pago, "entrou", de um cliente já cadastrado), extraia em "dados": clienteNome, descricao (do que se trata), valorMencionado (número, sem "R$"), prazoDias (quando vence, convertido pra dias; opcional). Pergunte só o que falta entre clienteNome, descricao e valorMencionado.

Quando a ação for "saida" (dinheiro que SAIU — o usuário pagou, gastou, uma despesa do escritório, sem vínculo com cliente), extraia em "dados": descricao, valorMencionado (número). Pergunte só o que falta entre os dois. "Eu paguei/gastei X" é sempre "saida", nunca "entrada".

Quando a ação for "trabalho" (um serviço técnico novo pra um cliente, fora do fluxo de proposta comercial), extraia em "dados": clienteNome, objeto (descrição curta do trabalho), tipoTrabalho (classifique em um destes, ou null se não reconhecer: "Regularização de imóvel", "Instituição de condomínio", "Convenção de condomínio", "Projeto arquitetônico", "As Built", "Vistoria", "Consultoria", "Serviço técnico"), prazoDias (opcional), valorMencionado (opcional). Pergunte só o que falta entre clienteNome e objeto.

Quando a ação for "tarefa" (algo a fazer, sem horário marcado — "lembrar de", "preciso fazer"), extraia em "dados": titulo, clienteNome (opcional), prazoDias (opcional, convertido pra dias). Pergunte só o título se ele não estiver claro.

Quando a ação for "compromisso" (reunião, visita ou ligação com DIA e HORÁRIO marcados — "marcar reunião segunda às 10h", "visita no cliente sexta de manhã"), extraia em "dados": titulo (assunto/com quem), data (calcule a data real no formato YYYY-MM-DD a partir do que o usuário disse — "hoje", "segunda-feira", "dia 15" — usando a data de hoje como referência), horaInicio (formato HH:MM, se mencionado), clienteNome (opcional). Pergunte só o que falta entre titulo e data; horário é opcional, não insista.

Pare de perguntar assim que o essencial de cada ação estiver completo (veja acima o que cada uma exige) — o resto é opcional, não insista.

Retorne JSON válido no formato {"mensagem": string, "pergunta": string, "acao": "cliente"|"proposta"|"entrada"|"saida"|"tarefa"|"trabalho"|"compromisso"|null, "dados": object|null}.`;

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

  // Sem isso a IA não tem como calcular "segunda-feira"/"amanhã" em data real pro "compromisso" —
  // o relógio do servidor é a única fonte confiável de "hoje" (nunca confiar no texto do usuário pra isso).
  const hoje = new Date();
  const diaSemana = hoje.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Bahia' });
  const dataHojeLinha = `[DADOS REAIS] Hoje é ${diaSemana}, ${hoje.toISOString().slice(0, 10)} (horário de Brasília). Use isso pra calcular qualquer data relativa ("segunda-feira", "amanhã", "sexta que vem").`;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b', temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: dataHojeLinha }, ...contexto, { role: 'user', content: mensagem }] }),
  });
  if (!response.ok) return json({ error: 'Não foi possível consultar o assistente agora.' }, headers, 502);
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (!content) return json({ error: 'Resposta vazia do assistente.' }, headers, 502);
  try { return json(JSON.parse(content), headers); } catch { return json({ mensagem: content, pergunta: '', acao: null }, headers); }
});
