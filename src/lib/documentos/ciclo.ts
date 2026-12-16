import { supabase } from '@/integrations/supabase/client';
import type { DocumentSituacao } from '@/lib/types';
import { pastaDaEmpresa } from '@/lib/storage';

/**
 * Ciclo do documento (fase C): aprovar congela a versão (texto, HTML exato e PDF) no banco,
 * e cada envio fica registrado. As tabelas não aceitam alteração nem exclusão; só as
 * funções do banco hbs_aprovar_documento e hbs_registrar_envio gravam nelas.
 */

export interface VersaoAprovada {
  id: string;
  versao: number;
  numero: string | null;
  texto: string;
  htmlPath: string | null;
  pdfPath: string | null;
  aprovadoPorNome: string;
  aprovadoEm: string;
}

export type CanalEnvio = 'whatsapp' | 'email' | 'pdf_baixado' | 'em_maos' | 'protocolo';

export const NOME_CANAL: Record<CanalEnvio, string> = {
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  pdf_baixado: 'PDF baixado',
  em_maos: 'Entregue em mãos',
  protocolo: 'Protocolo',
};

export interface EnvioDocumento {
  id: string;
  versao: number;
  canal: CanalEnvio;
  destinatario: string | null;
  observacao: string | null;
  enviadoPorNome: string;
  enviadoEm: string;
}

/** Situações em que o documento já passou pela aprovação. */
export const SITUACOES_APROVADAS: DocumentSituacao[] = ['Aprovado', 'Enviado', 'Arquivado'];

export async function listarVersoes(documentoId: string): Promise<VersaoAprovada[]> {
  const { data, error } = await supabase
    .from('hbs_documento_versoes')
    .select('id, versao, numero, texto, html_path, pdf_path, aprovado_por_nome, aprovado_em')
    .eq('documento_id', documentoId)
    .order('versao', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(r => ({
    id: r.id, versao: r.versao, numero: r.numero, texto: r.texto, htmlPath: r.html_path, pdfPath: r.pdf_path,
    aprovadoPorNome: r.aprovado_por_nome, aprovadoEm: r.aprovado_em,
  }));
}

export async function listarEnvios(documentoId: string): Promise<EnvioDocumento[]> {
  const { data, error } = await supabase
    .from('hbs_documento_envios')
    .select('id, versao, canal, destinatario, observacao, enviado_por_nome, enviado_em')
    .eq('documento_id', documentoId)
    .order('enviado_em', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(r => ({
    id: r.id, versao: r.versao, canal: r.canal as CanalEnvio, destinatario: r.destinatario, observacao: r.observacao,
    enviadoPorNome: r.enviado_por_nome, enviadoEm: r.enviado_em,
  }));
}

/** CSS da página, para o HTML congelado abrir igual à tela, sem depender do sistema. */
function cssDaPagina(): string {
  const partes: string[] = [];
  for (const folha of Array.from(document.styleSheets)) {
    try {
      partes.push(Array.from(folha.cssRules).map(r => r.cssText).join('\n'));
    } catch {
      // Folha de outro domínio (fontes): não dá para ler; o documento usa fontes do sistema.
    }
  }
  return partes.join('\n');
}

function folhasLimpas(folhas: HTMLElement[]): HTMLElement[] {
  return folhas.map(f => {
    const copia = f.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('.no-print').forEach(e => e.remove());
    copia.querySelectorAll('img').forEach(img => img.setAttribute('src', (img as HTMLImageElement).src));
    return copia;
  });
}

export function montarHtmlCongelado(folhas: HTMLElement[], titulo: string): string {
  const corpo = folhasLimpas(folhas).map(f => f.outerHTML).join('\n');
  const tituloSeguro = titulo.replace(/[<>&]/g, '');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${tituloSeguro}</title>
<style>${cssDaPagina()}</style>
<style>body{background:#fff;margin:0;padding:24px 0}@media print{body{padding:0}}</style>
</head>
<body>
${corpo}
</body>
</html>`;
}

// Mesma página da impressão (src/styles/documento-base.css), em mm.
const PAGINA = { largura: 210, altura: 297, topo: 28, base: 24, esquerda: 30, direita: 20 };

/** Faixa vertical do documento que não pode ser partida entre duas páginas. */
export interface Faixa { topo: number; fim: number }

/**
 * Onde cortar o documento em páginas. Nunca corta dentro de uma faixa (linha de texto, linha de
 * tabela, assinatura), a não ser que ela sozinha não caiba numa página. Devolve o início de cada
 * página mais o fim do conteúdo.
 */
export function calcularCortes(fim: number, limitePrimeira: number, limiteDemais: number, faixas: Faixa[], forcadas: number[] = []): number[] {
  const cortes = [0];
  let inicio = 0;
  for (;;) {
    let y = inicio + (cortes.length === 1 ? limitePrimeira : limiteDemais);
    const forcada = forcadas.filter(f => f > inicio + 1 && f < fim).sort((a, b) => a - b)[0];
    if (forcada !== undefined && forcada <= y) y = forcada;
    else if (y >= fim) break;
    const cheia = y;
    for (let partida = faixas.find(f => f.topo < y && f.fim > y); partida; partida = faixas.find(f => f.topo < y && f.fim > y)) y = partida.topo;
    if (y <= inicio) y = cheia;
    cortes.push(y);
    inicio = y;
  }
  cortes.push(fim);
  return cortes;
}

/** Mede a folha (já sem os controles de tela): o que não se parte, as quebras forçadas e onde o conteúdo acaba. */
function medirFolha(folha: HTMLElement): { faixas: Faixa[]; forcadas: number[]; fim: number } {
  const origem = folha.getBoundingClientRect().top;
  const faixa = (r: DOMRect): Faixa => ({ topo: r.top - origem, fim: r.bottom - origem });
  const faixas = Array.from(folha.querySelectorAll('tr, img, .sd-timbrado, .sd-ass, .sd-nota')).map(e => faixa(e.getBoundingClientRect()));

  const textos = folha.ownerDocument.createTreeWalker(folha, NodeFilter.SHOW_TEXT);
  const trecho = folha.ownerDocument.createRange();
  while (textos.nextNode()) {
    if (!textos.currentNode.textContent?.trim()) continue;
    trecho.selectNodeContents(textos.currentNode);
    // A perna das letras (ç, p, g) é desenhada um pouco abaixo da caixa medida.
    Array.from(trecho.getClientRects()).forEach(r => { const f = faixa(r); faixas.push({ topo: f.topo, fim: f.fim + 3 }); });
  }

  // Cabeçalho de tabela não fica sozinho no pé da página.
  folha.querySelectorAll('table').forEach(t => {
    const linha = t.tBodies[0]?.rows[0];
    if (t.tHead && linha) faixas.push({ topo: faixa(t.tHead.getBoundingClientRect()).topo, fim: faixa(linha.getBoundingClientRect()).fim });
  });

  // Título acompanha o começo do que vem depois; o das assinaturas, a primeira assinatura.
  folha.querySelectorAll('.sd-secao-titulo, .sd-subtitulo').forEach(t => {
    const f = faixa(t.getBoundingClientRect());
    const assinatura = t.closest('.sd-assinaturas')?.querySelector('.sd-ass');
    faixas.push({ topo: f.topo - 2, fim: assinatura ? faixa(assinatura.getBoundingClientRect()).fim : f.fim + 45 });
  });

  const forcadas = Array.from(folha.querySelectorAll('.sd-nova-pagina')).map(e => e.getBoundingClientRect().top - origem);
  const fim = Math.max(...Array.from(folha.children).map(e => e.getBoundingClientRect().bottom - origem));
  return { faixas, forcadas, fim };
}

/** PDF em A4 a partir da imagem de cada folha (o texto não fica selecionável; o HTML guarda o texto),
 *  com o mesmo cabeçalho, rodapé e "Página X de Y" da impressão. */
export async function gerarPdf(folhas: HTMLElement[]): Promise<Blob> {
  const [{ default: html2canvas }, { default: JsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const folhaDaPagina: { folha: HTMLElement; primeira: boolean }[] = [];

  // O html2canvas mede a linha de base com uma <img> solta no body; o "img { display: block }" do Tailwind
  // estraga essa medida e o texto sai deslocado para baixo.
  const ajuste = document.createElement('style');
  ajuste.textContent = 'body > div > img { display: inline-block !important; }';
  document.head.appendChild(ajuste);
  try {

  for (const folha of folhas) {
    const escala = 2;
    let medidas: ReturnType<typeof medirFolha> | undefined;
    const canvas = await html2canvas(folha, {
      scale: escala,
      useCORS: true,
      backgroundColor: '#ffffff',
      ignoreElements: el => el.classList?.contains('no-print'),
      onclone: (_doc, copia) => { medidas = medirFolha(copia); },
    });
    const { faixas, forcadas, fim } = medidas ?? medirFolha(folha);
    const pxPorMm = canvas.width / escala / PAGINA.largura;
    const cortes = calcularCortes(fim, (PAGINA.altura - PAGINA.base) * pxPorMm, (PAGINA.altura - PAGINA.topo - PAGINA.base) * pxPorMm, faixas, forcadas);

    for (let n = 0; n < cortes.length - 1; n++) {
      const y = Math.round(cortes[n] * escala);
      const altura = Math.max(1, Math.round(cortes[n + 1] * escala) - y);
      const fatia = document.createElement('canvas');
      fatia.width = canvas.width;
      fatia.height = altura;
      const ctx = fatia.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, fatia.width, altura);
      ctx.drawImage(canvas, 0, y, canvas.width, altura, 0, 0, canvas.width, altura);
      if (folhaDaPagina.length > 0) pdf.addPage();
      folhaDaPagina.push({ folha, primeira: n === 0 });
      pdf.addImage(fatia.toDataURL('image/jpeg', 0.92), 'JPEG', 0, n === 0 ? 0 : PAGINA.topo, PAGINA.largura, altura / escala / pxPorMm);
    }
  }
  } finally {
    ajuste.remove();
  }

  const direita = PAGINA.largura - PAGINA.direita;
  folhaDaPagina.forEach(({ folha, primeira }, i) => {
    const { empresa = '', titulo = '', rodape1 = '', rodape2 = '' } = folha.dataset;
    pdf.setPage(i + 1);
    pdf.setFont('helvetica', 'normal').setTextColor(77).setDrawColor(166).setLineWidth(0.14);
    if (!primeira) {
      pdf.setFontSize(7.5);
      pdf.text(empresa, PAGINA.esquerda, 17);
      pdf.text(titulo, direita, 17, { align: 'right' });
      pdf.line(PAGINA.esquerda, 21, direita, 21);
    }
    const base = PAGINA.altura - PAGINA.base;
    pdf.line(PAGINA.esquerda, base + 1, direita, base + 1);
    pdf.setFontSize(7);
    pdf.text([...pdf.splitTextToSize(rodape1, 135), ...pdf.splitTextToSize(rodape2, 135)].filter(Boolean), PAGINA.esquerda, base + 6);
    pdf.setFontSize(7.5);
    pdf.text(`Página ${i + 1} de ${folhaDaPagina.length}`, direita, base + 6, { align: 'right' });
  });
  return pdf.output('blob');
}

/** Congela os arquivos da versão atual e aprova no banco. Devolve a versão aprovada. */
export async function aprovarDocumento(params: { documentoId: string; versao: string; texto: string; folhas: HTMLElement[]; titulo: string }): Promise<number> {
  const marca = `${await pastaDaEmpresa()}/${params.documentoId}/v${params.versao}-${Date.now()}`;
  const html = montarHtmlCongelado(params.folhas, params.titulo);
  const pdf = await gerarPdf(params.folhas);

  const htmlPath = `${marca}.html`;
  const pdfPath = `${marca}.pdf`;
  const envioHtml = await supabase.storage.from('documentos').upload(htmlPath, new Blob([html], { type: 'text/html' }), { contentType: 'text/html' });
  if (envioHtml.error) throw envioHtml.error;
  const envioPdf = await supabase.storage.from('documentos').upload(pdfPath, pdf, { contentType: 'application/pdf' });
  if (envioPdf.error) throw envioPdf.error;

  const { data, error } = await supabase.rpc('hbs_aprovar_documento', { documento: params.documentoId, texto: params.texto, html_path: htmlPath, pdf_path: pdfPath });
  if (error) throw error;
  return data;
}

export async function registrarEnvio(documentoId: string, canal: CanalEnvio, destinatario?: string, observacao?: string): Promise<void> {
  const { error } = await supabase.rpc('hbs_registrar_envio', { documento: documentoId, canal, destinatario: destinatario ?? '', observacao: observacao ?? '' });
  if (error) throw error;
}

/** Link temporário para um arquivo congelado (o bucket é privado). */
export async function linkDoArquivo(caminho: string, segundos = 3600): Promise<string> {
  const { data, error } = await supabase.storage.from('documentos').createSignedUrl(caminho, segundos);
  if (error || !data) throw error ?? new Error('Arquivo não encontrado.');
  return data.signedUrl;
}
