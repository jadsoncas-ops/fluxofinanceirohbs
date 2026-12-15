/**
 * Importação do extrato bancário (OFX) e conciliação com as parcelas em aberto. Sem banco nem
 * intermediário: a empresa baixa o extrato no app do banco e envia aqui; o sistema sugere qual
 * parcela cada crédito paga e a pessoa confirma antes de qualquer baixa.
 */
import type { Client, Transaction } from '@/lib/types';

export interface LancamentoExtrato {
  /** FITID do banco: identifica o lançamento e evita dar baixa duas vezes. */
  id: string;
  data: string; // YYYY-MM-DD
  valor: number; // positivo = crédito
  descricao: string;
}

export interface Extrato {
  banco: string;
  conta: string;
  lancamentos: LancamentoExtrato[];
}

function tag(bloco: string, nome: string): string {
  // OFX 1.x (SGML) não fecha as tags; OFX 2.x (XML) fecha. Lê até o próximo "<" nos dois casos.
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'));
  return m ? m[1].trim() : '';
}

function numero(v: string): number {
  const s = v.replace(/\s/g, '');
  // "1.234,56" (vírgula decimal) ou "1234.56"
  const n = /,\d{1,2}$/.test(s) ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

function decodificar(v: string): string {
  return v.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}

/** Lê um arquivo OFX. Lança erro se não parecer um extrato. */
export function lerOfx(texto: string): Extrato {
  if (!/<OFX>/i.test(texto) || !/<STMTTRN>/i.test(texto)) throw new Error('Este arquivo não parece um extrato OFX. No app do banco, exporte o extrato no formato OFX (Money).');
  const banco = tag(texto, 'BANKID') || tag(texto, 'ORG');
  const conta = tag(texto, 'ACCTID');
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map(b => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0]);
  const lancamentos: LancamentoExtrato[] = [];
  blocos.forEach((b, i) => {
    const d = tag(b, 'DTPOSTED');
    const valor = numero(tag(b, 'TRNAMT'));
    if (!/^\d{8}/.test(d) || Number.isNaN(valor)) return;
    const data = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const descricao = decodificar([tag(b, 'NAME'), tag(b, 'MEMO')].filter(Boolean).filter((v, j, a) => a.indexOf(v) === j).join(' — '));
    const fitid = tag(b, 'FITID') || `${data}|${valor.toFixed(2)}|${descricao}|${i}`;
    lancamentos.push({ id: `${banco}|${conta}|${fitid}`, data, valor: Math.round(valor * 100) / 100, descricao });
  });
  return { banco, conta, lancamentos };
}

// ── Conciliação ──────────────────────────────────────────────────────────────

const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'ltda', 'me', 'eireli', 'sa', 'pix', 'ted', 'doc', 'recebido', 'recebida', 'transferencia', 'credito']);

function palavras(v: string): string[] {
  return v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(p => p.length > 2 && !PALAVRAS_VAZIAS.has(p));
}

/** 0 a 1: quanto do nome do cliente aparece na descrição do extrato. */
export function semelhancaNome(descricao: string, nomeCliente: string): number {
  const nome = palavras(nomeCliente);
  if (!nome.length) return 0;
  const desc = new Set(palavras(descricao));
  return nome.filter(p => desc.has(p)).length / nome.length;
}

function diasEntre(a: string, b: string): number {
  return Math.abs((Date.parse(a) - Date.parse(b)) / 86_400_000);
}

export interface Sugestao {
  /** Parcelas que este crédito paga (uma, ou várias do mesmo cliente que somam o valor). */
  parcelas: Transaction[];
  cliente?: Client;
  /** Confiança da sugestão: o nome bate, ou só o valor. */
  nomeBate: boolean;
}

export interface Conciliacao {
  lancamento: LancamentoExtrato;
  /** Melhor sugestão primeiro. Vazio = nenhuma parcela em aberto com esse valor. */
  sugestoes: Sugestao[];
}

const CENTAVO = 0.005;

/** Parcela em aberto que um cliente deve pagar (mesmo critério da tela A receber). */
export function parcelaEmAberto(t: Transaction): boolean {
  return t.tipo === 'A Receber' && !t.isRepasse && t.status !== 'Concluído' && !!t.clienteId;
}

/**
 * Para cada crédito do extrato ainda não conciliado, sugere as parcelas que ele paga.
 * Só valores exatos: uma parcela com o mesmo valor, ou todas as parcelas em aberto de um cliente
 * cuja soma dá o valor (o Pix da mensagem de cobrança cobra o total). Uma parcela não é sugerida
 * para dois créditos ao mesmo tempo.
 */
export function conciliar(extrato: LancamentoExtrato[], transacoes: Transaction[], clientes: Client[], jaConciliados: Set<string>): Conciliacao[] {
  const abertas = transacoes.filter(parcelaEmAberto);
  const porCliente = new Map<string, Transaction[]>();
  abertas.forEach(t => porCliente.set(t.clienteId!, [...(porCliente.get(t.clienteId!) ?? []), t]));
  const clientePorId = new Map(clientes.map(c => [c.id, c]));
  const usadas = new Set<string>();

  const creditos = extrato.filter(l => l.valor > 0 && !jaConciliados.has(l.id));
  const resultado = creditos.map(l => {
    const sugestoes: (Sugestao & { pontos: number })[] = [];
    for (const t of abertas) {
      if (Math.abs(t.valor - l.valor) > CENTAVO) continue;
      const cliente = clientePorId.get(t.clienteId!);
      const nome = cliente ? semelhancaNome(l.descricao, cliente.nome) : 0;
      sugestoes.push({ parcelas: [t], cliente, nomeBate: nome >= 0.5, pontos: nome * 100 - Math.min(diasEntre(l.data, t.data), 60) });
    }
    for (const [clienteId, lista] of porCliente) {
      if (lista.length < 2) continue;
      const soma = lista.reduce((s, t) => s + t.valor, 0);
      if (Math.abs(soma - l.valor) > CENTAVO) continue;
      const cliente = clientePorId.get(clienteId);
      const nome = cliente ? semelhancaNome(l.descricao, cliente.nome) : 0;
      sugestoes.push({ parcelas: [...lista].sort((a, b) => a.data.localeCompare(b.data)), cliente, nomeBate: nome >= 0.5, pontos: nome * 100 - 5 });
    }
    sugestoes.sort((a, b) => b.pontos - a.pontos);
    return { lancamento: l, sugestoes };
  });

  // Distribui sem repetir parcela: créditos com nome que bate escolhem primeiro.
  const ordem = [...resultado].sort((a, b) => (b.sugestoes[0]?.pontos ?? -1e9) - (a.sugestoes[0]?.pontos ?? -1e9));
  for (const r of ordem) {
    r.sugestoes = r.sugestoes.filter(s => s.parcelas.every(p => !usadas.has(p.id)));
    r.sugestoes[0]?.parcelas.forEach(p => usadas.add(p.id));
  }
  return resultado
    .map(r => ({ lancamento: r.lancamento, sugestoes: r.sugestoes.map(({ pontos: _p, ...s }) => s) }))
    .sort((a, b) => a.lancamento.data.localeCompare(b.lancamento.data));
}
