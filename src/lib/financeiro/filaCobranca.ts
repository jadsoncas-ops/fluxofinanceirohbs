import type { Client } from '@/lib/types';
import type { LinhaCobranca } from '@/lib/financeiro/cobrancas';

/** Um cliente na fila de "Cobrar os atrasados": todas as parcelas abertas dele numa mensagem só. */
export interface ClienteNaFila {
  cliente: Client;
  linhas: LinhaCobranca[];
  total: number;
  /** Vencimento mais antigo entre as parcelas (YYYY-MM-DD). */
  maisAntiga: string;
  /** Dias desde a última cobrança registrada; null = nunca cobrado. */
  diasDesdeCobranca: number | null;
}

const DIA = 86400000;
const diaLocal = (ts: number) => new Date(ts).toISOString().slice(0, 10);

export function diasDesdeUltimaCobranca(c: Client, hoje: string): number | null {
  const h = c.lembretesCobranca || [];
  if (h.length === 0) return null;
  const ultima = diaLocal(Math.max(...h));
  return Math.max(0, Math.round((Date.parse(hoje + 'T12:00:00') - Date.parse(ultima + 'T12:00:00')) / DIA));
}

export const temWhatsApp = (c?: Client | null) => !!(c?.telefone?.ddd && c.telefone.numero);

/** Agrupa as cobranças por cliente, da dívida mais antiga para a mais nova. Cobranças sem
 *  cliente não entram (não há para quem mandar) e voltam contadas em semCliente. */
export function filaDeCobranca(linhas: LinhaCobranca[], hoje: string): { fila: ClienteNaFila[]; semCliente: number } {
  const porCliente = new Map<string, LinhaCobranca[]>();
  let semCliente = 0;
  for (const l of linhas) {
    if (!l.aberta) continue;
    if (!l.cliente) { semCliente++; continue; }
    porCliente.set(l.cliente.id, [...(porCliente.get(l.cliente.id) || []), l]);
  }
  const fila = [...porCliente.values()].map(ls => {
    const ordenadas = [...ls].sort((a, b) => a.t.data.localeCompare(b.t.data));
    return {
      cliente: ordenadas[0].cliente!,
      linhas: ordenadas,
      total: ordenadas.reduce((s, l) => s + l.t.valor, 0),
      maisAntiga: ordenadas[0].t.data,
      diasDesdeCobranca: diasDesdeUltimaCobranca(ordenadas[0].cliente!, hoje),
    };
  });
  fila.sort((a, b) => a.maisAntiga.localeCompare(b.maisAntiga) || b.total - a.total);
  return { fila, semCliente };
}

/** "(71) 99999-1234", "71999991234" ou "+55 71 99999-1234" → { ddd, numero }. null se não der. */
export function telefoneDoTexto(texto: string): { ddd: string; numero: string } | null {
  let d = texto.replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  return { ddd: d.slice(0, 2), numero: d.slice(2) };
}
