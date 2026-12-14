// Lê um documento técnico (memorial aprovado, matrícula, planta, quadro de áreas…) e devolve os
// dados técnicos encontrados em JSON, pro app propor o preenchimento — nada é salvo aqui.
// PDF com texto chega como texto (mais preciso); foto ou PDF escaneado chega como imagens e vai
// pro modelo com visão. Groq, camada gratuita, mesma chave do assistente-hbs.

const allowedOrigins = (Deno.env.get('APP_ORIGIN') || 'http://localhost:8080,http://127.0.0.1:5175')
  .split(',')
  .map((origin) => origin.trim())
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

const MAX_IMAGENS = 5;
const MAX_TEXTO = 24000;

const prompt = `Você lê documentos técnicos de engenharia e regularização de imóveis no Brasil (memorial descritivo, quadro de fração ideal, matrícula de cartório, planta, ART, laudo) e extrai os dados do imóvel.
Copie os números EXATAMENTE como aparecem no documento (mesmas casas decimais). Nunca invente nem calcule: se um dado não aparece, deixe de fora.
Devolva só JSON válido neste formato (todos os campos opcionais):
{
  "endereco": string,              // rua, número, bairro, cidade - UF do imóvel
  "matricula": string,             // nº da matrícula no cartório
  "art": string,                   // nº da ART/RRT
  "terreno": number,               // área do terreno em m²
  "frente": number, "fundo": number, "lateralDireita": number, "lateralEsquerda": number, // medidas do lote em metros
  "areasComuns": string,           // itens de uso comum citados (ex.: "escadas, circulação e terraço")
  "proprietarios": [{ "nome": string, "cpf": string }],
  "unidades": [{
    "pavimento": string,           // ex.: "Térreo", "1º Andar"
    "nome": string,                // ex.: "Ap01", "Loja 1", "Casa 2"
    "banheiros": number,
    "areaPrivativa": number, "areaGaragem": number, "areaComum": number, // m², da tabela/quadro se houver
    "comodos": string,             // o que a unidade tem, como escrito no texto (ex.: "02 quartos, sala, cozinha…")
    "inscricao": string            // inscrição imobiliária/municipal
  }],
  "observacao": string             // uma frase curta: que documento é esse e o que não deu pra ler
}
Números: use ponto como separador decimal no JSON (80,36 no documento vira 80.36).`;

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

  const apiKey = Deno.env.get('GROQ_API_KEY');
  if (!apiKey) return json({ error: 'Leitura de documentos ainda não configurada no servidor.' }, headers, 503);

  const body = await request.json().catch(() => null) as { texto?: string; imagens?: string[] } | null;
  const texto = typeof body?.texto === 'string' ? body.texto.trim().slice(0, MAX_TEXTO) : '';
  const imagens = (body?.imagens || [])
    .filter((img): img is string => typeof img === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(img))
    .slice(0, MAX_IMAGENS);
  if (!texto && imagens.length === 0) return json({ error: 'Envie o texto ou as imagens do documento.' }, headers, 400);

  const usarVisao = !texto;
  // Modelos com visão mudam com frequência no Groq: tenta em ordem e pula o que não existir mais.
  // O Qwen 3.8 aceita no máximo 3 imagens por pedido — por isso o limite de 3 abaixo.
  const modelos = usarVisao
    ? [Deno.env.get('GROQ_VISION_MODEL'), 'qwen/qwen3.8-27b', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct']
    : [Deno.env.get('GROQ_MODEL'), 'openai/gpt-oss-120b'];
  const conteudoUsuario = usarVisao
    ? [{ type: 'text', text: 'Extraia os dados técnicos destas páginas. Responda só com o JSON.' }, ...imagens.slice(0, 3).map((url) => ({ type: 'image_url', image_url: { url } }))]
    : `Texto do documento:\n\n${texto}`;

  let ultimoErro = '';
  let limite = false;
  for (const model of modelos.filter((m, i, arr): m is string => !!m && arr.indexOf(m) === i)) {
    // Alguns modelos de visão não aceitam o modo JSON junto com imagem: tenta com e, se recusar, sem.
    for (const modoJson of [true, false]) {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0,
          ...(modoJson ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'system', content: prompt }, { role: 'user', content: conteudoUsuario }],
        }),
      });

      if (response.ok) {
        const resultado = await response.json();
        const conteudo: string = resultado?.choices?.[0]?.message?.content || '';
        // Sem modo JSON o modelo pode cercar o JSON de texto ou de raciocínio: pega o primeiro objeto.
        const inicio = conteudo.indexOf('{');
        const fim = conteudo.lastIndexOf('}');
        try {
          return json({ dados: JSON.parse(conteudo.slice(inicio, fim + 1)), modo: usarVisao ? 'imagem' : 'texto', modelo: model }, headers);
        } catch {
          ultimoErro = `${model}: resposta fora do formato`;
          continue;
        }
      }

      const detalhe = await response.text().catch(() => '');
      console.error('Groq ler-documento', model, modoJson, response.status, detalhe.slice(0, 500));
      ultimoErro = `${model}: ${response.status} ${detalhe.slice(0, 160)}`;
      if (response.status === 429) { limite = true; break; }
      // 404 ou modelo inexistente/desativado: próximo modelo. Outro 400: tenta sem modo JSON.
      if (response.status === 404 || /model_not_found|decommissioned|does not exist/i.test(detalhe)) break;
      if (response.status !== 400) break;
    }
    if (limite) break;
  }

  return json({
    error: limite ? 'Limite gratuito da IA atingido agora. Tente de novo em alguns minutos.' : 'Não consegui ler o documento agora.',
    detalhe: ultimoErro,
  }, headers, 502);
});
