import { supabase } from '@/integrations/supabase/client';
import type { DadosExtraidos } from '@/lib/producao/extracaoDocumento';

const MAX_PAGINAS = 3; // limite de imagens por pedido do modelo de visão do Groq (Qwen 3.8)
const LADO_MAX = 1600; // px — legível pro modelo e dentro do limite de ~4 MB da requisição
const MIN_TEXTO_UTIL = 200; // menos que isso num PDF = provavelmente escaneado (só imagem)

export interface ConteudoDocumento {
  texto?: string;
  imagens?: string[];
  paginas: number;
}

function canvasParaJpeg(canvas: HTMLCanvasElement) {
  return canvas.toDataURL('image/jpeg', 0.82);
}

async function imagemParaJpeg(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não consegui abrir a imagem.'));
      el.src = url;
    });
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvasParaJpeg(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** PDF: tenta o texto (PDF digital, como os gerados pelo próprio app); se quase não houver texto,
 *  é escaneado — vira imagem das primeiras páginas. A biblioteca só carrega quando precisa. */
async function lerPdf(arquivo: File): Promise<ConteudoDocumento> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await arquivo.arrayBuffer() }).promise;
  const total = pdf.numPages;

  const partes: string[] = [];
  for (let i = 1; i <= Math.min(total, 20); i++) {
    const pagina = await pdf.getPage(i);
    const conteudo = await pagina.getTextContent();
    partes.push(conteudo.items.map(item => ('str' in item ? item.str : '')).join(' '));
  }
  const texto = partes.join('\n\n').replace(/[ \t]+/g, ' ').trim();
  if (texto.length >= MIN_TEXTO_UTIL) return { texto, paginas: total };

  const imagens: string[] = [];
  for (let i = 1; i <= Math.min(total, MAX_PAGINAS); i++) {
    const pagina = await pdf.getPage(i);
    const base = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: Math.min(2, LADO_MAX / Math.max(base.width, base.height)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await pagina.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
    imagens.push(canvasParaJpeg(canvas));
  }
  return { imagens, paginas: total };
}

export async function prepararArquivos(arquivos: File[]): Promise<ConteudoDocumento> {
  const pdf = arquivos.find(a => a.type === 'application/pdf' || a.name.toLowerCase().endsWith('.pdf'));
  if (pdf) return lerPdf(pdf);
  const fotos = arquivos.filter(a => a.type.startsWith('image/')).slice(0, MAX_PAGINAS);
  if (fotos.length === 0) throw new Error('Envie um PDF ou fotos (JPG, PNG).');
  return { imagens: await Promise.all(fotos.map(imagemParaJpeg)), paginas: fotos.length };
}

export async function extrairDadosDoDocumento(conteudo: ConteudoDocumento): Promise<{ dados: DadosExtraidos; modo: 'texto' | 'imagem' }> {
  const { data, error } = await supabase.functions.invoke('ler-documento', {
    body: conteudo.texto ? { texto: conteudo.texto } : { imagens: conteudo.imagens },
  });
  if (error) {
    // A função devolve a mensagem amigável no corpo; o cliente do Supabase embrulha num erro genérico.
    const ctx = (error as { context?: Response }).context;
    const corpo = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    if (ctx?.status === 404) throw new Error('A leitura de documentos ainda não foi publicada no Supabase.');
    if (corpo?.detalhe) console.warn('ler-documento:', corpo.detalhe);
    throw new Error(corpo?.error || 'Não consegui ler o documento agora.');
  }
  if (!data?.dados || typeof data.dados !== 'object') throw new Error('A IA não devolveu dados.');
  return { dados: data.dados as DadosExtraidos, modo: data.modo === 'imagem' ? 'imagem' : 'texto' };
}
