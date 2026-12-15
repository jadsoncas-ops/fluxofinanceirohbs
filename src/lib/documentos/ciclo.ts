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

/** PDF em A4 a partir da imagem de cada folha (o texto não fica selecionável; o HTML guarda o texto). */
export async function gerarPdf(folhas: HTMLElement[]): Promise<Blob> {
  const [{ default: html2canvas }, { default: JsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const larguraPagina = 210;
  const alturaPagina = 297;
  let primeira = true;

  for (const folha of folhas) {
    const canvas = await html2canvas(folha, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      ignoreElements: el => el.classList?.contains('no-print'),
    });
    const pxPorPagina = Math.floor(canvas.width * (alturaPagina / larguraPagina));
    for (let y = 0; y < canvas.height; y += pxPorPagina) {
      const fatia = document.createElement('canvas');
      fatia.width = canvas.width;
      fatia.height = Math.min(pxPorPagina, canvas.height - y);
      fatia.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, fatia.height, 0, 0, canvas.width, fatia.height);
      if (!primeira) pdf.addPage();
      primeira = false;
      pdf.addImage(fatia.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, larguraPagina, (fatia.height * larguraPagina) / canvas.width);
    }
  }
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
