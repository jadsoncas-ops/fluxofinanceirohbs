/**
 * Pix "copia e cola" estático com valor (BR Code, padrão EMV do Banco Central). Gerado aqui mesmo,
 * sem banco nem intermediário: o dinheiro cai direto na chave da empresa. Não dá baixa sozinho —
 * a baixa automática depende de um intermediário de pagamento (ver docs/fase-g-pagamentos.md).
 *
 * O identificador (txid) vai no Pix e aparece no extrato, o que ajuda a conferir quem pagou.
 */

export type TipoChavePix = 'cpf' | 'cnpj' | 'telefone' | 'email' | 'aleatoria';

const so = (v: string) => v.replace(/\D/g, '');

/** Reconhece e normaliza a chave como o Banco Central espera. null = chave inválida. */
export function normalizarChavePix(chave: string): { chave: string; tipo: TipoChavePix } | null {
  const c = chave.trim();
  if (!c) return null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return { chave: c.toLowerCase(), tipo: 'aleatoria' };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return { chave: c.toLowerCase(), tipo: 'email' };
  const d = so(c);
  if (c.startsWith('+')) return d.length >= 12 && d.length <= 13 ? { chave: `+${d}`, tipo: 'telefone' } : null;
  if (/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(c)) return { chave: d, tipo: 'cpf' };
  if (/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/.test(c)) return { chave: d, tipo: 'cnpj' };
  // Telefone escrito sem +55: (73) 99999-9999
  if (d.length === 10 || d.length === 11) return { chave: `+55${d}`, tipo: 'telefone' };
  return null;
}

/** Texto como o BR Code aceita: sem acento, só ASCII, até `max` caracteres. */
function ascii(v: string, max: number): string {
  return v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '').trim().slice(0, max);
}

function campo(id: string, valor: string): string {
  return `${id}${String(valor.length).padStart(2, '0')}${valor}`;
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), como pede o BR Code. */
export function crc16(texto: string): string {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface DadosPix {
  chave: string;
  /** Em reais. 0 ou ausente = quem paga digita o valor. */
  valor?: number;
  /** Nome de quem recebe (até 25 caracteres). */
  nome: string;
  /** Cidade de quem recebe (até 15 caracteres). */
  cidade: string;
  /** Identificador que aparece no extrato (letras e números, até 25). */
  identificador?: string;
  /** Mensagem para quem paga (aparece no app do banco, quando o banco mostra). */
  descricao?: string;
}

/** Monta o Pix copia e cola. Lança erro se a chave for inválida. */
export function montarPixCopiaECola(d: DadosPix): string {
  const chave = normalizarChavePix(d.chave);
  if (!chave) throw new Error('Chave Pix inválida. Confira em Configurações › Empresa.');
  const descricao = d.descricao ? ascii(d.descricao, 40) : '';
  // A conta tem limite de 99 caracteres; a descrição sai se não couber.
  const contaSemDescricao = campo('00', 'br.gov.bcb.pix') + campo('01', chave.chave);
  const conta = descricao && (contaSemDescricao.length + 4 + descricao.length) <= 99 ? contaSemDescricao + campo('02', descricao) : contaSemDescricao;
  const txid = (d.identificador || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const corpo = [
    campo('00', '01'),
    campo('26', conta),
    campo('52', '0000'),
    campo('53', '986'),
    d.valor && d.valor > 0 ? campo('54', d.valor.toFixed(2)) : '',
    campo('58', 'BR'),
    campo('59', ascii(d.nome, 25) || 'Recebedor'),
    campo('60', ascii(d.cidade, 15) || 'Brasil'),
    campo('62', campo('05', txid)),
    '6304',
  ].join('');
  return corpo + crc16(corpo);
}
